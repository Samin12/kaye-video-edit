#!/usr/bin/env python3
"""Optional: put the finished chapters into a Borumi WORKING edit, without ever touching the original project.

Borumi (a macOS video editor) exposes an MCP server (`borumi mcp`). This script talks to it through a small
local HTTP bridge that wraps that server: POST <bridge> {"tool": ..., "args": {...}} -> {"text", "isError"}.
Point --bridge (or $BORUMI_BRIDGE) at yours; the default is http://127.0.0.1:47811/call.

Safety model (the reason this script exists):
  * The ORIGINAL project (the one the raw footage was cut in) is read-only. Pass it as --protect <bundle>.
    Its project.bmproj is hashed (SHA-256) when the script starts, and again before AND after every single
    bridge call. If the hash ever changes, the script stops at once.
  * Every call whose arguments mention the protected project's id (--protect-id) or bundle path is refused
    before it is sent.
  * All edits run in one Borumi transaction: import, build or replace the scenes, verify names, lengths,
    coverage and media ids inside the transaction, then commit. Any failure (or --dry) aborts it.
  * Nothing is deleted. Replaced takes stay in the project's media library.

Commands
  preflight   hash the protected project, list open and recent projects
  create      create a new, empty working project (refuses if the name or bundle already exists)
  sync        fill an empty working project, or replace the takes of one with the same number of scenes
  readback    verify the working project against the scene list (and optionally against the master)

The scene list is a JSON list, in order:  [{"name": "01 Cold Open", "file": "clips/01.mov"}, ...]
Each file is one finished chapter (picture + final mix). Relative paths are relative to the JSON file.

Examples
  python3 sync_borumi.py preflight --protect "~/Borumi Projects/My Raw Edit.bmprojbundle"
  python3 sync_borumi.py create --protect "~/Borumi Projects/My Raw Edit.bmprojbundle" \\
      --name "My Video - Working Edit" --path "~/Borumi Projects/My Video - Working Edit.bmprojbundle"
  python3 sync_borumi.py sync --project <id> --scenes scenes.json --protect "<original bundle>" --dry
  python3 sync_borumi.py sync --project <id> --scenes scenes.json --protect "<original bundle>"
  python3 sync_borumi.py readback --project <id> --scenes scenes.json --protect "<original bundle>" --master master.mp4

Needs: python3 (standard library only), ffprobe on PATH, Borumi with its MCP bridge running.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import urllib.request

LAYERS = ["screen_1", "system_sound_1"]
TOL_MS = 3


def die(msg):
    sys.exit(f"error: {msg}")


class Borumi:
    def __init__(self, a):
        self.bridge = a.bridge or os.environ.get("BORUMI_BRIDGE") or "http://127.0.0.1:47811/call"
        self.bundle = os.path.realpath(os.path.expanduser(a.protect))
        self.db = os.path.join(self.bundle, "project.bmproj")
        if not os.path.isfile(self.db):
            die(f"--protect: {self.db} not found (pass the ORIGINAL project's .bmprojbundle)")
        self.protect_id = a.protect_id
        self.log = a.log
        self.baseline = self.sha()
        self.checks = 0
        print(f"protected: {os.path.basename(self.bundle)}  sha256 {self.baseline[:16]}...")

    def sha(self):
        h = hashlib.sha256()
        with open(self.db, "rb") as f:
            for block in iter(lambda: f.read(1 << 20), b""):
                h.update(block)
        return h.hexdigest()

    def guard_sha(self, stage):
        self.checks += 1
        if self.sha() != self.baseline:
            die(f"[{stage}] the protected project CHANGED. Stopping. (Is it open in Borumi with unsaved work? Do not continue.)")

    def guard_args(self, args):
        s = json.dumps(args)
        names = {self.bundle, os.path.basename(self.bundle)}
        hit = any(n in s for n in names) or (self.protect_id and (self.protect_id in (args.get("project_id"), args.get("tx_id")) or f'"{self.protect_id}"' in s))
        if hit:
            die(f"REFUSED: this call would reference the protected project: {s[:160]}")

    def call(self, tool, args):
        self.guard_args(args)
        self.guard_sha(f"before {tool}")
        try:
            req = urllib.request.Request(self.bridge, json.dumps({"tool": tool, "args": args}).encode(), {"Content-Type": "application/json"})
            out = json.loads(urllib.request.urlopen(req, timeout=1800).read())
        except OSError as e:
            die(f"cannot reach the Borumi bridge at {self.bridge}: {e}")
        finally:
            self.guard_sha(f"after {tool}")
        if self.log:
            with open(self.log, "a") as f:
                f.write(json.dumps({"tool": tool, "args": args, "err": out.get("isError"), "text": (out.get("text") or "")[:400]}) + "\n")
        if out.get("isError"):
            raise RuntimeError(f"{tool}: {out.get('text')}")
        try:
            return json.loads(out.get("text") or "null")
        except ValueError:
            return out.get("text")

    def scenes(self, key):
        return self.call("get_scenes", key)

    def import_media(self, tx, path):
        m = self.call("import_media", {"tx_id": tx, "file_path": path})
        while m.get("status") not in ("completed", None):
            m = self.call("get_media_import_status", {"tx_id": tx, "import_id": m["import_id"]})
        return m["media"]

    def coverage(self, key, s):
        tl = self.call("get_timeline", {**key, "range": {"start_ms": s["start_ms"], "end_ms": s["end_ms"]}, "detail": "segments"})
        cov = {}
        for layer in tl["layers"]:
            if layer["kind"] in ("screen", "system_sound", "camera", "microphone"):
                c = sum(min(g["end_ms"], s["end_ms"]) - max(g["start_ms"], s["start_ms"]) for g in layer.get("segments", []))
                cov[layer["id"]] = cov.get(layer["id"], 0) + c
        return cov

    def content(self, key, end_ms):
        tl = self.call("get_timeline", {**key, "range": {"start_ms": 0, "end_ms": end_ms}, "detail": "segments"})
        return [(l["id"], g) for l in tl["layers"] if l["kind"] in ("screen", "system_sound", "camera", "microphone") for g in l.get("segments", [])]


def load_scenes(path):
    try:
        rows = json.load(open(path))
    except (OSError, ValueError) as e:
        die(f"{path}: {e}")
    base = os.path.dirname(os.path.abspath(path))
    out = []
    for r in rows:
        f = os.path.join(base, os.path.expanduser(r["file"]))
        if not os.path.isfile(f):
            die(f"scene {r['name']!r}: file not found: {f}")
        st = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries",
                                        "stream=nb_read_packets,r_frame_rate", "-of", "json", f], capture_output=True, text=True).stdout)["streams"][0]
        num, den = (int(x) for x in st["r_frame_rate"].split("/"))
        frames = int(st["nb_read_packets"])
        out.append({"name": r["name"], "file": f, "frames": frames, "ms": frames * 1000 * den / num})
    return out


def verify(b, key, scenes, label, ids=None):
    sc = b.scenes(key)["scenes"]
    if [s["name"] for s in sc] != [s["name"] for s in scenes]:
        raise RuntimeError(f"{label}: scene names {[s['name'] for s in sc]}")
    if ids and [s["id"] for s in sc] != ids:
        raise RuntimeError(f"{label}: scene ids changed {[s['id'] for s in sc]}")
    rows, t = [], 0.0
    for s, want in zip(sc, scenes):
        L = s["end_ms"] - s["start_ms"]
        if abs(L - want["ms"]) > TOL_MS:
            raise RuntimeError(f"{label}: {want['name']} is {L} ms, want {want['ms']:.1f}")
        if abs(s["start_ms"] - t) > 8:
            raise RuntimeError(f"{label}: {want['name']} starts at {s['start_ms']} ms, want {t:.1f}")
        cov = b.coverage(key, s)
        for lid in LAYERS:
            if cov.get(lid, 0) < L - 5:
                raise RuntimeError(f"{label}: {want['name']} {lid} covers {cov.get(lid, 0)} of {L} ms")
        extra = [k for k in cov if k not in LAYERS and cov[k] > 0]
        if extra:
            raise RuntimeError(f"{label}: {want['name']} has content on extra layers {extra}")
        rows.append({"scene": want["name"], "id": s["id"], "start_ms": s["start_ms"], "end_ms": s["end_ms"], "len_ms": L,
                     "want_ms": round(want["ms"], 1), "frames": want["frames"]})
        t += want["ms"]
    total = sum(s["ms"] for s in scenes)
    if abs(sc[-1]["end_ms"] - total) > 20:
        raise RuntimeError(f"{label}: total {sc[-1]['end_ms']} ms, want {total:.1f}")
    return rows


def preflight(b, a):
    print("open:", json.dumps(b.call("list_open_projects", {}))[:800])
    print("recent:", json.dumps(b.call("list_recent_projects", {}))[:1200])
    print(f"protected project unchanged after {b.checks} checks")


def create(b, a):
    path = os.path.expanduser(a.path)
    if os.path.realpath(path) == b.bundle:
        die("--path is the protected project")
    if os.path.exists(path):
        die(f"{path} already exists: reuse that project's id instead")
    op = b.call("list_open_projects", {})
    rp = b.call("list_recent_projects", {})
    projects = (op.get("projects", []) if isinstance(op, dict) else []) + (rp.get("projects", []) if isinstance(rp, dict) else [])
    if any(p.get("name", "").lower() == a.name.lower() for p in projects):
        die(f"a project named {a.name!r} already exists: reuse its id")
    p = b.call("create_project", {"name": a.name, "path": path})["project"]
    if (b.protect_id and p["id"] == b.protect_id) or os.path.realpath(p["path"]) == b.bundle or p["name"] != a.name:
        die(f"unexpected create result: {p}")
    print("created:", json.dumps(p))


def sync(b, a):
    if b.protect_id and a.project == b.protect_id:
        die("REFUSED: --project is the protected project")
    scenes = load_scenes(a.scenes)
    sc0 = b.scenes({"project_id": a.project})["scenes"]
    mode = "build" if not sc0 else "replace"
    if mode == "replace" and len(sc0) != len(scenes):
        die(f"the project has {len(sc0)} scenes and the list has {len(scenes)}: use a new working project, or match the count")
    ids = [s["id"] for s in sc0]
    print(f"{mode}: {len(scenes)} scenes into project {a.project}")
    tx = b.call("begin_project_edit", {"project_id": a.project})["tx_id"]
    try:
        media = []
        for s in scenes:
            m = b.import_media(tx, s["file"])
            if abs(m["duration_ms"] - s["ms"]) > TOL_MS:
                raise RuntimeError(f"{s['name']}: imported {m['duration_ms']} ms, want {s['ms']:.1f}")
            print(f"  imported {s['name']}: {m['duration_ms']} ms")
            media.append(m)
        if mode == "build":
            sc = b.scenes({"tx_id": tx})
            b.call("create_scenes", {"tx_id": tx, "timeline_hash": sc["timeline_hash"], "destination": {"type": "end"},
                                     "scenes": [{"name": s["name"], "script_markdown": None} for s in scenes]})
            ids = [s["id"] for s in b.scenes({"tx_id": tx})["scenes"]]
        else:
            for i in range(len(scenes) - 1, -1, -1):  # empty each scene, last to first, so earlier starts never move
                sc = b.scenes({"tx_id": tx})
                s = sc["scenes"][i]
                b.call("trim_timeline", {"tx_id": tx, "timeline_hash": sc["timeline_hash"], "ranges": [[s["start_ms"], s["end_ms"]]],
                                         "ripple": True, "target": {"type": "layers", "layer_ids": LAYERS}})
            sc = b.scenes({"tx_id": tx})
            left = b.content({"tx_id": tx}, sc["scenes"][-1]["end_ms"])
            if left:
                raise RuntimeError(f"content left after emptying the scenes: {[(k, g['start_ms'], g['end_ms']) for k, g in left][:5]}")
        for i in range(len(scenes) - 1, -1, -1):  # fill, last to first
            sc = b.scenes({"tx_id": tx})
            s = sc["scenes"][i]
            b.call("add_segments", {"tx_id": tx, "timeline_hash": sc["timeline_hash"], "additions": [
                {"type": "take", "placement": {"at_ms": s["start_ms"]},
                 "content": {"media_id": media[i]["id"], "video_kind": "screen", "audio_kind": "system_sound"}}]})
            s = b.scenes({"tx_id": tx})["scenes"][i]
            if abs((s["end_ms"] - s["start_ms"]) - media[i]["duration_ms"]) > TOL_MS:
                raise RuntimeError(f"{scenes[i]['name']}: scene is {s['end_ms'] - s['start_ms']} ms after the fill")
            print(f"  filled {scenes[i]['name']}: {s['start_ms']}-{s['end_ms']} ms")
        b.call("update_scenes", {"tx_id": tx, "updates": [{"scene_id": sid, "name": s["name"]} for sid, s in zip(ids, scenes)]})
        rows = verify(b, {"tx_id": tx}, scenes, "in-transaction", ids)
        sc = b.scenes({"tx_id": tx})
        segs = b.content({"tx_id": tx}, sc["scenes"][-1]["end_ms"])
        new_ids = {m["id"] for m in media}
        stray = [(k, g["media"]["media_id"]) for k, g in segs if g["media"]["media_id"] not in new_ids]
        if stray:
            raise RuntimeError(f"takes from other media are still on the timeline: {stray[:4]}")
        for r in rows:
            print("  ok", r)
        if a.dry:
            b.call("abort_project_edit", {"tx_id": tx})
            print("DRY RUN: everything verified inside the transaction, then aborted. Nothing was committed.")
        else:
            print(b.call("commit_project_edit", {"tx_id": tx, "change_summary": a.summary or f"Synced {len(scenes)} finished chapters."}))
    except BaseException:
        b.call("abort_project_edit", {"tx_id": tx})
        raise
    print(f"protected project unchanged after {b.checks} checks")


def readback(b, a):
    scenes = load_scenes(a.scenes)
    rows = verify(b, {"project_id": a.project}, scenes, "readback")
    out = {"project_id": a.project, "scenes": rows, "total_ms": rows[-1]["end_ms"]}
    if a.master:
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.master],
                                   capture_output=True, text=True).stdout)
        out["master_sec"] = dur
        out["diff_sec"] = round(abs(rows[-1]["end_ms"] / 1000 - dur), 4)
    out["protected_checks"] = b.checks
    print(json.dumps(out, indent=1))
    if out.get("diff_sec", 0) > 0.05:
        die("the project's total differs from the master by more than 0.05 s")


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--protect", required=True, help="the ORIGINAL project's .bmprojbundle (hashed, never edited)")
    common.add_argument("--protect-id", help="the original project's Borumi id: any call that mentions it is refused")
    common.add_argument("--bridge", help="bridge URL (default: $BORUMI_BRIDGE or http://127.0.0.1:47811/call)")
    common.add_argument("--log", help="append every call (tool, args, result head) to this .jsonl file")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("preflight", parents=[common], help="hash the original, list projects")
    c = sub.add_parser("create", parents=[common], help="create a new empty working project")
    c.add_argument("--name", required=True)
    c.add_argument("--path", required=True, help="new .bmprojbundle path")
    s = sub.add_parser("sync", parents=[common], help="build or replace the working project's scenes")
    s.add_argument("--project", required=True, help="the WORKING project's id")
    s.add_argument("--scenes", required=True, help="scene list JSON")
    s.add_argument("--summary", help="commit message")
    s.add_argument("--dry", action="store_true", help="verify everything inside the transaction, then abort")
    r = sub.add_parser("readback", parents=[common], help="verify the working project")
    r.add_argument("--project", required=True)
    r.add_argument("--scenes", required=True)
    r.add_argument("--master", help="final master .mp4 to compare the total length with")
    a = p.parse_args()
    b = Borumi(a)
    {"preflight": preflight, "create": create, "sync": sync, "readback": readback}[a.cmd](b, a)


if __name__ == "__main__":
    main()

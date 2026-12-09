#!/usr/bin/env python3
"""Frame-exact master: concatenate chapter renders with zero A/V drift, verify it, write YouTube chapters.

Why: every AAC stream carries encoder padding. Concatenating chapter MP4s with the concat demuxer, or
letting ffmpeg follow the audio length, adds a few ms per join, and by chapter 7 the lips are visibly late.
This script never trusts container durations:

  picture  each chapter is cut to exactly its frame count (trim=end_frame=N, setpts), concatenated, and
           encoded once (H.264 High, CRF 16, 1920x1080, 30 fps, yuv420p, BT.709 tagged)
  sound    built in numpy from each chapter's lossless WAV (or decoded from its MP4): exactly N x 1600
           samples per chapter, 10 ms fade out / in at each internal join, one AAC 320k encode,
           trimmed and padded to the exact sample count of the picture
  verify   frame count, A/V duration gap, loudness, and two lag probes per chapter (middle and 3 s
           before its end) against the chapter file: every probe must be 0 samples
  chapters <master>.chapters.txt in YouTube description format, from the chapter titles

The manifest is a JSON list, in order:
  [{"video": "final/ch00.mp4", "audio": "remix/ch00_mix.wav", "title": "Cold open"}, ...]
"audio" is optional (default: the MP4's own audio). Relative paths are relative to the manifest.

Examples
  python3 concat_master.py render  --manifest master.json --out "Exports/My Video.mp4"
  python3 concat_master.py verify  --manifest master.json --master "Exports/My Video.mp4"
  python3 concat_master.py chapters --manifest master.json

Needs: python3, numpy, ffmpeg and ffprobe on PATH. Imports remix_audio.py from this folder.
"""
import argparse
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import remix_audio as R  # noqa: E402  (numpy is loaded lazily by R.init_numpy)

SR, SPF, FPS, FADE = 48000, 1600, 30, 480


def die(msg):
    sys.exit(f"error: {msg}")


def load_manifest(path):
    try:
        parts = json.load(open(path))
    except (OSError, ValueError) as e:
        die(f"{path}: {e}")
    if isinstance(parts, dict):
        parts = parts.get("chapters", [])
    if not parts:
        die("the manifest has no chapters")
    base = os.path.dirname(os.path.abspath(path))
    out = []
    for i, p in enumerate(parts):
        v = os.path.join(base, os.path.expanduser(p["video"]))
        a = os.path.join(base, os.path.expanduser(p["audio"])) if p.get("audio") else v
        for f in (v, a):
            if not os.path.isfile(f):
                die(f"chapter {i}: not found: {f}")
        out.append({"video": v, "audio": a, "title": p.get("title") or f"Chapter {i + 1}"})
    return out


def frames_of(parts):
    return [R.nframes(p["video"]) for p in parts]


def timestamp(sec):
    sec = int(sec)
    h, m, s = sec // 3600, sec % 3600 // 60, sec % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def chapters_txt(parts, frames):
    lines, start, warn = [], 0, []
    for p, n in zip(parts, frames):
        lines.append(f"{timestamp(start / FPS)} {p['title']}")
        if n / FPS < 10:
            warn.append(f"'{p['title']}' is {n / FPS:.1f}s: YouTube needs every chapter to be at least 10 s")
        start += n
    if len(parts) < 3:
        warn.append("YouTube shows chapters only when there are at least 3")
    return "\n".join(lines) + "\n", warn


def render(a):
    np = R.init_numpy()
    parts = load_manifest(a.manifest)
    out = os.path.abspath(a.out)
    if os.path.exists(out) and not a.force:
        die(f"refusing to overwrite {out} (pass --force)")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    fr = frames_of(parts)
    print("chapter frames", fr, "total", sum(fr), f"({sum(fr) / FPS:.2f} s)")
    chunks = []
    for i, (p, n) in enumerate(zip(parts, fr)):
        x = R.decode(p["audio"]).astype(np.float64)
        want = n * SPF
        if abs(len(x) - want) > SPF:  # more than one frame off: the audio does not belong to this picture
            die(f"{p['title']}: audio has {len(x)} samples, the picture needs {want} ({n} frames)")
        x = np.pad(x, ((0, max(0, want - len(x))), (0, 0)))[:want].copy()
        ramp = np.linspace(0, 1, FADE, endpoint=False)[:, None]
        if i > 0:
            x[:FADE] *= ramp
        if i < len(parts) - 1:
            x[-FADE:] *= ramp[::-1]
        chunks.append(x)
    mix = np.concatenate(chunks)
    N = sum(fr) * SPF
    assert len(mix) == N
    mwav = out[:-4] + ".master_mix.wav"
    R.write_wav(mwav, mix)
    print("master mix", dict(zip(("I", "TP"), R.loudness(mwav))))
    fc = ";".join(f"[{i}:v:0]trim=end_frame={n},setpts=PTS-STARTPTS,settb=1/{FPS}[v{i}]" for i, n in enumerate(fr))
    fc += ";" + "".join(f"[v{i}]" for i in range(len(fr))) + f"concat=n={len(fr)}:v=1:a=0,setsar=1[vout]"
    ins = []
    for p in parts:
        ins += ["-i", p["video"]]
    ins += ["-i", mwav]
    cmd = ["ffmpeg", "-hide_banner", "-nostdin", "-y", *ins, "-filter_complex", fc, "-map", "[vout]", "-map", f"{len(parts)}:a:0",
           "-c:v", "libx264", "-profile:v", "high", "-crf", str(a.crf), "-preset", a.preset, "-pix_fmt", "yuv420p",
           "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
           "-x264-params", "colorprim=bt709:transfer=bt709:colormatrix=bt709", "-fps_mode", "cfr", "-r", str(FPS),
           "-af", f"atrim=end_sample={N},apad=whole_len={N}", "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-ac", "2",
           "-movflags", "+faststart", out]
    log = out[:-4] + ".render.log"
    with open(log, "w") as lf:
        r = subprocess.run(cmd, stderr=lf)
    if r.returncode:
        die(f"ffmpeg failed: see {log}")
    if not a.keep_wav:
        os.remove(mwav)
    txt, warn = chapters_txt(parts, fr)
    with open(out[:-4] + ".chapters.txt", "w") as f:
        f.write(txt)
    print(f"master: {out}\nchapters: {out[:-4]}.chapters.txt\n{txt}", end="")
    for w in warn:
        print("warning:", w)
    a.master = out
    verify(a)


def psnr(master, fa, path_b, fb):
    o = subprocess.run(["ffmpeg", "-v", "error", "-i", master, "-i", path_b, "-filter_complex",
                        f"[0:v]select=eq(n\\,{fa}),setpts=0[a];[1:v]select=eq(n\\,{fb}),setpts=0[b];[a][b]psnr=stats_file=-",
                        "-frames:v", "1", "-f", "null", "-"], capture_output=True, text=True).stdout
    m = re.search(r"psnr_avg:([\d.inf]+)", o)
    return m.group(1) if m else None


def verify(a):
    np = R.init_numpy()
    parts = load_manifest(a.manifest)
    master = os.path.abspath(a.master)
    if not os.path.isfile(master):
        die(f"master not found: {master}")
    fr = frames_of(parts)
    probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-show_entries",
                                       "stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_packets,duration,"
                                       "sample_rate,channels,color_primaries,color_transfer,color_space:format=duration",
                                       "-of", "json", master], capture_output=True, text=True).stdout)
    v = [s for s in probe["streams"] if s["codec_type"] == "video"][0]
    au = [s for s in probe["streams"] if s["codec_type"] == "audio"][0]
    m = R.decode(master).astype(np.float64).mean(1)
    I, TP = R.loudness(master)
    rep = {"master": master, "chapter_frames": fr, "expected_frames": sum(fr), "frames": int(v["nb_read_packets"]),
           "av_duration_gap_ms": round(abs(float(v["duration"]) - float(au["duration"])) * 1000, 3),
           "loudness": {"I": I, "TP": TP}, "video": {k: v.get(k) for k in ("codec_name", "profile", "width", "height", "pix_fmt", "r_frame_rate", "color_primaries")}}
    rep["frames_ok"] = rep["frames"] == sum(fr)
    rows, start = [], 0
    for p, n in zip(parts, fr):
        ch = R.decode(p["video"]).astype(np.float64).mean(1)
        for name, off in (("mid", n / FPS / 2), ("end-3s", max(0.0, n / FPS - 3.0))):
            s0 = int((start / FPS + off) * SR)
            s1 = int(off * SR)
            k, r = R.lag(m[s0:s0 + 2 * SR], ch[s1:s1 + 2 * SR])
            rows.append({"chapter": p["title"], "probe": name, "master_t": round(start / FPS + off, 3), "lag_samples": k,
                         "lag_ms": round(k / SR * 1000, 3), "corr": round(r, 5)})
        rows[-1]["psnr_mid_frame"] = psnr(master, start + n // 2, p["video"], n // 2)
        start += n
    rep["drift_probes"] = rows
    rep["drift_all_zero"] = all(r["lag_samples"] == 0 for r in rows)
    report = a.report or master[:-4] + ".verify.json"
    with open(report, "w") as f:
        json.dump(rep, f, indent=1)
    print(json.dumps({k: rep[k] for k in ("frames", "expected_frames", "frames_ok", "av_duration_gap_ms", "loudness", "drift_all_zero")}, indent=1))
    for r in rows:
        print(f"  {r['chapter'][:34]:34} {r['probe']:7} t={r['master_t']:9.3f}  lag {r['lag_samples']:+d} samples  corr {r['corr']}")
    print("report:", report)
    if not (rep["frames_ok"] and rep["drift_all_zero"]):
        die("verification failed")


def chapters(a):
    parts = load_manifest(a.manifest)
    txt, warn = chapters_txt(parts, frames_of(parts))
    if a.out:
        with open(a.out, "w") as f:
            f.write(txt)
    print(txt, end="")
    for w in warn:
        print("warning:", w)


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("render", help="build the master (then verify it)")
    r.add_argument("--manifest", required=True)
    r.add_argument("--out", required=True, help="master .mp4 to write")
    r.add_argument("--crf", type=int, default=16)
    r.add_argument("--preset", default="medium")
    r.add_argument("--keep-wav", action="store_true", help="keep the lossless master mix next to the MP4")
    r.add_argument("--report", help="verify report path (default: <master>.verify.json)")
    r.add_argument("--force", action="store_true", help="replace an existing master")
    v = sub.add_parser("verify", help="frames, loudness and per-chapter drift probes of a master")
    v.add_argument("--manifest", required=True)
    v.add_argument("--master", required=True)
    v.add_argument("--report", help="report path (default: <master>.verify.json)")
    c = sub.add_parser("chapters", help="print YouTube chapter timestamps for the manifest")
    c.add_argument("--manifest", required=True)
    c.add_argument("--out", help="also write them to this file")
    a = p.parse_args()
    if getattr(a, "out", None) and a.cmd == "render" and not a.out.lower().endswith(".mp4"):
        die("--out must be an .mp4")
    {"render": render, "verify": verify, "chapters": chapters}[a.cmd](a)


if __name__ == "__main__":
    main()

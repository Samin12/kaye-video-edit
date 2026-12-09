#!/usr/bin/env python3
"""Deterministic chapter remix: a numpy replica of the engine's audio, with the Auphonic voice swapped in.

The engine (engine/src/Chapter.tsx) renders each chapter with the A-roll's own sound. This script rebuilds
that exact mix in float32 at 48 kHz, frame by frame, but takes the voice from the Auphonic-mastered stem,
so the voice is mastered once (alone) and the music and SFX are never pumped by a leveler.

What it mixes (exactly frames x 1600 samples, everything placed on whole 30 fps frames like the engine)
  voice   the voice stem, split into runs around "pause" segments, x arollVolumeDb, faded under "mute" segments
  music   the bed from round(startSec * 30), at volumeDb (or --music-db), JSON ducks, auto-mute under
          creamShowcase.playVideoAudio and sideBySide.audio (0.35 s fades), chapter fade in / out
  sfx     at round(at * 30), cut to durationSec with an 80 ms tail fade; "@name" aliases resolve like the engine
  clips   creamShowcase playVideoAudio clip sound (70 ms fades, silent once the clip has ended)

Then it levels the mix to --lufs (default -14.75, inside -15.0 to -14.5 untouched), limits only if the AAC
encode would peak above -1.8 dBTP, writes <out-dir>/<chapterId>_mix.wav (float32), muxes it onto the
rendered picture with -c:v copy, and verifies: sample count, frame count, mute windows, and lag vs the render.

House levels: music sits -26 to -28 dB under the voice (cold open -28, body -26). Set them in the chapter's
music.volumeDb, or pass --music-db to override for this remix only.

Commands
  mix    remix one chapter and mux it onto the render
  null   replica with the render's own A-roll audio vs the render: proves the replica matches the engine

Examples
  python3 remix_audio.py mix --chapter chapters/ch02.json --voice stems/ch02_voice.wav \\
      --video out/ch02.mp4 --out-dir remix/ --music-db -26
  python3 remix_audio.py null --chapter chapters/ch02.json --video out/ch02.mp4

Needs: python3, numpy, ffmpeg and ffprobe on PATH.
"""
import argparse
import json
import os
import re
import subprocess
import sys

np = None  # numpy, imported after argument parsing so --help works anywhere

SR, FPS, SPF = 48000, 30, 1600
DUCK_FADE = 0.35
SFX_EXT = (".wav", ".mp3", ".m4a", ".aiff", ".flac", ".ogg")
_cache = {}


def init_numpy():
    global np
    if np is None:
        import numpy
        np = numpy
    return np


def die(msg):
    sys.exit(f"error: {msg}")


class Paths:
    """Resolves media paths the way engine/render_chapter.mjs does."""

    def __init__(self, chapter_file, project_root=None, sfx_dir=None):
        self.chapter_dir = os.path.dirname(os.path.abspath(chapter_file))
        self.project = os.path.abspath(project_root) if project_root else self.chapter_dir
        env = os.environ.get("KAYE_SFX_DIR")
        self.sfx_dirs = [d for d in (sfx_dir, env, os.path.join(self.project, "sfx")) if d and os.path.isdir(d)]

    def locate(self, p):
        if p.startswith("@"):
            name = p[1:]
            for d in self.sfx_dirs:
                for ext in SFX_EXT:
                    f = os.path.join(d, name + ext)
                    if os.path.isfile(f):
                        return f
            die(f"sound alias {p}: no {name}.* in {self.sfx_dirs or '(no sfx folder: pass --sfx-dir or set KAYE_SFX_DIR)'}")
        p = os.path.expanduser(p)
        tries = [p] if os.path.isabs(p) else [os.path.join(self.chapter_dir, p), os.path.join(self.project, p), os.path.abspath(p)]
        for t in tries:
            if os.path.isfile(t):
                return t
        die(f"file not found: {p} (looked in {tries})")


def decode(path):
    if path not in _cache:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-map", "0:a:0", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                             capture_output=True, check=True).stdout
        _cache[path] = np.frombuffer(raw, np.float32).reshape(-1, 2)
    return _cache[path]


def duration(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                capture_output=True, text=True, check=True).stdout)


def clamp01(v):
    return np.clip(v, 0.0, 1.0)


def prog(t, start, dur):
    if dur <= 0:
        return (t >= start).astype(float)
    return clamp01((t - start) / dur)


def ease_sine(p):
    return -(np.cos(np.pi * clamp01(p)) - 1) / 2


def db(x):
    return 0.0 if x <= -60 else 10 ** (x / 20)


def fr(s):
    return int(np.floor(s * FPS + 0.5))  # Math.round for positive values


def curve_t(n_samples):
    """Time axis (s) for a volume callback: Remotion holds volume per video frame."""
    return (np.arange(n_samples) // SPF).astype(float) / FPS


def place(out, src, at_sample, src_start, n, gain=None):
    if n <= 0 or at_sample >= len(out):
        return
    n = min(n, len(out) - at_sample)
    seg = src[src_start:src_start + n]
    if gain is not None:
        seg = seg * gain[:len(seg)][:, None]
    out[at_sample:at_sample + len(seg)] += seg


def plan(ch):
    segs, paused = [], 0
    for s in ch["segments"]:
        f0, f1 = fr(s["from"]), fr(s["to"])
        mode = s.get("arollMode") or s.get("props", {}).get("arollMode") or "play"
        segs.append({"seg": s, "from": f0, "to": f1, "aroll": fr(ch.get("arollStartSec", 0)) + f0 - paused, "mode": mode})
        if mode == "pause":
            paused += f1 - f0
    runs = []
    for s in segs:
        if s["mode"] == "pause":
            continue
        if runs and runs[-1]["to"] == s["from"]:
            runs[-1]["to"] = s["to"]
        else:
            runs.append({"from": s["from"], "to": s["to"], "aroll": s["aroll"]})
    mutes = [(s["seg"]["from"], s["seg"]["to"]) for s in segs if s["mode"] == "mute"]
    return segs, runs, mutes


def auto_ducks(ch):
    out = []
    for s in ch["segments"]:
        p = s.get("props", {})
        if (s["kind"] == "creamShowcase" and p.get("playVideoAudio")) or (s["kind"] == "sideBySide" and p.get("audio", "none") != "none"):
            out.append({"from": s["from"], "to": s["to"], "volumeDb": -99, "fadeSec": DUCK_FADE})
    return out


def music_gain(ch, t, music_db=None):
    m = ch["music"]
    g = np.full_like(t, db(m.get("volumeDb", -14) if music_db is None else music_db))
    ducks = [{**d, "fadeSec": d.get("fadeSec", DUCK_FADE)} for d in m.get("ducks", [])] + auto_ducks(ch)
    for d in ducks:
        w = np.minimum(prog(t, d["from"] - d["fadeSec"], d["fadeSec"]), 1 - prog(t, d["to"], d["fadeSec"]))
        g = np.where(w > 0, g + (db(d["volumeDb"]) - g) * ease_sine(w), g)
    fi, fo = m.get("fadeInSec", 0), m.get("fadeOutSec", 0.6)
    if fi > 0:
        g = g * prog(t, 0, fi)
    if fo > 0:
        g = g * (1 - prog(t, ch["durationSec"] - fo, fo))
    return g


def mix(ch, paths, voice_src, music_db=None):
    """Returns (mix, stems, frames). voice_src: any file with the voice (mp4 or wav), timed like arollVideo."""
    frames = fr(ch["durationSec"])
    N = frames * SPF
    st = {k: np.zeros((N, 2), np.float64) for k in ("voice", "music", "sfx", "clip")}
    segs, runs, mutes = plan(ch)

    if ch.get("arollVideo") and voice_src:
        v = decode(voice_src)
        vg = db(ch.get("arollVolumeDb", 0))
        for r in runs:
            n = (r["to"] - r["from"]) * SPF
            t = r["from"] / FPS + curve_t(n)
            g = np.full(n, vg)
            for a, b in mutes:
                g *= 1 - np.minimum(prog(t, a - 0.04, 0.04), 1 - prog(t, b, 0.04))
            place(st["voice"], v, r["from"] * SPF, r["aroll"] * SPF, n, g)

    if ch.get("music"):
        m = ch["music"]
        src = decode(paths.locate(m["src"]))
        off = fr(m.get("startSec", 0)) * SPF
        if off + N > len(src):
            die(f"music would loop ({(off + N) / SR:.1f}s > {len(src) / SR:.1f}s): use a longer bed or a lower startSec")
        place(st["music"], src, 0, off, N, music_gain(ch, curve_t(N), music_db))

    for x in ch.get("sfx", []):
        path = paths.locate(x["src"])
        src = decode(path)
        start = x.get("startSec", 0)
        ln = min(x.get("durationSec", float("inf")), duration(path) - start)
        n = max(1, fr(ln)) * SPF
        g = np.full(n, db(x.get("volumeDb", -20)))
        if x.get("durationSec"):
            g = g * (1 - prog(curve_t(n), ln - 0.08, 0.08))
        place(st["sfx"], src, fr(x["at"]) * SPF, fr(start) * SPF, n, g)

    for s in segs:
        p = s["seg"].get("props", {})
        k = s["seg"]["kind"]
        if k == "sideBySide" and p.get("audio", "none") != "none":
            die("sideBySide plate audio is not replicated yet: render that chapter's audio from the engine instead")
        if k != "creamShowcase" or not p.get("playVideoAudio"):
            continue
        if p.get("mediaType") == "multiVertical" or p.get("loop"):
            die("multiVertical or looping clip audio is not replicated yet")
        path = paths.locate(p["src"])
        src = decode(path)
        nseg = s["to"] - s["from"]
        dur = nseg / FPS
        vs = p.get("videoStartSec", 0)
        available = max(1, int(np.floor((duration(path) - vs) * FPS)) - 2)
        n = min(nseg, available) * SPF
        t = curve_t(n)
        g = db(p.get("videoVolumeDb", 0)) * np.minimum(prog(t, 0, 0.07), 1 - prog(t, dur - 0.07, 0.07))
        g = g * clamp01((available - t * FPS) / 3)
        place(st["clip"], src, s["from"] * SPF, fr(vs) * SPF, n, g)

    return sum(st.values()), st, frames


# ---------- measurement ----------

def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-12)


def lag(a, b, maxlag=2400):
    n = len(a) + len(b)
    f = np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(b, n)), n)
    f = np.concatenate([f[-maxlag:], f[:maxlag + 1]])
    k = int(np.argmax(f)) - maxlag
    aa = a[max(k, 0):len(a) + min(k, 0)]
    bb = b[max(-k, 0):len(b) - max(k, 0)]
    m = min(len(aa), len(bb))
    return k, float(np.corrcoef(aa[:m], bb[:m])[0, 1])


def write_wav(path, x, codec="pcm_f32le"):
    p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", codec, path],
                       input=np.ascontiguousarray(x, np.float32).tobytes(), capture_output=True)
    if p.returncode:
        die(p.stderr.decode())


def loudness(path):
    err = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-i", path, "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    s = err[err.rfind("Summary:"):]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", s).group(1)), float(re.search(r"Peak:\s+(-?[\d.inf]+) dBFS", s).group(1))


def nframes(path):
    return int(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets",
                               "-of", "csv=p=0", path], capture_output=True, text=True).stdout)


# ---------- commands ----------

def load_chapter(path):
    try:
        return json.load(open(path))
    except (OSError, ValueError) as e:
        die(f"{path}: {e}")


def null_test(a):
    ch = load_chapter(a.chapter)
    paths = Paths(a.chapter, a.project_root, a.sfx_dir)
    aroll = paths.locate(ch["arollVideo"]) if ch.get("arollVideo") else None
    y, _, frames = mix(ch, paths, aroll)
    ref = decode(os.path.abspath(a.video)).astype(np.float64)
    N = min(len(ref), len(y))
    ref, y = ref[:N], y[:N]
    res = ref - y
    k, r = lag(ref.mean(1)[N // 2:N // 2 + 2 * SR], y.mean(1)[N // 2:N // 2 + 2 * SR])
    row = {"chapter": ch["chapterId"], "ref_db": round(rms_db(ref), 2), "residual_db": round(rms_db(res), 2),
           "null_depth_db": round(rms_db(ref) - rms_db(res), 2), "lag_samples_mid": k, "corr_mid": round(r, 6)}
    print(json.dumps(row, indent=1))


def do_mix(a):
    ch = load_chapter(a.chapter)
    paths = Paths(a.chapter, a.project_root, a.sfx_dir)
    cid = ch["chapterId"]
    video = os.path.abspath(a.video)
    if not os.path.isfile(video):
        die(f"render not found: {video}")
    voice = os.path.abspath(a.voice) if a.voice else None
    if ch.get("arollVideo") and not voice:
        die("this chapter has an arollVideo: pass --voice (the mastered voice stem for this chapter)")
    os.makedirs(a.out_dir, exist_ok=True)
    wav = os.path.join(a.out_dir, f"{cid}_mix.wav")
    mp4 = os.path.join(a.out_dir, f"{cid}.mp4")
    for f in (wav, mp4):
        if os.path.exists(f) and not a.force:
            die(f"{f} exists (pass --force)")
    if os.path.abspath(mp4) == video:
        die("--out-dir would overwrite the render itself")

    y, st, frames = mix(ch, paths, voice, a.music_db)
    N = frames * SPF
    rep = {"chapter": cid, "frames": frames, "samples": N, "voice": voice and os.path.basename(voice), "music_db": a.music_db}

    checks = []  # stepCards and clip-audio windows: music and voice must be silent there
    for s in ch["segments"]:
        p = s.get("props", {})
        kind = "clip" if s["kind"] == "creamShowcase" and p.get("playVideoAudio") else None
        if not kind:
            continue
        s0, s1 = fr(s["from"]) * SPF, fr(s["to"]) * SPF
        a2 = s0 + int(0.40 * SR) if s0 > 0 else s0
        b2 = s1 - int(0.40 * SR)
        mus = float(np.abs(st["music"][a2:b2]).max()) if b2 > a2 else 0.0
        checks.append({"segment": s.get("id"), "from": s["from"], "to": s["to"], "music_peak": mus, "ok": mus == 0.0})
    rep["mute_checks"] = checks

    tmpw = os.path.join(a.out_dir, f"{cid}_tmp.wav")
    write_wav(tmpw, y)
    I, tp = loudness(tmpw)
    rep["raw_mix"] = {"I": I, "TP": tp}
    lo, hi = a.lufs - 0.25, a.lufs + 0.25
    gain = 0.0 if lo <= I <= hi else a.lufs - I
    if gain:
        write_wav(tmpw, y * 10 ** (gain / 20))
    probe = os.path.join(a.out_dir, f"{cid}_probe.m4a")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmpw, "-c:a", "aac", "-b:a", "320k", probe], check=True)
    _, tp_aac = loudness(probe)
    os.remove(probe)
    limited = tp_aac > -1.8
    if limited:
        lim = (f"aresample=192000,alimiter=limit={10 ** (-2.0 / 20):.6f}:attack=1:release=50:level=false:latency=true,aresample=48000,"
               f"atrim=end_sample={N},apad=whole_len={N}")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmpw, "-af", lim, "-c:a", "pcm_f32le", wav], check=True)
        os.remove(tmpw)
    else:
        os.replace(tmpw, wav)
    rep.update(gain_db=round(gain, 2), aac_probe_tp=tp_aac, limiter=limited)
    got = int(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=duration_ts", "-of", "csv=p=0", wav],
                             capture_output=True, text=True).stdout)
    if got != N:
        die(f"{wav} has {got} samples, expected {N}")
    rep["wav_loudness"] = dict(zip(("I", "TP"), loudness(wav)))

    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-i", wav, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-ac", "2", "-af", f"atrim=end_sample={N},apad=whole_len={N}",
                    "-movflags", "+faststart", mp4], check=True)
    rep.update(final_wav=wav, final_mp4=mp4, mp4_loudness=dict(zip(("I", "TP"), loudness(mp4))))

    if ch.get("arollVideo"):  # the new mix must line up with the render's own audio
        ref = decode(video).astype(np.float64).mean(1)
        new = decode(mp4).astype(np.float64).mean(1)
        probes = []
        for name, t in (("mid", frames / FPS / 2), ("end-3s", max(0.0, frames / FPS - 3.0))):
            s0 = int(t * SR)
            k, r = lag(ref[s0:s0 + 2 * SR], new[s0:s0 + 2 * SR])
            probes.append({"probe": name, "t": round(t, 3), "lag_samples": k, "lag_ms": round(k / SR * 1000, 3), "corr": round(r, 4)})
        rep["sync_vs_render"] = probes
    rep["mp4_frames"] = nframes(mp4)
    if rep["mp4_frames"] != frames:
        die(f"{mp4} has {rep['mp4_frames']} frames, expected {frames}")
    with open(os.path.join(a.out_dir, f"{cid}_remix_report.json"), "w") as f:
        json.dump(rep, f, indent=1)
    print(json.dumps(rep, indent=1))
    # The render carries the unprocessed voice, so cross-correlating it with the Auphonic voice wobbles by a few
    # samples even when the timing is identical. Anything within --max-lag-ms is the same timing.
    tol = int(round(a.max_lag_ms * SR / 1000))
    bad = [c for c in checks if not c["ok"]] + [p for p in rep.get("sync_vs_render", []) if abs(p["lag_samples"]) > tol]
    if bad:
        die(f"verification failed: {bad}")


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    for name, hlp in (("mix", "remix one chapter with the mastered voice and mux it onto the render"),
                      ("null", "check the replica against the engine's own render")):
        s = sub.add_parser(name, help=hlp)
        s.add_argument("--chapter", required=True, help="the chapter JSON the render was made from")
        s.add_argument("--video", required=True, help="the engine's render of that chapter (.mp4)")
        s.add_argument("--project-root", help="extra base folder for relative media paths (default: the chapter's folder)")
        s.add_argument("--sfx-dir", help='folder for "@name" sound aliases (default: $KAYE_SFX_DIR, then <project-root>/sfx)')
        if name == "mix":
            s.add_argument("--voice", help="the mastered voice stem for this chapter, timed exactly like arollVideo (same start and length)")
            s.add_argument("--out-dir", required=True)
            s.add_argument("--music-db", type=float, help="override music.volumeDb (house: -26, cold open -28)")
            s.add_argument("--lufs", type=float, default=-14.75, help="integrated loudness target (default -14.75)")
            s.add_argument("--max-lag-ms", type=float, default=1.0, help="sync tolerance vs the render's own audio (default 1.0 ms)")
            s.add_argument("--force", action="store_true", help="replace existing outputs")
    a = p.parse_args()
    init_numpy()
    {"mix": do_mix, "null": null_test}[a.cmd](a)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Voice-only Auphonic mastering with sample-exact sync and a fixed loudness target.

Run Auphonic on the VOICE STEM ONLY (the tight-cut talking-head audio, no music, no SFX), before any mix.
Music and sound effects are added later by remix_audio.py, so Auphonic's leveler never pumps them.

Commands
  master    upload the voice stem, run Auphonic, download the WAV, then `finalize` it against the input
  finalize  align an Auphonic WAV to the reference voice (0 ms lag), level it to --lufs, true-peak limit,
            and trim or pad it to exactly the reference length
  lag       measure the lag between two recordings (speech-band waveform xcorr + envelope cross-check)
  measure   integrated loudness, LRA and true peak (ffmpeg ebur128) of any files
  split     slice a mastered voice WAV into per-chapter stems at whole video frames

The API key is read from $AUPHONIC_API_KEY or ~/.config/auphonic/api_key. It is only ever sent in the
Authorization header to auphonic.com and is never printed or logged.

Needs: python3, ffmpeg and ffprobe on PATH, and numpy (for lag and finalize).

Examples
  python3 auphonic_voice.py master --input voice_tight.flac --out voice_auphonic.wav
  python3 auphonic_voice.py finalize --raw auphonic_raw.wav --reference voice_tight.wav --out voice_auphonic.wav
  python3 auphonic_voice.py lag --ref voice_tight.wav --test voice_auphonic.wav --at 15 300 600
  python3 auphonic_voice.py split --voice voice_auphonic.wav --chapters chapters.json --out-dir stems/
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid as uuidlib
from pathlib import Path

API = "https://auphonic.com/api"
SR = 48000

# Voice-only broadcast preset (speech isolation, dialog loudness, autoEQ, leveler, light de-breath).
ALGORITHMS = {
    "filtering": True, "filtermethod": "autoeq",
    "leveler": True, "levelermode": "broadcast", "compressor_speech": "auto", "compressor_music": "same",
    "levelerstrength_speech": 100, "levelerstrength_music": -1, "msclassifier": "on",
    "normloudness": True, "loudnesstarget": -16, "loudnessmethod": "dialog", "maxpeak": 99.0, "dualmono": False,
    "denoise": True, "denoisemethod": "speech_isolation", "denoiseamount": 0, "deverbamount": 0,
    "dehum": 0, "dehumamount": 0, "debreathamount": 12,
    "cutter": False, "silence_cutter": False, "filler_cutter": False, "cough_cutter": False, "music_cutter": False,
}


# ---------- small helpers ----------

def die(msg):
    sys.exit(f"error: {msg}")


def api_key():
    k = os.environ.get("AUPHONIC_API_KEY", "").strip()
    if not k:
        p = Path.home() / ".config" / "auphonic" / "api_key"
        if p.is_file():
            k = p.read_text().strip()
    if not k:
        die("no Auphonic API key: set AUPHONIC_API_KEY or write it to ~/.config/auphonic/api_key")
    return k


def request(method, path, key, body=None, headers=None, raw=False, timeout=600):
    url = path if path.startswith("http") else f"{API}{path}"
    h = {"Authorization": f"bearer {key}", **(headers or {})}
    req = urllib.request.Request(url, data=body, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = r.read()
    except urllib.error.HTTPError as e:  # report the status and Auphonic's message, never the request headers
        die(f"Auphonic {method} {url.split('?')[0]}: HTTP {e.code} {e.read()[:300].decode('utf8', 'replace')}")
    return data if raw else json.loads(data)


def multipart(field, path):
    boundary = uuidlib.uuid4().hex
    head = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"{field}\"; filename=\"{Path(path).name}\"\r\n"
            f"Content-Type: application/octet-stream\r\n\r\n").encode()
    body = head + Path(path).read_bytes() + f"\r\n--{boundary}--\r\n".encode()
    return body, {"Content-Type": f"multipart/form-data; boundary={boundary}"}


def ebur(path):
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true:framelog=quiet",
                        "-f", "null", "-"], capture_output=True, text=True).stderr
    s = e[e.rfind("Summary:"):]
    f = lambda k: float(re.search(k + r":\s+(-?[\d.]+|-inf)", s).group(1))  # noqa: E731
    return {"lufs": f("I"), "lra": f("LRA"), "truePeak": f("Peak")}


def samples(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=duration_ts,sample_rate",
                          "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    st = json.loads(out)["streams"][0]
    if int(st["sample_rate"]) != SR:
        die(f"{path}: {st['sample_rate']} Hz; resample to 48 kHz first")
    return int(st["duration_ts"])


# ---------- lag (numpy + ffmpeg only) ----------

def _load(path, t0, dur):
    """Mono float64 samples [t0, t0 + dur) of any audio file, decoded by ffmpeg at 48 kHz, sample-exact."""
    import numpy as np
    s0 = int(t0 * SR)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0", "-ac", "1", "-ar", str(SR),
                          "-af", f"atrim=start_sample={s0}:end_sample={s0 + int(dur * SR)}", "-f", "f64le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float64)


def _bandpass(x, lo=300.0, hi=3000.0):
    """Zero-phase FFT band-pass (speech band), enough to make the cross-correlation peak sharp."""
    import numpy as np
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))


def peak_lag(r, t, maxlag):
    """Lag of t against r in samples (positive = t is late), normalised correlation, peak sharpness."""
    import numpy as np
    n = len(r) + len(t)
    c = np.fft.irfft(np.fft.rfft(t, n) * np.conj(np.fft.rfft(r, n)), n)
    seg = np.concatenate([c[-maxlag:], c[:maxlag + 1]])
    v = np.abs(seg)
    i = int(np.argmax(v))
    norm = v[i] / (np.sqrt(np.sum(r ** 2) * np.sum(t ** 2)) + 1e-20)
    mask = np.ones_like(v, bool)
    mask[max(0, i - 96): i + 97] = False
    side = v[mask].max() if mask.any() else 0
    return i - maxlag, float(norm), float(v[i] / (side + 1e-20))


def lag_at(ref, test, t, win=16.0, search=0.1):
    """Positive lag = test is LATE vs ref, in samples."""
    import numpy as np
    t0 = max(0.0, t - win / 2)
    r = _bandpass(_load(ref, t0, win))
    x = _bandpass(_load(test, t0, win))
    m = min(len(r), len(x))
    r, x = r[:m], x[:m]
    lag, corr, sharp = peak_lag(r, x, int(search * SR))

    def env(s):
        e = np.abs(s)
        e = e[: len(e) // 48 * 48].reshape(-1, 48).mean(axis=1)
        return e - e.mean()
    elag, ecorr, _ = peak_lag(env(r), env(x), int(search * 1000))
    return {"t": t, "lag_samples": int(lag), "lag_ms": round(lag / SR * 1000, 4), "corr": round(corr, 4),
            "sharpness": round(sharp, 2), "env_lag_ms": float(elag), "env_corr": round(ecorr, 4)}


def default_probe_times(path):
    d = samples(path) / SR
    return [round(x, 1) for x in (min(15.0, d / 4), d / 2, max(d - 20.0, d * 3 / 4))]


# ---------- finalize ----------

def to_wav48(src, dst):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vn", "-ar", str(SR), "-c:a", "pcm_s24le", str(dst)], check=True)


def finalize(raw, reference, out, lufs, tp, shift=None):
    raw, reference, out = Path(raw), Path(reference), Path(out)
    if out.resolve() in (raw.resolve(), reference.resolve()):
        die("--out must be a new file (never overwrite the raw or the reference)")
    ref_wav = reference
    if reference.suffix.lower() != ".wav":
        ref_wav = out.with_name(out.stem + "_reference48k.wav")
        to_wav48(reference, ref_wav)
    raw_wav = raw
    if raw.suffix.lower() != ".wav":
        raw_wav = out.with_name(out.stem + "_raw48k.wav")
        to_wav48(raw, raw_wav)
    total = samples(ref_wav)
    if shift is None:
        probes = [lag_at(ref_wav, raw_wav, t) for t in default_probe_times(ref_wav)]
        lags = sorted({p["lag_samples"] for p in probes})
        print("lag probes (raw vs reference):", json.dumps(probes))
        if len(lags) != 1:
            die(f"lag is not constant across the file ({lags} samples): check the input, or pass --shift")
        shift = -lags[0]  # raw late by N -> pull it earlier by N
    src = ebur(raw_wav)
    g = lufs - src["lufs"]
    limit = 10 ** ((tp - 0.5) / 20)
    log, m, af = [], None, ""
    for _ in range(6):
        chain = []
        if shift > 0:
            chain.append(f"adelay={shift}S:all=1")
        elif shift < 0:
            chain.append(f"atrim=start_sample={-shift},asetpts=N/SR/TB")
        chain += [f"volume={g:.3f}dB", f"alimiter=limit={limit:.4f}:attack=1.5:release=60:level=false:latency=1:asc=1",
                  f"apad=whole_len={total}", f"atrim=end_sample={total}"]
        af = ",".join(chain)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw_wav), "-af", af, "-ar", str(SR), "-c:a", "pcm_s24le", str(out)], check=True)
        m = ebur(out)
        log.append({"gain_db": round(g, 3), "limit": round(limit, 4), **m})
        print(log[-1], flush=True)
        if abs(m["lufs"] - lufs) <= 0.1 and m["truePeak"] <= tp:
            break
        if m["truePeak"] > tp:
            limit *= 10 ** ((tp - 0.2 - m["truePeak"]) / 20)
        g += lufs - m["lufs"]
    got = samples(out)
    probes = [lag_at(ref_wav, out, t) for t in default_probe_times(ref_wav)]
    res = {"out": str(out), "shift_samples": shift, "filter": af, "iterations": log, "samples": got, "reference_samples": total,
           "samples_match": got == total, "lag_after": probes, "lag_all_zero": all(p["lag_samples"] == 0 for p in probes), **m}
    Path(str(out) + ".json").write_text(json.dumps(res, indent=1))
    print(json.dumps({k: res[k] for k in ("samples_match", "lag_all_zero", "lufs", "truePeak", "shift_samples")}))
    if not (res["samples_match"] and res["lag_all_zero"]):
        die("verification failed: see " + str(out) + ".json")
    return res


# ---------- master (Auphonic API) ----------

def master(a):
    inp = Path(a.input)
    if not inp.is_file():
        die(f"input not found: {inp}")
    out = Path(a.out)
    if out.exists() and not a.force:
        die(f"{out} exists (pass --force to replace it)")
    key = api_key()
    title = a.title or f"{inp.stem} (voice stem)"
    body = json.dumps({"metadata": {"title": title}, "algorithms": ALGORITHMS,
                       "output_files": [{"format": "wav-24bit"}]}).encode()
    prod = request("POST", "/productions.json", key, body, {"Content-Type": "application/json"})["data"]
    uid = prod["uuid"]
    print(f"production {uid} created: {title}")
    data, headers = multipart("input_file", inp)
    request("POST", f"/production/{uid}/upload.json", key, data, headers, timeout=3600)
    print(f"uploaded {inp.name} ({inp.stat().st_size / 1e6:.1f} MB)")
    request("POST", f"/production/{uid}/start.json", key, b"")
    t0 = time.time()
    while True:
        d = request("GET", f"/production/{uid}.json", key)["data"]
        print(f"[{time.time() - t0:6.0f} s] {d['status']} {d['status_string']}", flush=True)
        if d["status"] == 3:
            break
        if d["status"] in (2, 9, 11) or time.time() - t0 > a.timeout:
            die(f"production {uid} did not finish: {d.get('status_string')} {d.get('error_message') or ''}")
        time.sleep(15)
    url = next((o["download_url"] for o in d["output_files"] if o["format"].startswith("wav") and o.get("download_url")), None)
    if not url:
        die("no WAV output in the finished production")
    raw = Path(a.keep_raw) if a.keep_raw else out.with_name(out.stem + "_auphonic_raw.wav")
    raw.write_bytes(request("GET", url, key, raw=True, timeout=3600))
    print(f"downloaded {raw}")
    Path(str(out) + ".production.json").write_text(json.dumps({"uuid": uid, "title": title, "statistics": d.get("statistics")}, indent=1))
    finalize(raw, a.reference or inp, out, a.lufs, a.tp)


# ---------- split ----------

def split(a):
    spf = SR // a.fps
    if SR % a.fps:
        die("--fps must divide 48000")
    chs = json.loads(Path(a.chapters).read_text())
    chs = chs.get("chapters", chs) if isinstance(chs, dict) else chs
    os.makedirs(a.out_dir, exist_ok=True)
    total = samples(a.voice)
    rows = []
    for c in chs:
        s0, s1 = int(c["startFrame"]) * spf, int(c["endFrame"]) * spf
        if s1 > total:
            die(f"{c['name']}: ends at sample {s1}, past the end of {a.voice} ({total})")
        dst = Path(a.out_dir) / f"{c['name']}_voice.wav"
        if dst.exists() and not a.force:
            die(f"refusing to overwrite {dst} (pass --force)")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(a.voice), "-af", f"atrim=start_sample={s0}:end_sample={s1},asetpts=N/SR/TB",
                        "-ar", str(SR), "-c:a", "pcm_s24le", str(dst)], check=True)
        n = samples(dst)
        rows.append({"name": c["name"], "startFrame": c["startFrame"], "endFrame": c["endFrame"], "samples": n,
                     "expected": s1 - s0, "ok": n == s1 - s0, "lufs": ebur(dst)["lufs"], "path": str(dst)})
        print(rows[-1], flush=True)
    if not all(r["ok"] for r in rows):
        die("a chapter stem has the wrong length")
    print(f"ALL {len(rows)} CHAPTERS OK")


# ---------- cli ----------

def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    m = sub.add_parser("master", help="upload the voice stem to Auphonic, run it, download and finalize")
    m.add_argument("--input", required=True, help="voice-only stem (wav / flac), 48 kHz")
    m.add_argument("--out", required=True, help="finalized voice WAV to write")
    m.add_argument("--reference", help="timing reference (default: --input)")
    m.add_argument("--title", help="Auphonic production title")
    m.add_argument("--keep-raw", help="where to save Auphonic's raw WAV (default: next to --out)")
    m.add_argument("--lufs", type=float, default=-14.7, help="integrated loudness target (default -14.7)")
    m.add_argument("--tp", type=float, default=-1.5, help="true-peak ceiling in dBTP (default -1.5)")
    m.add_argument("--timeout", type=float, default=3600, help="seconds to wait for Auphonic (default 3600)")
    m.add_argument("--force", action="store_true", help="replace --out if it exists")

    f = sub.add_parser("finalize", help="align + level + limit an Auphonic WAV to the reference")
    f.add_argument("--raw", required=True, help="Auphonic output")
    f.add_argument("--reference", required=True, help="the voice stem that went in (timing and length reference)")
    f.add_argument("--out", required=True)
    f.add_argument("--shift", type=int, help="force a shift in samples (default: measured)")
    f.add_argument("--lufs", type=float, default=-14.7)
    f.add_argument("--tp", type=float, default=-1.5)

    lg = sub.add_parser("lag", help="lag between two recordings at a few times")
    lg.add_argument("--ref", required=True)
    lg.add_argument("--test", required=True)
    lg.add_argument("--at", type=float, nargs="*", help="probe times in seconds (default: start, middle, end)")

    me = sub.add_parser("measure", help="loudness of files")
    me.add_argument("files", nargs="+")

    sp = sub.add_parser("split", help="slice a mastered voice into per-chapter stems")
    sp.add_argument("--voice", required=True)
    sp.add_argument("--chapters", required=True, help='JSON list of {"name", "startFrame", "endFrame"} (or {"chapters": [...]})')
    sp.add_argument("--out-dir", required=True)
    sp.add_argument("--fps", type=int, default=30)
    sp.add_argument("--force", action="store_true")

    a = p.parse_args()
    if a.cmd == "master":
        master(a)
    elif a.cmd == "finalize":
        finalize(a.raw, a.reference, a.out, a.lufs, a.tp, a.shift)
    elif a.cmd == "lag":
        print(json.dumps([lag_at(a.ref, a.test, t) for t in (a.at or default_probe_times(a.ref))], indent=1))
    elif a.cmd == "measure":
        print(json.dumps({x: ebur(x) for x in a.files}, indent=1))
    elif a.cmd == "split":
        split(a)


if __name__ == "__main__":
    main()

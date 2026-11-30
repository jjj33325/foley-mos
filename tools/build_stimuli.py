#!/usr/bin/env python3
"""Build the blind stimulus set for the MOS page.

Input layout
    requests.csv            columns: rid,type,text[,practice]   (type: single|sequential|overlap|repeated)
    RAW/<system>/<rid>.wav  one generated (or reference) clip per system and request

Output
    <site>/stimuli/<opaque>.wav     mono, --sr Hz, --dur s, PCM16, loudness-normalized (ITU-R BS.1770)
    <site>/stimuli/stimuli.json     manifest read by index.html (system names are replaced by S1..Sn)
    <key>                           private mapping S-code -> system, salt, per-clip loudness log
                                    (keep it OUT of the public repo; .gitignore covers private/)

Example
    python tools/build_stimuli.py --requests mos_requests.csv --raw raw \
        --systems reference,foleybridge,mmaudio,tangoflux,audioldm2,meanaudio_id \
        --sample-per-type 4 --practice 1 --seed 0 --site . --key private/system_key.json
"""
import argparse, csv, hashlib, json, os, random, secrets, sys
from math import gcd

import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from scipy.signal import resample_poly

TYPES = ["single", "sequential", "overlap", "repeated"]


def read_requests(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        for k in ("rid", "type", "text"):
            if not r.get(k):
                sys.exit(f"[error] {path}: every row needs rid,type,text — bad row: {r}")
        r["practice"] = str(r.get("practice", "")).strip().lower() in ("1", "true", "yes")
    return rows


def sample(rows, per_type, n_practice, seed):
    """Stratified sample: per_type test requests per composition type + n_practice practice requests
    (practice drawn as one per type in turn, never overlapping the test set)."""
    rnd = random.Random(seed)
    by = {t: [r for r in rows if r["type"] == t] for t in TYPES}
    test, prac = [], []
    for t in TYPES:
        pool = by[t][:]
        rnd.shuffle(pool)
        if len(pool) < per_type:
            sys.exit(f"[error] only {len(pool)} '{t}' requests, need {per_type}")
        test += pool[:per_type]
        by[t] = pool[per_type:]
    for i in range(n_practice):
        t = TYPES[i % len(TYPES)]
        prac.append(dict(by[t].pop(0), practice=True))
    for r in test:
        r["practice"] = False
    return prac + test


def load_mono(path, sr):
    x, fs = sf.read(path, always_2d=True, dtype="float64")
    x = x.mean(axis=1)                       # stereo -> mono (all systems presented identically)
    if fs != sr:
        g = gcd(int(fs), int(sr))
        x = resample_poly(x, sr // g, int(fs) // g)
    return x, fs


def fit_length(x, sr, dur):
    n = int(round(sr * dur))
    if len(x) >= n:
        x = x[:n].copy()
        f = int(0.02 * sr)                   # 20 ms fade-out only where we cut
        x[-f:] *= np.linspace(1, 0, f)
    else:
        x = np.concatenate([x, np.zeros(n - len(x))])
    f = int(0.002 * sr)                      # 2 ms fade-in against a DC click
    x[:f] *= np.linspace(0, 1, f)
    return x


def normalize(x, sr, target, peak_db):
    meter = pyln.Meter(sr)                   # BS.1770-4 K-weighting, gated integrated loudness
    l0 = meter.integrated_loudness(x)
    if not np.isfinite(l0):
        return x, l0, l0, "silent"
    y = x * 10 ** ((target - l0) / 20)
    pk = 20 * np.log10(np.max(np.abs(y)) + 1e-12)
    note = ""
    if pk > peak_db:                         # never clip: give up loudness instead, and log it
        y *= 10 ** ((peak_db - pk) / 20)
        note = f"peak-limited by {pk - peak_db:.1f} dB"
    return y, l0, meter.integrated_loudness(y), note


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--requests", required=True)
    ap.add_argument("--raw", required=True, help="RAW/<system>/<rid>.wav")
    ap.add_argument("--systems", required=True, help="comma-separated folder names under --raw")
    ap.add_argument("--site", default=".", help="repo root (stimuli/ is written here)")
    ap.add_argument("--key", default="private/system_key.json")
    ap.add_argument("--sample-per-type", type=int, default=0, help="0 = use every row of --requests as given")
    ap.add_argument("--practice", type=int, default=1, help="practice requests when sampling")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--sr", type=int, default=44100)
    ap.add_argument("--dur", type=float, default=5.0)
    ap.add_argument("--lufs", type=float, default=-23.0)
    ap.add_argument("--peak", type=float, default=-1.0, help="sample-peak ceiling in dBFS")
    ap.add_argument("--calibration", default="", help="system whose clip of the first request is the volume sample "
                                                      "(default: first system in --systems)")
    a = ap.parse_args()

    systems = [s.strip() for s in a.systems.split(",") if s.strip()]
    rows = read_requests(a.requests)
    if a.sample_per_type:
        rows = sample(rows, a.sample_per_type, a.practice, a.seed)

    out = os.path.join(a.site, "stimuli")
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):                # rebuild from scratch so stale clips never leak into the test
        if f.endswith(".wav"):
            os.remove(os.path.join(out, f))

    salt = secrets.token_hex(16)
    code = {s: f"S{i + 1}" for i, s in enumerate(systems)}
    log, reqs, missing = [], [], []
    for r in rows:
        clips = []
        for s in systems:
            src = os.path.join(a.raw, s, f"{r['rid']}.wav")
            if not os.path.isfile(src):
                missing.append(src)
                continue
            x, fs = load_mono(src, a.sr)
            x = fit_length(x, a.sr, a.dur)
            y, l0, l1, note = normalize(x, a.sr, a.lufs, a.peak)
            name = hashlib.sha256(f"{salt}|{s}|{r['rid']}".encode()).hexdigest()[:16] + ".wav"
            sf.write(os.path.join(out, name), y.astype(np.float32), a.sr, subtype="PCM_16")
            clips.append({"sid": code[s], "file": f"stimuli/{name}"})
            log.append({"rid": r["rid"], "system": s, "sid": code[s], "file": name, "src_sr": fs,
                        "lufs_in": round(l0, 2), "lufs_out": round(l1, 2), "note": note})
        if not clips:
            continue
        reqs.append({"rid": r["rid"], "type": r["type"], "text": r["text"], "practice": r["practice"], "clips": clips})

    cal_sys = a.calibration or systems[0]
    cal = next((c["file"] for q in reqs for c in q["clips"] if c["sid"] == code.get(cal_sys)), reqs[0]["clips"][0]["file"])
    manifest = {"sample_rate": a.sr, "duration_s": a.dur, "loudness_lufs": a.lufs, "calibration": cal, "requests": reqs}
    with open(os.path.join(out, "stimuli.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)

    os.makedirs(os.path.dirname(a.key) or ".", exist_ok=True)
    with open(a.key, "w", encoding="utf-8") as f:
        json.dump({"sid_to_system": {v: k for k, v in code.items()}, "salt": salt, "seed": a.seed,
                   "settings": {"sr": a.sr, "dur": a.dur, "lufs": a.lufs, "peak": a.peak},
                   "requests": [{k: r[k] for k in ("rid", "type", "text", "practice")} for r in rows],
                   "clips": log}, f, ensure_ascii=False, indent=1)

    n_test = sum(not q["practice"] for q in reqs)
    print(f"requests: {n_test} test + {len(reqs) - n_test} practice | clips: {len(log)} | systems: {code}")
    lim = [c for c in log if c["note"]]
    if lim:
        print(f"[warn] {len(lim)} clip(s) not at {a.lufs} LUFS:")
        for c in lim:
            print(f"   {c['system']:>14} {c['rid']}: {c['lufs_out']} LUFS ({c['note']})")
    if missing:
        print(f"[warn] {len(missing)} missing file(s), skipped:")
        for m in missing:
            print("   " + m)
    print(f"manifest -> {os.path.join(out, 'stimuli.json')}\nprivate key -> {a.key}  (do not commit)")


if __name__ == "__main__":
    main()

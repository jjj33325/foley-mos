#!/usr/bin/env python3
"""Loudness-normalize every clip so that no system sounds better just because it is louder.

    python tools/normalize_audio.py --in raw_audio --out audio

Reads   raw_audio/<SYSTEM>/<file>.wav   (same tree and names as audio/)
Writes  audio/<SYSTEM>/<file>.wav       same name, sample rate, channels and length; only the gain changes
        ITU-R BS.1770 integrated loudness -> --lufs (default -23 LUFS, EBU R128)
        sample peak never above --peak dBFS; if reaching -23 LUFS would exceed it, the clip is left quieter
        and reported, so you can decide (e.g. lower --lufs for every clip).
"""
import argparse, os, sys
import numpy as np
import soundfile as sf
import pyloudnorm as pyln


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--in", dest="src", required=True)
    ap.add_argument("--out", dest="dst", required=True)
    ap.add_argument("--lufs", type=float, default=-23.0)
    ap.add_argument("--peak", type=float, default=-1.0)
    a = ap.parse_args()
    if os.path.abspath(a.src) == os.path.abspath(a.dst):
        sys.exit("[error] --in and --out must differ (originals are never overwritten)")

    rows = []
    for root, _, files in os.walk(a.src):
        for f in sorted(files):
            if not f.lower().endswith(".wav"):
                continue
            src = os.path.join(root, f)
            dst = os.path.join(a.dst, os.path.relpath(src, a.src))
            x, sr = sf.read(src, always_2d=True, dtype="float64")
            info = sf.info(src)
            l0 = pyln.Meter(sr).integrated_loudness(x)
            if not np.isfinite(l0):
                rows.append((src, sr, x.shape[1], x.shape[0] / sr, l0, l0, "silent - copied unchanged")); y = x
            else:
                y = x * 10 ** ((a.lufs - l0) / 20)
                pk = 20 * np.log10(np.max(np.abs(y)) + 1e-12)
                note = ""
                if pk > a.peak:
                    y *= 10 ** ((a.peak - pk) / 20); note = f"peak-limited, {pk - a.peak:.1f} dB below target"
                rows.append((src, sr, x.shape[1], x.shape[0] / sr, l0, pyln.Meter(sr).integrated_loudness(y), note))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            sf.write(dst, y, sr, subtype=info.subtype if info.subtype in ("PCM_16", "PCM_24", "FLOAT") else "PCM_16")

    if not rows:
        sys.exit(f"[error] no .wav files under {a.src}")
    print(f"{'file':<46} {'sr':>6} {'ch':>2} {'sec':>6} {'LUFS in':>8} {'LUFS out':>8}  note")
    for src, sr, ch, sec, l0, l1, note in rows:
        print(f"{os.path.relpath(src, a.src):<46} {sr:>6} {ch:>2} {sec:>6.2f} {l0:>8.2f} {l1:>8.2f}  {note}")
    print(f"\n{len(rows)} files -> {a.dst}")


if __name__ == "__main__":
    main()

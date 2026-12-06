#!/usr/bin/env python3
"""Summarize MOS results.

    python tools/analyze_mos.py results/*.csv --target SB-CFM

Input: CSVs downloaded from the page or exported from the Google Sheet (same columns; a leading
'received_at' column from the Sheet is ignored).

Steps
  1. keep phase == test; deduplicate resubmissions (last row per session, rid, sid)
  2. drop incomplete sessions (fewer rated clips than items x systems)
  3. optional screening: --min-ref X drops listeners whose mean REL on --ref-system is below X
  4. Table 9: per Eval group x system x axis, mean ± 95 % CI (t-interval over ratings) + LaTeX rows
     (same rule as the Google Sheet "Table9" tab, so the two can be cross-checked)
  5. per system: N ratings, listeners, mean ± SD, 95 % CI by cluster bootstrap over listeners
  6. per composition type: mean
  7. target vs every other system: two-sided Wilcoxon signed-rank on ratings paired by (listener, request),
     Holm-corrected within each axis
"""
import argparse, sys
from decimal import Decimal, ROUND_HALF_UP
import numpy as np
import pandas as pd
from scipy.stats import wilcoxon, t as tdist

TABLE = [("Original", "Ground truth"), ("AudioLDM2", "AudioLDM 2"), ("MMAudio", "MMAudio"),
         ("MeanAudio", "MeanAudio, in-domain"), ("TangoFlux", "TangoFlux, in-domain"), ("SB-CFM", "SB-CFM (ours)")]


def holm(p):
    p = np.asarray(p, float); o = np.argsort(p); m = len(p); adj = np.empty(m); run = 0.0
    for k, i in enumerate(o):
        run = max(run, min(1.0, (m - k) * p[i])); adj[i] = run
    return adj


def boot_ci(df, axis, n=2000, seed=0):
    """95 % CI of the mean, resampling listeners (ratings of one listener stay together)."""
    rng = np.random.default_rng(seed)
    g = [v[axis].to_numpy(float) for _, v in df.groupby("session_id")]
    if len(g) < 2:
        return (np.nan, np.nan)
    sums = np.array([x.sum() for x in g]); cnts = np.array([len(x) for x in g])
    idx = rng.integers(0, len(g), size=(n, len(g)))
    means = sums[idx].sum(1) / cnts[idx].sum(1)
    return tuple(np.percentile(means, [2.5, 97.5]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv", nargs="+")
    ap.add_argument("--target", default="SB-CFM")
    ap.add_argument("--axes", default="OVL,REL")
    ap.add_argument("--ref-system", default="Original")
    ap.add_argument("--min-ref", type=float, default=None)
    ap.add_argument("--out", default="mos_summary.csv")
    a = ap.parse_args()
    axes = a.axes.split(",")

    df = pd.concat([pd.read_csv(f, encoding="utf-8-sig") for f in a.csv], ignore_index=True)
    df = df[df["phase"] == "test"].copy()
    df["system"] = df["sid"]                  # sid is the audio/ folder name (Original, SB-CFM, ...)
    order_col = "received_at" if "received_at" in df else "finished_at"
    df = df.sort_values(order_col).drop_duplicates(["session_id", "rid", "sid"], keep="last")
    df = df.dropna(subset=axes)

    cnt = df.groupby("session_id").size()
    n_expected = df.groupby("rid").sid.nunique().sum()   # items x systems seen in the data
    incomplete = cnt[cnt < n_expected].index
    df = df[~df.session_id.isin(incomplete)]
    print(f"sessions: {cnt.size} received, {len(incomplete)} incomplete dropped (expected {n_expected} rated clips each)")

    dup = df.groupby("participant").session_id.nunique()
    if (dup > 1).any():
        print(f"[warn] participant codes with >1 complete session (kept all, check manually): {list(dup[dup > 1].index)}")

    if a.min_ref is not None:
        ref = df[df.system == a.ref_system].groupby("session_id")["REL"].mean()
        bad = ref[ref < a.min_ref].index
        df = df[~df.session_id.isin(bad)]
        print(f"screening: {len(bad)} listener(s) with mean REL({a.ref_system}) < {a.min_ref} removed")
    L = df.session_id.nunique()
    print(f"listeners analysed: {L}\n")

    if "eval_group" in df:
        def cell(g, s, x):
            v = df[(df.eval_group == g) & (df.system == s)][x].to_numpy(float)
            if len(v) < 2:
                return None
            return v.mean(), tdist.ppf(0.975, len(v) - 1) * v.std(ddof=1) / np.sqrt(len(v)), len(v)
        # round half up (3.625 -> 3.63), the same as JavaScript toFixed in the Sheet's Table9 tab
        r2 = lambda v: str(Decimal(repr(float(v))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
        groups = ["Eval1", "Eval2"]
        print("## Table 9 (mean ± 95% CI, t-interval over ratings)")
        print(f"{'System':<22}" + "".join(f"{g + ' ' + x:>16}" for g in groups for x in axes))
        tex = []
        for s, name in TABLE:
            cs = [cell(g, s, x) for g in groups for x in axes]
            print(f"{name:<22}" + "".join(f"{(f'{r2(c[0])} ± {r2(c[1])}' if c else '–'):>16}" for c in cs))
            tex.append(name + " & " + " & ".join(f"{r2(c[0])} $\\pm$ {r2(c[1])}" if c else "--" for c in cs) + " \\\\")
        n = {g: int(df[df.eval_group == g].groupby("system").size().max()) for g in groups}
        print(f"N ratings per cell: {n}\n\nLaTeX rows:\n" + "\n".join(tex) + "\n")

    rows = []
    for s, g in df.groupby("system"):
        r = {"system": s, "N": len(g), "listeners": g.session_id.nunique()}
        for x in axes:
            lo, hi = boot_ci(g, x)
            r.update({f"{x}_mean": g[x].mean(), f"{x}_sd": g[x].std(ddof=1), f"{x}_ci_lo": lo, f"{x}_ci_hi": hi})
        rows.append(r)
    summ = pd.DataFrame(rows).sort_values(f"{axes[0]}_mean")
    print("## MOS (mean ± SD, [95% CI, listener bootstrap])")
    for _, r in summ.iterrows():
        cells = "  ".join(f"{x} {r[f'{x}_mean']:.2f} ± {r[f'{x}_sd']:.2f} [{r[f'{x}_ci_lo']:.2f}, {r[f'{x}_ci_hi']:.2f}]" for x in axes)
        print(f"{r.system:>16}  N={r.N:<4} {cells}")
    summ.to_csv(a.out, index=False)

    print("\n## By composition type (mean)")
    print(df.pivot_table(index="system", columns="comp_type", values=axes, aggfunc="mean").round(2).to_string())

    if a.target in set(df.system):
        print(f"\n## {a.target} vs others — Wilcoxon signed-rank, paired by (listener, request), Holm-corrected")
        for x in axes:
            w = df.pivot_table(index=["session_id", "rid"], columns="system", values=x)
            res = []
            for s in [c for c in w.columns if c != a.target]:
                p = w[[a.target, s]].dropna()
                d = p[a.target] - p[s]
                if (d != 0).sum() == 0:
                    res.append((s, len(p), 0.0, np.nan, np.nan)); continue
                st = wilcoxon(p[a.target], p[s], zero_method="wilcox", alternative="two-sided")
                res.append((s, len(p), d.mean(), st.statistic, st.pvalue))
            ph = holm([r[4] if np.isfinite(r[4]) else 1.0 for r in res])
            print(f"[{x}]")
            for (s, n, md, W, p), q in zip(res, ph):
                print(f"   vs {s:>16}: n={n:<4} mean diff {md:+.3f}  W={W}  p={p:.2e}  p_holm={q:.2e}")
    print(f"\nsummary table -> {a.out}")


if __name__ == "__main__":
    main()

"""Offline baseline check for the caution-score calibration study.

Reads ONLY committed files: metrics/output/raw.csv, metrics/corpus.json,
tests/parity/frozen_market_data.json. Does not run the engine. No network.
Reuses metrics.common.master_series / realized_forward verbatim so the forward
metric is computed by the exact same code that produced raw.csv.
"""
import csv, json, math, sys
from pathlib import Path
from collections import Counter, defaultdict

LENS_API = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(LENS_API))
from metrics.common import master_series, realized_forward, FORWARD_H  # noqa: E402
import numpy as np  # noqa: E402

BOOK = 100_000.0
m = master_series()
corpus = {p["id"]: p for p in json.loads((LENS_API / "metrics/corpus.json").read_text(encoding="utf-8"))["portfolios"]}
rows = list(csv.DictReader(open(LENS_API / "metrics/output/raw.csv", encoding="utf-8")))


def pearson(xs, ys):
    return float(np.corrcoef(np.array(xs, float), np.array(ys, float))[0, 1])


def shares_at(weights, T):
    out = {}
    for tk, w in weights.items():
        s = m.get(tk.upper())
        if not s or T < 1:
            continue
        price = s[T - 1]
        if price and price > 0:
            out[tk] = (w * BOOK) / price
    return out


def port_vol(shares, start, end):
    vals = [sum(sh * m[tk.upper()][d] for tk, sh in shares.items()) for d in range(start, end)]
    lr = np.diff(np.log(np.array(vals, float)))
    return float(np.std(lr) * math.sqrt(252) * 100)


def ticker_vol(closes):  # mirrors engine volatility._annualized_vol (clamp 0..150, min 30 pts)
    if len(closes) < 30:
        return 0.0
    v = float(np.std(np.diff(np.log(np.array(closes, float)))) * math.sqrt(252) * 100)
    return max(0.0, min(150.0, v)) if math.isfinite(v) else 0.0


caution, fwd_saved = [], []
b_trail40, b_trail_full, b_engine_wvol = [], [], []
max_fwd_err, nh_mismatch = 0.0, 0
for r in rows:
    p = corpus[int(r["portfolio_id"])]
    T = int(r["as_of"])
    sh = shares_at(p["weights"], T)
    if len(sh) != int(r["n_holdings"]):
        nh_mismatch += 1
    # sanity: recompute forward vol with the study's own function, compare to saved
    fwd = realized_forward(sh, m, T, FORWARD_H)["realized_vol"]
    max_fwd_err = max(max_fwd_err, abs(round(fwd, 4) - float(r["realized_vol"])))
    caution.append(int(r["caution_score"]))
    fwd_saved.append(float(r["realized_vol"]))
    # Baseline A: trailing realized vol of the same buy-and-hold book, same 40-day length, closes[T-40:T]
    b_trail40.append(port_vol(sh, T - FORWARD_H, T))
    # Baseline B: same, full available lookback closes[0:T] (what the '1y' slice serves the engine)
    b_trail_full.append(port_vol(sh, 0, T))
    # Baseline C: the engine's own volatility-analyzer portfolio value: value-weighted per-ticker
    # trailing vol over closes[:T] (weights at T, which equal corpus weights by construction)
    tot = sum(sh[t] * m[t.upper()][T - 1] for t in sh)
    b_engine_wvol.append(sum((sh[t] * m[t.upper()][T - 1] / tot) * ticker_vol(m[t.upper()][:T]) for t in sh))

n = len(rows)
res = {
    "n": n,
    "n_holdings_mismatches": nh_mismatch,
    "max_abs_err_recomputed_fwd_vol_vs_raw_csv": max_fwd_err,
    "pearson_caution_vs_fwd (recomputed from raw.csv)": pearson(caution, fwd_saved),
    "A_trailing40_vs_fwd": pearson(b_trail40, fwd_saved),
    "B_trailing_full_vs_fwd": pearson(b_trail_full, fwd_saved),
    "C_engine_weighted_vol_vs_fwd": pearson(b_engine_wvol, fwd_saved),
    "caution_vs_A": pearson(caution, b_trail40),
    "caution_vs_C": pearson(caution, b_engine_wvol),
}
per_date = {}
for T in (124, 164, 204):
    idx = [i for i, r in enumerate(rows) if int(r["as_of"]) == T]
    per_date[T] = {
        "n": len(idx),
        "caution": pearson([caution[i] for i in idx], [fwd_saved[i] for i in idx]),
        "A_trail40": pearson([b_trail40[i] for i in idx], [fwd_saved[i] for i in idx]),
        "C_engine_wvol": pearson([b_engine_wvol[i] for i in idx], [fwd_saved[i] for i in idx]),
    }
res["per_date"] = per_date

# Low-band composition (for the 11.6 question)
bands = defaultdict(list)
for r in rows:
    bands[r["band"]].append(r)
comp = {}
for b in ("1-20", "21-40", "41-60"):
    br = bands[b]
    vols = [float(r["realized_vol"]) for r in br]
    comp[b] = {
        "n": len(br),
        "archetypes": dict(Counter(r["archetype"] for r in br)),
        "as_of": dict(Counter(r["as_of"] for r in br)),
        "fwd_vol_min": min(vols), "fwd_vol_max": max(vols),
        "fwd_vol_mean": sum(vols) / len(vols),
        "fwd_vol_stdev": float(np.std(vols)),
    }
res["low_band_composition"] = comp
print(json.dumps(res, indent=2, default=str))

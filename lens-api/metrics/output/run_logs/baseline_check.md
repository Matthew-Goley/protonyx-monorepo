# Baseline check: caution score vs a trailing-volatility baseline

Run: 2026-11-21. Offline. Inputs are committed files only: `metrics/output/raw.csv`,
`metrics/corpus.json`, `tests/parity/frozen_market_data.json`. The engine was not
re-run. Script: `baseline_check.py` (in this folder), which reuses
`metrics.common.master_series` and `metrics.common.realized_forward` unchanged.

## 1. Does the caution score contain a backward-looking volatility term?

Yes. The volatility term is trailing realized volatility, and it feeds the score
through the analyzer severities.

`engine/lens/lens_output.py:303-322`, the score is the max of trade flow and a risk floor:

```python
    score_pct = (weighted_total / total_equity) * 100
    floor = _risk_floor(pool_results or {})
    return max(1, min(99, int(round(max(score_pct, floor)))))
```

`engine/lens/lens_output.py:254-266` and `279-282`: the floor reads the volatility severity per ticker and at portfolio level:

```python
        sevs = [_tsev(k, t) for k in ('volatility', 'concentration', 'performance', 'slope')]
        ...
        realized_pts = [P.get(_tsev(k, t), 0) for k in ('volatility', 'performance', 'slope')]
        ...
        single = max(
            P.get(_tsev('volatility', t), 0),
    ...
    for key in ('volatility', 'beta'):
        sev = (pool_results.get(key, {}) or {}).get('portfolio_result', {}).get('severity', 'none')
        if sev in ('high', 'critical'):
            port_pts = max(port_pts, P.get(sev, 0))
```

`engine/lens/analyzers/volatility.py:34-38` and `89-95`: the severity is annualized stdev of past daily log returns:

```python
    arr = np.array(clean, dtype=float)
    log_returns = np.diff(np.log(arr))
    ...
    vol = float(np.std(log_returns) * sqrt(252) * 100)
    ...
            hist = store.get_history(t, '1y', refresh) or []
            vol = _annualized_vol(hist, ticker=t)
    ...
        sev = _classify(vol, thresholds)
```

`metrics/common.py` `AsOfStore.get_history`: in the study, `'1y'` returns `closes[:T]`,
so the volatility analyzer sees the full trailing window up to T. Beta (`'1y'`) and
slope (`'6mo'` = `closes[T-124:T]`) are also backward-looking price terms. Volatility
CTAs (priority 2, "excessive volatility (sell)") also add to `score_pct`.

## 2. Can a baseline be computed from the saved files without the network?

`raw.csv` alone: **no.** Its columns are `portfolio_id, archetype, tier, as_of,
n_holdings, caution_score, band, realized_vol, realized_max_drawdown`. It has no
trailing-vol column and no weights or prices.

`raw.csv` + `corpus.json` + `frozen_market_data.json`: **yes.** `corpus.json`
carries each portfolio's weights. The frozen cache carries the 252-day close series
that `metrics/common.master_series()` uses. Shares are rebuilt the way
`run_calibration._positions_for` builds them (`w * 100000 / close[T-1]`).

Alignment check: recomputing forward realized vol with the study's own
`realized_forward()` reproduces every `raw.csv` `realized_vol` value exactly. Max
absolute error was 0.0, there were 0 `n_holdings` mismatches, and n = 750.

## 3. Result: Pearson correlation with the same forward realized vol (n = 750)

| Predictor | Pearson r vs forward 40-day realized vol |
|---|---|
| **Caution score** (from raw.csv; reproduces `summary.json` 0.7144) | **0.7144** |
| A. Trailing realized vol of the same buy-and-hold book, same 40-day length, `closes[T-40:T]` | **0.8092** |
| B. Trailing realized vol of the same book, full lookback `closes[0:T]` | 0.7967 |
| C. The engine's own volatility-analyzer portfolio value (value-weighted per-ticker trailing vol over `closes[:T]`, clamp 0-150) | 0.7964 |

Per as-of date (n = 250 each):

| T | Caution | A (trailing 40d) | C (engine weighted vol) |
|---|---|---|---|
| 124 | 0.7736 | 0.9158 | 0.8860 |
| 164 | 0.7672 | 0.9100 | 0.8678 |
| 204 | 0.7123 | 0.8656 | 0.7649 |

Caution vs A: 0.7652. Caution vs C: 0.7890.

On these 750 observations, every trailing-volatility baseline correlates with forward
realized vol more strongly than the caution score does, pooled and at every date.
This is a correlation comparison only. No significance test was run, and the
observations are not independent (each portfolio appears 3 times).

## 4. Why summary.csv shows ~11.6 for the two lowest bands

`summary.csv` row 1 is the header. Rows 2-6 are the five bands. Only rows 2 and 3 (the
two lowest bands) are ~11.6. Rows 4-6 are 17.56, 40.08 and 57.88.

```
1-20,98,11.608,11.5763,3.6596
21-40,45,11.5786,11.5974,4.9095
```

The two means are 11.608 and 11.5786, which differ by 0.03 and both round to 11.6. From raw.csv:

- **The same portfolios fill both bands.** 1-20 is 89/98 `diversified_sleepy` (plus
  9 `concentrated`). 21-40 is 45/45 `diversified_sleepy`. These books have ~8-21%
  forward vol whatever their score.
- **Within that archetype the score barely tracks forward vol.** Pearson(caution,
  forward vol) is 0.2207 over the 150 `diversified_sleepy` observations.
- **At a fixed date the two bands are nearly equal.** T=164: 13.049 vs 13.004.
  T=204: 10.481 vs 10.389.
- **The pooled equality is partly a date-mix coincidence.** 1-20 is mostly T=124
  (48/98, mean 11.51). 21-40 is almost all T=164 (21, mean 13.00) plus T=204 (23,
  mean 10.39), which averages back to ~11.6.

In short, low caution scores between 1 and 40 do not separate forward volatility in
this corpus. All the separation comes from bands 41+.

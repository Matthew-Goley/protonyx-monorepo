<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/assets/company/protonyx_full_white.png">
  <source media="(prefers-color-scheme: light)" srcset="frontend/assets/company/protonyx_full_black.png">
  <img alt="Protonyx" src="frontend/assets/company/protonyx_full_black.png" width="420">
</picture>

<br>
<br>

[protonyxdata.com](https://protonyxdata.com)

</div>

# Protonyx monorepo: Lens Arc

**Actionable Insight for Everyone.**

Lens Arc is a portfolio analytics product for retail investors. You enter your holdings, and an analytics engine turns them into a plain-language brief to empower investors to make their best investing decisions. This repo holds the whole system: the engine, the API, the web app, the billing backend, the marketing site, and the explainer video.

Status: actively in development.

## Highlights

- **A full system built by one developer.** Six deployable apps in Python and TypeScript, about 28.8k lines of live Python and TypeScript (including blank lines and comments), written in over 260 commits between April and November 2026.
- **A real analytics engine.** Eight analyzers with a dependency-ordered registry, an 11-priority trade-action engine, and a caution score, about 5,800 lines of Python in `lens-api/engine/`.
- **Tested against its own claims.** An invariant harness checks 18 rules over 63 test portfolios, with 0 hard violations in the latest run. The caution score was also tested against a simple baseline, and the baseline won (see the validation section below).
- **Production plumbing.** Cookie-based auth, a signature-verified Stripe webhook, database row locking for referral races, and rate limiting.

## How the engine works

`POST /analyze` takes a list of positions (ticker, shares, equity, price) and returns a brief, a caution score, a threat level, ranked actions, and the portfolio as it would look after those actions.

Each of the eight analyzers looks at one aspect of the portfolio:

| Analyzer | What it measures |
|---|---|
| Slope | Trend of each holding, as an annualized linear-regression slope |
| Volatility | Annualized volatility of each holding |
| Beta | Sensitivity to SPY, per holding and for the portfolio |
| Concentration | Single-stock, sector and winner-drift concentration |
| Earnings | How close the next earnings date is |
| Dividends | Estimated next ex-dividend date, from the median gap between recent payments |
| Performance | Unrealized profit and loss against cost basis |
| Index fund | Detects index funds, which suppresses concentration flags |

Volatility uses log returns, annualized over 252 trading days and expressed in percent:

```math
\sigma_{\mathrm{ann}} = 100 \cdot \sqrt{252} \cdot \mathrm{std}\!\left(\ln\frac{P_t}{P_{t-1}}\right)
```

The analyzers feed an 11-priority action engine that proposes sector-aware buys and trims within budget caps. The caution score is the larger of two numbers: one derived from the trade flow, and a risk floor built from each holding's volatility, performance and trend severity, weighted by exposure. A three-sentence brief is generated from templates.

Design details a reader may care about:

- Analyzers run in a declared phase order that encodes their dependencies, and one failing analyzer cannot take down the others.
- Market data is prefetched with one batched download per period and a thread pool, and during the prefetch all cache writes happen on a single thread.
- A Monte Carlo projection (geometric Brownian motion using the full covariance matrix) exists in `engine/monte_carlo.py`, but it is not wired into `/analyze` yet. The web app has its own five client-side projection methods.

## Does the caution score work?

I measured it. For 250 portfolios on 3 disjoint dates (750 observations), the score was computed using only data available at the time, and compared with the volatility realized afterwards.

![Forward volatility by caution band](lens-api/metrics/output/calibration.png)

| Caution band | Mean forward realized volatility (annualized %) |
|---|---|
| 1 to 20 | 11.6 |
| 21 to 40 | 11.6 |
| 41 to 60 | 17.6 |
| 61 to 80 | 40.1 |
| 81 to 99 | 57.9 |

The Pearson correlation between caution score and forward volatility is 0.7144, and with forward maximum drawdown it is 0.7354. Higher scores do go with more volatile outcomes.

**But a trivial baseline does better.** Trailing 40-day realized volatility of the same portfolio correlates 0.8092 with forward volatility, against 0.7144 for the caution score. The baseline also wins on each of the three dates separately (0.92, 0.91 and 0.87, against 0.77, 0.77 and 0.71). That makes sense, because the score's risk floor is built partly from trailing volatility, and it also folds in trade flow and trend. So the study works as a sanity check on the score and does not show that it forecasts volatility better than trailing volatility does. Details and code: [lens-api/metrics/output/run_logs/baseline_check.md](lens-api/metrics/output/run_logs/baseline_check.md).

Caveats on this study:

- The 750 observations are not independent (250 portfolios on 3 dates), and no significance test was run.
- 522 of the 750 observations fall in the 81 to 99 band, so the lower bands are thin.
- The lowest two bands look identical because both are almost entirely the same low-volatility portfolio type. Within that type the score tracks forward volatility only weakly (r = 0.22).
- The universe is 43 tickers with one year of price history.

### Walk-forward test of the actions

A second study applies Lens's recommended trims step by step and compares them with doing nothing and with random trims of the same size.

- On 97.2% of 250 simulated paths, the cumulative volatility avoided by the managed path (the running sum over its trims) ends above zero.
- Lens beats a random same-size trim on 61.7% of comparisons (150 of 243), a median edge of +0.5 volatility points.
- Random trims capture about 82% of the reduction the managed path achieves. Most of the effect comes from trimming at all, and only a modest part from which holdings Lens picks.

Write-up: [lens-api/metrics/README_walkforward.md](lens-api/metrics/README_walkforward.md). This study does not show that following Lens improves returns, and it was not designed to.

## Testing

Results of runs on 2026-11-21, with full logs in [lens-api/metrics/output/run_logs/](lens-api/metrics/output/run_logs/):

| Suite | What it checks | Latest result |
|---|---|---|
| pytest (2 files, 13 tests) | Tuning registry and an edge smoke test | 13 passed |
| Edge harness | 18 named invariants (12 hard, 6 soft) over 63 seeded portfolios | 0 hard violations, 1 soft finding (a known, parked case) |
| Parity harness | 150 runs (50 portfolios, 3 risk tiers) compared with a stored baseline, fully offline | **Fails:** 3009 mismatches |

About the parity failure: the stored baseline was captured on 2026-07-07, and two analyzers (dividends and earnings) read the current date, which the harness does not freeze. The mismatches are confined to those analyzers and the brief text, for example "days until" values. There are zero mismatches in caution score, action type, CTAs, net CTA delta and projected positions. The fix is to freeze the clock in the harness.

There is no continuous integration yet, and only `lens-api` has tests.

## Architecture

| App | Stack | What it does |
|---|---|---|
| `lens-api/` | Python, FastAPI, numpy, pandas, yfinance | Runs the engine on a portfolio sent over HTTP, plus ticker search, quotes and history |
| `lens-app/` | React 19, Vite, Tailwind v4, TanStack Query, Recharts | The live dashboard: widget grid, projection lab, position management |
| `backend/` | TypeScript, Fastify 5, Postgres | Accounts, cookie sessions, Stripe billing, per-user positions and settings, waitlist grants |
| `lens-ref-web/` | React 19, Vite, Tailwind v4 | Marketing site with login, account and referral pages |
| `referral-service/` | Python, FastAPI, asyncpg | Waitlist and referral API |
| `video/` | Remotion, TypeScript | Renders the 40-second explainer from real engine output |
| `app/`, `frontend/` | PyQt6, static HTML | Earlier versions of the product, kept for history and not part of the current system |

Engineering notes: passwords are hashed with bcrypt, sessions use an httpOnly cookie, the Stripe webhook verifies signatures, referral redemption uses row-level locking in Postgres, and the backend and the referral API are rate limited.

## Known limitations

- **The engine's API key is visible in the browser.** The web app calls `lens-api` directly, and the key is built into the frontend, so it is not a secret. The planned fix is a server-side proxy through the backend.
- No continuous integration, and the parity harness needs a frozen clock.
- Only `lens-api` has automated tests. `lens-app` does not use strict TypeScript.
- The Monte Carlo projection is not part of the `/analyze` response.
- The validation studies are small: 43 tickers, one year of history, and no significance tests.
- Nothing in this repo measures users, revenue or uptime, and none are claimed here.
- Outside the prefetch step, the shared market-data cache can be written by concurrent requests, so the single-thread guarantee only holds during prefetch.

## Repo map

Each app has its own `CLAUDE.md` with design notes. Deployment: `lens-api` and `referral-service` use a Procfile (Railway), and `lens-app` and `lens-ref-web` use `vercel.json` (Vercel).
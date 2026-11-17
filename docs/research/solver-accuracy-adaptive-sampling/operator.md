# Public work forecasts and selective action enumeration

Date: 2026-11-15. Research candidates only; current production remains v7 and broad accuracy remains partial.

The v7 dispatcher uses external sampling only if every active player's range has at most 64 combos. One larger range therefore sends all active updaters into supported single-path outcome sampling. The preceding finite failures include a two-hand root facing a 96-hand opponent. This stage tests a public, per-updater alternative on the same full declared action game.

[TexasSolver's pinned action/range traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) remains the heads-up structural reference for enumerating action values over ranges. These candidates use this project's multiplayer external/outcome estimators; they do not copy TexasSolver's two-player utilities or inherit a multiplayer/ICM convergence guarantee.

## Forecast

For a target updater p, count the largest possible external traversal over the public tree:

- Terminal node: 1 visit.
- Updater decision: 1 plus the sum of child costs, because all updater actions are traversed.
- Opponent decision: 1 plus the largest child cost, because one opponent action is sampled.

The forecast never reads an information key, utility, strategy probability or private card. It runs from GeneralSolver's public representative state, whose legal actions depend on public chips/history. Recorded legal off-menu root actions remain included. Positive opponent proposals make all these public branches possible even after a zero-policy action.

Counts saturate at the visit limit plus one; saturation certifies only that the limit is exceeded. The public construction stops after 12,000 nodes, depth 256, or the shared decision deadline. An incomplete forecast authorizes no new enumeration. The solver continues with supported outcome sampling over the unchanged action game. A forecast limit does not remove a legal wager.

This is a visit-count bound, not a wall-time guarantee. Terminal ICM cost, private sampling, row allocation and cache effects still matter. Constructor/forecast time is included in cold comparisons.

## Two experimental rules

`adaptive.ts` enumerates an updater with at most 64 combos when its proved external visit cost fits 4,096. This adds enumeration for narrow players in mixed-support games. It preserves the existing all-narrow, all-wide, full-action and heads-up paths.

The first timed experiment shows that this rule spends too much work on the other narrow players while the widest player remains the worst responder. `selective.ts` instead considers 65–256-combo updaters, requiring:

`support count * proved worst-case visits <= 8192`,

as well as the 4,096 per-update visit bound. Existing all-narrow behavior remains. All-wide ordinary ranges above 256 skip forecasting, and unknown/excessive forecasts use outcome sampling. The product is a public compute heuristic, not a guaranteed range sweep, coverage result or accuracy threshold. These constants are explicitly experimental and require independent acceptance after exposed development.

Both candidates retain v7 chance sampling, balanced updater scheduling, exact strategy observations, signed linear regret updates and positive proposals. No learned values, strategy abstraction or action cap is added. Current source remains unchanged in `src/`; these are isolated copies with their own engine identifiers.

## Correctness controls

The forecast's cost on a four-decision, three-action public control tree is 19, 11 and 9 visits for its three updaters, versus 121 full public nodes. Exhaustive actual external proposal paths attain exactly those maxima. Uneven trees with early terminal branches separately verify the maximum rule when actual path lengths vary. Public-only wrappers throw if observations or payoffs are accessed.

Complete proposal enumeration for mixed updater methods matches full-CFR regret and own-average means within 7.106e-15, including zero-policy opponent prefixes, chance importance .37 and iteration weight 7. Unknown/depth/deadline and saturated-cost controls retain supported outcome fallback. Fixed-work profile controls compare unchanged paths bitwise with live v7; affected paths validate declared support, work bounds and method-update counters.

The selective controls additionally verify that a 256-combo updater whose support-times-work exceeds 8,192 is blocked, even when its individual traversal fits 4,096 visits. Broad all-wide and mixed preflop/flop positions remain unchanged when no eligible moderate support exists. Isolated TypeScript checks pass. The preserved earlier typecheck failure came from an assertion narrowing a test's numeric-key record; its type annotation was corrected before timed comparisons.

These controls establish dispatch/work/estimator mechanics. Frozen-profile means and estimator variation do not prove learning convergence or original-game Nash quality in multiplayer. All original-game gain gates, failures and broad coverage requirements remain necessary.

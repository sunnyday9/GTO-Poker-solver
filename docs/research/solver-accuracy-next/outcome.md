# Shared solver accuracy continuation — 2026-11-14

Status: this convergence/performance/verification stage is complete; broad strategy accuracy remains partial. Three new multiplayer numerical failures and two actual-practice untrained selected rows remain explicitly retained.

The five-second queen-high flop failure was a computation limit in the measured finite game. More completed passes reduce its independent best-response gain, and an operator-preserving optimization nearly doubles completed passes in five seconds. This does not resolve broad preflop or multiplayer strategy quality. Three new multiplayer controls fail their declared numerical gates; all ordinary-practice strata remain experimental and ungraded.

## What changed

`src/solver/range-profile.ts` now uses exact 52-bit numeric card-set keys for order-independent layout/all-in equity caches, reuses a next-reach buffer across synchronous sibling traversals, and skips regret normalization when a table has no newly committed visit. Decision observations still retain public board order and full betting history. Regret/average arithmetic, private information boundaries, action sizes, legal re-raises, and atomic pass commits are unchanged.

The general solver accepts up to 600,000 milliseconds for explicitly requested offline work, enabling the 300-second study. Its default remains 5,000 milliseconds; practice retains its separate 30,000-millisecond ceiling. The information-set cap stays 250,000 throughout every paired comparison. No larger cap was needed: the exposed flops use 154,700 and 167,960 logical information sets, with complete declared coverage and no cap stop.

The practice scope has a new source digest and candidate identity, `experimental-range-dcfr-v3-optimized1`, in `docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v3.json`. The DCFR engine/method revision remains unchanged because the measured optimization preserves its committed operator. The previous scope and supplied-record restoration are retained. All 64 ordinary-practice cells still prohibit grading and automatic numerical comparison.

Test discovery now explicitly selects maintained suites under `tests/`, preserving archived test copies under `output/` without trying to execute them as live project suites.

## Convergence before solver optimization

All 194 receipt-bound source files matched the prior delivery before measurement. The pilot was frozen as `output/solver-accuracy-next/pilot-v1`, SHA256 `ff50b9c643f29bb27c7bfdce3ed390120582aebf1c6150e61cdb4640c569c51b`. It uses the exact old compiled positions and independent evaluator, not reconstructed approximate games. All 12 slots completed and were evaluated.

Worst-player unilateral gains, as percent of starting pot:

| Exposed game | 5 seconds, two timing repeats | 15 seconds, two timing repeats | 60 seconds, two timing repeats | 300 seconds, one repeat |
| --- | --- | --- | --- | --- |
| Queen-dry asymmetric flop | 1.102766%, 1.102766% | 0.026086%, 0.026555% | 0.000292%, 0.000384% | 0.000002921% |
| Nine-draw asymmetric flop | 0.636484%, 0.636484% | 0.014553%, 0.014553% | 0.000326%, 0.000293% | 0.000002446% |

The queen-high flop completed 23 passes in each five-second pilot, 72–73 at 15 seconds, 296–325 at 60 seconds, and 1,509 at 300 seconds. The draw-heavy control completed 23, 78, 276–286, and 1,415 respectively. Full-chance traversal is deterministic at equal completed passes: seed labels here are timing repeats, not independent stochastic trajectories or statistical confidence intervals. The 300-second snapshot differs from the initial engine only in its accepted offline budget ceiling; the represented operator and selected full-chance method are identical.

The CPU profile of 64 fixed passes placed approximately 47% of sampled self time in traversal, 24% in terminal evaluation, and 9% in card-layout lookup. That motivated the bounded allocation/key/normalization changes. It did not justify changing chance distributions, utilities or poker rules.

![Convergence curves](../../../output/solver-accuracy-next/convergence-curves-v1.png)

CSV and editable SVG: `output/solver-accuracy-next/convergence-rows-v1.csv`, `convergence-curves-v1.svg`. Raw rows retain setup/training/evaluation times, CPU usage, memory observations, stopping phase, traversal, information sets, coverage and both gains. Persistent numeric/card-cache accounting is separate from total process RSS. The recorded maximum RSS is process-lifetime maximum, not a fresh per-slot heap ceiling. Short test/build/helper activity overlapped parts of the long extension and some measurements; solver studies themselves were serialized, and equal-pass comparisons separate work count from elapsed-time variation.

## Fixed-pass equivalence and five-second improvement

Four table-state controls compare every committed regret/average scalar with the immutable pre-optimization source, covering full-chance flop/turn/river and sampled preflop public actions. They agree bit for bit. Evidence: `equivalence-before.json` and `equivalence-after-v1.json`.

The larger saved profiles also agree exactly at matched passes: queen-high 23 and 72 passes, draw-heavy 23 and 78 passes. All four gzip profile hashes and independent evaluations match the earlier pilot exactly. They contain 154,700 or 167,960 policy rows each. The deliberately retained optimized 23-pass queen-high calibration still fails at 1.102766%; this demonstrates that additional computation, rather than changed payoffs or hidden rule restrictions, explains the improvement.

At the unchanged five-second budget, the optimized queen-high game completed 44 passes in both repeats, reducing worst-player gain to 0.123579% of pot. The draw-heavy game completed 42–43 passes, with 0.105827% and 0.103074% gain. All eight optimized 5/15-second development slots pass; the separate four fixed-pass controls include the expected failing calibration. These are exposed development observations, not the new acceptance set.

## New frozen postflop acceptance

Twelve authored games cross dry ace-high, connected, paired and monotone boards with flop/turn/river, weighted ranges and two pinned seeds. Inputs, solver source, independent evaluator, gates and seeds were frozen before candidate outcomes. The declared wager game remains the small matched finite tree, with stacks `[3,3]`, pot 4 and one chip behind. These are new boards/ranges but restricted short-stack games, not realistic full-stack postflop coverage by themselves.

Candidate protocol: `acceptance-v1/manifest.json`, SHA256 `494e735495b9068511cdad9b48eeb83806ae0d02567a18bea5dd5eee1c5f3a2d`. The immutable prior engine was subsequently run on the identical games, evaluator and 250,000 cap; no solver changes followed acceptance outcomes.

| New finite-game group | Prior engine | Optimized engine |
| --- | ---: | ---: |
| Flop, four games × two repeats | 6/8 | 8/8 |
| Turn, four games × two repeats | 8/8 | 8/8 |
| River, four games × two repeats | 8/8 | 8/8 |
| Total | 22/24 | 24/24 |

The gate requires each player's gain to be at most 1% of starting pot. Both prior-engine failures are the monotone flop, at 1.569037% and 1.371698%. The candidate's worst repeat is **0.987489%**, leaving only **0.012511 percentage points** below the gate; its other repeat is 0.863124%. A passing finite sample with that margin is not a robust guarantee for neighboring games or different timing conditions.

Two failures become passes, no pass becomes a failure, and 22 pairs both pass. Numerical improvement is not uniform: the connected flop's two repeats worsen from 0.043071% to 0.188807% and 0.056310%; one monotone river repeat increases by 0.0000108 percentage points. All three regressions remain in the paired results, including the non-monotonic convergence behavior they demonstrate.

## Broader river and preflop strata

`broader-inputs-v1` freezes 46 authored positions: 16 independently evaluated river games and 30 deeper preflop executions. `broader-v2` binds source/reference hashes before any outcomes. The unused `broader-v1` snapshot is preserved; before execution its factorial ICM reference was replaced with the project's existing independent subset-DP evaluator to avoid redundant finishing-order enumeration. No fixture or gate was changed.

The new river evaluator imports no production poker/ranking/ICM implementation. It independently compiles public betting, enumerates compatible private worlds, settles integer main/side pots and refunds, and chooses best responses after summing hidden-opponent reach within each responder information set. Maintained controls compare it with the previous independent heads-up evaluator, literal three-way side pots, production public-accounting replay, and heads-up prize-unit scaling. These checks concern reference correctness, not production accuracy.

Ten heads-up river controls cover 5/10/20/40/100 BB, both button orientations, unequal stacks, antes and weighted explicit combos. The 5/10 BB games retain complete betting/re-raise trees. At 20/40/100 BB the opponent is already all-in, making independent evaluation bounded; those are response controls, not deep-stack opening games. All ten pass the chip-pot gate.

Six narrow river controls cover 3/6/9 players in chip EV and ICM. Their ranges each contain one declared combo, so these are especially restricted public-range controls; they must not be represented as broad hidden-range multiplayer evidence. Three pass and **three fail**:

| Failed game | Worst unilateral gain | Declared scale/gate |
| --- | ---: | --- |
| Six-player chip EV | 0.223346 chips | 1% of 12-chip root pot = 0.12 chips |
| Six-player ICM | 7.104974 prize units | 1% of 450 total payout units = 4.5 units |
| Nine-player chip EV | 0.273177 chips | 1% of 18-chip root pot = 0.18 chips |

The other three-player chip/ICM and nine-player ICM controls pass their predeclared gates. The ICM scale is explicitly total payout units, not chip pot; this project target is not an established standard and is not directly comparable with the heads-up chip-pot gate. Passing a loose prize-pool-scaled control does not establish multiplayer equilibrium accuracy. No heads-up CFR theorem is inherited automatically by these multiplayer or ICM agents.

All **30/30** preflop executions complete 128 updates: 2/6/9 players × 5/10/20/40/100 BB × chip EV/ICM. They include limps, opens, 3-bets/4-bets, antes, unequal stacks and broad declared ranges. **Every one remains ungraded.** No scalable independent opening/3-bet/full-preflop reference was produced by those executions.

## Actual compiled practice worker

The unchanged five-second compiled shared worker passes **54/54** exact conditional preflop response controls at 5/10/20/40/100 BB, both button orientations, antes 0/1/3, unequal stacks and chip/prize objectives. The four small ante-3 AQ controls additionally repeat under a second seed. These 54 positions reuse **two** previous exhaustive equity experiments (AQ versus KK and KK versus JJ), each enumerating 1,712,304 boards. They are not 54 independent equity experiments, and the opponent has already committed all-in. They do not validate opening, 3-bet or complete preflop equilibrium.

Every request explicitly sends 5,000 milliseconds through the real production worker; all 54 finish at the unchanged 100,000-update ceiling before the time limit. Maximum loss against the independently best response is 0.000042998 chips in chip controls and 0.000008228 prize units in prize controls. Independent literal fold/call EV recomputation agrees within 1.42e-14. Action EVs and gates remain in their stated units; no prize EV is divided by chip pot. Evidence: `practice-preflop-v1/artifacts/{frozen-inputs,report}.json` and all 54 retained rows.

Fresh-profile headless UI/compiled-worker QA passes **17/17** with no page errors, including five-second default, cancellation, supplied-record restore and English/Chinese layouts. Eight additional authored complete hands pass legal replay, public Bayesian range updates, per-action shared-worker computation, chip conservation and restore checks. They contain **58** real worker decisions: five hands whose AI actions are preflop, and three authored-prefix hands entering flop/turn/river. They include six/nine seated players, chip EV/ICM, a legal off-menu wager, re-raises, side pots and unmatched refunds. The turn-entry ICM hand continues with actual worker queries onto the river. Current compiled worker hashes match across all checks and the final dist.

Two of the 58 selected own-hand rows are **uniform-untrained**: a nine-player preflop ICM decision and the nine-player river-entry decision. The other selected rows being trained averages does not certify their quality. Five-second record timings reach 5,025 milliseconds; these remain soft latency bounds, excluding worker startup/transport. These are integration/operational observations, **not full-hand exploitability or repeatedly resolved Nash certificates**. All eight hand quality grades remain null. Evidence: `practice-hands-v1`, `practice-streets-v1` and `audit-v2.json`.

## Engineering and preserved failures

`npm run check` retry `check-v2` passes **65 files / 439 tests**, TypeScript and production build, exit 0. The existing academy chunk advisory remains. The first full check passed the same 439 tests and TypeScript, then exited `0xC0000005` during native bundling without a diagnostic. An isolated C: output build and an unchanged full-check retry both succeed. Its root cause is unconfirmed; `check-v1` and all raw logs/receipts remain preserved.

An earlier targeted invocation also selected an archived supplemental test outside the maintained tree and failed to resolve its relative import, while the ten live targeted tests passed. Explicit maintained-suite discovery fixes that harness/configuration issue without editing the archive. All later targeted and full maintained checks pass.

No owner histories, strategy jobs/caches or browser profiles were used as solver/validation input. All subprocesses are hidden; browser checks use fresh headless profiles, block service APIs/external requests and mute audio. Prior tutorials, bilingual support, saved data, protocols, failures and source snapshots are retained. Git was not initialized.

## Reproduction and boundaries

Frozen studies are run with `python scripts/solver-accuracy-next/run.py PROTOCOL NEW_DESTINATION`; use the additional `broader` argument for broader protocols. Destination directories must be new. The wrapper creates isolated C: handles, uses a hidden child, records a one-hour timeout / 2 GiB Node old-space limit, and verifies copied artifacts by hash. These limits differ explicitly from the preceding effort's 1.5 GiB / 1,800-second wrapper.

Run maintained checks with `npm run check`. Read-only matched-pass comparison: `node --import tsx scripts/solver-accuracy-next/equivalence.ts NEW_JSON`. `audit-v1.json` checks the first 5,575,688 saved candidate/development policy rows. The final `audit-v2.json` covers **6,956,796** rows after adding paired acceptance baselines, probability normalization (maximum sum error 2.22e-16), frozen identities, grade accounting, four exact profile matches, literal preflop EVs, actual worker hashes/defaults and all eight whole-hand observations. `case-results-v1.csv` retains every measured/execution slot with its study and gate units. The final delivery receipt binds current source, frozen source/reference snapshots, results, reports, patches, scripts and retained failures by SHA256.

All prior protocols/results remain unchanged. Of the previous receipt's 242 artifact paths, 241 retain their exact bytes; the remaining path is the maintained `tests/training-support.test.ts`, intentionally updated to the new scope filename. Its original bytes are preserved with the exact old hash under `output/texas-repair/final-audit/supplemental/tests/training-support.test.ts`. The three modified production source files are separately compared with the initial frozen source in `implementation.patch`; new test-discovery configuration is included there as a separate addition. No archive was edited to make a new check pass.

Unsupported conclusions include unrestricted no-limit GTO, general deep-stack preflop equilibrium, broad hidden-range multiway/ICM accuracy, and a Nash certificate for repeatedly resolved complete practice hands. The improvement demonstrated here is faster computation of the same bounded operator, with better but non-uniform finite-budget results and three retained multiplayer failures.

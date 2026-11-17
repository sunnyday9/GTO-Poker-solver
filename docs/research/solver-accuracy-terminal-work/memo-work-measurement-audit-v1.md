# Memo fixed-work measurement audit v1

2026-11-17. Independent metadata/arithmetic review after all V2 timing jobs completed. No solver, training, tree, benchmark or replay was run for this audit. Only this new note was written. The [timing source audit](memo-work-source-audit-v1.md) and [memo source/controls audits](memo-controls-audit-v2.md) retain their separate scope.

## Complete executed denominator and identities

V2 protocol SHA-256 `058793b6c0f204efa4beb1ae74141244da3f22f65573e1a4b40cbb251f2608c8` binds853 sources,14 cases and56 jobs. Independently verified all853 current/snapshot source hashes and input hashes, every seven-group outer receipt/report, all56 child receipts/reports and224 individual mode files. All seven groups and56 children terminated exit0; no missing, pending, timeout, failed or unmeasured job was removed. The analysis declares56 planned,56 terminal and56 measured, with no pending groups.

Every raw aggregate report agrees with its bound job/case/seed/order/protocol. Every individual mode file exactly matches the corresponding raw aggregate record, and every retained analysis record agrees with the raw fields and original report digest. All224 modes completed1024 episodes in1024 calls. Within each job all four modes have exactly equal numeric/trainer/world/action-RNG/attempt/updater/phase fingerprints, root rows, continuation counters, call/episode counts and traversal. All224 solver phases are `running`; `target-complete` is the runner's successful fixed-work status, not a claim that the solver converged or stopped on its wall budget.

The source-defined fingerprint deliberately excludes elapsed time and derived caches. This establishes retained sampled-operator identity at matched work in these runs. It is neither a fresh quality evaluation nor independent replay of a changed strategy. The V1 cyclic-order protocol `071d772dfe3f539e778b62c622794b1d33f58a081521bf641bface373ca84fb8` retains56 superseded planned/unstarted jobs with zero outcomes; these are distinct from the56 executed V2 jobs.

## Timing and capacity arithmetic

For every mode, setup, training, elapsed-before-capture and last-commit timestamps are finite/nonnegative; last commit lies between setup completion and elapsed-before-capture. Setup plus training does not exceed that total, apart from the checked floating tolerance. The largest observed remainder is0.065ms. The total is sampled before fingerprint/root/export, under the [reviewed source clock](../../../scripts/solver-accuracy-terminal-work/memo-work.ts). This is setup-plus-training elapsed, not process startup, complete application latency or capture/serialization time.

Independently recomputed all168 candidate/baseline elapsed ratios and42 case/mode medians from raw reports. Every analysis ratio and median matches exactly; all42 medians use four measured jobs. All entry, combined terminal/public-helper key-payload and shared value-cell caps hold. Timing-run terminal and ICM capacity-miss counters are zero; disabled paths intentionally bypass their corresponding cache and do not imply unlimited admission. These are logical payload/storage controls, not total heap bounds.

The four recorded V2 orders preserve each treatment once per position and each of12 directed immediate-adjacent pairs once across the four-order case block. The alternating seeds195701/196798 mean this balance is pooled, not separate within each seed. Capture/write work between modes, longer carryover, JIT/GC and system load remain. Ratios and four-value medians are descriptive within-process comparisons, not independent replication or confidence intervals.

## Results retained, including regressions

The current [outcome table](work-outcome-v1.md) agrees with all42 medians rounded to four decimals. Combined memo versus baseline has these measured patterns:

| Exposed dispatch group | Cases | Median total-time ratios |
| --- | --- | --- |
| Three/four-player full action | 0,1,8–13 | 0.585479–0.809647; approximately19.0%–41.5% less measured time |
| Six-player adaptive action sampling | 2–7 | 1.241793,1.191787,1.259471,1.054841,1.178596,0.960727 |

Thus five of six adaptive cases are slower with combined V2 (approximately5.5%–25.9% more measured time), while one is approximately3.9% lower. These regressions rule out treating the results as support for global V2 adoption. The observed full-action reductions justify further isolated research, not broad extrapolation. Case groups also differ in game structure, tree size and work per episode; this is not a controlled causal effect of player count.

On chip objectives, the mode named `ICM-only` has no ICM stack-value cache work by construction. Its ratios reflect the owned wrapper/setup path and timing variation, not an ICM computation saved on chip utility. High rank/terminal repetition in the preceding instrumented profiler likewise does not isolate the cause or predict the amount of the measured change.

## Evidence pins and limits

| Artifact | SHA-256 |
| --- | --- |
| `memo-work-analysis-command-v2/artifacts/report.json` | `2e1d832cd48fb176b674fbe5a10a87c2d44fb9113dd4122a328507fe85fcafaa` |
| `memo-work-analysis-command-v2/receipt.json` | `aebea89f66635a3a0658d753801556c926eee094edb06ef66fd79747d71c6512` |
| `docs/research/solver-accuracy-terminal-work/work-outcome-v1.md` | `fe243998503828af5ac8fea11ca506523589d54bb71e3ccbd575d4207a78db35` |

Result paths are under `output/solver-accuracy-terminal-work`. The analysis retains every original job report digest and all modes' clocks, fingerprints, counters and cache statistics; raw reports retain full root rows and continuation counts checked here. The successful source/control history and prior failures remain immutable. No concrete metadata, cap or median-arithmetic defect was found.

These fixed-work measurements add zero BR/gain or fresh quality cases. No cache representation successor is evaluated by this note. Production v9 and the five-second default remain unchanged, all64 ordinary-practice categories remain ungraded, no global candidate is adopted and the broad solver-accuracy objective remains incomplete. Actual cold-budget quality, fresh frozen acceptance and repeated practice re-solving remain separate obligations even if a later cache is faster.

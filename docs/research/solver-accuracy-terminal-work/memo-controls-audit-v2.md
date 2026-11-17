# Owned terminal memo: expanded controls audit v2

2026-11-17. Independent read-only source/metadata review; no solver, training, benchmark or replay was run here. The [V1 memo source audit](memo-source-audit-v1.md) remains unchanged at SHA-256 `d14a31e7b876c9aec67109efef37c206c944ae4370dfb4ff4e40aef2adac5ff0`. This new note resolves its pending corrected compile/control status, without replacing old failed results or widening its payoff-purity/resource conclusions.

## Verified expanded controls

`memo-controls-v3` terminated exit0 and contains exactly84 candidate records: every exposed case0–13, each with six capacities/modes and128 completed private-deal training episodes. Independently checked the14×6 denominator, identical per-case retained fingerprints, current source hashes, terminal/ICM admission caps, shared value-cell caps and combined terminal/public-helper key-payload caps. The six modes include both caches disabled, one-entry caps, no key/value admission, terminal-only, ICM-only and default combined caching.

[`check-memo-v3.ts`](../../../scripts/solver-accuracy-terminal-work/check-memo-v3.ts) executes the same full numeric trainer/world/action-RNG/updater-clock/root comparison against an uncached baseline as the earlier suite, now over all14 cases. It also retains the unknown stateful callback identity/call-count control, returned-vector mutation rejection, native snapshot mutation rejection, separately changed public snapshot, different winning runout, settlement instrumentation passthrough and invalid capacity checks. Baseline/candidate root equality is asserted during this source-bound execution; candidate roots are not independently serialized in the final record, which retains fingerprints and statistics. This is successful mechanical assertion evidence, not a later independent root-policy replay.

`memo-scope-controls-v1` terminated exit0 with all64 unique synthetic tuples: players2–9 × preflop/flop/turn/river × chip/ICM. Independently matched every `cell-N.json` to its aggregate row and checked the complete Cartesian denominator. Each cell has a baseline and two variants (both caches disabled and combined defaults); all actually executed16 calls, reported `stopped=false` and phase `running`.

[`check-memo-scope.ts`](../../../scripts/solver-accuracy-terminal-work/check-memo-scope.ts) compares roots and selected diagnostics, plus the complete declared private-deal fingerprint where available. The8 heads-up cells selected the vector path and deliberately record null fingerprints; their unchanged-dispatch evidence covers roots and selected diagnostics, **not full vector numeric/RNG equality**. The other56 cells have private-deal fingerprints. The source asserts variant observations equal baseline; the report serializes baseline observations and variant cache statistics, rather than separate variant roots/diagnostics. No stop or missing cell was discarded in these recorded results.

These64 singleton-range mechanical cells are distinct from the64 ordinary-practice strategy-quality categories. They do not grade any such category, establish all-combo hidden-world coverage or validate strategy convergence. The14 exposed cases likewise remain exposed diagnostics.

## Compile status and immutable history

`memo-typecheck-v3` and `memo-typecheck-v4` both record exit0. Their commands target the focused `tsconfig-memo.json` and `tsconfig-memo-scope.json`, respectively. The corrected V3 check gives the unknown callback its declared `TerminalValuation` type instead of the incompatible readonly fixture assumption. The actual memo implementation remains byte-identical to the reviewed V2 source. Old check files, initial runtime failure and expanded typecheck failure remain preserved; this is a corrected target/control packet, not a successful rerun of unchanged failing files.

| Current source/artifact | SHA-256 |
| --- | --- |
| `terminal-memo-v2.ts` | `92d462537d99a186786cbefbf98b0ba28959ebbe2155257ef897f76d9db2317c` |
| `check-memo-v3.ts` | `6abda43627865c412163f522d3320c94e8411768ca74d1f11c857cecae90b2d6` |
| `check-memo-scope.ts` | `c668f289bcd6b18d4bb8bd4205816504ccdb5dcec021a1d5ff97aa26cf7c8f06` |
| `tsconfig-memo.json` | `696e99e8a7df3e05e1cb58e63f3093f242b6fda22c690e03e0ca753e6dd3e521` |
| `tsconfig-memo-scope.json` | `f48bec45bac17659a83c54419fe4826ae13bf9f64b7ad295eb7a8f13634c72dd` |
| `memo-controls-v3/artifacts/report.json` | `7f48629633ce34709ad44848380faf8f41d71acbe1c57c96d9428137e663901e` |
| `memo-scope-controls-v1/artifacts/report.json` | `4e47cfb309c93abab5025e28d708533f7a23c36af0095f1cbe0c1105d1feb606` |
| `memo-typecheck-v3/receipt.json` | `e63d974e7f33e4c970bc4f3e922555bf80fc627b3784da35bf34c083468c5583` |
| `memo-typecheck-v4/receipt.json` | `4768dedac504edbcc61f28c0bf52d0cc46954b6b5afd8c2d7b6f88e91c394bc2` |

Source filenames above are under `scripts/solver-accuracy-terminal-work`; result paths are under `output/solver-accuracy-terminal-work`. Runtime receipt hashes are `dcbefa73af7f06804f33f6d6d49e99209d9ec67cc4537ad7706091b6f63e07f5` (V3) and `e4a79cd570fc4faee81f1bdb04dc5e31aa758174214e8b051ed70a38c0f132d5` (scope).

## What remains unmeasured

No new semantic blocker was found within the owned native chip/general-ICM contract. The [source audit](memo-source-audit-v1.md) still governs full physical-world identity, immutable context/results, unknown callback passthrough, method instrumentation and capacity limits. Terminal key-payload accounting is not an all-heap bound; factory preparation and temporary serialization need an outer clock/process cap.

The announced56-job fixed-work timing experiment (14 cases ×4 orders, four modes per job,1024 successful episodes) is **pending**, not verified by these controls. Its acceptance must require matching declared training fingerprints for all compared methods and retain incomplete/resource outcomes. Balanced orders can reduce ordinal imbalance but cannot remove JIT/load variation or establish a speedup before measurements. Adaptive sampled cases may lose time to key construction despite genuine reuse; no favorable cache effect is assumed. Fixed-work timings would still not be a cold five-second quality result or evidence of reduced all-player unilateral gains.

Production remains unchanged; zero quality cases have been added, all64 ordinary-practice categories remain ungraded, no candidate is promoted and the broad accuracy goal remains incomplete.

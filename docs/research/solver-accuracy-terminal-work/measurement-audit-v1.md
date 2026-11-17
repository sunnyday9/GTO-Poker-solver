# Terminal-work measurement audit v1

2026-11-17. Independent metadata/arithmetic review of the completed observational stage. No solver, training, tree, replay or benchmark execution was performed for this audit. This follows the [source audit](source-audit-v1.md); no existing source or result was changed.

## Complete paired denominator

The protocol SHA-256 is `10d6216eca7067af6e6f03fd0f44a88db972259423f7ea9b16e0ddc59ef11f4d`. Independently checked all 833 live and snapshot source hashes, input hashes, all 14 raw case reports and process receipts, and their analyzer report digests. Freeze, profiling and analysis outer receipts record exit0. Cases0–13 occur exactly once; all14 children terminated exit0, produced passed reports and qualify as measured pairs. No missing report, failed process or truncated case was removed.

Every control/instrumented pair completed exactly1024 episodes in1024 `step()` calls and reached `target-complete`. Paired root-policy rows, continuation counters, traversal, episode/call counts and fingerprints match exactly. [`solverFingerprint`](../../../scripts/solver-accuracy-dense-worlds/observe.ts#L9) hashes the numeric trainer checkpoint, action/world RNG state, updater counters, attempts and phase; elapsed time and derived public caches are deliberately excluded. Thus attempts are equality-bound by the source-defined digest, rather than independently exposed as an absolute numeric field in these reports. The report-generation source also checks that policy/diagnostic observation leaves this fingerprint unchanged.

These controls establish retained fixed-work equivalence for the recorded pairs, under the fingerprint's declared fields. They do not certify a changed cache implementation or a strategy-quality improvement.

## Repetition arithmetic

Independently verified, for terminal, stack and rank observations, `queries = retained distinct signatures + signature hits + cap-miss queries`; all counts are finite/nonnegative and retained sets stay within100000. All three cap-miss counts are zero in every case. Settlement instance hits are zero throughout. The analyzer's conditional repeated-fresh formulas agree with every raw report:

- Fresh rank computations: `rankCalls − rankInstanceHits`.
- Repeated fresh rank computations: `rankSignatureHits − rankInstanceHits`, only with zero rank cap misses.
- Repeated fresh settlements: `terminalSignatureHits − settleInstanceHits`, only with zero terminal cap misses.

The last two values would be null after their corresponding signature-cap misses. They subtract reuse already handled by the existing instance memo. They count repeat occurrences after the first semantic occurrence; they are not distinct-key counts or measured cache savings.

| Case group | Traversal | Repeated fresh settlements / fresh settlements |
| --- | --- | --- |
| 0–1, three-player root65 chip/ICM | Full action | 93.652% each |
| 2–7, six-player chip/ICM | Adaptive action sampling | 5.714%, 9.266%, 4.228%, 6.420%, 10.978%, 20.216% |
| 8–11, three-player regressions | Full action | 98.242%, 97.656%, 97.363%, 97.656% |
| 12–13, four-player regressions | Full action | 96.484%, 94.824% |

Repeated fresh rank computations are96.867%–99.707% across the14 cases. The six-player terminal range is **4.228%–20.216%**, including case004; rounding it to6%–20% would omit the lowest observations. These are early1024-episode frequencies in exposed fixtures. The counterfactual sample/action schedule differs across cases, so the rates cannot be compared as a controlled player-count effect or extrapolated to a long run.

## Timings and semantic implications

Recomputed every reported inclusive fraction from raw timer totals and instrumented elapsed time. Rank-original-call time is1.542%–8.334% of instrumented elapsed; return-inclusive time is50.020%–83.878%. The latter includes settlement, nested ranking, wrappers and signature tracking. Instrumented elapsed spans181.646–6046.238ms; controls139.029–2674.588ms. Control always ran first, leaving runtime/JIT order confounding. These overlapping, overhead-affected timers cannot be summed or subtracted into exact exclusive ICM costs, nor used to predict cache speedup. High rank repetition is compatible with a relatively small measured rank-original-call fraction.

The signatures were observation-only. No rank, settlement or valuation result was reused from them. Zero cap misses here makes the retained repetition arithmetic complete for the observed queries; it does not prove a future bounded cache's admission behavior, key/lookup cost or heap bound. Key payload bytes are not heap usage. The solver600000ms limit, driver180-second process cap and fixed1024-work target are distinct; this is not a five-second practice-quality measurement.

A separately versioned factory can, in principle, pass an owned known `TerminalValuation` wrapper into `GeneralSolver` without copying its core. Chip callbacks must preserve the original per-seat initial-stack/initial-pot subtraction; general ICM must bind fixed payouts and initial stacks. Exact terminal keys require the full physical deal and terminal public state within immutable request/rule context; public observation alone is insufficient. A separate final-stack memo is justified only for the owned general-ICM formula, not arbitrary callback or bounty semantics. Unknown callbacks need passthrough, cached arrays need immutable ownership, and vector dispatch must retain its own contract. These are source-derived requirements for a future candidate, not evidence that such a candidate exists or passes.

## Evidence pins and boundary

| Artifact | SHA-256 |
| --- | --- |
| Profiling group `artifacts/report.json` | `32163d572726f6ab9fefee48d688c8ade5cd51b493222dca73dfaf7e739a8e5f` |
| Profiling group `receipt.json` | `68ef4477c3678c9ce53389214ff2e5f9cc0ff1d6557d05a1aa16f84e47e9415b` |
| Analysis `artifacts/report.json` | `222ac56ec1ce0ac5df0012350095ec67ed21a357898a5115cc40390bee27ae11` |
| Analysis `receipt.json` | `f39cfcaf4dcd763dda51b810902ee333c9b3ab0e7e8c3e717df4421355339705` |

Paths are under `output/solver-accuracy-terminal-work/{profile-command-v1,analysis-command-v1}`. Per-case original reports remain digest-bound by the analysis rows. Source pins are those already recorded in the source audit and verified through the833-source protocol.

No concrete measurement/arithmetic blocker was found. All14 pairs qualify mechanically; **zero quality cases were added**, production was unchanged, all64 ordinary-practice categories remain ungraded and the broad solver-accuracy objective remains incomplete. Prior failed gains and resource-limited quality cases are not repaired or superseded by these profiling observations.

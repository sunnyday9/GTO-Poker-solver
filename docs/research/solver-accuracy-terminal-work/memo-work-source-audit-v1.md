# Memo fixed-work timing: source audit v1

2026-11-17. Independent read-only source review of the timing runner, driver, freezer and analyzer; no timing, solver, training or quality run was executed for this audit. This note was written after the V2 snapshot completed, as a separate final-packet addendum. No timing outcome was inspected. The [memo controls audit](memo-controls-audit-v2.md) and its preserved source/purity/resource limits remain applicable.

## Clocks and paired state

[`memo-work.ts`](../../../scripts/solver-accuracy-terminal-work/memo-work.ts) starts each mode's timer before the request clone/compile or owned factory call. `setupMs` includes those construction paths; training has a separate timer with a `finally` charge for failed/thrown work. `elapsedBeforeCaptureMs` is sampled after training/status classification and before fingerprint, diagnostics, root capture, statistics or JSON serialization. It is the appropriate recorded setup-plus-training elapsed quantity, including small intervening overhead, rather than an assumed sum of perfectly disjoint sub-timers. A construction failure can leave `setupMs=0`, but its elapsed-before-capture remains recorded and the mode cannot qualify as complete.

Each job constructs four fresh solvers with the same declared seed and targets1024 completed episodes, at most8192 calls, with the same update/information-set limits. The runner requires no vector dispatch for these14 exposed cases. Before passing, it requires all four modes to complete the target and match full sampled solver fingerprints, root rows, call/episode counts, continuation counters and traversal. The fingerprint binds numeric/action/world-RNG/attempt/phase clocks by the definition in [`observe.ts`](../../../scripts/solver-accuracy-dense-worlds/observe.ts#L9). Capture is also checked not to alter that fingerprint. This tests the same retained operator work, not equal wall-clock training output or all possible internal derived caches.

Protocol/source/input parsing and hash verification, process startup, capture, JSON serialization and external filesystem work are outside the per-mode timer. Thus this is not end-to-end cold application latency. Capture and writes occur between modes and can still affect later allocation/GC/JIT behavior. Solvers are fresh; processes and machine runtime state are not fresh within a four-mode job. There is no forced-GC or independent-process treatment claim.

`memo-work-driver.py` runs each8-job group sequentially with hidden children and no retry. Its180-second process cap applies to the entire four-mode child job, distinct from each solver's600000ms inner limit and the1536MiB Node heap setting. Timeouts/nonzero exits and report absence remain process outcomes. Earlier per-mode artifacts can survive a later child failure even if no complete aggregate report exists; those partial modes must not be promoted into qualified paired ratios.

## Order revision before timing

The V1 snapshot completed with850 sources and protocol SHA-256 `071d772dfe3f539e778b62c622794b1d33f58a081521bf641bface373ca84fb8`. Its56 planned jobs were never started and remain explicitly superseded, with zero outcomes. The original cyclic orders balanced ordinal positions but gave a treatment only one usual predecessor. This was corrected before any timing outcomes, without changing cache code or admission limits.

The completed V2 snapshot has853 sources and protocol SHA-256 `058793b6c0f204efa4beb1ae74141244da3f22f65573e1a4b40cbb251f2608c8`. With A=baseline, B=terminal-only, C=ICM-only and D=combined, its orders are:

- A B D C
- B C A D
- C D B A
- D A C B

Independently checked the order construction and assertions: every treatment appears once per ordinal position, and each of the12 distinct directed immediate-adjacent pairs appears exactly once. The56-job denominator remains14 cases×4 orders, with seeds195701/196798 alternating by order. Position/predecessor balance therefore holds pooled across the two seeds, not separately within each seed. Longer carryover, model/GC lifetime, shared-process warmup and external machine load remain. These are descriptive paired observations, not independent timing replicates or an identified confidence interval.

The V2 freezer verifies the V1 snapshot/receipt, current and snapshotted source/input hashes and bound pre-work artifacts before copying the new snapshot; it records the prior56 jobs as unstarted. It inherits the prior parent-ledger verification receipt rather than claiming a new independent historical-ledger experiment. This note is outside the already completed snapshot and must be bound separately by the final packet.

## Denominator and analyzer

`memo-work-analyze-v2.py` differs from its preserved V1 predecessor only in protocol/group paths. It keeps one row for every declared job, reports missing groups as pending and missing final reports as no-report, validates complete8-job group receipts/protocol identity, and qualifies ratios only when the child terminated exit0 with a passed aggregate report. For qualified modes it independently checks target episodes, fingerprint/root/call/continuation/traversal equality, finite nonnegative times, last-commit timestamp bounded by elapsed-before-capture, and logical memo admission limits.

It computes each candidate's ratio to its same-job baseline using elapsed-before-capture, then descriptive per-case medians over qualified jobs. A partial denominator must be shown through each mode's `measuredJobs` and full pending/failure counts; a median over fewer than four is not a four-order completed result. Solver report-status counts must be read alongside qualification/process fields, since a report can exist for an unsuccessful process. No zero or missing ratio is silently converted into a speedup.

## Source pins and boundary

| Reviewed file | SHA-256 |
| --- | --- |
| `memo-work.ts` | `9eb7df35d3e5c4655ecc7a231a1747f4f18e5bd9a4b9ebaae4f3a55fc62c3795` |
| `memo-work-driver.py` | `114297ba3cc2f9ebee86408bb11fa957def63ec77bff6ac32227976ab56f1376` |
| `memo-work-freeze.py` | `26c01d37934de3ca4e7969aae6997efa0fafb6dec9378d363135cc4b4b669d00` |
| `memo-work-analyze.py` | `3b6c8ccd9ac7d199da48a22d30a5ee6c8b09b22e2f7b41d63faa08d469fcdb65` |
| `memo-work-freeze-v2.py` | `59566a0d70fd3303a0533bfd937ed6f6b98caa4c35213eea161bacffbba5b8d2` |
| `memo-work-analyze-v2.py` | `5e120d69acdbdf82a826ba3fa3deaaf25d012fe6d969cee469fd60616a7f2a3f` |
| `tsconfig-memo-work.json` | `819a19866ebda2372cdc2a1c65b5ea6d6b5a7f0e4454d6d20045a5ab36ca6b75` |

Files are under `scripts/solver-accuracy-terminal-work`. Existing `memo-typecheck-v5/receipt.json` records exit0, SHA-256 `808e77f1585aa3d3fbb5aa80aeb485778f06d4e6e5046fa46f9ef86279705e77`. No check was rerun here.

No concrete timer or declared56-job denominator blocker was found. Timing qualification remains an empirical result to audit after completion. Low key-reuse adaptive cases may pay more overhead than they save; no favorable effect is assumed. Even a qualified fixed-work speedup would not establish improved all-player unilateral gains, a five-second solve, new acceptance quality or adoption. Production remains unchanged, zero quality cases are added, all64 ordinary-practice categories remain ungraded and the broad accuracy goal remains incomplete.

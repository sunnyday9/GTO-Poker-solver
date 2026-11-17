# Terminal-work profiler: independent source audit v1

2026-11-17. Read-only source review before profiling. No profiler, training, solver benchmark or quality evaluation was run for this audit. The sealed parent receipt is `7c55be95b8d65fbdd979c345b01fc5309df1131abd1c44d9f24c20653d6591b0` (825 sources, 3388 artifacts). Existing failed cases remain evidence; all 64 ordinary-practice categories remain ungraded. This stage observes repeated computation and does not implement a cache or change policy.

## Current computation and existing caches

[`PositionState.child` and `returns`](../../../src/solver/general-solver.ts#L54) share public child data but construct a fresh `HoldemState` with the current sampled deal. Returns still call the configured valuation or chip returns. A shared public node therefore does not imply a shared terminal payoff. [`Deal.rank`](../../../src/solver/holdem.ts#L37) already memoizes by player within one immutable deal; [`HoldemState.settle`](../../../src/solver/holdem.ts#L176) memoizes the settlement within one state. Winner selection can request one player's rank repeatedly during the first settlement, so rank calls are not rank computations. The proposed separate instance-hit counts are necessary.

[`generalValuation`](../../../src/solver/general-position.ts#L46) uses ordinary chip returns for chip objectives. Its ICM callback recomputes `icmValues` from settlement stacks and subtracts fixed initial equities; it has no valuation memo. [`icmValues`](../../../src/solver/final-table-value.ts) also uses starting stacks for simultaneous bust placement; [`icmEquities`](../../../src/solver/icm.ts) allocates and evaluates its exact subset calculation on each invocation. Repeated final stacks can consequently be useful evidence within one fixed general-valuation instance, without establishing that the computation dominates elapsed time.

This differs from [`tournamentValuation`](../../../src/solver/tournament-value.ts): that factory already memoizes by stacks plus knockout victim/winner records, after calling `settle`. Its field evaluator uses exact ICM for small fields or seeded shocks fixed at construction for larger fields. Reusing a sampled field value preserves that instance's approximation; it does not make the approximation exact. Bounty attribution can depend on knockout responsibility, so final stacks alone are insufficient for that callback. The `TerminalValuation` interface permits arbitrary callbacks and does not promise purity. A descriptor or checkpoint string alone must not be treated as a universal purity/context certificate, including the separately supplied field-sampling seed.

The older [`CachedState`](../../../scripts/solver-accuracy-continuations/finite-training.ts#L18) already freezes a copied terminal-return vector for each fixed-world wrapper. It prebuilds finite world trees and throws at its node cap; it is not a fallback cache for the broad sampled-deal solver. Its older fixture compilation also differs in explicit betting-rule binding. Existing heads-up vector/all-in caches in `range-profile.ts` similarly have a different scope. The public-node cache and those experiments are prior work, not a newly discovered optimization.

TexasSolver provides a narrower structural analogy: pinned [`RiverRangeManager.cpp`, lines20–74](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/ranges/RiverRangeManager.cpp#L20-L74) selects player0/1 storage, looks up the board key, computes compatible combo ranks on a miss, sorts and retains the result. The supplied range must remain bound to that manager/context; the board key is not a generic arbitrary-range cache contract. This supports investigating rank reuse, with no multiplayer/ICM accuracy theorem or transferable speed estimate.

## Semantic identities and purity boundary

The profiler's terminal signature contains initial pot, every seat's hole cards, full sampled board and full terminal betting data, within one unchanged request/configuration. Including folded and all-in holdings avoids crossing physical worlds. Keeping terminal history is conservative rather than a minimal settlement key. Cross-instance reuse would additionally need an explicit immutable configuration, payout/bounty/field context, rule revision and callback identity contract. [`holdem.ts`](../../../src/solver/holdem.ts#L176), ADR0008's entitlement-group integer awards and ADR0011's explicit betting rules explain why payoff identity cannot be inferred from an actor information-set or public-node key.

The separate stack signature includes original settlement stacks and knockout records, obtained only after the original settlement succeeds. It is a grouping observation, not an executable generic utility key. Chip returns also subtract initial stacks and initial pot; general ICM binds initial stacks and payouts. An unknown or stateful callback must remain uncached unless a separate contract establishes purity.

The rank signature sorts a newly allocated seven-card array. [`rankHand`](../../../src/solver/cards.ts#L36) computes the best Hold'em rank from those cards; order and hole/board role do not affect that rank. This does not justify sorting away the runout or hidden-world distinctions in a policy/terminal key. The instrument does not mutate either frozen input array or pass altered arguments to the original rank method.

## Profiler controls and timing interpretation

Reviewed `profile.ts` calls each original method exactly once, returns its original result, restores prototype hooks in `finally`, and uses signature sets only for counting. Each mode constructs its own solver and known general-valuation callback. The 14 cases exercise those chip/ICM factories, not arbitrary user callbacks or tournament bounty/large-field behavior. Successful pairing requires the same 1024 completed episodes (at most 8192 step calls), status, full numeric/world/action-RNG/attempt/phase fingerprint, root policies, continuation counters and traversal. Fingerprint equality after diagnostics also checks that observation does not alter the retained training state. This is a necessary mechanical control; its runtime success has not yet been observed.

| Recorded timer | Included work and overlap |
| --- | --- |
| Return inclusive | Original chip/ICM callback, settlement and nested instrumentation |
| Settlement inclusive | Original settlement, rank calls and nested rank instrumentation |
| Rank inclusive | Original rank call, including its existing per-deal lookup |
| Tracking | Signature serialization, set bookkeeping and nearby instrumentation |

These timers are nested, overhead-affected observations. They must not be added as disjoint costs. Subtracting settlement/tracking from return time does not yield exact exclusive ICM time. The control runs first, so JIT/runtime warm-state effects remain even though instance data is fresh. Elapsed ratios cannot establish a cache speedup, cold latency or equal-wall-budget strategy quality.

Each signature set independently caps admission at 100000. After saturation, a repeatedly encountered unretained key contributes repeated cap-miss **queries**, not distinct unseen keys. Stored signature counts can undercount the semantic universe; UTF-8 key payload bytes do not measure JS heap consumption. Instance hits and semantic repetition answer different questions. The analyzer subtracts existing instance hits from semantic hits only when the corresponding cap-miss count is zero, otherwise emits null. This counts repeated fresh computations without claiming that already memoized calls create a new opportunity. A future bounded cache's admission/eviction policy and lookup cost would require their own same-operator controls.

`driver.py` retains all 14 sequential process receipts, including missing reports, nonzero exits and the 180-second process timeout. The solver's 600000ms limit is a separate inner bound; instrumentation may cause an early stop, which fails fixed-work qualification. `analyze.py` checks the full denominator, protocol/source/input hashes, paired identity, terminal process exit and call-accounting before setting `measured`. Its solver-status counts must be read with process status and measured counts, since a report can exist for an unsuccessful process. No hard five-second or production-quality assertion follows.

## Reviewed bytes and evidence boundary

SHA-256 of current stage sources:

| File | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-terminal-work/profile.ts` | `93957b04bf51ad3308a103ff3f814c3236cdecfac6bbf6636e976405199a5235` |
| `scripts/solver-accuracy-terminal-work/driver.py` | `226cdb37eaf7b632724c2cea204c0c0ba06d29579bbd562b2b451f5035280e09` |
| `scripts/solver-accuracy-terminal-work/freeze.py` | `dafe05952fa5a6188b05f9940511ba37519eff6a1e70a60cadb9108bd6d45d90` |
| `scripts/solver-accuracy-terminal-work/analyze.py` | `618331329097c8e9c967da8e86f6b160a17915bce8b788b445ae746b439408e4` |

Existing `typecheck-v1/receipt.json` and `typecheck-v2/receipt.json` both record exit0; no new check was run here. The final profile source includes seven-card semantic-rank statistics. The freezer requires both receipts and this note, verifies the parent sources/artifacts, and plans the 3392-entry parent-output ledger: 38927 inherited historical entries plus 3392 gives 42319. That is reviewed planned accounting, not a claim that this stage has already frozen or completed measurements.

No concrete blocking defect was found for this scoped observational profiler. Adoption would require a separately versioned, bounded per-instance cache with immutable returned values, exact semantic identity, unknown callbacks uncached, same-operator/fingerprint controls and actual resource/quality measurements. These source findings provide none of those future outcome claims.

# Corrected importer and in-progress run review — 2026-11-13

Status: no confirmed new numerical or importer defect found in this review. The battery-v2 and challenge-v2 computations were still active when inspected. Observed individual rows are partial results, not aggregate outcomes. This review changed no production, evaluator or frozen-battery source and performed no candidate training/native solve.

## Terminal-scaffold correction

`finite.ts` now accepts the actual native all-in export scaffold: chance-only placeholders, optionally a complete 52-card layer, bounded by the number of unrevealed board cards. It rejects player decisions, strategy/childrens fields, malformed/truncated layers and any continuation after a fold. This is appropriate: the independent state has already terminated betting and the evaluator separately enumerates the remaining showdown cards. Traversing or ignoring this decision-free scaffold therefore does not change payoffs or best responses.

Six additional tiny authored controls passed with native exit 0: empty scaffold and full 52-card scaffold accepted; player decision after all-in, continuation after fold, truncated 51-card layer and a player decision concealed inside the chance layer rejected. Harness/result/receipt are under `output/texas-solver-benchmark/evaluator-review/terminal-scaffold-v2.*` and `scaffold-v2.*`. They test the importer only.

Reviewed finite-source SHA256: `6dfbb4836820a35a8b23e3ba4bd9f20398629a84c0ecbf7fee3d229b9c80db79`.
Supplemental scaffold-harness SHA256: `d36d216d0036be2ac4f978c12182204f76b498f01741c5fdd114111d040dd7b9`.

`controls.ts` v2 now contains the actual two-hidden-opponent-hand pooling assertion that was missing from v1, plus an illegal-terminal-decision negative control and full native-flop structure check. Saved `controls/conformance-v2.json` records these successes; its SHA256 is `8280607ae6852ed146f4a8841f4e6ef9ad99518396ce3e3cb52b177effc31d25`. The arithmetic/BR traversal is unchanged from the independently cross-checked implementation described in [the first review](evaluator-review.md).

## Frozen identity and interpretation

Both v2 manifests retain exactly the same games/input hashes, requested coverage, seeds, candidate/reference budgets and gates as their respective v1 predecessors. The correction is recorded with `predecessorManifestSha256` and `revisionReason`; original artifacts remain. All 179 live source hashes matched each v2 manifest at inspection; production source hashes did not change. Battery-v2 explicitly records byte-for-byte native-reference reuse rather than claiming a fresh solve. A final post-run source and artifact audit is still required.

The completed row `battery-v2/comparisons/flop-dry-single-class-behind1-original-41.json` was inspected: reference exploitability 0.006299267% of pot, candidate exploitability 3.759917617%, OOP unilateral gain 7.260793% of pot and root-value difference +0.003378932 chips. The reference met its declared gate and the candidate failed its declared gate. The small value difference does not erase the best-response gap. Row SHA256: `fa922e51223e428adfcbc8cc93384ff97243f6c73af60f76b3f95ddaf0780698`. No conclusion about the remaining rows follows from this one case.

Some inspected challenge rows had `referenceQualified:false`, which is preserved. Their exact finite-game candidate measurements can still reveal an exploit, but they must not be described as agreement with a qualified near-equilibrium TexasSolver reference.

## Repeated evaluator work worth investigating later

No optimization should be applied to the active frozen runs. A later, separately versioned evaluator could reduce repeated work by:

- Reusing immutable rank/mask tables across reference and candidate evaluation calls for the identical game. Each current `evaluate` call rebuilds them.
- Memoizing terminal/showdown payoff matrices by board, contributions and folded state. These policy-independent values and incomplete-board all-in runout sums are recomputed at multiple branches and across profile/BR passes.
- Compiling immutable public actions/transitions once instead of repeatedly cloning the same public states during three traversals.

Do **not** cache a best-response result using only public state: the maximizing action depends on the incoming counterfactual reach over hidden hands. Likewise, do not reuse policy mixtures across different candidates/seeds. Any optimized evaluator needs equivalence checks against retained complete profiles and the independent river/turn controls before use.

Confidence boundary: the method is well supported for the explicitly matched finite two-player chip-EV model. Broader preflop, multiplayer, ICM/bounty and unrestricted-bet claims remain unsupported; comprehensive input coverage is a ledger of requested situations, not comprehensive numerical validation.

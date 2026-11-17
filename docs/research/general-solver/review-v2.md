# Independent hybrid v2 review

Reviewed 2026-11-13. Scope: `chance-cfr.ts`, GeneralSolver's public preflight and estimator selection, shared practice adapter, metadata restore, information keys, and the previous combo-filter repair. No production files edited. The historical `review.md` remains unchanged.

## Result

No new confirmed actionable defect found in this bounded review. The previous P2 unordered-combo filter finding is fixed: a four-character query matches either card order, including normalized whitespace/case. This is source verification, not a fresh browser journey.

## Algorithm review

`chance-cfr.ts:17-29` holds trainer policies fixed until traversal succeeds, computes every action's utility, uses chance importance times the other players' reach for counterfactual regrets, and own reach for average-policy sums. Deltas for repeated information sets accumulate before commit. Every action is evaluated even at zero reach. This avoids strategy-dependent omission of counterfactual branches.

`general-solver.ts:80-86` selects full-action traversal from a bounded public betting-tree preflight. The preflight calls legality/child transitions and terminal flags, not utility, rank, sampled private observations or learned policy. Betting-tree size is independent of the dummy deal's private cards. Large public trees retain outcome sampling. Information keys still contain own cards, public board and public history only.

Regret, average, visit and episode accumulator updates are atomic on traversal failure. Newly allocated zeroed nodes can remain after failure; this is allocation/resource accounting, not a partially trained strategy. The caller stops at its resource limit.

## Independent evidence

- `output/general-solver/review-v2-cfr.ts`: 100,000 Kuhn iterations with deliberately skewed chance proposal `[.5,.1,.1,.1,.1,.1]`, corrected by `p/q`. Exact evaluation gave player-0 value **-0.0555099** versus known **-1/18**, exploitability **0.0023051**. This evaluates the new full-action helper, not ordinary poker strength.
- The same script verifies hand-calculated simultaneous regret/average deltas in a two-stage imperfect-information game with existing nonuniform policies and a repeated shared information set. A forced visit-budget failure preserves the prior accumulator checkpoint.
- `output/general-solver/review-v2-interface.ts`: small public tree selects full-action traversal with either broad or singleton private ranges; large preflop tree selects outcome sampling. New v2 saves restore; v1 general-engine records without traversal restore as supplied evidence; invalid v2 traversal is rejected. Filter permutations inspected.
- Focused Vitest run: general-solver, practice-terminal-root, session-solver — **3 files / 19 tests passed**.

## Limits

These checks support the implementation and estimator formulas. They do not establish strategic quality for 2–9-player unrestricted poker, earlier-street convergence, five-second usefulness, or an ICM equilibrium. Full build, real worker/browser journeys and the owner's fresh frozen-candidate validation remain separate evidence. Keep resource exits, uncovered rows and unsuccessful strategy gates in the final accounting.

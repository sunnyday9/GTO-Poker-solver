# Dense compatible-world CFR: independent recurrence audit

Date: 2026-11-16. Research/source audit only; no training, poker-quality experiment, benchmark, control rerun, production edit or historical-file mutation by this reviewer. The parent 785-source direct-response packet, rejected population results, nine v9 finite failures and 64 ungraded ordinary-practice categories remain unchanged.

This note derives the intended complete finite-river recurrence independently before assessing the new source. It distinguishes mathematical equality, floating arithmetic, mechanical controls and poker-quality evidence. Removing chance-sampling variance is a bounded reference experiment, not a multiplayer Nash-convergence assertion.

## Declared game and frozen-policy pass

Let `W` be all board-compatible, mutually noncolliding private-hand tuples under the supplied finite root ranges. Let `lambda_i(h_i)` be the input weight of player i's combo. Define

`Z = sum_{w in W} product_i lambda_i(h_i(w))`,

`mu(w) = product_i lambda_i(h_i(w)) / Z`.

Require positive finite represented mass, nonempty compatible support, and explicit rejection of numerical normalization failure. Normalizing each input range first gives the same `mu` after compatibility conditioning, because its per-range constants cancel in `Z`. Simply multiplying independently normalized priors without compatibility renormalization is not a normalized chance game. Positive prior combos may nevertheless have zero compatible marginal support when every joint deal containing them collides.

The finite river board and root input ranges are fixed for this continuation game. Own/opponent action reaches below are measured **from that root**; pre-root action likelihood is not silently applied again. Conditioning ranges on an earlier policy/history is a separate input construction problem. This audit does not assert that arbitrary root ranges are a correctly conditioned whole-hand posterior.

At completed pass t, freeze every row policy `sigma_t(I)` from the prepass regrets. An information set is `(actor i, own combo h_i, complete public action history)` with a consistent canonical legal menu. For world w and public node v, define `rho_j(v,w)` as the product of player j's policy probabilities along their own edges from the root to v. Conditional continuation values satisfy

`V_i(w,v) = u_i(w,v)` at terminals,

`V_i(w,v) = sum_a sigma_t(I(v,h_actor(w)),a) V_i(w,child(v,a))` otherwise.

These are conditional-on-world continuation values, not values already multiplied by `mu` or prefix reach. Chance mass belongs in the aggregation once. Terminal utilities may be precomputed because board/world/public terminal state and the immutable utility objective fully determine them.

## Derived regret and average updates

For row `I=(v,i,h_i)` and action a, using the proposed linear completed-pass weight t:

`Delta R_t(I,a) = t * sum_{w:h_i(w)=h_i} mu(w) * product_{j != i} rho_j(v,w) * [V_i(w,child(v,a)) - V_i(w,v)]`.

`Delta S_t(I,a) = t * sum_{w:h_i(w)=h_i} mu(w) * rho_i(v,w) * sigma_t(I,a)`.

All players/worlds use the same frozen `sigma_t`; accumulate every row before committing `R+=Delta R` and `S+=Delta S`. Current policy uses normalized positive regret with the declared initial fallback; average policy normalizes S. Negative regrets remain signed. Applying t to both arrays is the proposed local linear-weighted variant, not TexasSolver's discount recurrence or an inference from a name containing “DCFR.”

This derivation follows the counterfactual decomposition of chance and other-player reach, while the player's own prefix is omitted from regret. The original CFR paper defines own reach, own-reach behavioral averages and immediate counterfactual regret in [§2.1, Eq.4 and §3 Eqs.5–7](https://papers.neurips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf). The formulas above specialize a root-chance game and add the explicitly declared pass weight; no multiplayer equilibrium theorem is used in that specialization.

For perfect recall, `rho_i(v,w)` and `sigma_t(I,a)` are identical across worlds belonging to the same row. Thus

`Delta S_t(I,a) = t * m_i(h_i) * rho_i(I) * sigma_t(I,a)`,

where `m_i(h_i)=sum_{w:h_i(w)=h_i} mu(w)` is a **fixed compatible marginal**, independent of policy and pass. For `m_i>0`, this constant cancels when S is normalized across actions. Therefore including normalized world mass does not distort the own-reach average. No division by number of compatible worlds, number of opponent hands, or a policy-dependent observed reach is needed. Raw sums can have different fixed per-row scales from another valid implementation without exposing a different normalized average.

Regret matching is also homogeneous under a fixed positive per-row scale: if initial R is zero (or correspondingly scaled) and every later increment is multiplied by that same row constant, the normalized current policy is unchanged in exact arithmetic. Consequently a raw-state marginal check qualifies this declared recurrence, not uniqueness of every correct representation. A time/policy-dependent normalization such as current opponent reach does not have that fixed-scale argument. Warm nonzero state and floating rounding must be qualified separately.

Pinned OpenSpiel [cfr.py](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/cfr.py#L315-L329) uses other-player-plus-chance reach for regret and own reach for average additions. Its full-tree average does not multiply those additions by chance; the per-information-set history multiplicity is fixed and likewise cancels under perfect recall. It is not numerical equality of all accumulator magnitudes. Its [simultaneous/alternating and linear-averaging options](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/cfr.py#L143-L157) also do not imply that its regret weights equal this experiment's linear regret weights.

A small exact normalization example makes the distinction concrete. Own combos A/B have weights 2/1, opponent combos X/Y have weights 1/3, and only B-X collides. Compatible masses for AX, AY, BY are `(2,6,3)/11`; own marginals are `8/11,3/11`, rather than normalized own priors or unweighted world counts `2/3,1/3`. At an A-row policy `(1/4,3/4)`, the root average addition is `t*(2/11,6/11)`, which normalizes to that policy. This is derived bookkeeping, not a new poker payoff result or runtime fixture.

## Zero support, collisions and information boundaries

- A zero **own** prefix can still have nonzero counterfactual regret because the updater is treated as trying to reach its information set. Its own-reach average addition is zero.
- A zero **opponent** prefix can make regret weight zero, while the acting player's own-reach average remains positive. Do not prune a branch merely because total on-policy reach is zero. Complete action evaluation also supplies alternative action continuation values at ancestors.
- A zero action probability does not remove that legal action from the value/regret traversal. No action proposal or proposal inverse is needed when every edge is enumerated.
- A combo with no compatible joint world has zero chance marginal: no regret or average evidence is generated for it, and a declared fallback must remain explicit. This is distinct from a currently zero policy reach. Explicit zero prior entries, if accepted at all, must not be logged as positive mass or silently become uniform worlds.
- Full public history plus own combo preserves the player's remembered decisions/information from the fixed root. Merging rows merely by chip geometry, street or an abstraction that forgets earlier own observations would invalidate the constant-own-reach argument. Private opponents' cards index values/reaches internally, but may never select the actor's policy row.

Positive probabilities can underflow in floating arithmetic; represented zero from underflow is not an exact zero-support proof. Finite-number checks alone detect neither every lost positive product nor every cancellation error. The numeric contract should state its permitted range/rejections separately from the ideal formulas.

## Comparator and transactional controls

The local [chanceCfrIteration](<F:/poker gto solver/src/solver/chance-cfr.ts:11>) implements the same one-world regret/own-reach shape, with externally supplied importance and iterationWeight. A valid full-pass comparator starts **each world's trainer from the identical prepass numeric state**, runs one successful complete traversal with `importance=mu(w)` and `iterationWeight=t`, subtracts that world's starting arrays, sums all deltas, and applies the aggregate once. Sequentially training worlds on one mutating trainer changes policies between worlds and is a different recurrence. Per-world episode clocks must not change t. Raw numeric regret/sum rows, not only root action frequencies, are the relevant equality controls.

The existing kernel inserts fresh rows before traversal failure and advances per-world visits/episodes after successful work. It is not an atomicity standard for the new dense engine. Dense pass/row diagnostics should declare their own clock; one deterministic all-world pass is not W sequential stochastic episodes. Rejected dense passes must preserve all persistent numeric arrays and completed-pass state. Prepare finite next arrays for all rows and check the final cooperative deadline/cap before the first numeric assignment. Scratch values/caches and diagnostic work counters need an explicit scope rather than being mistaken for trained strategy state.

Precomputed terminal caches must bind immutable board/world/terminal state, objective and payout/starting-stack context. Rank caches and utility caches have different keys. Utility equivalence may not be inferred solely from a shared board or hole cards when public settlements/objectives differ. Resource budgets must count the actual world-node-player/value/delta storage and constructor work; representation changes alone do not establish cold-budget throughput.

## TexasSolver comparison and theorem boundary

Pinned TexasSolver [action/combo arrays and per-combo normalization](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/trainable/DiscountedCfrTrainable.cpp#L8-L73) and [full action/range traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L408-L474) are useful structural references. They are not this normalized compatible-world simultaneous recurrence. Its normal trainer discounts post-addition signed regrets and accumulates a post-update policy with theta=.9 and a commented reach multiplier ([update](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/trainable/DiscountedCfrTrainable.cpp#L95-L114)). This audit makes no GUI precision/default-runtime assertion. The new reference must not silently copy that accumulator while claiming the own-reach formula above.

The original CFR paper's two-player zero-sum average-equilibrium conclusion ([Theorem 2](https://papers.neurips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf)) does not supply an independent-product multiplayer Nash guarantee. OpenSpiel also states its CFR approximate-Nash scope as [two-player zero-sum](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/cfr.py#L367-L372). Correct N-player counterfactual/averaging arithmetic remains a useful reference, but original all-player deviations must still be measured directly. There is no poker-quality or adoption result in this derivation.

## Initial dense implementation source review

The new [constructor/world setup](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/dense.ts:29>), [pass implementation](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/dense.ts:72>) and [exports/readers](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/dense.ts:97>) were read after the derivation. Initial reviewed SHA-256: `21cf319d59f5334f25550f884f3ada115b6d0680d2a0d31cf2958c2d4534e69e`. No source mutation or execution was performed by this reviewer. The following source observations support the intended ideal recurrence; runtime controls are a separate evidence layer.

- The constructor clones/deep-freezes its fixture, freezes validated limits, enumerates collision-free tuples with product log weights, normalizes across compatible worlds and rejects lost positive chance masses. Explicit zero/negative prior weights are rejected. It allocates rows for all declared own combos at every decision, including combos without compatible marginal support; those receive zero numeric evidence and uniform fallback.
- Public nodes form a tree in preorder, with every child ID larger than its parent. Forward traversal therefore initializes each decision child's own-reach vector before processing it. Reverse node traversal evaluates every child's continuation before its parent. Terminal-child reaches need not be stored because no row is updated there. Their utility values remain precomputed.
- One policy buffer is filled from prepass signed regrets before traversal. For each world, the actor row depends only on that actor's declared own-hand index at the public node. The backward loop computes conditional values, then multiplies the action advantage by normalized world mass times every **other** player's reach. The average uses normalized world mass times **own** reach times current policy. Neither value nor reach multiplication duplicates chance mass. All actions/worlds are traversed, including zero-policy prefixes.
- The information key omits an explicit player field, but the complete public history in this deterministic root tree uniquely determines its actor, and row/menu collisions are rejected. This is valid within this fixed game; it is not a permission to merge arbitrary public histories or combine tables from different roots.
- Each immutable instance's utility cache is keyed by final stack vector. This is sufficient here: board/world ranking and contribution eligibility have already been resolved by `settlement`, while objective, starting stacks and payouts are immutable instance context. Settlement still runs for every terminal/world before cache lookup. The cache saves repeated utility/ICM calculation, not the full settlement/ranking workload; it is not a cross-fixture cache keyed only by cards.
- The completed-pass clock is `passes+1`; the same weight multiplies regret and average deltas once. All prospective persistent R/S entries are checked finite before the first assignment. R/S and completed-pass count change only in the final synchronous commit. A rejected traversal may overwrite private scratch policy/value/reach/delta buffers but not the committed strategy arrays or pass count. Those scratch buffers are intentionally outside the strategy fingerprint. Exported rows/descriptions/numeric arrays are copies; `reader()` captures a detached exported strategy snapshot rather than continuing to read later trainer updates.
- The only configured initial fallback is uniform. Comparison with `OutcomeCfr` must use that same fallback, not its optional different initial-policy callback. Zero-support and zero-positive-regret rows do not acquire an implicit aggressive initial policy.

The source checks positive own-reach propagation, counterfactual products and averaging reach for underflow, and checks continuation/weighted update/export totals for finite values. These are meaningful bounded numeric checks. They are not a proof against every tiny policy ratio, final scalar product underflow or cancellation error. Likewise the final synchronous commit can finish after its last precommit deadline check; actual cold elapsed-time qualification must remain separate from successful numeric commit. No hard preemption follows.

Storage is explicit but the cell cap is not a byte/RSS cap: there are two world-node-player Float64 buffers (value/reach), five action-cell Float64 buffers (R/S/policy/two deltas), plus public nodes, rows and cache metadata. Constructor work/settlement, row export, snapshot fingerprinting and readers must be accounted for in any cold experiment. No throughput claim was inferred from this source shape.

The valid independent chance-kernel comparator also needs a numerical tolerance: updating a prepass clone and subtracting old arrays can round away tiny per-world increments before aggregation. The ideal recurrence still agrees. A separate zero-accumulator control with a frozen policy lookup can avoid that subtraction loss, but must support zero action probabilities; the optional `OutcomeCfr.initialPolicy` validator alone requires strictly positive entries. Numeric-row agreement within a declared tolerance is stronger evidence than merely matching root frequencies, and weaker than exact-real or byte-identical arithmetic.

No mathematical discrepancy was identified in this initial source path under the declared fixed-game, full-history, uniform-initial and floating-arithmetic contract. The precomputed utility/range identity, final mechanical controls and eventual measured poker deviations must remain separately qualified.

For later causal comparisons, “isolates chance variance” is justified at the fixed-policy all-world versus chance-kernel delta seam. It is not automatically the interpretation of dense versus every actual [GeneralSolver dispatch](<F:/poker gto solver/src/solver/general-solver.ts:123>). Adaptive/external paths also sample actions and rotate updater targets, while this reference enumerates actions and updates every player simultaneously. Production root-combo cycling with global linear completed-episode weights has the previously documented finite-stratum imbalance. Its input-range normalization/unnormalized compatible importance scale and pass/episode/target clocks also require an explicit comparison contract. A fixed global regret scale cancels for fresh homogeneous regret matching in exact arithmetic; that does not justify arbitrary warm-state rescaling or equality of sampled nonlinear policy trajectories. Record actual completed work and dispatch strata, not just nominal iteration counts. This is a deterministic **recurrence reference**, not a known Nash strategy or an upper-quality oracle.

## Stable mechanical-control addendum — 2026-11-16

The implementation remains SHA-256 `21cf319d59f5334f25550f884f3ada115b6d0680d2a0d31cf2958c2d4534e69e`. [check-dense.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/check-dense.ts>) was source-reviewed together with the already completed mechanical-controls-v1 report and typecheck-v1 receipt. Both terminal receipts exit 0. Every source hash in the report matched current bytes. No control was rerun by this reviewer.

The comparator really creates a fresh production `OutcomeCfr` per world, seeds every row from the same dense prepass R/S arrays, uses production `HoldemState` transitions/settlement and compiled chip/ICM valuation, and calls `chanceCfrIteration` with `importance=world.mass` and the same `pass+1` weight. It subtracts the prepass arrays and sums deltas before comparing every regret and sum cell with dense output. Its declared tolerance is `1e-9 * max(1, abs(actual), abs(expected))`, not exact-real or byte identity. Per-world episodes/visits do not select a new weight. Range weights in the compiled comparator are all scaled by the same per-player constant, preserving the normalized compatible distribution.

| Control configuration | Completed passes | Public nodes | Compatible worlds |
| --- | --- | --- | --- |
| 2-player chip / ICM, separately | 5 each | 9 | 4 |
| 3-player chip / ICM, separately | 5 each | 25 | 8 |
| 4-player chip / ICM, separately | 5 each | 65 | 16 |
| 6-player chip | 2 | 385 | 1 |
| 9-player chip | 2 | 4609 | 1 |

Thus the eight exposed recurrence controls include genuinely weighted multiworld tests for 2/3/4 players, while the 6/9-player tests are singleton-world dimensional/product-reach controls. They do not validate large hidden-range spaces at those counts. A complete finite-oracle lookup also finishes for each exported average, with matching node/world counts and unchanged dense fingerprint. That assertion establishes valid complete lookup/shape, not a new quality threshold or direct equality of an independently exposed dense root-value API.

The separate weighted-blocker test confirms masses `(2/11,6/11,3/11)` and own-hand average totals `(8/11,3/11)`. Chip and ICM utility-cache controls compare cap 0, cap 1 and default cache for three completed passes with **bit-identical R/S/pass outputs**; cache-hit counters confirm the cached path was used. This is stronger than merely matching exposed policies, but still not a throughput benchmark.

Expired and injected-clock late precommit failures preserve the full committed-state fingerprint. The latter expires after multiple polls with dirty scratch buffers, then a later ordinary pass completes. Constructor world/cell/action/deal/deadline limits and a completed-pass cap reject their exposed cases. Input-copy safety is supported by the actual clone/freeze source; the control's unchanged fingerprint after caller mutation alone would not prove immutability if a cached fixture hash were stale. No such alias exists in the reviewed implementation. These mechanical checks do not claim every possible failure phase, catastrophic allocation condition or strict wall-time interruption.

Mechanical report: `F:/poker gto solver/output/solver-accuracy-dense-worlds/mechanical-controls-v1/artifacts/report.json`, SHA-256 `1a0b8cecda6bab0ba2eba217c2992ea27404d0ef916a0c81f2e6b86a74724d44`. Checker source SHA-256: `22be30b0b478463a8794b61d8bb100f277316e1c06248bc323a84538851391b7`. The report explicitly records `pokerQualityExperimentStarted=false` and `broadGrade=null`. Dedicated zero-reach/unreachable-marginal controls, if subsequently added under new paths, require their own review/evidence; they are not assumed from this report.

## V2 complete-response and zero-reach addendum — 2026-11-16

New [dense-v2.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/dense-v2.ts:102>) adds scratch-only average/current profile evaluation and complete finite-menu best-response values. The constructor, recurrence and export prefix was independently compared with V1 and is byte-identical after the class rename; V1 remains preserved. Mechanical-controls-v2 reruns the previous eight rowwise recurrence configurations. Its receipt, response-controls-v2 receipt and typecheck-v2 receipt all exit 0, and all report-listed source hashes matched current bytes. This reviewer read source/reports without executing any controls.

For response target i, V2 first freezes the selected average/current policy and computes baseline values. It propagates

`cf_i(w,v) = mu(w) * product_{j != i} rho_j(v,w)`,

using probability 1 at **every target-owned edge**, including edges assigned zero probability by the baseline. Backward response values use fixed opponent policies. At a target decision v, it computes

`Q_i(v,h_i,a) = sum_{w:h_i(w)=h_i} cf_i(w,v) * BR_i(w,child(v,a))`,

then chooses **one action per target own-hand/public node**, broadcasting that action to every matching hidden world. It does not maximize separately per actual opponent holding. The root response value is the chance-weighted mean of the resulting conditional response values, so chance is not multiplied twice into payoffs. Perfect recall/full histories allow independent continuation choices at distinct public histories. Zero counterfactual-mass rows get a harmless first-action tie. This is the same information-set aggregation-before-max structure as pinned OpenSpiel [BestResponseAction](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/algorithms/best_response.cc#L185-L217), not an assertion about its optional probability pruning or numerical tolerances.

The implementation changes only private scratch buffers, not R/S/pass state. Future training recomputes all policies, decision reaches and internal continuation values before use, so a current/average evaluation or aborted evaluation does not become a policy update. Terminal utility cells remain the immutable precomputation. The evaluator's deadline is its **own request deadline**, default Infinity, rather than the expired training-constructor deadline. This supports separately budgeted post-training diagnosis; callers charging evaluation to cold work must explicitly supply that work's deadline and retain actual elapsed/external process limits. Additional `node*world` CF/BR buffers and per-decision action arrays also contribute memory/allocation costs. No fast-throughput or strict wall-time claim follows from reuse.

[check-evaluation.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/check-evaluation.ts>) compares baseline values, best-response values, gains and root pot with `FiniteRiverResponses`: 10 player-count/objective configurations (2/3/4/6/9 players, each chip and ICM), at passes 0/1/3, both current and average, for **60 exposed comparison points**, absolute tolerance `1e-8`. The 6/9-player configurations still use one hidden world; 2/3/4 use 4/8/16. Committed fingerprints are unchanged around evaluations. This is a stronger value/response test than V1's successful lookup/dimension assertion. It shares independent-reference settlement/utility sources with the dense precomputation and is not a second fully independent rules implementation; the production-kernel recurrence comparisons remain a separate control.

The hidden AA-or-QQ versus KK trap has legal nonclairvoyant initial BR value 0, below clairvoyant value .5; after two weighted passes its average gain is `1/3`. Thus the exposed oracle check includes a genuinely nonclairvoyant choice, rather than only singleton worlds. The positive-prior but impossible joint hand retains zero regrets/sums in two rows after five passes. Uniform fallback follows from the reviewed export/reader formula on those zero arrays; that specific test does not separately assert its exported frequencies.

The mixed-holdings production-state walk observes 767 zero-own/positive-other and 4665 positive-own/zero-other world-node events across 12 passes, with 455 qualifying regret row-updates and 1365 qualifying average row-updates, respectively. These are cumulative observations/row-updates, not counts of unique information sets or poker quality. The zero-own property is shared by worlds of a perfect-recall own row, so its regret changes directly check that zero own reach did not suppress counterfactual updates. The zero-other average positivity check is weaker: a row is included when **some** matching world has zero other reach, and its aggregate S can also increase from other compatible worlds. That positivity alone does not isolate the zero-other world's numerical contribution. The exact source formula and prior full numeric-row comparator provide the stronger evidence against opponent-reach-weighted averaging. No source defect was identified from this bounded control limitation.

| New reviewed source/report | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-dense-worlds/dense-v2.ts` | `cb282961a85c88cf6a7105f2ec0c6058380eebe797ab927baa71d7f62e59d45f` |
| `scripts/solver-accuracy-dense-worlds/check-dense-v2.ts` | `1a5929412457ce877424c5d38bb3e8c2beb1983ced6248bbe001af02d4374d64` |
| `scripts/solver-accuracy-dense-worlds/check-evaluation.ts` | `82b35ca9146c9ef9205d9d3d247677d23b9e2ef4662ea57515db0f5701605a90` |
| `output/solver-accuracy-dense-worlds/mechanical-controls-v2/artifacts/report.json` | `d7cf88a6b3b633a2906220aaa336a97b98021594659501c9706d50cc8dcfaaae` |
| `output/solver-accuracy-dense-worlds/response-controls-v2/artifacts/report.json` | `d537338c6d7aa36c1a07ab8060fcb2de97b1e781d8c92d56e81e59cce5b3beec` |

Both reports explicitly retain `pokerQualityExperimentStarted=false` and `broadGrade=null`. No recurrence or nonclairvoyant-evaluation discrepancy was identified under the stated contract. Full independent selected-profile replay and original all-player deviation assessment remain mandatory for any later strategy-quality experiment; the causal/scope/theorem limits above are unchanged.

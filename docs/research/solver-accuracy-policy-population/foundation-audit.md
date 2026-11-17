# Independent-product population foundation audit

Read-only mathematical/source audit, 2026-11-16. Audited`meta.ts`SHA256`e7f421b931cf8bf3cf47cbe6cb3b20d21443bb2aeb0175604d9091756f993380`against[meta-controls-v2](<F:/poker gto solver/output/solver-accuracy-policy-population/meta-controls-v2/artifacts/report.json>)and[rational-controls-v2](<F:/poker gto solver/output/solver-accuracy-policy-population/rational-controls-v2/artifacts/report.json>). Current source hashes and the rational report's fixture/Node-report links match. No tests, training, builds or processes were run/changed. This audit creates only this document; v1results and the mutable-limit[foundation-source-v1](<F:/poker gto solver/output/solver-accuracy-policy-population/foundation-source-v1/manifest.json>)remain distinct retained evidence.

## Mathematical contract and source result

For player populations of sizes`K_i`and independent normalized mixtures`x_i`, let`U_i(a_1,...,a_N)`be the supplied complete-policy payoff tensor. The required values are

`V_i(x)=sum_a U_i(a)*product_j x_j(a_j)`

`Q_i(b,x_-i)=sum_(a_-i) U_i(b,a_-i)*product_(j!=i) x_j(a_j)`.

The restricted best-response value is`max_b Q_i(b,x_-i)`, since any own mixed response is a convex combination of these pure values. Thus restricted gain is`max_b Q_i(b,x_-i)-V_i(x)>=0`. This argument works for arbitrary N-player/general-sum tensors, not only two-player zero-sum games. It is also the contraction used in OpenSpiel's pinned[N-player partial tensor dot](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/projected_replicator_dynamics.py#L24-L47)and[policy-value comparison](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/projected_replicator_dynamics.py#L128-L137). OpenSpiel's[NashConv](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191)uses original-game best responses; a population-restricted sum must not be silently substituted for it.

The[evaluator](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:18>)matches these formulas. Row decoding makes the last player vary fastest, with payoffs contiguous by player. For a row,`prefix[p]*suffix[p+1]`equals the product of every other player's mixture probability. Crucially it omits the responding player's probability without dividing by it, so zero-support pure alternatives remain available. Each other's action tuple contributes exactly once to each fixed own action. I found no dimension, independent-product, zero-support or restricted-response arithmetic discrepancy for valid normalized inputs within the numerical range discussed below.

A direct hand check independent of the prefix/suffix implementation is the2x3fixture: player0's pure values are`(-1,2)`and mixture`(2/5,3/5)`gives`4/5`; player1's pure values are`(1/5,-4/5,-9/5)`and its value is`-4/5`. Their restricted gains are`6/5`and`1`. The Fraction report agrees. The reported three-player coordination values`(5/8,5/8,-5/4)`and gains`(1/8,1/8,0)`also agree directly with the game's probability definition.

## Restricted versus original-game gap

If a separately qualified original-game response value is`B_i`, define population best`P_i=max_b Q_i(b,x_-i)`. The exact arithmetic identity is

`B_i-V_i = (P_i-V_i) + (B_i-P_i)`.

The[decomposition helper](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:39>)uses this identity correctly and rejects a response materially below an available population response. That check is necessary, not sufficient to establish that`B_i`is truly the original-game optimum. The caller must bind the same game, utility units, independent mixture and unpruned information-consistent oracle. A supplied learned response can remain below the true maximum even while exceeding`P_i`; this helper does not turn it into an upper certificate.

The singleton control is an important valid negative test: restricted gains are all zero, while the externally supplied original improvements are`(1/8,1/8,0)`. It correctly prevents trivial singleton meta-success from certifying the original game. There is no poker oracle or extensive-game policy-aggregation implementation in this foundation. Future poker work must separately qualify payoff tensors, whole-policy mixture/own-reach semantics and full-game response values.

## Complete finite-grid search

A K-action simplex with denominator`m`contains the weak compositions of`m`into K nonnegative integers, counted by`C(m+K-1,K-1)`. The[simplex recursion](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:7>)selects each coordinate from zero through the remaining mass and assigns the remainder to the last coordinate. Induction gives every composition once. The joint recursion in[searchGrid](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:29>)enumerates the Cartesian product of those grids, checks its planned count and never returns a partial best result after deadline failure.

The comparison minimizes maximum restricted gap first, summed restricted gap second, and leaves an exact floating tie at the first enumerated point. This is deterministic complete search of the declared grid under its floating computations, not continuous-simplex optimization, a unique Nash selection or an exact-arithmetic ranking theorem. The1331-point coordination result is a valid restricted global optimum: gaps cannot be negative and the returned point has zero gaps. A positive grid minimum does not prove no equilibrium exists between its points.

## Resource and numerical boundaries

The v2constructor copies/freezes limits and dimensions and copies payoff input; this repairs the earlier mutable-limit contract without overwriting v1evidence. Profile/grid products are guarded as safe integers before full grid enumeration. `declaredScalarTerms`counts candidate/profile/player payoff cells; it is not the number of all arithmetic operations or peak memory. Deadline checks apply cooperatively to`searchGrid`before grid construction, every256candidates and at the end. Constructor/evaluate do not enforce a deadline, and one grid-generation/evaluation chunk can overshoot it. A hard process budget remains a separate caller obligation.

There is one concrete generic numerical contract hole in the audited v2source. [Finite checks](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:25>)cover values and pure values before subtraction, but not resulting gaps or their sum. A source-level example, not executed here, is a2x1game with flattened payoffs`[-1e308,0,1e308,0]`and mixtures`[[1,0],[1]]`. All inputs, values and pure values are finite, yet player0's subtraction yields positive infinity. [responseGapDecomposition](<F:/poker gto solver/scripts/solver-accuracy-policy-population/meta.ts:41>)likewise lacks finite-result checks after differences. This is outside current poker-scale fixtures and does not create a false finite-gate pass, but it contradicts an unrestricted finite-output expectation. A later isolated revision should either bound utility magnitudes explicitly or reject nonfinite individual/summed gaps and decomposition results, with retained edge controls. This audit does not edit the source.

For ordinary magnitudes, normalization tolerance`1e-12`, inconsistency tolerance`1e-9`, negative-gap clamping and double arithmetic remain explicit numerical approximations; no formal floating interval certificate follows. The [Fraction implementation](<F:/poker gto solver/scripts/solver-accuracy-policy-population/check-rational.py>)uses separate Cartesian products and exact multiplication excluding the responder, providing useful independent evidence for its five fixtures. The9player fixture is all-singleton, so it does not exercise nontrivial9player mixture contraction; source algebra supports the general loop, but future coverage could add a nontrivial9player case. These controls do not validate all tensors, all grid minima or poker strategies.

## Disposition

The independent-product and complete-grid mathematics are sound for the declared finite normal-form task, subject to the numerical hole and resource limits above. Preserve v1/v2sources/results and address the finite-gap overflow before promoting a general finite-output contract. A planned v3would add finite-result rejection and a nontrivial9player fixture; its implementation/runtime verification is pending and is not covered by this v2audit. Poker work remains gated on the root-index140jobs/280outputs being complete, audited and sealed. This foundation has no production imports and supplies no broad grade; all64ordinary-practice categories remain ungraded. Original-game deviations, actual dispatch, legal wagers, hidden-information boundaries and whole-hand repeated re-solving remain separate required verification work.

## V3 addendum — 2026-11-16

Subsequent read-only review qualifies v3`meta.ts`SHA256`700ad877b33038e83b4cb6a72481bceddfddb2e65b2bfa9045739ad64ec10e54`. The v2bytes are retained in[foundation-source-v2](<F:/poker gto solver/output/solver-accuracy-policy-population/foundation-source-v2/manifest.json>); the preceding v2findings remain historical evidence.

V3rejects nonfinite individual restricted gaps, their sum, and every decomposition difference using`PopulationLimit`, addressing the concrete finite-input overflow hole above. It also requires a numeric, non-NaN deadline. The valid-range product/prefix/suffix, pure-response, gap and grid formulas are otherwise unchanged. The minimized controls separately exercise individual-gap overflow, finite-gap sum overflow and response-difference overflow; they do not substitute for the normal-magnitude fixtures.

The[meta-controls-v3](<F:/poker gto solver/output/solver-accuracy-policy-population/meta-controls-v3/artifacts/report.json>)and[rational-controls-v3](<F:/poker gto solver/output/solver-accuracy-policy-population/rational-controls-v3/artifacts/report.json>)now contain six fixtures, including a genuinely mixed9player binary tensor with512profiles and positive denominator5mixtures. The unchanged separate Fraction implementation checks its values, all pure-response values and gaps. Current source/fixture/report hashes match, and the existing meta/rational/typecheck-v3receipts all record exit0. I reviewed these records and source without rerunning them.

The stated v2overflow defect is corrected in this reviewed revision. Cooperative deadline/scalar-work limits, floating tolerances, restricted-versus-original-game separation and all poker gates remain unchanged. This is mathematical-foundation evidence only, with no poker training, original-game quality or production-adoption claim.

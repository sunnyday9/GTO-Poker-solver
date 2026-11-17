# Exact updates for a finite private continuation menu

Date: 2026-11-15. This is an isolated research implementation. Production remains `general-range-dcfr-v6`; broad accuracy remains partial.

The [pinned TexasSolver range traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) remains the heads-up implementation reference. Its two-player machinery supplies no multiplayer or ICM convergence theorem. The [previous primary-source investigation](../solver-accuracy-continuations/primary-source-frontier.md) explains the distinction between complete private continuation policies, practical multiplayer search and guaranteed two-player safe solving. This operator is a project implementation for declared finite river fixtures, rather than a port or a verified broad blueprint.

## Representation

`scripts/solver-accuracy-exact-menu/exact.ts` builds a bounded public betting tree and enumerates compatible physical private-card worlds. Chance mass is the product of authored range weights conditioned globally on card compatibility. Folded and all-in seats retain their cards and payoff effects. Terminal stacks use the current corrected pot-eligibility settlement; ICM retains all configured players.

At action depth zero or one, each active player privately commits to one complete continuation policy. Each option receives only an actor observation: own cards, revealed river board and public betting data. It never receives another player's cards or a full physical deal. Separate terminal evaluation may know that deal.

For a frozen menu strategy `sigma`, the behavioral probability of an opponent's current action is a mixture with option weights proportional to:

`sigma(option | own hand, public cut) * product(option probability of that player's own past continuation actions)`.

This conditions only on that player's own actions. Other players' action likelihoods do not belong in the private commitment posterior. Log likelihoods handle zero policies; zero own reach has the existing declared uniform behavior. The implementation precomputes actor-view option probabilities and own-action log likelihoods for each public decision and compatible own hand.

For target player `p` and option `k`, backward induction evaluates its fixed option against all opponents' frozen behavioral mixtures. This costs one subtree pass per target/option, avoiding a Cartesian enumeration of joint menu choices. It is valid for these independent private commitments and perfect-recall public histories; it is not a factorization of arbitrary correlated hidden recommendations.

## Regret and average weights

Let `mu(w)` be normalized physical-world chance mass, `h_p(w)` the target's hand, and `R_-p(w,C)` opponent-prefix reach before cut `C`. The target's menu action value at hand `h` is:

`q(h,k) = sum[w: h_p(w)=h] mu(w) * R_-p(w,C) * V(w,p,k)`.

The regret delta subtracts `sum_k sigma(h,k) q(h,k)`. At cutoff one, opponent-prefix reach includes the root action probability precisely when the target is not the root actor. Root ordinary-action regrets integrate the target's own downstream commitment as well. Every policy remains frozen for the entire simultaneous update.

Average-policy sums use unconditional own-hand chance mass and own-prefix reach, including histories where opponents have zero reach. To reproduce the explicit hidden-selector tree's raw sums, the menu weight additionally includes `K^j`, where `j` players choose before the target in the hidden selector order. Summing their unweighted hidden histories creates that multiplicity; their probability-weighted reach sums to one for regrets. The multiplier is constant for that information set within a fixed library, so it cancels when normalizing the average. Dropping it would fail raw operator conformance despite sometimes leaving normalized averages unchanged.

All deltas receive linear iteration weight `t`. Numeric state commits only after full evaluation, deadline checks and validation of every resulting regret/sum. Aborted updates preserve committed strategy state and iteration count. Derived work buffers and diagnostic pass counters may change. A final bounded commit is not interrupted midway.

## Bounds and conformance

Default limits are raw private support product4096 (checked before world enumeration),20000public nodes,250000information sets,16000000double cells and256public actions along a path. Numeric-cell accounting covers persistent typed buffers, including regret/current/delta arrays and per-world utilities; it does not claim to measure the entire JavaScript heap. Timed children separately cap the Node heap at2GB and have120second external timeouts. Capacity limits stop computation rather than changing legal wagers.

`exact-check-v2/artifacts/report.json` records40controls and80frozen updates. They compare directly with production `chanceCfrIteration` on the actual explicit private-menu tree, integrating all compatible physical worlds while freezing the same initial policy across them. Controls include nonuniform/pure starting rows, zero-opponent-reach branches, weighted blockers, folded seats, all-in side pots, chip/ICM objectives, cutoffs0/1, stochastic/fixed policies, first/last policies and exact-response witness options.

Maximum absolute errors are2.132e-14for regrets,7.106e-15for raw sums and3.331e-16for behavioral lifts. Seven deadline/resource checks pass, including a deadline injected after option evaluation starts and a successful subsequent update. This establishes the finite operator relationship, not an independent new proof of poker settlement or a multiplayer equilibrium guarantee. The earlier independent terminal/rules audits remain necessary.

Isolated TypeScript checking passes in `typecheck-v3` and `typecheck-v4`. The preserved `typecheck-v2` failure was a readonly callback return in the benchmark adapter; copying its result into a mutable array fixed that adapter. The earlier conformance run is retained in `exact-check-v1`.

Exact simultaneous updates and sampled balanced-player updates differ in schedule and work per iteration. A timed comparison tests practical optimization headroom when sampling is removed; it cannot attribute every strategy difference solely to estimator variance. Iteration counts are not interchangeable, and no multiplayer/ICM monotonic convergence claim follows.

# Utility baselines and positive-support action sampling

Date: 2026-11-15. Experimental implementation; production remains v6 and broad accuracy remains partial.

The [pinned TexasSolver action/range traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) uses two-player opponent indexing and range vectors. It remains the heads-up structural reference, not a multiplayer/ICM oracle. This stage investigates the private-deal sampling branch used by the broader project.

[Davis, Schmid and Bowling, ICML2020, §3](https://proceedings.mlr.press/v119/davis20a/davis20a.pdf) describes recursive baseline-corrected utility estimates and their unbiasedness. Its positive sampling-support assumption matters here. [Schmid et al., AAAI2019](https://ojs.aaai.org/index.php/AAAI/article/view/4048) is the earlier baseline-method reference. The author's alternate PDF timed out during this investigation; the publisher abstract and ICML paper were available. No published speedup is assumed to transfer to this implementation, and no multiplayer convergence theorem is inferred.

## Operator

Let `sigma` be the frozen strategy at a decision, `q` a positive proposal over all legal actions, `A` its sampled action, and `b[a]` a prediction fixed before the draw. Recursively estimate each action by:

`u_hat[a] = b[a] + indicator(a=A) * (child_estimate - b[a]) / q[a]`.

Return `sum_a sigma[a] * u_hat[a]`. Conditional on the current physical world and history, the correction has expectation equal to the true child value for any finite prediction. Predictions may be poor or shared across states. No prediction replaces a downstream policy or terminal utility, and corrected utilities themselves are not clipped.

External sampling enumerates the updater's actions and uses the correction at sampled opponent nodes. Outcome sampling uses it at sampled updater and opponent nodes. At an updater node the regret multiplier remains `chanceImportance * opponentPrefixReach / proposalPrefixReach`; the own-average multiplier remains `chanceImportance * ownPrefixReach / proposalPrefixReach`. The proposal prefix includes every sampled action, including the updater's past actions. The current action's proposal enters its action estimate, not its prefix weight. All actions have positive proposal probability even when their strategy probability is zero.

Own exploration is.6for outcome sampling; opponent exploration is.1for either traversal. External updater actions are enumerated. Linear iteration weights and signed regrets remain; this stage does not adopt CFR+.

`operator.ts` freezes the whole prediction table for each update. Sampled child estimates produce pending learning observations, committed only after the strategy update and every numeric result have been validated. An exponentially weighted action prediction uses alpha.25. The benchmark clips predictions to the sum of starting chips or sum of payouts, in the appropriate utility units. Any clipping changes prediction quality, not the estimator's mean. Full caches retain existing rows and use zero predictions for unseen keys; they do not remove wagers or stop otherwise valid training.

Strategies retain exact own cards, current visible board and full public history in their original information keys. Public prediction keys share target-player utility estimates over own hands; own prediction keys add that target's exact hand. Both include exact current board/public history and target identity. Neither reads actual other-player cards or future board cards. Sharing these utility predictions does not merge strategy information sets.

Allocation, prediction changes, numeric regrets/sums and traversal RNG commit atomically. Profile abort checks also restore private-deal RNG and attempted clocks. Derived immutable public caches and diagnostic counters may record work. Persistent prediction caches are bounded separately from250000strategy rows and8192public nodes. Timed children cap Node heap at2GB; the general prototype caps visits at4096, while the actual production-path outcome diagnostic retains512.

## Chance and update schedule

`sampler.ts` implements the current production private proposal: a stratified root combo, sequential compatible opponent cards, then a uniform unused-card runout. Importance multiplies the root weight times root range size and all conditional-compatible opponent masses. This estimates unnormalized compatible product-prior mass; the global compatibility normalizer is a common constant. A null-support draw is counted once, without retrying until success. Exact frozen-cycle checks do not establish a per-draw iid theorem for deterministic stratification while policies evolve.

Seven live-production sampler/RNG controls compare32draws each bitwise; six independent finite river enumerations verify weighted proposal mass for every compatible world within floating precision. Eighteen fixed64attempt controls compare public caches on/off bitwise, cap prediction rows, and exercise clipped learning. Deadline and row-budget aborts preserve the profile checkpoint; impossible joint draws advance only the attempted clock.

The separate profile intentionally compares identical sampling/schedules among baseline modes. It does not reproduce production full-action or heads-up-vector dispatch; v6 remains an external control. Its broad-range outcome path uses positive opponent exploration, which differs from production v6.

## Conformance and the support defect

`operator-check-v2` exhaustively enumerates24proposal-tree controls across three updaters, external/outcome traversals and disabled/poor/shared/perfect predictions, with chance importance.37and iteration weight7. Means match an independently enumerated full-CFR operator within6.662e-15. The game includes a repeated updater information set and zero opponent policies. Perfect predictions remove root tail-value variance here; prefix visitation and downstream regret variance can remain. Baseline-free external updates reproduce the actual production external operator bitwise for32updates. Five abort controls and bounded learning/clipping pass.

The support diagnosis additionally runs the actual production `OutcomeCfr.episode`. An opponent's current policy is `[0,1]`. The updater's strategy after each public reply is `[.3,.7]`, with existing historical average sums `[1,9]`. Literal full CFR adds `[.3,.7]` to the own-reach sums at both replies. Production samples opponents directly from their strategy, so it never visits reply0and adds `[0,0]` there. The maximum missing contribution is.7. Its counterfactual-regret mean remains correct in this control: zero-opponent-reach regrets should be zero. The finding concerns average contributions, rather than proving that all regret estimates or current payoffs are biased.

Positive opponent proposals restore the required average mean in exhaustive enumeration, without learned baselines. The report preserves both the original control and the follow-up with existing historical sums. This is a concrete finite estimator defect in the production outcome branch; it does not itself prove that correcting it improves every strategy-quality benchmark.

`positive-general.ts` is an explicit test-only trainer seam: actual GeneralSolver sampling, dispatch, public caches and keys remain. Only outcome episodes use the positive-proposal operator with prediction disabled. Eleven fixed64update controls confirm that heads-up/full-action/external paths remain bitwise unchanged and the two broad paths exercise the replacement. Reflection is asserted at runtime and is not a proposed production architecture. Production source and method identities remain untouched pending scope-matching validation.

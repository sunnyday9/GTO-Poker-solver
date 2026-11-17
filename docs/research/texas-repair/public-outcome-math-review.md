# Public-action outcome sampler review — 2026-11-13

Status: exact proposal-expectation controls passed for the inspected sampled branch; no double counting of action-proposal importance was found. Actual `GeneralSolver` zero-joint rejection/pruning and the existing sparse-clock/abort/cache checks passed on this revision. This is local mathematical conformance, not broad preflop strategy certification. No production source or existing benchmark result was changed by the reviewer.

## Why the coefficients are consistent

Let `q(a|h)` be the uniform **public** proposal at a node and let `Q(prefix)` be the product of proposals before that node. All private hands use the same proposed action. Reach vectors retain actual strategy probabilities only; proposal probabilities are excluded from reach.

- A child returns a suffix-importance-corrected counterfactual value. Dividing that value by the current `q` supplies an unbiased sampled current-action value.
- At a target-player node, multiplying the sampled value by that hand's actual `sigma(a)` supplies the sampled node value. Subtracting it from the sampled one-hot action-value vector yields the local regret estimator.
- Multiplying that local regret by `1/Q(prefix)` cancels the probability that the public sampler visited the node. Opponent strategy reach remains in the utility vector; target-own strategy reach is correctly excluded from counterfactual regret.
- Average-strategy increments use `ownReach * sigma(all actions) / Q(prefix)`. They include prior own strategy reach and exclude opponent strategy reach. They do not need an extra current-action `1/q`, because the whole current action distribution is recorded whenever the node is visited, before sampling its outgoing action for this purpose.

There is therefore one correction for the prefix, one for the chosen current action in value/regret, and the suffix corrections carried by recursion. Adding `q` to the reach vectors as well would double count the proposal; the inspected implementation does not do so. Public board sampling remains the independently proposed/full-runout construction reviewed in [range-profile-math-review.md](range-profile-math-review.md).

## Exact independent expectation test

`output/texas-repair/review/public-outcome-expectation.ts` enumerates **all five complete public proposal leaves** of a real four-decision heads-up river check/bet/fold/call tree. Their probabilities are `[1/4,1/8,1/8,1/4,1/4]`, summing to one. The longest branch contains a target action, opponent action and another target decision, exercising prefix correction at both actors and same-target descendants.

The test uses four weighted private combos per player, partial/complete card collisions, different nonuniform action distributions for different private hands, and independent literal terminal payoff matrices. An independently written full recursion computes expected vector values, every target node's raw regret deltas and own-reach average deltas. The production sampled `walk` is then run once for every proposal leaf without committing or training; exact proposal-weighted means are compared.

Both target players were tested with ordinary positive policies and with exact zero-probability actions. Every configuration agreed within **5.551115123125783e-17** for values, regrets and average sums. The zero-probability variant also checks that uniformly proposed counterfactual branches remain measurable when actual target reach is zero. Native exit was 0, with no source drift. JSON, raw logs and receipt sit alongside the harness. This is an estimator expectation test, not a convergence test.

## Existing controls rerun on the sampled revision

The same artifact also confirms that actual `GeneralSolver` rejects `AsAd` versus `AsAd` and prunes an impossible own combo from `AsAd,KcKd` versus `AsAd`, yielding one feasible combo per player. This closes the production-path zero-joint defect while preserving its original accepted reproduction.

The sparse-clock, two abort and 10,000-pass narrow cache controls were rerun into new `vector-clock-cache-outcome.*` artifacts. Results:

- Lazy skipped-round DCFR arrays exactly matched the dense recurrence, including both regret sign crossings.
- Resource and deadline aborts committed zero regrets/sums/visits/rounds/passes.
- The actual layout cache stopped at 8,192 entries; 2,244,608 accounted bytes matched entry accounting and remained below 16 MiB.
- Native exit 0; no source drift. The 10,000-pass portion took approximately 286 ms, which is a control execution observation, not an engine-strength or general timing claim.

The clock/cache rerun bound `range-profile.ts` SHA256 `3cd784e12268ab0265ddba1f1174663fe75d9b0083c61df5cb750c5890c06de5`.

## Remaining boundaries

Lazy public-node storage, table buffers, layout buffers and proposal-magnitude limits remain explicit resource limits. Uniform public-action proposals can have substantial variance on deep paths; an unbiased raw estimator does not guarantee accurate play after five seconds. The prescribed DCFR catch-up clock is separately checked, but the full-tree paper's convergence theorem must not be presented as a certificate for this particular finite-budget sampled implementation.

A narrow direct-constructor validation caveat was reported: the inspected `RangeProfileCfr` feasibility check considers card compatibility without checking positive weight/board validity itself. Direct callers supplying zero-weight filler combos can make a nominally compatible list despite zero positive joint mass. Production `GeneralSolver` filters zero/blocked combos before construction and passed rejection tests. Either strengthen that exported constructor's guard or document/enforce its already-normalized, board-compatible positive-prior precondition; do not weaken the production gate.

For the lazy path, `estimatedRows=Infinity` makes the current fallback-rate diagnostic evaluate to 1. This is a conservative unknown-coverage placeholder, not a measured 100% fallback rate. It should be explained as unavailable/unknown coverage when interpreting results. Deadline checks also remain coarse; post-traversal expiry prevents stale commits but does not establish a hard wall-time ceiling for every broad-range operation.

Fresh held-out evaluations should freeze this implementation and evaluate actual profiles at their real budget, retaining untrained continuations, invalid inputs, resource exits and any unsupported preflop/multiway/ICM strata.

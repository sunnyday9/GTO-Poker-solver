# A finite direct-deviation candidate: independent-population response expansion

Research proposal, 2026-11-16. No implementation, experiment, existing-file edit or production change is part of this note. The exposed[finite witness](<finite-deviation-diagnosis.md>)shows why adding more visited rows or changing to current policy is insufficient: the resulting independent profile still admits large legal unilateral gains. The next isolated candidate should optimize and verify those gains directly.

## One proposed experiment

Use a small **exact-oracle PSRO variant**: retain a population of complete legal policies for each player; compute its full expected-payoff tensor; search independent population mixtures for low maximum restricted deviation gain; then evaluate every player's exact best response in the original finite game. Add profitable outside responses to the populations and repeat within a frozen resource cap. Do not deploy the separately computed responses as one new profile.

This is a deliberately bounded, derived variant of policy-space response oracles, not a claim that a published algorithm guarantees multiplayer Nash convergence. The original PSRO paper uses response oracles, payoff tables and meta-strategies (Algorithm1), and reports two-/three-player poker NashConv experiments rather than a universal multiplayer convergence result ([Lanctot et al.2017, Algorithm1/§4.2](https://proceedings.neurips.cc/paper_files/paper/2017/file/3323fe11e9595c09af38fe67567a9394-Paper.pdf#page=4)). Here exact finite evaluation replaces learned oracles and noisy payoff entries, while an explicit bounded grid replaces an assumed Nash meta-solver.

## What the official implementations actually support

All OpenSpiel source links below are pinned to`28400651ad397e075c5dbfeb1f11fe5d0651a8cf`.

- [nash_conv](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191)computes each player's best-response value minus its on-policy value and sums the improvements over all players. Its separate`exploitability`function explicitly requires a two-player constant-sum sequential game. Use the individual gains and their sum; do not divide multiplayer gains by two and call that the vendor metric.
- [PSROSolver](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/psro_v2/psro_v2.py#L13-L29)is an N-player/general-sum implementation over policies from an underlying game. Its[defaults/options](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/psro_v2/psro_v2.py#L62-L117)include AlphaRank and joint-strategy sampling, so calling the default constructor does not establish our required independent-product semantics.
- The named[nash_strategy](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/psro_v2/meta_strategies.py#L104-L125)rejects games with other than two players and invokes a zero-sum matrix-game LP. It cannot solve this three-player meta-game. The[PRD meta option](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/psro_v2/meta_strategies.py#L137-L157)and[N-player PRD implementation](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/projected_replicator_dynamics.py#L114-L142)can propose mixtures, but such support is not an original-game Nash certificate. For this first proof use a small explicit grid and inspect its actual residual instead.
- The[exact response oracle](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/psro_v2/best_response_oracle.py#L84-L150)aggregates opponent populations before best-response computation. Its[constructor](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/psro_v2/best_response_oracle.py#L28-L81)also exposes probability-cut/tolerance options; an exact qualification must disable pruning and qualify tie handling. A learned approximate response remains a profitable-deviation lower-bound test, never an upper certificate merely because it found no gain.

TexasSolver remains the dense heads-up action/range reference ([pinned action recurrence](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L408-L524)). Neither its two-player recurrence nor its quality display supplies an N-player meta-solver or a broad ICM guarantee.

## Why a restricted meta-solution needs an outside oracle

Let`Pi_i`be player`i`'s population,`x_i`its distribution, and`x`the independent product over complete policies. Define

`r_i = max_(pi in Pi_i) u_i(pi,x_-i) - u_i(x)`

`d_i = max_(legal tau_i) u_i(tau_i,x_-i) - max_(pi in Pi_i) u_i(pi,x_-i)`.

Then the original finite-game unilateral gain is exactly`g_i=r_i+d_i`. This identity is this note's derivation. Restricted meta optimization controls`r_i`; full-game response expansion measures and addresses`d_i`. A singleton population has`r_i=0`even for the badly exploitable current witness. Therefore a restricted meta-Nash result alone must fail acceptance there. Adding a response makes the previously hidden deviation available to the next restricted search, without claiming monotonic improvement or eventual convergence.

Optimize the pair`(max_i r_i, sum_i r_i)`lexicographically on the declared grid, with deterministic tie-breaking. After each chosen candidate, compute all`g_i`again against its fixed others. Accept only the original-game per-player upper-gain gate, with the declared numerical allowance; a decrease in the sum cannot compensate for one player remaining above its gate. A duplicate response, coarse grid, exhausted population cap or increased outside gain is an explicit stalled/failed experiment, not proof that no equilibrium exists.

## Mixture semantics are part of the algorithm

Choose each player's component policy independently once per hand. Do not draw one shared joint population index, disclose an opponent's component identity, resample components at every action, or simply average action rows. Those are different strategies.

For exact own/public information set`I`, the realization-equivalent behavioral lookup is

`sigma_i(a|I) = sum_pi x_i(pi)*reach_i^pi(I)*pi(a|I) / sum_pi x_i(pi)*reach_i^pi(I)`.

Only that player's policy reach enters this mixture. Specify a legal fixed fallback when the denominator is zero. This is the structure in OpenSpiel's[policy aggregator](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/policy_aggregator.py#L154-L165)and[own-action reach recursion](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/policy_aggregator.py#L209-L244). Its tiny smoothing constant is an implementation choice, not something to copy without checking its effect. Use exact full-history own-information rows for the proof even if a baseline component shares context rows; do not assume an imperfect-recall context key supports realization-equivalent aggregation.

Best response must maximize **after** integrating hidden opponent component choices and compatible private hands. Maximizing once per revealed component would give a clairvoyant relaxation. Policy-space mixing is normal-form mixing over complete extensive-game strategies; preserving the original own/public information and own-reach aggregation is the bridge back to imperfect-information poker. It is not a reason to expose hidden state or change wagers.

## Bounded proof-of-concept and acceptance

Freeze this proposed development sequence before running it:

1. Verify the tiny three-player coordination counterexample from[the convergence audit](<convergence-boundary-audit.md>): independent averaged marginals retain positive gains, whereas the grid includes a coordinated pure equilibrium with zero all-player gain. This validates the objective/independence semantics, not poker strength.
2. Use the exposed65-world/150-public-node river witness as a development fixture. Start one baseline component per player, obtain all exact full-game responses, and expand to at most two policies/player. Build all eight expected-payoff entries, search denominator10simplex grids, then evaluate the resulting original-game gains. If needed, append one further unique response/player, stopping at three policies/player. Keep all previous responses rather than overwrite them.
3. With three policies/player the tensor has at most27entries; each denominator10simplex has66points, hence at most`66^3=287496`joint grid candidates. These counts bound tensor/grid work, not time or tree/response cost. Freeze maximum expansions, oracle calls, heap/deadline and evaluation rules. Report every original gain, restricted residual and outside gap; no budget-based deletion of a failed player or case.
4. Before poker outcomes, check tensor expectations against direct independent whole-policy mixtures and the behavioral aggregate, including at least two decisions by one player. Test that observing one's first action changes its component posterior correctly. Test hidden-component best responses against a brute-force information-consistent oracle; include the singleton-population false-positive case, zero-reach fallbacks, private-hand invariance, chip conservation, ICM payout conservation and deterministic ties. Use product probabilities explicitly; do not reuse one drawn component index across players.
5. Once mechanics/development are fixed, author fresh three-player weighted chip-EV and ICM fixtures with different public positions/ranges, freeze gates and run all cases. Require each computed full-game gain plus its declared sensitivity allowance to stay within the unchanged1%pot/payout-pool gate; report this as restricted numerical qualification, not a formal interval or broad certificate. Keep earlier failures, passing-to-failing regressions and all resource stops visible. If only a local development improvement is obtained, report that exact limit and retain partial status.

This first candidate deliberately uses exact finite oracles rather than claiming learned response training closes the full deviation gap. It does not certify unrestricted integer-wager NLH beyond the oracle's declared wager game or validate repeated re-solving. The fresh witness would take GeneralSolver's complete-action path, whereas its root-index quality run forces outcome sampling; real-dispatch root-index conformance and source-bound worker/save tests remain separate prerequisites before adoption.

The direct population grid scales poorly: payoff profiles grow as the product of population sizes, full-game response cost grows with hidden worlds/public trees, and simplex-grid search grows exponentially with player count. Replacing these exact pieces with broad sampled/learned approximations creates new error obligations and restores only lower-bound attack evidence unless a valid upper bound is supplied. A successful three-player proof can justify a next research stage; it does not narrow or complete the six-/nine-player broad-accuracy objective, license a gameplay cap, or turn independent product mixtures into guaranteed multiplayer Nash solutions.

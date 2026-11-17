# TexasSolver source comparison and sampler diagnosis — 2026-11-14

Status: primary-source review completed. No production file or historical result was changed by this research task. Findings are architectural and mathematical evidence; the parent task separately runs reproductions, ablations and acceptance tests.

## Source identities

The public GitHub APIs resolved TexasSolver master to **`00f4f16d1c11af53d3b32d04f27432616d50cdde`** and OpenSpiel master to **`4956843d7375e29a4c986425c66f897d7ac15340`** at retrieval. Complete API responses, immutable raw files, byte counts and SHA256 hashes are retained under `output/solver-accuracy-texas/source-research-v1/`; see `manifest.json` and `supplemental-manifest.json`. The old native-console source pin remains unchanged at `02c8021ee1307c18aa1e76b772c6ae1451601bc6`.

Only public authored source was downloaded. No owner histories, jobs, cached strategies, GUI or browser profile was used.

## What is useful in TexasSolver

TexasSolver operates on complete private-range vectors, visits every declared betting action, and integrates public chance with card-removal masks. Every outer iteration updates both players, and periodic best-response computation provides its numerical stopping criterion. Its code fixes the player count at two and repeatedly uses `1-player` for the opponent; it is not a six-/nine-player ICM reference. These facts appear in [constructor lines 19–48](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L19-L48), [chance traversal lines 229–345](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L229-L345), [action traversal lines 408–525](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L408-L525) and [training/stopping lines 769–821](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L769-L821).

The project already implements much of that heads-up vector structure in `RangeProfileCfr`. The remaining measured multiplayer failures use its other method, private-deal outcome sampling. The transferable next experiment is to traverse more betting actions per sampled private world, especially every updating-player action, while keeping all legal re-raises and information-set boundaries.

### Do not copy the vendor average blindly

The reviewed header defines alpha 1.5, negative-regret multiplier 0.5, gamma 2 and theta 0.9. `updateRegrets` adds regret, discounts the result, then averages the newly updated strategy using an exponential theta recurrence; its reach multiplication is commented out. That differs from this project's own-reach-weighted published DCFR average. Matching names does not establish matching operators. See [parameter lines 20–23](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/include/trainable/DiscountedCfrTrainable.h#L20-L23) and [update lines 89–130](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/trainable/DiscountedCfrTrainable.cpp#L89-L130). No evidence from this comparison warrants replacing the local average recurrence with the vendor's, particularly for sampled multiplayer updates.

## Important old-console denominator discrepancy

The old reviewed console pin subtracts **two** private cards from the public deck count in both training and best-response chance traversal. Current reviewed master subtracts **four**. The old and new pins are not interchangeable or byte-identical; `previous-pin-comparison.json` records their hashes. Sources: [old training line 229](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/solver/PCfrSolver.cpp#L229), [old best-response line 118](https://github.com/bupticybee/TexasSolver/blob/02c8021ee1307c18aa1e76b772c6ae1451601bc6/src/solver/BestResponse.cpp#L118), [new training line 237](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L237) and [new best-response line 122](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/BestResponse.cpp#L122).

For one fixed compatible heads-up private deal, a flop has 45 legal turns and 44 legal rivers. Dividing by 47 and 46 instead yields total conditional runout mass `45*44/(47*46)=990/1081`, rather than one. On the turn the analogous mass is `44/46=22/23`. This is an independently derived normalization check, not a claim that the public commit itself establishes the accuracy of every current native export. The project's vector implementation already uses `52-boardLength-4`; no corresponding local denominator patch is needed. The old native binary must continue to qualify against the independent evaluator on each matched game. Its self-reported exploitability cannot override independent failed reference qualification.

## Local causes supported by source inspection

The immutable pre-fix baseline is `output/solver-accuracy-next/broader-v2/source/`. Its general solver chooses full-action traversal only when a public preflight fits 512 visits, so the retained 2,641-/4,609-node river trees use outcome sampling. Its target scheduler assigns half of attempts to the root actor and splits the other half across other active players. With six active players each other player gets roughly 10%; with nine each gets 6.25%. This is a finite-budget allocation issue, not proof of a biased regret estimator. See baseline `src/solver/general-solver.ts:95–98,120–130` and the prior frozen broader report for measured node counts.

The outcome sampler explores only one updating-player action per episode. Late counterfactual and average updates contain products of inverse proposal probabilities. This can leave high variance and untrained information sets even when root coverage looks complete. The baseline's regret prefix and own-reach average formulas structurally match OpenSpiel's zero-baseline outcome sampler; this review found **no demonstrated arithmetic error in those formulas**. Compare baseline `src/solver/outcome-cfr.ts:67–75` with [OpenSpiel's estimator/update lines 104–153](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/outcome_sampling_mccfr.py#L104-L153). Exact proposal-path tests remain necessary before replacing an estimator.

## External-sampling derivation for a candidate change

OpenSpiel's external sampler enumerates all updating-player actions, samples opponent actions, and returns their strategy-weighted values. Its comments explicitly warn that its simple multiplayer averaging omits other sampled-player corrections and can leave averages stale behind zero-probability actions. Its full averaging mode therefore performs a separate all-action own-reach pass. See [averaging discussion lines 34–50](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py#L34-L50), [full averaging lines 71–108](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py#L71-L108) and [regret traversal lines 111–177](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py#L111-L177).

For the candidate implementation, fix an updating player `i`. Let `W` be the existing unnormalized private-deal importance, `rho_i` its own policy reach, `rho_-i` all opponent policy reach, and `Q` the product of sampled opponent proposal probabilities before a node. Updater actions are enumerated, so they do **not** enter `Q`. The following equations are this review's derivation for the existing game interface:

- At opponent `j`, sample `a ~ q_j`; return `sigma_j(a)/q_j(a)` times the child's estimate. Omitting this tail correction is biased when proposal and current policy differ.
- At updater `i`, recurse through every action, then return `V = sum_a sigma_i(a)*V_a`.
- Updater regret delta: `W*rho_-i/Q*(V_a - V)`.
- Updater average delta: `W*rho_i/Q*sigma_i(a)`.

When opponents are sampled directly from their policy, `rho_-i/Q` is one. With a positive mixture proposal, retain both quantities explicitly; their ratio generally differs from one. Fully enumerated updater actions must not receive a sampled-action inverse probability. All regret and average deltas should commit only after the full updater traversal completes.

Positive opponent proposals also matter for canonical own-reach averages: an information set can have positive own reach even when an opponent's current policy makes its public path unreachable. An exploratory opponent proposal can visit that path; its regret prefix becomes zero while its own-reach average is still updated. Early-returning on zero opponent policy/reach would discard those average contributions. Exploring only the updater does not solve this support issue. A proposed exploration level such as 0.1 is an empirical tuning choice, not a convergence or finite-budget guarantee.

Do not average every actor using the updater's scalar `rho_i`: a different actor has a different own reach. Updating only the updater's rows on balanced turns avoids accidentally averaging the same actor with an incorrect reach or uncontrolled multiplicity. A separate bounded all-action average pass is another sound design, at additional work. Both designs require explicit tests for multiple sampled opponents and zero policy actions.

### Independent rational check

`external-weight-rational-check.json` enumerates a three-player toy using exact fractions, importance 2.3, updater root policy `(0.4,0.6)`, opponent policies `(0,1)` and `(0.2,0.8)`, and positive 0.1-mixture opponent proposals. Expected external root regrets equal full-action regrets exactly: `(621/125,-414/125)`. A later updater average with own reach 0.4 and action probability 0.3 has expectation `69/250` at each tested hidden opponent path, including the path behind the zero-policy opponent action. This validates the algebraic correction in the toy; it does not replace production operator tests or independent poker gain measurements.

## Recommended acceptance order

1. Keep the existing fixed-update three-failure reproduction as a red-capable check. Separate balanced-scheduling and action-traversal ablations; do not attribute both gains to one mechanism.
2. Before any new sampler is adopted, enumerate its proposal paths on a multi-player toy and compare expected full regret/average deltas with full-action CFR. Include zero policies, non-unit private importance, multiple opponent prefixes, and nontrivial updater own reach.
3. Repeat five-second and fixed-update independent river gain measurements with all old failures retained. Record resource stops and incomplete commits rather than reducing legal wager choices.
4. Freeze fresh weighted-range and multiplayer/ICM holdouts after development. A pass on singleton-range games remains a narrow result. No heads-up zero-sum convergence guarantee should be extended automatically to multiplayer or ICM.
5. Recheck the actual shared practice worker, especially selected rows previously uniform-untrained. Preserve five-second default and supplied-record compatibility, with ordinary-practice grading disabled until separately supported.

# Shared all-position solver and practice — 2026-11-13

The new **All-street solver** workspace and practice AI now use the same `GeneralSolver` module. It represents preflop, flop, turn and river positions for2–9players, every seat to act, explicit weighted ranges, public action histories, chip EV and the existing one-hand final-table ICM objective. This delivers input coverage and direct integration; **validated GTO accuracy across that scope is not established**.

## Use it

Open **Study desk → All-street solver**. Choose the street, player count, button, starting stacks, blinds/antes, public board, ranges and public actions, then select **Calculate position**. Amounts are integer chips. `r:100` means bet/raise to100. When a prefix is too short for the requested street, the compiler uses calls/checks to advance it and shows those generated actions in the result; these are position construction, not recommendations. The next actor, pot and remaining stacks follow the legal public history.

Ranges accept `ALL`, exact combos, classes, plus/interval notation and weights, for example `QQ+,AKs`, `JJ-77`, `AQs-A9s` or `AsKd:0.5`. Overlaps, duplicate cards, empty blocked ranges, invalid accounting and illegal public actions are rejected. Result rows distinguish a trained average from an untrained uniform initial strategy. The exact-combo filter accepts both card orders.

The normal CLI also exposes the same module:

```powershell
npm run solver -- position --spec examples/solver/general-turn.json --seconds 5 --out output/solver/general-turn.json
```

Examples for all four streets are `examples/solver/general-{preflop,flop,turn,river}.json`. Separate direct invocation is available at `src/solver/general-cli.ts`. All four normal-CLI example journeys completed with native exit0 in the saved smoke receipt.

Practice defaults to **five seconds per AI decision**, as requested, with1/3/5/10second controls. Its worker calls `computeSharedPolicy`, which constructs the same `GeneralSolver`. There is no second private-hand best-response trainer or practice action-family heuristic in this production path. Actual own cards select a policy row only after public training; actual opponents' cards and future runouts never enter the solver input. Public action likelihoods propagate ranges using that same computed profile, including human off-menu wagers.

## Solver and computation contract

- Information sets retain exact own cards, revealed board and public history. Future boards and mutually compatible private deals are sampled from the declared ranges. Root stratification and sequential card-removal proposals have explicit chance importance corrections.
- A public-only structural preflight counts the legal betting tree up to512visits. Tractable trees use full-action chance-sampled CFR, with every player's counterfactual regrets and own-reach average-policy contributions committed after the whole traversal. Larger trees use bounded outcome sampling and rotate updating players. Private cards, ranks, utilities and learned policies do not select the estimator.
- Wager menus use the supplied public configuration; the position form uses minimum, half-pot, pot and all-in sizes without an aggression-count cap. A legal recorded off-menu root action is included when reconstructing observed public evidence. This is a finite action model, not unrestricted continuous-wager Hold'em.
- Standard practice limits are5,000ms,100,000completed updates and60,000information sets. Time, update and resource dispositions are explicit. An update on the full-action branch is an all-player chance iteration; it is not equivalent work to one target-player outcome episode. Unknown information sets remain explicitly uniform and contribute to coverage/fallback diagnostics.
- Failure defers regret/sum/visit/episode commits. As with the preserved outcome trainer, newly allocated zeroed information sets can remain after a failed traversal; this is not full map rollback.
- The new engine/revision are `general-profile-hybrid-cfr-v2` / `shared-general-profile-v2`. Records retain their method, budget, traversal, root coverage and selected-row source. Old absent/v2/v3 practice metadata and the first shared-v1 method remain readable as supplied evidence. Unknown methods or malformed diagnostics are rejected.

Ordinary river tools and existing saved-study/checkpoint identities retain their prior implementations. The shared position/practice profile is a new computation method, not a relabeling of historical river, conditional-response or928-slot evidence. [ADR0004](../../adr/0004-shared-position-and-practice-profile.md) records this integration decision.

## Independent engineering verification

The project check passed **63 files /429tests, TypeScript and Vite build**, native exit0. The existing academy chunk advisory remains. Ten new public-interface tests include all streets/player objectives, all player counts/every acting seat, exact weighted blockers, shared-engine equality, a known dominated call, off-menu public-history reconstruction, actor-view isolation, save restoration and skew-proposal Kuhn convergence/failed-delta checks. Legacy river, tutorial, storage, study and checkpoint tests remain in the full check.

Independent [v1 review](review.md) found an unordered-combo filter defect, which was fixed. [V2 review](review-v2.md) found no new confirmed actionable defect. Supplemental independent checks covered176all-seat/all-street positions, weighted three-player proposal mass against exhaustive compatible worlds, hand-calculated simultaneous CFR updates, zero-reach branches, failure atomicity and old/new metadata compatibility. Skewed-proposal Kuhn testing recovered value−0.05551 against analytic−1/18, with exact finite-game exploitability0.00231. These are estimator/engineering checks, not general poker certification.

Independent production headless browser QA passed **14/14checks**, with no page or unexpected console errors: all four streets, weighted/reversed combos, actor/pot accounting, facing-bet prefix, nine-player ICM execution, input errors, cancellation, leaving, real shared practice-worker execution, keyboard labels and EN/zh-CN375/1366layouts without document overflow. The actual practice reply used the shared-v2 engine with a5,000msbudget,9,103updates and an explicit60,000-node resource exit; it had approximately98.77%untrained continuation rate. That high fallback is retained, not represented as validated playing strength. See [browser evidence](browser-validation.md).

Full check logs: `output/general-solver/final-checks/npm-check-final.*`. Browser evidence is isolated under `output/general-solver/browser-qa/`; CLI smoke under `output/general-solver/cli-smoke/`. After that full check, UI-only error/status translation passed a separate TypeScript/build and **7/7affected headless checks**, preserving the earlier14/14receipt. A CLI help-text correction also passed its actual help invocation. The numerical solver and compiled worker hashes remained unchanged through those text-only updates.

## Strategic evidence, including failures

The first outcome-only shared candidate was frozen and independently measured before replacing its estimator:40development slots,32measured profiles,8preflop reference-resource exits, zero execution failures, **1/32restricted gates met**. All its source snapshots/results remain preserved in [v1 validation](independent-validation.md).

The revised candidate was separately frozen before new outcomes and evaluated on **the identical40slots**, without changing games, seeds, five-second budget, reference limits or quality gates. Complete information-respecting profiles were read from one trained public solver, not assembled by separately resolving each decision. Unknown average-policy rows remain uniform in the independently calculated best response. Exhaustive transitions/ranking/settlement/ICM accounting agreed within declared tolerances.

| V2 development budget | Measured profiles | Gate met | Gate failed | Reference-resource rows |
| --- | ---: | ---: | ---: | ---: |
|32updates|8|0|8|2|
|1,000updates|8|6|2|2|
|5,000updates|8|6|2|2|
|Five seconds /100,000update ceiling|8|6|2|2|
|Total|32|18|14|8|

At the actual five-second budget, both checking-turn chip-EV seeds, both facing-turn seeds and both heads-up ICM-turn seeds met the existing1%-of-scale per-player gate. Both flop seeds failed: unilateral gains were approximately **2.307%/1.239%** and **2.097%/1.355% of pot**, with1,004/948of8,104information sets retaining uniform fallback. Preflop's complete reference exceeded the frozen structural limits and remains unmeasured. All rows, failures and resource exits are retained. The two development seeds do not provide a release confidence interval.

These cases use restricted short-stack/singleton ranges; even their successful turn results do not certify ordinary ranges. Heads-up fixed-payout ICM here is affine in chip utility and does not validate the distinct incentives of multi-player ICM. The larger-tree outcome branch, ordinary preflop, deeper trees, broad multiway ranges and full practice-hand quality remain unvalidated. Multi-player regret minimization alone is not a general Nash-equilibrium guarantee. See the [complete v2 report](independent-validation-v2.md) and its frozen inputs/source hashes.

## Delivery boundary

The functional request—one general position solver directly powering practice—is implemented and tested. The wider accuracy objective remains open: **all64ordinary-practice cells are experimental, ungraded and unavailable for numerical strategy comparisons**. No UI result or passing test enables a GTO certificate. The new [scope candidate](../../validation/practice-candidate-scope-general-2026-11-13.json) records that boundary, with predecessor manifests retained.

Next quality work is independent ordinary-range profiles at the exact production model/budget, better continuation coverage for the measured flop failures and larger trees, preflop reference methods within explicit limits, and multi-player/ICM unilateral-deviation measurements. This work must preserve the failed v1/v2 candidates and freeze any further candidate before new held-out outcomes. No owner data, visible windows, Nexus GUI, global runtime change, Git initialization or fabricated learner observation was used.

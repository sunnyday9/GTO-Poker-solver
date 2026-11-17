# Independent development validation of the shared solver

The new shared profile solver remains strategically unvalidated for ordinary practice. Independent exhaustive evaluation measured 32 restricted development profiles: 31 exceeded the declared per-player unilateral-gain limit, and one met it. Eight additional preflop reference-resource rows remain in the 40-row denominator. There were no execution failures. This is new evidence for the frozen `general-profile-outcome-mccfr-v1` candidate; earlier solver evidence is unchanged.

## Frozen experiment and provenance

The manifest was written at `2026-11-13T10:13:58.560Z`, before any candidate outcomes. It declares the scenarios, seeds, budgets, reference limits, evaluation method and evidence boundary. Its SHA256 is `71639a3f7729e8842e025a61b7aeba1ac00bad2c98c7acc94cd6129ba34ddc8c`. The experiment snapshots 28 recursively imported production and independent-reference files; later source edits cannot change these results. A subsequent comparison found all snapshot hashes still matching the workspace at report creation.

- Manifest: `output/general-solver/independent/manifest.json`.
- Raw report: `output/general-solver/independent/report.json`.
- Every result and complete information-set policy: `output/general-solver/independent/rows/`.
- Reproduction harness: `output/general-solver/independent/prepare.mjs` and `run.ts`. Preparation/results intentionally reject overwriting frozen artifacts. Preserve these artifacts and use a separately named directory for any new experiment.
- Frozen production source: `output/general-solver/independent/source/src/`.
- Candidate `src/solver/general-solver.ts` SHA256: `ec8f47ccbffd9cd71e37bd464c84a3f8c78eb2b84de42a3773a4cb753e28da8a`.
- Trainer `src/solver/outcome-cfr.ts` SHA256: `826a69eee9d7e6165db1f63e4e8e23a890aff3e1f566182c2ab3eaf3c1ac9756`.
- Runtime: Node `v24.14.1`, Windows, AMD Ryzen 7 H 260 w/ Radeon 780M Graphics. Total numerical-run elapsed time was approximately 44.7 seconds. No GUI, user storage, server, Git or owner data was used.

All cases are explicitly **development**, including the previously known development turn/facing-bet cases. This is not a new held-out release evaluation. Seeds `41` and `1009` were fixed before outcomes. Each of five declared scenarios has four budgets and two seeds: 40 required rows. Budgets are 32, 1,000 and 5,000 completed updates with a 30-second ceiling, plus the actual default ceiling of five seconds / 100,000 updates; information-set limit is 60,000. The default can end at either ceiling. Seven of eight measured default rows reached 100,000 updates first; one stopped at five seconds after 99,556 updates. Actual training times were 3.68–5.00 seconds.

## Independent method and correctness

Every candidate profile comes from exactly one `GeneralSolver` instance trained from the public position and the declared singleton ranges. Root cards do not initiate another solve. After training, every independently enumerated root and continuation information set is read through `policyAt(player, ownCards, visibleBoard, fullPublicHistory, legalActions)`. No root re-solving occurs during profile extraction. Unknown rows remain the candidate's explicit `uniform-untrained` distribution, including counterfactual histories with zero candidate reach. The resulting complete policy is evaluated over every independently enumerated chance world.

The reference uses separately implemented public action transitions, seven-card ranking, settlement, heads-up prize equity and information-set best responses in `scripts/independent-profile-evaluation/reference.ts`, `scripts/independent-evaluation/river-reference.ts`, and `scripts/independent-earlier-evaluation/profile.ts`. Best responses share one action across indistinguishable own-information observations; they cannot see a future river. The contestant uses production `GeneralSolver`, `HoldemState` and `generalValuation` from the frozen snapshot. The old `computePolicy` adapter is never executed.

The three turn games enumerate all 44 legal rivers; the flop game enumerates all 1,980 ordered legal turn/river sequences conditional on the two declared singleton ranges. Across the four games, all 26,884 terminal instances and 24,728 decision instances agreed with production on public-prefix replay, actors, legal action ordering, visible boards, terminal stacks and chip/ICM utility. Integer stacks agreed exactly; utility tolerance was `1e-9`. These checks are performed once per game, not independent repetitions per budget/seed.

Literal controls confirmed fold stacks `[1,5]`, equal-strength tie stacks `[3,3]`, and heads-up final prize equity `[40,100]` for final stacks `[0,6]` and prizes `[100,40]`. Evaluator controls detected a deliberately exploitable profile, incorrect claimed values, mismatched reference identity, partial profiles and a missing zero-reach continuation row.

These controls establish the tested accounting and evaluation behavior, not equilibrium accuracy.

## Numerical results

The existing reference gate requires **both** players' unilateral best-response gains to be at most 1% of their declared scale. Chip games use starting pot as scale; ICM uses starting prize equity. Each measured profile is evaluated exactly within its finite game, so it has no chance-sampling interval at evaluation time. Training is stochastic; two seeds provide no reliable population confidence interval and establish no unseen-position guarantee.

Default five-second / 100,000-update results:

| Development game | Seed | Player 0 gain / scale | Player 1 gain / scale | Trained / enumerated information sets | Uniform untrained | Finite-game gate |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Turn, one chip behind, chip EV | 41 | 2.1620% | 2.1797% | 175 / 180 | 5 | false |
| Turn, one chip behind, chip EV | 1009 | 2.3935% | 2.2598% | 177 / 180 | 3 | false |
| Turn facing bet, short raise legal, chip EV | 41 | 0.6418% | 0.7707% | 167 / 178 | 11 | true |
| Turn facing bet, short raise legal, chip EV | 1009 | 1.0591% | 0.4042% | 162 / 178 | 16 | false |
| Flop, one chip behind, chip EV | 41 | 10.9997% | 3.8093% | 1875 / 8104 | 6229 | false |
| Flop, one chip behind, chip EV | 1009 | 10.7373% | 2.4323% | 1771 / 8104 | 6333 | false |
| Turn, one chip behind, ICM | 41 | 1.2354% | 1.2456% | 175 / 180 | 5 | false |
| Turn, one chip behind, ICM | 1009 | 1.3680% | 1.2856% | 177 / 180 | 3 | false |

The turn chip starting pot is 4 chips, facing-bet starting pot is 10 chips, and ICM starting prize equity is 70 prize units per player. Absolute gains and exact policy rows are retained in JSON. With two players and fixed payouts, ICM is an affine transformation of chip utility; this confirms the tested ICM adapter/accounting but adds no genuinely different strategic objective.

| Budget | Complete profiles measured | Gate true | Gate false | Reference-resource rows |
| --- | ---: | ---: | ---: | ---: |
| 32 updates | 8 | 0 | 8 | 2 |
| 1,000 updates | 8 | 0 | 8 | 2 |
| 5,000 updates | 8 | 0 | 8 | 2 |
| Five seconds / 100,000 updates | 8 | 1 | 7 | 2 |
| Total | 32 | 1 | 31 | 8 |

No rows were dropped or replaced with a manufactured candidate. Preflop needs 34,246,080 chance sequences and 140,166,788 information sets under this reference construction, exceeding the predeclared 2,500-world / 10,000-information-set reference limits. All eight preflop slots explicitly report that structural reference-resource exit; they are not numerical strategy measurements or candidate failures.

## Confidence and remaining gaps

The evidence supports the tested shared-profile interface, exact observation lookup, finite-game rules/accounting and the existence of significant unilateral improvement in most measured development profiles. It does not support calling the new solver GTO, enabling automatic strategy grades, or treating the five-second budget as sufficient for equilibrium accuracy. The lone restricted gate true result is seed-specific and does not establish a release gate.

Ordinary wide public ranges, preflop numerical strategy quality, larger stacks/sizing trees, three-to-nine-player strategic interaction, side pots, multi-player ICM/bounties, actual practice-worker integration and full-hand playing strength are outside this numerical experiment. Separate engineering journeys may test some of those interfaces; they do not fill these strategy-quality gaps. Production tuning was not performed by this reviewer.

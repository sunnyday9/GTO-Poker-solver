# Independent development validation: hybrid CFR v2

The frozen `general-profile-hybrid-cfr-v2` candidate improved the measured restricted development games, while ordinary-practice strategy quality remains unvalidated. Of the same 40 predeclared slots, 32 complete finite profiles were measured, eight retained their explicit preflop reference-resource exits, and none had an execution failure. Eighteen measured profiles met the existing finite-game gain gate; 14 exceeded it. At the unchanged five-second default, six of eight measured profiles met the gate; both flop profiles exceeded it.

All original v1 artifacts under `output/general-solver/independent/` and the [v1 validation report](independent-validation.md) are preserved. The v2 manifest records the earlier manifest/report hashes; the earlier report still matched that hash after v2 completion. This is development iteration following a structural estimator change, not a new held-out release claim.

## Freeze and reproduction

The v2 manifest was written before v2 candidate outcomes at `2026-11-13T10:19:13.430Z`. Preparation explicitly checks that every position, seed, budget and gate matches v1 exactly. All 29 recursively imported candidate/reference source files are snapshotted. A final source comparison found no workspace drift from these hashes.

- Manifest: `output/general-solver/independent-v2/manifest.json`; SHA256 `963c39464f4c2ba946163ca6e28a8ec1e7cc62f031d4e5af41b7f3a54c1dcd8a`.
- Complete raw report: `output/general-solver/independent-v2/report.json`.
- Every result, explicit resource row and complete policy: `output/general-solver/independent-v2/rows/`.
- Frozen source and experiment harness: `output/general-solver/independent-v2/source/`, `prepare.mjs`, `run.ts`.
- Additional literal estimator control: `output/general-solver/independent-v2/conformance.ts` and `conformance.json`.
- `src/solver/general-solver.ts` SHA256: `f3f6a88e3fb39439d17f3fca5c0c294a4d2ad0cd3997a96ac3721d4335c835b2`.
- `src/solver/chance-cfr.ts` SHA256: `580c951dccfeef4b313c12084da2cc3cdb1160e9972e59d869ba2700071496c0`.

The numerical command was `node --max-old-space-size=768 --import tsx output/general-solver/independent-v2/run.ts`. It completed in approximately 57.1 seconds on Node `v24.14.1`, Windows, AMD Ryzen 7 H 260 w/ Radeon 780M Graphics. Files/results reject overwriting frozen experiments; retain this directory when preparing any later experiment. Work used no GUI, owner data, storage, server or Git.

## Changed update unit and estimator checks

V2 checks the public betting tree using a dummy deal and a 512-node visit bound. The choice does not evaluate hidden hands, board strength or utility. Trees within that bound use one importance-weighted chance sample and traverse every legal action, updating every player simultaneously after collecting all deltas. Larger trees retain the target-player outcome-sampling estimator. All four measured development games selected `full-action-chance-sampling`; this experiment does not establish v2 quality on the larger-tree branch.

The update unit changed from one target-player sampled episode to one full-action, all-player chance iteration on these cases. **The unchanged five-second / 100,000-update ceiling is the primary comparison.** Comparing iteration counts across versions as equivalent work or throughput would be invalid. Every measured v2 default run stopped at the time ceiling, with 22,188–38,881 iterations and approximately 5,000–5,001 ms of training. The manifest retains the original 32, 1,000 and 5,000 count budgets for transparency; their meaning differs across candidates.

Source conformance inspection found own-player reach used for average-policy contributions, other-player reach used for counterfactual regret, chance importance applied to both, and deferred deltas. An independently hand-calculated two-player imperfect-information matrix control further checked the first two iterations with non-unit importance 3 and a shared player-1 information set hiding player 0's action. Literal regret/average sums matched exactly within `1e-12`; the control also confirmed traversal of all four terminal branches after one root action reached zero probability, and no committed regret/sum/visit/episode delta after a deliberately failed visit-budget traversal. This is a small estimator control, not a general convergence proof.

## Independent profile evaluation

The evaluation method is identical to v1: instantiate one shared solver per case/seed/budget, train once from the public root and declared singleton ranges, and read every independently enumerated own-information observation using `policyAt`. Queries never re-solve the root. Every counterfactual history and full-deck runout remains in the finite profile. Missing average-policy coverage receives the candidate's explicit uniform distribution, which is included in the best-response calculation.

The independently implemented transitions, full-deck chance, ranking, settlement, heads-up prize equity and information-set best response are unchanged. Both turn roots include every one of 44 rivers; the flop includes all 1,980 ordered turn/river sequences. Exhaustive production/reference agreement again covered 26,884 terminal and 24,728 decision instances across the four measured games, with exact integer stacks and `1e-9` utility tolerance. Literal fold/tie/prize controls and all evaluator negative controls succeeded as in v1.

The gate remains both players' unilateral gain at most 1% of the declared scale. Chip scale is starting pot: 4 chips for the checking turn/flop, 10 chips for the facing-bet turn. ICM scale is initial prize equity of 70 prize units per player. Evaluation is exact within the finite reference game; training randomness and unmeasured game coverage remain separate uncertainties. Two development seeds do not support a reliable population confidence interval or a release guarantee.

## Results

Default five-second / 100,000-update ceiling:

| Development game | Seed | Player 0 gain / scale | Player 1 gain / scale | Trained / total information sets | Uniform fallback rows | Finite-game gate |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Turn, one chip behind, chip EV | 41 | 0.04137% | 0.00269% | 180 / 180 | 0 | true |
| Turn, one chip behind, chip EV | 1009 | 0.02252% | 0.00225% | 180 / 180 | 0 | true |
| Turn facing bet, short raise legal, chip EV | 41 | 0.00618% | 0.00149% | 174 / 178 | 4 | true |
| Turn facing bet, short raise legal, chip EV | 1009 | 0.00763% | 0.00258% | 168 / 178 | 10 | true |
| Flop, one chip behind, chip EV | 41 | 2.30681% | 1.23948% | 7100 / 8104 | 1004 | false |
| Flop, one chip behind, chip EV | 1009 | 2.09689% | 1.35546% | 7156 / 8104 | 948 | false |
| Turn, one chip behind, ICM | 41 | 0.02651% | 0.00178% | 180 / 180 | 0 | true |
| Turn, one chip behind, ICM | 1009 | 0.01331% | 0.00134% | 180 / 180 | 0 | true |

The solver's cumulative training-time `continuationFallbackRate` is a separate diagnostic from final enumerated fallback rows. It was 0.143–0.144% for chip checking turn, 2.233–4.941% for facing turn, 10.030–10.202% for flop, and 0.149–0.161% for ICM turn. Final uniform rows remain in the evaluated profile regardless of whether they have positive probability under the candidate. A visited information set can still be untrained when own-reach average weight remains zero; visited count alone is not coverage.

| Budget | Measured profiles | Gate true | Gate false | Reference-resource rows |
| --- | ---: | ---: | ---: | ---: |
| 32 updates | 8 | 0 | 8 | 2 |
| 1,000 updates | 8 | 6 | 2 | 2 |
| 5,000 updates | 8 | 6 | 2 | 2 |
| Five seconds / 100,000 updates | 8 | 6 | 2 | 2 |
| Total | 32 | 18 | 14 | 8 |

No failure, seed or resource slot was discarded. Preflop's unchanged complete reference would require 34,246,080 chance sequences and 140,166,788 information sets, exceeding the frozen 2,500-world / 10,000-information-set materialization limits. Its eight slots remain explicit unmeasured reference-resource rows. Both flop seeds exceeded the strategy gate at every declared budget.

Compared with preserved v1 default outcomes, v2 increased measured gate-true rows from 1/8 to 6/8, while retaining both flop failures and all resource rows. Timed results depend on machine scheduling; this is an observed development comparison, not a statistically established general speed or strength advantage.

## Evidence boundary

V2's restricted turn results support further development of the publicly selected full-action estimator. They do not certify GTO, ordinary practice quality, automatic strategy grades or equilibrium accuracy at the default budget. The flop failures show a remaining quality gap even in a very short-stack, singleton-range two-player game. Higher root coverage does not erase that measured gap.

Unmeasured strategic scope includes ordinary multi-combo ranges, preflop, larger public trees using the retained outcome estimator, deeper betting/sizing trees, three-to-nine-player interaction, side pots, multi-player ICM/bounties and complete practice hands. Heads-up fixed-payout ICM is an affine chip-utility transformation, so the measured ICM case validates the adapter/accounting without demonstrating a different strategic objective. Practice-worker/browser integration belongs to separate engineering evidence. No production tuning or retries were performed by this reviewer.

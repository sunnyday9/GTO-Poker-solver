# Selective sampling experiment

2026-11-15. Status: partial. This receipt records the isolated experiment before production changes. Production remains general-range-dcfr-v7 at this boundary; all 64 ordinary-practice categories remain ungraded. The broad goal stays active.

The error investigated is inefficient allocation of action-sampling variance. A global 64-combo threshold makes every updater use single-path outcome sampling when one player has a wider range. The [operator notes](operator.md) relate this to TexasSolver's action/range traversal, describe the public forecast and distinguish this project's multiplayer estimators from TexasSolver's heads-up algorithm.

The first candidate enumerated narrow updaters in mixed-support positions. At 8,192 updates it improved five of six exposed cases, but cold five-second throughput fell and all six gains worsened: zero passes versus v7's two. It is rejected. A fixed-update improvement alone did not justify adoption.

The refined candidate enumerates only 65–256-combo updaters when a complete public-tree forecast proves at most 4,096 visits and support count times visits is at most 8,192. This allocates enumeration to the moderately wide updater that dominated the exposed failures. The runtime rule uses only declared support and legal public actions, never actual private cards, utilities or learned probabilities. Unknown forecasts fall back to the existing supported outcome operator without deleting wagers. Constructor time is included in cold budgets.

## Measured results

Gate: every player's exact unilateral gain at most 1% of root pot for chip EV or total payouts for ICM, within the declared finite river game. Each timed slot is a new hidden process, capped at 2 GB and 180 seconds; all 104 processes exited zero. Five-second runs retain the 100,000-update ceiling. Offline runs have separate 30-second/500,000-update limits.

| Exposed development | v7 passes | Selective passes | Paired gains improved |
| --- | ---: | ---: | ---: |
| 8,192 updates | 0/6 | 1/6 | 6/6 |
| Cold five seconds | 2/6 | 5/6 | 6/6 |
| Offline 30 seconds | 1/2 | 2/2 | 2/2 |

The exposed 96-opponent chip case still fails cold five seconds (2.193242%); its offline result is 0.957483%, close to the unchanged 1% gate.

Fresh acceptance froze algorithm, inputs, seeds and gates before outcomes: four new weighted, blocked river positions with 3/5/6 players, 65/129/151/211-combo support, chip EV and ICM, and two seeds. A prior public resource qualification selected the first layout with a complete forecast; it ran zero updates and inspected no strategy or payoff results. Finite world counts are 151, 378, 474 and 473; public trees have 2,587, 2,533, 1,094 and 620 nodes. Independent original-game best responses respect the responding player's information.

| Fresh acceptance, cold five seconds | v7 | Selective |
| --- | ---: | ---: |
| Pass | 1/16 | 8/16 |
| Fail | 15/16 | 8/16 |

Every paired maximum gain improved and no passing baseline became a failure. The 1.014617% result remains a failure. Both three-player chip results remain far above the gate (4.225843% and 7.228143%). These are limited finite-game results, not a universal performance or multiplayer Nash claim. The cases are now exposed and cannot count as unseen acceptance after further tuning.

## Mechanics and remaining limits

Exhaustive controls validate forecast costs, uneven paths, public-only access, unknown/deadline fallback and zero-policy proposal support. Mixed operator expectations match full CFR within 7.106e-15. Twenty-one selective fixed-work controls preserve unaffected v7 paths bitwise and validate affected dispatch. Complete proposal enumeration on one separate frozen three-player profile gives maximum mean error 7.994e-15; regret squared error is lower under external sampling for all three targets, while own-average error is lower or equal within floating-point tolerance. This measures estimator variation at one profile, not learning convergence.

Isolated typecheck v7 passes; the preserved earlier v2 failure was a corrected test typing issue. Baseline/candidate broad all-combo roots cover 1,326/1,326 root combos but zero of 2,183 frozen postflop probes. Mixed broad positions also retain their former coverage. Most ordinary all-combo ranges exceed 256, so this rule leaves their traversal unchanged. Execution coverage does not establish strategy quality.

The selective candidate merits separately versioned integration and actual worker/save validation. It is not adopted by this experiment receipt. Eight fresh failures, broad postflop coverage, all-street/stack/action/ICM testing and coherent whole-hand strategy verification remain required. No owner data, visible windows, project dependency changes or default budget changes were used.

Machine evidence: `output/solver-accuracy-adaptive-sampling/analysis-v1/report.json`; frozen protocols `development-v1`, `selective-development-v1`, `acceptance-v1`; acceptance's separate prelaunch manifest freezes its driver without changing cases or gates. All prior artifacts and v7 production source must pass the preservation audit before the stage is sealed.

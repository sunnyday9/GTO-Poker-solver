# Baselines do not solve broad coverage; outcome averaging has a support defect

Date: 2026-11-15. Broad goal **active/partial**. Production remains v6; defaults, legal re-raises, per-action recalculation, tutorials/saves and English/Chinese support are unchanged. All64ordinary-practice categories remain experimental/ungraded.

This stage implements and checks baseline-corrected external and outcome sampling on the uncut declared game. Learned predictions produce mixed finite results and lower broad throughput; they do not resolve downstream policy coverage. A separate exact diagnosis identifies a concrete own-average support defect in the production outcome branch. Positive opponent proposals repair that finite estimator defect in an isolated actual-production-path candidate, but strategy quality and production integration remain incomplete.

## Mechanics and diagnosis

The [derivation and primary references](operator.md) explain utility control variates, positive action proposals, frozen prediction learning, unchanged exact strategy keys and transactional updates. TexasSolver remains a pinned heads-up range-traversal reference; published baseline results do not certify this multiplayer/ICM implementation.

- 24complete proposal-tree expectations agree with independent full CFR within6.662e-15, using poor/shared/perfect predictions, external/outcome traversal, zero policies, importance.37and iteration weight7.
- Baseline-free external sampling reproduces production numerics/RNG bitwise for32updates. Five operator abort controls and bounded clipped predictions pass.
- Seven sampler/RNG controls match32production draws each; six independent river enumerations check compatible chance mass;18fixed64attempt controls match cache on/off and preserve clipped prediction bounds. Two profile aborts and zero-support attempted clocks pass.
- Eleven actual-dispatch controls preserve heads-up/full-action/external paths bitwise over64updates and exercise the replaced outcome path on broad inputs.
- Isolated TypeScript checking passes through `typecheck-v5`. The earlier `typecheck-v1` failure referenced a nonexistent valuation field; that prototype setup code was corrected before freezing timed experiments. No production source changed.

The actual `OutcomeCfr.episode` samples opponents directly from their strategy. In the diagnosis an opponent policy `[0,1]` prevents visiting one public reply. The updater has current policy `[.3,.7]` and existing average sums `[1,9]` there. Full CFR should add `[.3,.7]`; the legacy estimator adds `[0,0]`. Positive-support opponent sampling restores the contribution in exhaustive expectation. Regret means remain correct in this specific control, so the finding is stated as an own-average defect, not a claim that every regret or payoff estimate is biased. The preserved original and historical-sums controls are `support-diagnosis-v1/v2`.

## Matched baseline development

Protocol `development-v1/manifest.json`, SHA256 `95eae8461b83fad24ae30353f2e6e76646c301ce334166d2181185913e0a2e71`, froze30fresh hidden children before outcomes. All exited0. Baseline modes share chance proposal, updater schedule, exact strategies and resources. Public predictions omit target private cards; own predictions include them. Both use8192prediction rows, alpha.25and utility-unit clipping. These are exposed development cases, including legacy IDs containing `unseen`/`fresh`.

Maximum original declared river-game gains, in percent root pot for chips or total payouts for ICM:

| Case/budget | No baseline | Public prediction | Own-hand prediction | Production v6 |
| --- | ---: | ---: | ---: | ---: |
| Six-player4096attempts |7.325787%|6.551351%|7.074418%| Not matched |
| Six-player5s |.483933%|.704394%|4.852594%|1.286332%|
| Six-player15s |1.040204%|3.145921%|.511434%|.511453%|
| Three-player ICM4096attempts |1.093065%|1.737417%|.817502%| Not matched |
| ICM5s |.294653%|.579015%|.700342%|2.126033%|
| ICM15s |1.911513%|.231373%|.444042%|1.353068%|

The gate is1%; every value above1%remains a failure. Predictions are not uniformly better at fixed work or fixed time. Single-seed/time results are not monotonic convergence evidence. The matched profile also differs from production dispatch and, for outcome sampling, adds positive opponent exploration; comparisons against v6 do not isolate prediction learning alone. Comparisons among the three matched modes do.

Broad5sresults remain execution/coverage only:

| Position | No baseline updates/root combos | Public prediction | Own prediction | v6 |
| --- | ---: | ---: | ---: | ---: |
| Six-player20BBchip |22701 /1326|18244 /1326|18718 /1326|20945 /1326|
| Nine-player100BBICM |13211 /1326|10554 /1173|11147 /1239|12629 /1326|

Both learned caches fill8192rows. Own-prediction hit rates are only1.447%and.491%respectively, versus public-prediction50.784%and35.281%. The public predictor shares more but still costs throughput. Each method covers zero of876six-player and1307nine-player fixed postflop probe observations. Probes use separate frozen cards and passive/check-call plus uniform-legal paths; this is neither an on-policy quality distribution nor a claim about every possible postflop state.

Reject these learned-baseline variants for adoption. Correct expectation and occasional finite passes do not remedy broad continuation coverage.

## Isolated support correction on actual production paths

Protocol `positive-development-v1/manifest.json`, SHA256 `3956df29a27d2bac9c72400109e4d102f27173af8e7639c9db9fea6b76cb2741`, froze16further children before outcomes; all exited0. The explicit test-only trainer seam retains actual GeneralSolver sampling, dispatch and public key caches. It replaces only outcome episodes with positive opponent exploration.1and no learned prediction. Runtime assertions confirm the intended outcome branch. This reflective seam is a diagnostic, not production architecture.

Two new authored river variations give the root65weighted combos and other players singleton ranges, preserving the exposed unequal-stack six-player public tree. This forces the actual larger-support outcome branch while allowing an exact65world independent best response. These are development variations, not fresh acceptance or broadly distributed private ranges for every seat.

| Objective/budget | v6 maximum gain | Positive proposal | Verdict |
| --- | ---: | ---: | --- |
| Chip5s/100000updates |7.392063%|5.949170%| Both fail |
| Chip15s/300000updates |7.025870%|1.943999%| Both fail |
| ICM5s |.481940%|.687128%| Both pass |
| ICM15s |.206574%|.326555%| Both pass |

The chip runs reach the declared update caps before their wall deadlines. The correction improves the chip residual substantially at300000updates, but1.943999%is still a failure. ICM gains worsen within the passing gate, so this is not a universal strategy improvement.

Actual broad5sroot coverage remains1326/1326for both engines. Updates are20375versus20204for six players and12197versus12089for nine. All methods still cover zero of the2183fixed postflop observations. At15sboth engines hit the250000row cap after roughly9–10s, retaining zero postflop probe coverage. Those resource exits remain in the report; more requested time is not evidence of a completed stronger solve.

## Decision and next frontier

The positive-support operator repairs a demonstrated averaging-mean defect. Keep it as a concrete production-fix candidate, separately from rejected learned-baseline features. A proper production change still needs method/checkpoint lineage, appropriate regression and actual compiled-worker/save compatibility checks, plus retained independent failures and fresh scope-matching acceptance. Current production remains v6.

Broad policy coverage remains the central unresolved problem. Utility predictions preserve the action game but do not supply a trained continuation strategy for unseen public chance. More exact-card rows run into caps, while weak small menus retain missing-policy gaps. Do not continue tuning a tiny passing subset or label covered roots as broad verification. A useful all-street continuation foundation or another demonstrated coverage solution must be tested against original-game gains/independent attacks and the complete broad spec.

The original all-street/range/stack/ante/action/ICM, compiled-worker and coherent whole-hand requirements remain intact in `.scratch/solver-accuracy-broad/spec.md`. All process handles are terminal. Some raw diagnostics say `running` because the driver stopped at its outer deadline before another profile call changed the phase; compute times and terminal receipts establish the actual outcome. Historical snapshots/results remain immutable. No owner histories/jobs/caches, visible apps, dependency changes, Git initialization or ordinary-practice grading were used.

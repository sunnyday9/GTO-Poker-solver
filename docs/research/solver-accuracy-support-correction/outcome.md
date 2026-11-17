# Shared solver version7 corrects outcome-average support

Date: 2026-11-15. Broad accuracy status: **partial; goal remains active**. The shared standalone/practice solver now identifies as `general-range-dcfr-v7` / `shared-general-profile-v7`. All64ordinary-practice categories remain experimental/ungraded, with unchanged five-second defaults and legal re-raises.

The outcome branch now samples opponents from positive-support proposals, restoring own-reach average contributions after zero-policy opponent actions. This is a production estimator repair with a new method identity. Fresh finite acceptance remains weak, including one new ICM gate regression, and broad downstream coverage remains unverified. Do not describe version7 as a broadly verified GTO solver.

## Change and source lineage

`src/solver/supported-outcome-cfr.ts` implements a dedicated transactional single-path operator. Opponent exploration is.1; updater exploration remains.6. Prefix/tail importance corrections preserve counterfactual regrets and own-reach averages. Allocations, numeric strategy state and traversal RNG commit only after a complete valid episode. Deadlines and resource limits stop work without changing legal actions. No learned baselines are adopted.

GeneralSolver uses the new operator only in its larger-support private-deal outcome branch. Heads-up vectors, complete-action traversal and external action sampling retain their algorithms. Thirteen fixed256update comparisons reproduce the frozen correction prototype for outcome sampling and v6for the other paths, including trainer and root arrays bitwise.

The legacy `OutcomeCfr` implementation and saved-study/checkpoint methods are unchanged. Practice imports accept old engine/revision pairs as supplied evidence; mismatched pairs are rejected. Historical completed-hand settlement and unfinished-hand rules remain unchanged. GeneralSolver has no portable trainer-checkpoint contract to migrate. [ADR0009](../../adr/0009-positive-support-outcome-averages.md) records this deliberate boundary.

The source-bound practice scope is `docs/validation/practice-candidate-scope-supported-outcome-2026-11-15-v7-v1.json`, SHA256 `6a0070b1497e48fcbde9fe0792abffa4a7953cc7f1ad382e4c8b5b60e4ea5ebc`; policy source digest `acf846c31901cf11af147a02ba1130556175d21e9c6641b47dce79c3177d4e85`. The old v6scope and snapshots remain historical evidence, not current-source manifests.

[TexasSolver at the pinned source revision](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) remains the heads-up range/action reference. This change repairs the project's own multiplayer private-deal sampler; TexasSolver is not used as a multiplayer/ICM oracle. The [preceding operator derivation](../solver-accuracy-baselines/operator.md) links the positive-support/control-variate literature and finite proof controls.

## Regression and engineering evidence

- The new production regression first failed: legacy sampling produced0where a zero-policy opponent history requires a.3own-average contribution. Both the failed run and its initial source are preserved in `regression-red-v1` and `regression-red-source-v1`.
- The corrected test passes. Complete three-action proposal enumeration matches full-CFR regret and average means with importance.37and iteration weight7; the suite also covers atomic allocation/numeric/RNG aborts and independently evaluated skewed-chance Kuhn convergence. Kuhn is a two-player control, not a multiplayer guarantee.
- `npm run check` passes461tests in73files, TypeScript and production build. The build's existing chunk-size warning is retained.
- Eighteen headless UI checks pass, including actual standalone/practice workers, five-second default, cancellation/error handling, saved-data restoration, historical pot rules, English/Chinese desktop/mobile layouts and labeled controls.
- Two compiled practice-worker roots match Node replay bitwise at the same completed update count. The Node replay reconstructs the actual belief-prior ordering/normalization. Independent full-profile grades apply to that replay; they do not expose or compare every internal worker row. The exposed chip control still fails its strategy gate and the ICM control passes.

The initial compiled-worker harness failed on a copied local reference import. Its failed artifact and source remain unchanged; `compiled-workers-v2.ts` corrects that harness path and records its own source/compiled-asset hashes. This was a harness failure before a worker was launched, not a strategy pass or an engine failure.

Three complete authored hands pass, covering 30 AI decisions at the five-second default, six-/nine-seat play, an off-menu wager, per-action posterior updates, legal replay, settlement conservation and save restoration. Every selected root row is trained; the mean reported continuation fallback rate across decisions remains 63.21%. These are legal execution and saved-data/posterior checks, not repeated-resolution equilibrium accuracy.

A separate compatibility check generates two actual policy moves with the frozen v6 implementation, restores their save under v7, and continues with one v7 move. Old actions, stacks and saved public ranges remain identical; the mixed-method history round-trips. It also verifies that the legacy OutcomeCfr, sampled-study solver, browser-study solver and training-checkpoint modules are byte-for-byte unchanged.

## Frozen strategy comparison

Protocol `output/solver-accuracy-support-correction/validation-v1/manifest.json`, SHA256 `500ac05f8318f128470e90fce687ce6817dbd1230175753bf7d7ee8ba07fe0be`, froze source, old-v6source, cases and gates before outcomes. All28fresh hidden children exited0. Exact gains refer to the declared complete river action game, not unrestricted preflop Hold'em. The gate is1%of root pot for chips or total payouts for ICM. Every failed case remains included.

| Cohort | v6 | v7 |
| --- | --- | --- |
| Exposed controls,5s/offline |2/4pass|3/4pass|
| New finite acceptance,5s/two seeds |2/8pass|3/8pass|
| Broad preflop execution |2ungraded|2ungraded|

The exposed65combo chip control improves from15.139631%to.727491%maximum gain at the one-million-update offline cap. Both reach that cap before the requested60second ceiling; this is separate from the unchanged100000update/five-second practice budget. At the live cap the same case remains a failure:7.392063%v6versus5.949170%v7. ICM passes both budgets for both methods, with some worse v7values. Positive support also changes sampled trajectories and variance; the measured improvement is not attributed solely to the missing average contributions.

Fresh acceptance deliberately exercises the actual outcome branch. The first new root has73weighted private hands and singleton opponents; the second has a two-hand root and a96hand opponent. Their public boards, stacks and range construction were frozen before outcomes. They provide73/192compatible worlds, rather than broad hidden ranges for every player.

| Acceptance case | Seed | v6 gain | v7 gain | v7 gate |
| --- | ---: | ---: | ---: | --- |
| Root73chip |72211|3.930051%|2.386369%| Fail |
| Root73chip |72223|8.482254%|2.145304%| Fail |
| Root73ICM |72211|4.278739%|.268726%| Pass |
| Root73ICM |72223|1.940927%|.774028%| Pass |
| Opponent96chip |72211|5.132480%|7.473715%| Fail |
| Opponent96chip |72223|5.135187%|7.718043%| Fail |
| Opponent96ICM |72211|.929635%|1.507447%| **New failure** |
| Opponent96ICM |72223|.757403%|.973759%| Pass |

These cases are now exposed development data. Retuning them cannot create fresh acceptance evidence. The new ICM failure and worsened asymmetric-range chip results must drive further investigation rather than be hidden by aggregate pass counts.

For broad all-combo preflop, both versions train1326/1326root combos. Five-second updates are21327/21157for six-player chip and12114/12529for nine-player ICM (v6/v7). Both cover zero of876and1307fixed postflop probe observations. Root coverage is not downstream strategy coverage or an accuracy grade.

## Remaining goal requirements

The estimator repair is verified within its stated mechanics and integration scope. Broad GTO algorithm verification is not achieved:

1. Independent operator/chance/settlement/averaging/information checks exist, including this repair, but they do not certify strategic quality across the requested inputs.
2. Five-second finite failures and one regression remain; offline improvement does not change the live budget.
3. Fresh acceptance covers only four finite river variations. All-street broad/weighted ranges, positions, stack/ante scales, betting histories/off-menu actions and prize contexts remain incomplete.
4. Heads-up TexasSolver/reference scope remains separate; no automatic multiplayer/ICM theorem applies. Approximate attacks remain lower bounds where exact responses are unavailable.
5. Compiled workers and authored complete-hand execution need to remain distinguished from coherent whole-hand equilibrium quality.
6. Source/gates were frozen and failures preserved. These cases cannot be reused as unseen acceptance.
7. All64ordinary-practice categories remain ungraded. Broad downstream policy coverage and a useful continuation foundation remain unresolved.

An immediate hypothesis for the asymmetric96hand cases is the global range-support dispatch: one wide range forces outcome sampling for all updaters, including singleton/two-hand updaters whose own actions could be enumerated. Test a public, per-updater work forecast with correct operators, fixed-work comparisons and fresh acceptance; do not choose traversal from actual cards or cap wagers. This is a hypothesis, not an implemented repair. It also does not by itself address the missing broad all-street continuation foundation.

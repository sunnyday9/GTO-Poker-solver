# Selective updater traversal integrated as v8

2026-11-15. Status: partial. This turn makes authoritative progress: the measured selective sampler is now the shared standalone/practice implementation, general-range-dcfr-v8 / shared-general-profile-v8. The full broad accuracy goal remains active and unverified. No external blocker or live validation process remains after the terminal receipts.

## Cause and change

One range above64combos previously forced every updater into single-path outcome sampling. The isolated experiment showed that enumerating every narrow updater spent too much compute and worsened all six cold development cases. The selected repair allocates complete action enumeration only to65–256combo updaters when a complete public forecast proves at most4096visits and support-times-visits at most8192. Unknown forecasts retain supported outcome sampling over the same legal action game. No private-card/payoff/learned-policy selection or wager cap is added.

The production source is an exact transposition of the frozen selective candidate, changing only module paths, class/export names and version metadata. The public forecast has a dedicated module. [ADR0010](../../adr/0010-selective-updater-action-traversal.md) records the public cost rule and boundaries. [TexasSolver's pinned action/range traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) supplies the structural reference: it accumulates child action values per private combo and derives regret from the policy-weighted value. Its implementation explicitly uses the other player as1-player; its heads-up recurrence is not a multiplayer/ICM convergence guarantee. This project retains its independently checked external/outcome estimators.

Before integration, the [sealed experiment](../solver-accuracy-adaptive-sampling/outcome.md) ran104hidden fresh processes, separating failed development, fixed-work/cold/offline budgets and frozen new acceptance. Selective cold development passed5/6versusv7 2/6. Fresh finite acceptance passed8/16versus1/16, improved all16paired maximum gains and introduced no passing-to-failing gate regression. Eight failures remain, including1.014617%above the unchanged1%gate and two three-player chip cases at4.225843%/7.228143%. These cases are now exposed. Integration does not create a second fresh-acceptance claim from them.

## Validation on the integrated source

| Evidence | Observed result | Scope |
| --- | --- | --- |
| Full npm check |464tests /74files; TypeScript and production build pass|Engineering regressions|
| Fixed256updates |37controls match frozen selective root rows and complete trainer state;22use selective traversal|Exact implementation equivalence|
| Unaffected and unknown-forecast paths |Bitwise match frozenv7|Retained paths/fallback|
| Actual compiled workers |Four practice roots and four standalone full root-row sets match fixed-completed-update Node replay|Actual production worker integration|
| Independent finite gains on matching practice replay |Two ICM passes; chip failures1.195522%and4.267053%retained|Four exposed controls with new integration seed; no fresh acceptance|
| Genuine frozenv7save |Two old moves preserved; onev8move continued and roundtripped|Actions, belief ranges, stacks and supplied identities|
| Headless UI |19checks, including new EN/zh traversal label, saved restore, cancellation and mobile/desktop layouts|Rendering and product integration|
| Complete authored practice |Three hands,34AI decisions at5000ms; no uniform selected root rows; one off-menu human raise|Legal play, Bayesian public range updates, per-action recomputation, settlement and saves|

The hands' mean reported cumulative continuation fallback is67.278832%. This differs from final reach-weighted policy coverage and remains a serious limit. No whole-hand equilibrium quality follows from legal execution or trained selected roots. Parent broad all-combo probes remain0/2183postflop despite1326/1326root coverage; the new rule generally does not activate when all ranges exceed256.

The source-bound candidate scope is `docs/validation/practice-candidate-scope-selective-actions-2026-11-15-v8-v1.json`, SHA256 `12ab74531b789a771b174856e1d2abbf6e17707101f420149f5cbe0c846416f2`; policy source digest `3e627b7a1ae4a110137f49f73d53d5ebb2db725af1c9f0f9cff57394d0a4e8c8`. All64ordinary-practice cells remain experimental/ungraded. Existing engine/revision pairs retain their accepted traversals; selective metadata is accepted only forv8. Legacy OutcomeCfr, external/supported outcome operators, saved-study methods and trainer-checkpoint modules are byte-identical to archivedv7.

## Preservation and remaining frontier

Parent experimental receipt SHA256 `e85b51938acfcff414025832b67e2987311cb981fda9c2eb6ba598d2b2dc719b`. Before edits,415parent source files were archived in `output/solver-accuracy-selective-integration/prechange-v7-v1/`. The final receipt audits all prior artifacts and current source/compiled assets. Eight existing files intentionally change: five source/UI/scope files and three tests; new source files are the public forecast and its regression tests. Previous versioned reports/protocols/results remain immutable. The initial preparation stopped at a Windows default-encoding read error; the two files already copied were checked exactly before UTF8resume, with no benchmark or source-selection change.

No owner histories/jobs/caches, visible apps, project dependency changes, Git initialization or five-second default changes were used. All validation processes close their isolated headless browser contexts.

The next work must address broad all-street continuation coverage and strategy quality, rather than tuning this small finite matrix again. Preserve every failed case and retain independent original-game attacks/gain gates. Required evidence still spans broad weighted private ranges, positions, all streets, stack/ante scales, betting histories and off-menu actions, chip/prize objectives, stronger offline budgets, fresh source-frozen acceptance, and coherent repeated-resolution strategy quality. Approximate attacks are lower bounds; finite exact response gates apply only to their declared games. The broad spec in `.scratch/solver-accuracy-broad/spec.md` is unchanged. This stage improves measured allocation and validates its integration; it does not complete that spec.

Evidence: `output/solver-accuracy-selective-integration/integration-summary-v1/report.json`, `validation-source-v1/manifest.json`, immutable `compiled-assets-v1/`, and final `progress-receipt-v1.json` / `preservation-audit-v1.json`.

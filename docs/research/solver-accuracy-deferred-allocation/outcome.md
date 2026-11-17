# Deferred allocation and policy-output outcome

2026-11-16. Broad accuracy remains **partial**. No prototype is adopted. Production remains`general-range-dcfr-v9`/`shared-general-profile-v9`, default5000ms, with all64ordinary-practice cells ungraded.

## Complete measured comparison

Protocol`output/solver-accuracy-deferred-allocation/matrix-v1/manifest.json`, SHA256`e678e7dc08af55ef37393969912dee9ab4be994e45fd0c1e4f46785bc9029eb7`, froze616sources,40training jobs and80same-checkpoint average/current readers. All40jobs/80evaluations completed, with no process/timeout/evaluation failures. Each root has8192new IID held-out card/action rows shared across its methods. Four roots were exposed development cases; only the five-player weighted turn ICM root was newly authored for this stage.

Independent raw analysis recomputed all2208paired moments/radii, utility-range checks, baseline vector conservation, root contribution accounting and declared sensitivity allowances. Trial-vector conservation is checked by the runtime evaluator; raw trial archives contain only the deviating player's payoff, so the Python audit cannot independently reconstruct all other trial utilities.

| Declared family | Profiles | Comparisons | Demonstrated failures | Unresolved |
| --- | ---: | ---: | ---: | ---: |
| Development | 64 | 1888 | 44 | 20 |
| New weighted ICM | 16 | 320 | 7 | 9 |
| Count total | 80 | 2208 | 51 | 29 |

These are two separate nominal alpha.05families, not a pooled or across-all-experiments95%claim. There are **no accuracy passes**. Fixed and historical learned responders provide lower bounds only; the historical responders were not reoptimized against changed opponents. Every profile keeps`grade:null`.

Descriptively, legacy/deferred produce26/25demonstrated failures out of40readers each; average/current likewise26/25. Five-second outputs have28failures/12unresolved, versus23/17for60seconds. These counts are not a statistical gain-difference or method-superiority test. The full records are in`output/solver-accuracy-deferred-allocation/analysis-v1/report.json`; every cell and training diagnostic is exported to`summary-v1/profiles.csv`.

## Confirmed allocation problem; limited practical benefit

The controlled legacy fixture exhausts100rows after96completed updates, with96never-updated rows. Deferred allocation completes200worlds with4numeric rows and204persistent menu signatures. Projected numeric state and traversal RNG match at equal completed work. This proves a storage defect in the fixture, not poker convergence.

All five offline exact legacy jobs stopped at about250,000rows, mostly never updated. Deferred stores numeric rows only for updaters and remembers actor/menu signatures separately:

| Exact root | Legacy completed updates | Never-updated legacy rows | Deferred completed updates | Deferred stop |
| --- | ---: | ---: | ---: | --- |
| Six-player preflop chip EV | 37,985 | 201,031 | 184,375 | Menu capacity |
| Nine-player raised preflop ICM | 25,465 | 218,121 | 115,044 | Menu capacity |
| Four-player flop chip EV | 69,042 | 171,585 | 269,488 | Numeric capacity |
| Weighted four-player turn chip EV | 98,262 | 163,470 | 377,736 | Numeric capacity |
| New weighted five-player turn ICM | 76,625 | 179,054 | 284,057 | Time budget |

The comparison changes logical accounting explicitly: legacy250,000all-numeric rows versus deferred250,000updater-numeric rows plus1,000,000validated signatures. Both use Node's2048MBold-space ceiling, not an equal-RSS guarantee. Recorded heap maxima are sampled, not true peaks. This is not a free equal-row-budget speedup.

At the five-second budget, none of the exact legacy jobs reached its row limit. Deferred completed fewer updates on all five measured exact roots: six-player20,939versus22,034; nine-player10,264versus10,507; flop26,843versus30,945; weighted four-turn27,733versus30,426; weighted five-turn21,336versus21,377. These single matched runs do not establish a general slowdown distribution, but they supply no default-budget throughput benefit. Allocation is not promoted.

## Strategy errors survive both changes

All16flop outputs fail. On the offline deferred context checkpoint, historical response189203for player2 has an audited gain interval of15.052–70.276%pot for average output and8.598–62.305%pot for current output; means42.664%and35.452%. Both exceed the1%gate. Current continuation coverage is97.4385%under its completed-updater-visit definition. High lookup coverage therefore does not certify strategy accuracy. Output differences remain descriptive; coverage bases differ between average and current readers.

On the new weighted ICM root, offline deferred exact average still fails: the min-raise attack's interval is1.207–3.300%pool. Current output's worst lower-bound attack has an interval.624–2.748%pool, crossing the1%gate. It is unresolved, not repaired or accepted, and no fresh conditional optimizer has attacked it. More completed updates and changing the whole coupled output profile do not guarantee a smaller multiplayer Nash gap.

The experiments demonstrate allocation waste and remaining profitable deviations. They do not causally separate all remaining abstraction, sampled-estimator variance, finite-training and multiplayer-dynamics errors. Exact lookup remains sparse; context lookup pools distinct observations and can fail despite high visit coverage.

## Mechanical and reference evidence

The green fixture,12exhaustive expectation controls,300dynamic projected comparisons, remembered-menu/actor checks,4invalid restores and7rollback cases passed. The control named`late-prepare`is invalid-vector validation during traversal; it is not a separate prepare-stage injection. Ten poker profile controls compare128completed updates in exact/context modes. Thirty reader/evaluator controls qualify all26historical responders and weighted evaluation laws. Four small streaming-state controls passed. All20pretraining rule traces matched the pinned PokerKit oracle. The intentional initial red fixture and exact source remain retained. Typecheck-v5passed; no production build or browser-quality claim is added.

Lookup-only full-set replay passed for all80readers:256frozen rows per reader, both outputs from each numeric checkpoint, uncached readers, matching payoff bytes and unchanged strategy/attack fingerprints. All40replay child processes exited0. Menu compressed bytes are separately hash-checked; large menu maps are not restored by this replay. Small-state full numeric/menu restore was independently tested. Neither snapshot format resumes sampler RNG, scheduling or clock state. Intermediate audit/typecheck/smoke replay work ran during already-frozen evaluation, not during training; evaluation wall times include archival/hash work and these overlaps, so they are not pure-query benchmarks.

The new [source structure audit](source-structure-audit.md) distinguishes TexasSolver's dense action/range updates and recent-policy accumulator from allocation savings. The [regret clock audit](regret-clock-audit.md) preserves the already documented linear-CFR versus literal Texas signed-discount distinction; a nonlinear discount of a sampled increment is not automatically an unbiased dense discounted update. Neither difference proves the present corrected estimator wrong or a multiplayer solution.

The [enumeration frontier](action-enumeration-frontier.md) identifies existing external traversal, its unmet deferred-transaction seam, and earlier rejected cold enumeration results. All three notes were added after freezing and did not alter the experiment.

## Decision and preserved scope

Do not adopt deferred allocation or current-policy output as a quality repair. Next qualify a separately versioned, transactional broad action-enumeration experiment, preserving earlier cold regressions and every failed/unresolved cell. If complete enumeration is impractical, a bounded selective-enumeration schedule requires its own estimator derivation and frozen controls; never truncate utilities, skip expensive worlds, remove legal raises, or silently change operators after a failed episode. Fresh conditional responses are required for survivors.

The complete broad goal,64ungraded ordinary-practice categories and source-bound actual per-action range updating/re-solving remain open. Legal arbitrary raises/re-raises, bilingual tutorials, saves, checkpoints and owner data are preserved. Final sealing is bound by`output/solver-accuracy-deferred-allocation/progress-receipt-v1.json`, whose audit rechecks597parent sources,616protocol sources,25,384historical artifact versions with the inherited explicit CONTEXT alias,38compiled assets and20installed oracle sources. No project dependencies, Git initialization or visible apps are part of this work.

# Public-context transfer improves coverage, but broad accuracy remains unverified

2026-11-15. Status: partial; broad goal active. Production remains `general-range-dcfr-v9` / `shared-general-profile-v9`; neither research prototype is adopted. Five-second defaults, legal arbitrary integer wagers/re-raises, saves/checkpoints, bilingual/tutorial workflows and all64ungraded ordinary-practice categories remain unchanged.

## Diagnosis and implemented experiment

The current-source parent check verifies all491v9source files. A zero-training reconstruction of the two saved broad v9profiles reproduces zero trained postflop lookups:0/179six-player and0/148nine-player decisions in the first256held-out rows. These are coverage symptoms; the parent's independently measured profitable deviations supply the accuracy counterexamples.

The previous card-feature prototype retained exact public history and did not transfer. This experiment changes that seam directly: a context key uses actor position, ordered coarse private-signal prefixes, visible street, coarse active/all-in counts, call/pot and stack/pot bands, aggression count, own current-street decision count and semantic action slots. It deliberately discards exact public action order and exact private-card distinctions. It is an imperfect-recall approximation, not an exact original-game information set or Deep CFR.

Every semantic action maps injectively to one actual legal wager. Minimum raises, all-ins and pot-relative size bands allow rows to share across absolute chip amounts, while collision ordinals preserve multiple legal amounts in one band. The original game still executes each actual action and terminal payoff. The private-world sampler, positive-support importance/reach corrections and signed linear-weighted regret/average operator are unchanged.

`context` trains the approximate profile for the whole budget. `context-prior` spends20%of the same total budget on context training, freezes that profile, then uses `.99*context + .01*uniform` as initial behavior and explicit fallback for exact v9training. The phases share the total update ceiling. This is a learned initial policy/fallback, not a theorem-backed warm start. Exact, context-trained and uniform provenance remain separate.

[Pinned TexasSolver's traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) guides action-value and range/reach separation. Its explicit two-player design supplies no multiplayer/ICM continuation oracle or guarantee for this approximation. The [operator note](operator.md) states these boundaries.

## Mechanics and reproducibility

The mechanics harness passes160authored random hands across2..9players and every street:2202decisions,13,578original children and1499off-menu raises retained. It checks injective action lifting, action reordering, chip-scale symmetry, private/flop/suit invariance, remembered coarse street prefixes, invalid cards and no repeated merged row on a sampled public path. These checks do not establish perfect recall.

Thirty-two semantic-renaming control episodes reproduce numeric regrets, averages and RNG state bitwise when original information keys are retained. A frozen context blueprint remains unchanged through256exact updates, and poisoned hidden-card/future-board access controls pass. The final isolated TypeScript check passes; the initial exporter inference error is retained in `typecheck-v2` and corrected before strategy freezing.

All12new authored full traces match pinned PokerKit0.7.7, including all three roots, public prefixes and four fixed menu policies. This samples declared integer boundaries and settlement/ranking; it is not an exhaustive independent proof of the whole poker game. The pinned installed source remains bound to the prior wheel audit.

Two completed-count retrainings reproduce the original cold context and prior trainers bitwise, including unchanged frozen-blueprint weights. Eighteen zero-training reconstructions reproduce every saved payoff byte for the first256initial rows per profile. Six additional uncached replays do the same for the precision profiles. Nine offline method/position controls reproduce cached versus uncached payoff and coverage bytes. These research checkpoints do not establish a new portable product-checkpoint contract.

Production source and tested bundles are unchanged. The previous478tests/build, compiled-worker, legacy-restore and complete-hand checks remain source-bound inherited engineering evidence; those full software checks were not rerun for an unchanged production implementation.

## Initial frozen matrix

`development-v1/manifest.json`, SHA256 `c990e629e8703c8728d625abca3ed2649f2e7d80fa85e3c9fdb762ea0767e0b2`, freezes503sources, cases, seeds, budgets, ordering and fresh held-out inputs before strategy outcomes. All18children finish with exit zero in1128.765seconds. There are no dropped execution/resource slots.

The matrix compares v9/context/context-prior at5000ms and60000ms ceilings on:

- Exposed six-player20BBpreflop chip root, unequal2000/2100/2200stacks,50/100blinds, ante10and all private rangesALL.
- Exposed nine-player100BBpreflop ICM root, unequal10000/10100/10200stacks, public prefix`r:250 r:700 r:1600`, all conditional rangesALLand total payouts28500.
- New four-player40BBflop chip root, stacks4000/3700/4200/3900, button1,50/100blinds, ante10, prefix`r:250 call call call`, boardAh8d5c and all board-compatible rangesALL.

These are declared public study roots. The earlier prefix is fixed; ALLafter that prefix is an authored input assumption, not an assertion about human action likelihoods. The new flop root is a frozen challenge, not an equilibrium acceptance pass.

Each frozen profile uses8192held-out card/tape rows and four unilateral policies for every player: fold when facing/check otherwise, always call/check, smallest available raise otherwise passive, or largest available raise otherwise passive. Opponents retain their frozen profile. The456predeclared comparisons reserve both-tail delta.05/912. The gate remains1%root pot (210or1040for the chip roots) or1%total payouts for ICM.

| Initial profiles | Demonstrated failures | Unresolved | Planned |
| --- | ---: | ---: | ---: |
| V9 |6|0|6|
| Context |2|4|6|
| Context prior |4|2|6|
| Total |12|6|18|

Every five-second six/nine-player candidate still fails. The five-second direct-context flop result is unresolved. A failed gate remains a failure; an undetected attack is never promoted to a pass.

Six offline exact or prior profiles hit the250,000-node limit before their60second ceiling, at roughly9.5..33.7seconds total compute. Their resulting profiles remain evaluated and their early resource phases are retained. Direct context profiles use the60second budget. The comparison therefore includes both time and capacity constraints, not equal completed iteration counts.

## Independent precision extension

The larger audit selects all six offline context/context-prior profiles by method/budget across all three positions, regardless of their initial gains. `precision-v1/manifest.json`, SHA256 `b77279115f3ad9f850b8dde7f6e54dbcd2f41810c8d2d925cac5556ddce3fcb6`, freezes514sources, copied checkpoints/fingerprints and32768fresh independent rows per profile. There is no retraining. All six children finish with exit zero in662.531seconds using two evaluation processes after timed training ends.

This is a distinct152-comparison nominal family, both-tail delta.05/304. It does not create an across-all-experiments95%claim. The [timing correction](selector-timing.md) is explicit: four initial outcomes had been inspected during planning, but nine results already existed when the selector note was saved, and all18existed before precision freezing. It was not preregistered before initial outcomes. The original selector and protocol remain sealed; the six-profile rule and fresh-data independence are unchanged.

Python independently recomputes every paired mean, unbiased sample variance and empirical Bernstein radius from raw payoffs in both families (456+152comparisons), verifies sample utility conservation/range bounds, and independently accounts for root-pot/payout scales. Intervals include the same conservative numerical sensitivity as the parent using global decision bound`total chips + 5*players`, rather than treating the256-step resource guard as the game limit. They remain nominal bounds under frozen-profile/IID arithmetic assumptions, not formal floating-point/ICM certificates.

| Offline profile / position | Largest lower bound after sensitivity | Status |
| --- | ---: | --- |
| Context / six-player chip |5.058822%pot|Failure|
| Context prior / six-player chip |44.131994%pot|Failure|
| Context / nine-player ICM |0.245417%total payouts|Unresolved|
| Context prior / nine-player ICM |1.347978%total payouts|Failure|
| Context / four-player flop chip |-25.493986%pot|Unresolved|
| Context prior / four-player flop chip |9.146680%pot|Failure|

The larger sample resolves three initially unresolved offline profiles as failures. Direct-context nine-player ICM has a maximum nominal upper bound of0.641738%total payouts for these four fixed policies. Direct-context flop has a maximum upper bound of-2.297462%pot for them. These upper bounds concern only the tested policies, not arbitrary information-respecting best responses. Both profiles remain unverified; stronger learned/local responses are required. Between-method differences are descriptive, without a separately tested improvement claim.

## What improved and what remains inaccurate

The public-context sharing mechanism works: on the precision draws, direct context supplies trained approximate postflop policies for81.759%of six-player and60.226%of nine-player decisions, versus zero in the corresponding v9preflop matrices. For the new flop root,97.514%of all postflop decisions are covered, but that includes the initial flop root; coverage on later turn/river streets is86.366%. Nonroot, future-street and exact/context/uniform counts remain separate in the reports.

This confirms that exact public-history/private-card sparsity blocked transfer. It does not show that every missing row was the sole cause of strategy error. The six-player direct context profile still has a44.754%pot maximum point deviation gain, with a5.059%lower bound, despite high coverage. The20%-budget frozen prior generally retains more residual error in these controls. Too-coarse observations and sampling noise are plausible remaining causes; they have not been isolated as the explanation. Source/lookup defects are less plausible in the checked cases because fixed-count trainers and saved payoff replays match exactly.

Do not adopt the prototypes from this evidence. Investigate variance reduction with independently proved control variates and distinguish it from information-merging error. Use stronger unilateral responders against the surviving offline context profiles, then fresh original-game challenges and actual shared-worker/coherent per-action re-solving quality checks. The [next-methods note](next-methods.md) archives pinned primary references; it is reading, not an implemented repair.

Multiplayer/ICM averages and imperfect-recall keys have no automatic two-player Nash guarantee. Frozen-profile attacks do not certify the strategy produced by independently re-solving after every actual action. All-street, broad/weighted-range, heads-up reference, stack/ante/position, off-menu, stronger offline, fresh acceptance and complete re-solving obligations in the unchanged broad spec remain open.

## Preservation and retained limitations

The final audit retains18,328historical artifact entries:18,327original paths/hashes plus the previously documented old live-CONTEXT.md version preserved at its explicit archived path. All491parent source files, both frozen protocols, copied weights, scope hashes, installed oracle sources and tested bundles remain unchanged. No owner data, visible apps, dependencies or Git were used.

The first coverage-analysis helper assumed normalized root input weights; research root.json stores raw ALLcombo weights. Diagnostic coverage now divides by that saved total. No strategy/payoff file changed or reran. The original line is explicitly reconstructed because the first attempted archive command failed to execute; it is not presented as a captured original-source hash. Typecheck failure, helper correction and selector timing correction remain in evidence.

Evidence under `output/solver-accuracy-public-context/`: `analysis-v1/`, `precision-analysis-v1/`, `precision-summary-v1.json`, `mechanics-v2/`, `rules-replay-v1/`, `fixed-reproduction-v1/`, `replay-v1/`, `precision-replay-v1/`, `cache-check-v1/`, `selector-timing-clarification-v1.json`, `reference-research-v1/` and `progress-receipt-v1.json`. The next frontier is `.scratch/solver-accuracy-public-context/issues/01-variance-and-responses.md`. Broad goal remains active.

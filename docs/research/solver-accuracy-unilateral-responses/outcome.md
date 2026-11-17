# Conditional responses expose a previously unresolved strategy failure

The four-player offline context profile is **demonstrably inaccurate under the declared gain gate**. Every player has a profitable conditional response in both frozen training seeds. The strongest sensitivity-expanded lower bound is **34.205570%of the root pot**, against the1%gate. The nine-player ICM profile remains unresolved at that gate;15of18responses nevertheless have positive lower bounds.

This fixes an important weakness in evaluation: four simple fixed policies could leave a substantially exploitable profile unresolved. It does not repair the production strategy. Production remains **general-range-dcfr-v9 / shared-general-profile-v9**, default5000ms, all64ordinary-practice categories ungraded. No responder or context/variance prototype is adopted; the full broad goal stays active.

## What the source comparison changes

The [pinned TexasSolver/OpenSpiel audit](reference-audit.md) verifies that a best response aggregates compatible hidden-world values by the responder's information before maximizing. Maximizing independently with knowledge of each actual opponent hand would give a clairvoyant relaxation. The local response policy therefore reads only explicit own/public observations. Opponents and their untrained fallback remain fixed; each player's original-game gain is reported individually. TexasSolver's heads-up BR-EV/pot display is not a multiplayer/ICM exploitability certificate.

The separately checked [three-player rational witness](multiplayer-average.md) also shows why correct updates and small external regret cannot by themselves certify independent averaged policies in multiplayer. Its uniform cycle has exactly zero external regret but independent-average unilateral gains4/9; the linearly weighted3000-step version still has gains above.44. The script later executes successfully as `multiplayer-average-v1`. This is **not evidence that the poker trainer follows that cycle**, a proof that all multiplayer CFR runs fail, or an identified cause of these poker gains. It rules out an automatic transfer of the two-player guarantee.

## Implemented response audit

The isolated single-updater operator learns against an external fixed opponent reader. Only the target needs numeric regret/average rows. It preserves positive target/opponent proposals, hidden-world and prefix/tail importance, canonical own-reach averaging, linear completed-iteration weights and transactional numeric/RNG commits. No production self-play allocation or legacy checkpoint contract changes. There is no learned leaf payoff or chip-fold shortcut.

The responder uses the same coarse own/public context keys and injective action lifting as the target profile. Untrained target decisions use`.99*original_target + .01*uniform`; every other actor retains the exact original policy. This is a legal conditional response, not a full replacement policy profile or published regret-state warm start. Its initial smoothing, fixed-opponent objective, effective training allocation and learned updates were not separately ablated; the measured gain belongs to the resulting final policy.

Qualification evidence includes:

- Twelve exhaustive proposal-path controls with independent full-tree regret/average calculations, nonuniform hidden-world importance, three target roles, zero policies and early termination; seven atomic rollback controls, including row capacity and late overflow.
- Two finite hidden-world response games enumerating81information-consistent pure policies each. After24,000updates, chip value is.499996613against exact.5; prize-equity value is.835089992against exact.835098235. Independent six-permutation ICM calculations agree on three stack vectors.
- Thirty-one wrapper/evaluation controls cover all13targets, duplicated64-update numeric/RNG state, fixed-attack payoff bytes, identity responses, freezing, cache equality and protected other-private/future-card reads.
- Four additional zero-own/opponent-prefix controls pass after the poker freeze without algorithm changes. They check nonzero counterfactual regrets but zero own-reach averages after a zero-probability own action, and the complementary zero-opponent branch.
- Thirteen zero-training projections copy the original target rows into the response reader and reproduce all players'64-row payoff bytes. This supports the same-representation/action-lifting comparison; it does not isolate the cause of a strategy error.

These controls qualify the computation in their declared settings. They do not prove exact poker best response or a multiplayer convergence theorem.

## Frozen experiment and full results

`audit-v1/manifest.json`, SHA256`6416373b2140e82eb87608156cef7bc64cfb2c2ea4ce0ab074d23c6fb28e2315`, binds582source files, the two predetermined parent offline context profiles, all13players and both seeds189201/189203. No model, target or seed is selected from its gain. Every response has a60000msresearch ceiling,500,000-world/250,000-target-row limits and a2GBchild. Restoring fixed opponents/common compilation is setup outside the training clock; sampler construction and training are inside. This is not a cold five-second product benchmark.

Each root has65,536fresh IID uniform private-deal/runout and action-tape rows, shared across its targets/seeds. Training uses separate seeded worlds. Preflight hashes validate held-out files, but the training algorithm does not consume their values. Every evaluated row retains both complete player-payoff vectors. Both execution phases finish normally in1308.500and1168.609seconds; all26responders reach their training time ceiling and complete evaluation. No target, row, seed or process failure is discarded.

| Fixed original profile | Target/seed gains measured | Above1%gate | Positive lower bounds including below gate | Largest lower bound |
| --- | ---: | ---: | ---: | ---: |
| Four-player flop, chip EV | 8/8 | 8 | 8 | 34.205570%root pot |
| Nine-player preflop, ICM | 18/18 | 0 | 15 | .320122%total payouts |

The [complete matrix](../../../output/solver-accuracy-unilateral-responses/summary-v1/report.md) retains every target/seed mean and interval. Four-player lower bounds range16.763477%–34.205570%of the pot. For target2, seed189203, the mean is39.489001%, with interval[34.205570%,44.772432%]. Its root pot is1040chips; the lower bound is355.738chips, about3.56BB. The profile had remained unresolved under the parent's four fixed attacks. The new legal conditional attacks refute it above the gate.

For nine-player target3, seed189203, the mean is.440518%of payouts, interval[.320122%,.560914%]. These gains are positive and below the1%gate. Their upper endpoints concern only the tested fixed responders; they do not upper-bound the true best-response gain. **Unresolved never means an accuracy pass.** These are26response tests against two original profiles, not26independent solver-quality grades.

Independent Python recomputes every paired mean, unbiased variance and empirical Bernstein radius, checks all baseline/trial utility sums and gain bounds, and expands intervals for the inherited conservative global-depth numerical sensitivity. The two predeclared nominal families cover18and8comparisons across both seeds, each at alpha.05with both-tail allocation. There is no across-all-experiments95%claim, exact best-response bound or formal floating-point/ICM certificate. Shared rows do not require independence between comparisons; each comparison's rows remain IID under the frozen-profile assumptions.

## What this says about the inaccuracy

The response and original policy share the context representation, and the projection controls reproduce original behavior through the new lookup. Thus an exploitable gap exists even within the available policy family; a claim that missing feature distinctions alone explain the result is insufficient. The experiment has not causally separated finite sampling, stale/averaged policies, multiplayer self-play dynamics or observation approximation. More iterations, correct importance equations or high trained coverage cannot substitute for the measured deviation test.

Lookup-only root diagnostics describe all four root-actor responders. The four-player target2changes substantially: input-weighted total variation is53.0753%and44.7241%for the two seeds. Its aggregate minimum-bet frequency moves from26.4601%to56.1253%/47.9160%, while pot-sized bets move from8.7430%to1.0808%/1.0972%. These are descriptive policy differences, not EV attribution or a general small-bet recommendation. An exploit against frozen opponents must not be transplanted as a replacement GTO profile. Combining independently trained responses changes their opponents and needs a new joint evaluation.

## Reproduction and preservation

All26saved responses pass lookup-only uncached replay of256held-out rows, with byte-identical full payoff vectors and unchanged opponent/responder fingerprints. No training calls are made. Twenty-eight actual first-row hand traces—one shared baseline per root plus all26responses—match pinned PokerKit actor/wager boundaries, pot eligibility, ranking and settlement. Every first-row utility also matches the saved audit payoff. This sampled independent replay does not certify every later rollout or every unrestricted wager.

Research TypeScript checks pass. The initial all-player adapter's intentional no-opponent-key failure and source snapshot remain, as does the original v9gap reproduction. The post-run trace exporter initially failed TS7022for an unannotated local`prior`; its pre-fix source and typecheck-v3exit2are retained, and typecheck-v4/v5pass. That annotation fix does not touch the582frozen algorithm sources. Green1proof source is retained before the extra row-capacity rollback test. All historical artifacts remain immutable.

The final receipt audits570parent sources, the582-source freeze and all copied weights/inputs,23,934prior artifact entries with the carried historical CONTEXT.md resolution,38compiled production assets and20installed oracle source files. Software evidence remains inherited only where those hashes match; this stage does not claim a new product build or actual-worker quality pass. No owner histories/caches, visible apps, dependencies or Git initialization are used.

Continue [allocation and profile-convergence work with these response counterexamples retained](../../../.scratch/solver-accuracy-unilateral-responses/issues/01-allocation-and-response-followup.md). Test algorithm/output variants separately, freeze fresh broad/weighted/all-street acceptance and evaluate the resulting coupled profile. Preserve legal arbitrary re-raises, actual per-action range updates/re-solving, tutorials, EN/zh, saved data and old checkpoints. The full broad objective is unchanged and unverified.

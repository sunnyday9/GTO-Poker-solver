# Practice policy repair — 2026-11-03

## Delivered behavior

Practice continues to request a fresh strategy after each public action. The repaired provider, `public-belief-response-v2`, retains legal re-raise responses throughout its sampled sizing tree. It no longer removes every subsequent raise after the root action. Human wagers remain arbitrary legal integer amounts; AI sizes remain minimum/half-pot/pot/all-in. Finite sampling, resource limits and restricted sizing are distinct from a gameplay aggression-count cap.

`src/practice/policy.ts` now computes a public full-range model without using the acting private cards. It samples root groups across the public range with the corresponding importance correction. A second training phase computes the acting hand's response against **fixed public opponent policies**. It updates only the acting player, so opponents no longer train against that player's fixed private hand. This is an approximate response model, not safe equilibrium re-solving or a coherent proven full-table GTO profile.

`src/practice/belief.ts` conditions the observed actor's combo weights using the public model's likelihood of its observed action. Other players' weights carry forward, and revealed board blockers are removed. These are factorized approximate beliefs, not exact correlated joint posteriors. Missing public root policies use a disclosed initial policy; weakly trained evidence can leave beliefs unchanged. The current actor's private response row is deliberately not used as if it were a likelihood for every possible hand.

Both human and AI actions enter the public history. Human actions and legacy prefixes without a belief snapshot are reconstructed before the next AI decision, including off-tree wager sizes. Replay shares the public-phase compute budget across pending actions. Reply identity and posterior cursor/history bind updates to the current decision. Street separators come from actual public betting progression, including round-ending actions. No actual opponent holes or future runout enter this model.

## Neutral initialization

The practice-only `practicePolicyPrior` gives equal initial mass to action families, dividing the raise family's mass across its sizing choices. With fold/call/raise available, initial aggregate raising is one-third whether one or four raise sizes are represented. This removes the incidental two-thirds starting aggression caused by four raises competing with one fold and one call. It is **not** a preflop chart, strength estimate or recommended poker frequency. Training can change that mass freely. Shared session-review trainers retain their previous initialization and caps unless the practice-specific options are explicitly supplied.

## Persistence and compatibility

The existing practice schema/key and old hand records remain readable. A separate versioned public-belief snapshot is optional on the current practice hand; it records normalized combo weights, objective, cursor and public history. It is validated against legal replay on restore. Legacy hands reconstruct pending public evidence. Restored policy records remain supplied historical evidence, with their original revision; new records identify v2 and report public range coverage separately from evaluated continuation fallback. Empty/unsupported evidence is never a certified range or strategy.

Only the latest hand needs the computational belief snapshot; dealing another hand removes old snapshots and resets ranges. Original hand actions and small policy records remain. No library IndexedDB migration, saved-study identity, backend training checkpoint or owner data was changed. Practice options with function policies are explicitly excluded from the generic portable training-checkpoint context.

## Regression evidence

`tests/practice-policy-repair.test.ts` has nine tests. The original missing-response and missing-posterior tests were observed failing before implementation. Covered behavior:

- Multiple legal response raises after both an open and a 3-bet, compared directly with the rules engine.
- Initial aggregate raise mass invariant to number of sizing choices, with unchanged generic trainer defaults.
- Exact Bayesian weight multiplication and normalization, with successive action evidence composed.
- Snapshot handoff to the next actor, restore, and hidden-card/future-runout invariance of queries.
- Human and off-tree action evidence reconstruction; legacy save compatibility and malformed-belief rejection.
- Public training independent of the querying player's private cards, and unchanged opponent training buffers during the private response phase.
- Correct street-boundary histories, all four streets, revealed-card filtering, per-action restore and next-hand reset.

Final `npm run check`: **293 tests across 40 files passed**, plus TypeScript and production Vite build. The existing large academy-chunk advisory remains. Tests establish software/model contracts, not strategic accuracy.

An isolated Playwright session on the development app executed `scripts/check-practice-policy-repair.mjs` with real workers. The six-player chip-EV hand completed seven actions/six AI decisions; the nine-player ICM hand completed fourteen actions/thirteen AI decisions. Both ended with conserved chips and a posterior cursor covering all actions. Worker queries included human-action evidence without hidden deals. Reload preserved the posterior and marked policy records as supplied; Chinese method text was checked; no page errors were observed. These random browser samples are whole-hand operational checks, not guaranteed coverage of every betting street or strategy-quality evidence. Pure regression fixtures cover all street transitions separately.

The development flow preceded the final neutral-prior addition. The final bundle was subsequently checked with `scripts/check-practice-policy-production-repair.mjs`: **10 checks passed**, including actual compiled v2 workers, range-coverage metadata, a posterior through the last AI action, corrupt-save byte preservation, valid-save restoration, next-hand pause and Chinese mobile reflow. No page errors were observed. The first production attempt incorrectly required the snapshot to include a human action that ended the hand; the assertion was corrected to the last AI action and the final check rerun in a fresh profile. Terminal hands require no further policy calculation. Raw browser summaries are saved in `output/playwright/practice-policy-repair-browser.json`. All profiles were isolated from the owner's library.

## Important unresolved strategic limitation

The structural bugs above are repaired; **realistic aggression frequencies and GTO playing strength are not established**. A bounded post-repair probe of the same authored 7c2d/default-ICM fixtures still produced high and seed-sensitive raise probabilities and approximately98–100% evaluated continuation fallback. Raw final-probe observations are in ignored `output/practice-diagnosis/repaired-balanced-mode.json`; the pre-repair observations remain in `default-mode.json`. Intermediate observations are kept separately. Do not claim that the mechanical repairs uniformly reduce aggression or that the remaining policy is accurate.

The public range model still receives very few updates across many hands; untrained likelihoods retain the neutral prior. Private response training can exploit that weak public opponent model. Public range coverage and continuation fallback are exposed for this reason. Higher coverage, training reuse, coherent multiplayer strategy learning and independent quality evidence remain necessary. No native Nexus automation, purchased solver, arbitrary aggression throttle or invented GTO chart was introduced. The validated-GTO ticket remains open.

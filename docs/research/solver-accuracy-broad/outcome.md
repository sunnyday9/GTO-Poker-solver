# Broad solver accuracy: measured progress, verification incomplete

2026-11-14. Engine `general-range-dcfr-v5`, practice revision `shared-general-profile-v5`. The user's full broad-accuracy goal remains active. All 64 ordinary-practice categories remain experimental, without strategy grading or automatic comparison. A completed engineering stage is not broad GTO verification.

The TexasSolver comparison identified useful structural improvements, rather than a vendor implementation to copy. Its pinned source traverses complete action/range vectors, updates both players and measures best responses; it supports two players. Its averaging recurrence differs from the published own-reach average used here. The local multiplayer branch previously concentrated half its updates on the root actor and sampled one action path. The preceding repair balanced updaters and introduced importance-correct external action sampling for bounded ranges. This stage addresses repeated public-state work and equivalent flop observations. [Pinned TexasSolver traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp), [detailed source comparison](../solver-accuracy-texas/texas-source-review.md).

## Supported causes and changes

Repeated construction of public betting states, legal actions and JSON observation keys consumed substantial sampling time. The new bounded cache shares only immutable public betting data and exact observation strings. Every visit retains its current private deal, ranking and utility adapter. After 8,192 public nodes or the observation-key cap, execution falls back to uncached work; it does not remove wagers or stop training. A natural fill control reached 8,192 nodes / 42,184 keys and still completed 10,000 updates.

Eleven cache-on/off fixed-update controls match the complete regret/average/visit state, root rows, sampler RNG and trainer RNG. Fair unprofiled weighted-river speed ratios are 2.25–3.07x; the eight earlier preflop controls improved only 1.06–1.32x. Profiled-versus-unprofiled ratios are excluded. The exposed five-second weighted matrix improved from 15/24 pre-cache v4 passes to 22/24 cached v4 passes in this paired run. It retains two failures: three-player board1 seed61511 (1.020758% root pot), six-player board2 seed61511 (1.655416%). Earlier runs' 14/24 count used different timing and is not this baseline. Some numerical gains regress despite the overall gate improvement.

The three flop cards arrive simultaneously, but their six presentation orders previously had separate decision keys. V5 sorts only those three exact cards in general and vector policy observations. It preserves private cards, suits, complete betting history and separately ordered turn/river reveals. Chance importance is unchanged. This is an invariant-profile symmetry quotient, not strength bucketing and not a claim about arbitrary order-conditioned opponent profiles. [Decision](../../adr/0007-simultaneous-flop-observations.md).

All six input orders produce identical fixed-update flop/river policies in both vector and private-deal traversal tests; changed own cards, actors, histories or turn/river order remain distinguishable. OpenSpiel evaluates an ordered six-copy lift with order-conditioned responders and its quotient to the same gains within 1.0e-15. Eleven additional v4-cache/v5 fixed-update controls match after flop-key normalization. The eight 1,000-update realistic preflop controls happened to match too: they do not demonstrate a convergence benefit from the quotient or guarantee equal longer trajectories. Their timing ratios vary from 0.87–1.12x; no broad preflop speedup is claimed for this change.

## Fresh acceptance and offline evidence

Protocol/source/gates were frozen before outcomes in `output/solver-accuracy-broad/fresh-v5-v1`, manifest SHA256 `2092467280fdbd590cd7f349554d2e496c1e795d643e6376fd79f2fdfacb2482`. Ten new weighted, collision-aware river fixtures use BB100 / SB50 / per-player ante10, two seeds, two engines, totaling 40 slots. Full-ring cases explicitly have low stack-to-pot ratios after an authored raise/call prefix; two open three-player cases retain larger wager trees. Exact references enumerate the declared finite legal-action game and compatible hidden worlds. The gate is each player's gain <=1% of root chip pot or total payout units. These are finite river tests, not general preflop or unrestricted-wager tests.

All 40 slots were evaluated. Both cached-v4 baseline and v5 candidate pass 19/20. V5 does not improve that count. The retained v5 failure is `fresh-open-3way-icm-candidate-94723`: gains `[7.616811, 1.630711, 27.384315]` prize units, maximum 1.766730% of total payouts1550 versus a 1% gate. Root coverage is 2/2 and the public reference has 693 nodes / six private worlds. Complete root coverage therefore does not establish profile accuracy.

The failing case becomes exposed development evidence for longer offline runs, with a separate one-million-update ceiling and unchanged five-second product default:

| Seed | 5s max gain / total payouts | 15s | 60s |
|---|---:|---:|---:|
|83117|0.788570%|0.277546%|0.407028%|
|94723|1.766730%|1.268482%|0.218884%|

Both 60-second runs pass the declared finite-game gate, at 889,045 and 948,733 updates. Seed83117's gain increases between 15s and 60s. This supports a finite-budget limitation on the failing seed; it does not establish monotonic convergence or a general multiplayer/ICM CFR theorem. All four longer-run results and policies are retained.

## Independent evaluation and evidence boundaries

Official `open-spiel==2.0.2` was installed into a separate task-owned C: runtime; project dependencies were unchanged. Wheel SHA256 is `4f8829868ba06563d53ce6bdc8fe6ff629fffa0a036cf7685a563c3a7e8f28ba`; matching source tag resolves to `d7c4fc2dac825cb34b50131042a151b43c12edc5`. Generic two-/three-player Kuhn probes qualify the BR entry point. The Windows wheel omits UniversalPoker, so it is not a native hold'em rules oracle.

Original portable graph adapters expose only own cards and public board/history to OpenSpiel; private-world identity remains hidden. Independent exact n-player BR agrees with the local evaluator on five saved three-/six-/nine-player chip/ICM profiles, including three failed profiles, within 5.69e-14. This independently checks best-response calculation over the supplied graphs. It does not independently validate every graph transition, hand-ranking rule or a full-deck preflop game. Original graph inputs, package/source hashes and failed helper attempts are retained.

The earlier independent terminal audit remains applicable because its transition/ranking/settlement/ICM source is unchanged: 349,632 public/private states, 179,208 terminals, exact integer awards and maximum utility error 2.27e-13. New independent rules-oracle qualification is tracked separately; a third-party package's disagreement must be investigated rather than automatically copied.

PokerKit0.7.7 is now pinned and installed separately. Authored API probes pass tested2–9-seat manual dealing, ordinary antes, full/short/cumulative all-in reopening and a side-pot/refund example. Direct comparison has explicit exclusions: its incomplete-big-blind amounts, tied-pot odd-chip allocation and nonuniform-ante conventions differ from the local contract. No production rule was changed to force agreement. A production-trace replay adapter has not yet been built; [route and exact probes](pokerkit-oracle-route.md) define the next bounded task.

The research also corrects an unsupported blanket diagnosis about range factorization. Product per-player likelihood factors times global card exclusion represent the exact posterior under a product prior and own-card/public-history action-likelihood model. These factors are not posterior marginals. An exact-rational Bayes/proposal check passes. Action-likelihood mismatch, general correlated priors, support loss and coherent repeated solving remain distinct questions. [Verification frontier](verification-frontier.md).

## Actual worker and product checks

`npm run check` passes 447 tests in 68 files and builds the production bundle. All 17 headless UI checks pass, including both languages, cancellation, restore and five-second defaults. Three actual compiled external-sampler controls match their Node replay root distributions bit for bit at equal completed updates; the corresponding restricted full profiles pass independent gain gates. Old v4/v3/v2 records still restore as supplied evidence.

Three new complete authored hands use realistic BB100 / ante10 amounts, six-/nine-seat chip/ICM play and one legal off-menu human wager. All 29 actual five-second AI decisions pass legal replay, public-range advancement, save/restore and chip-conservation checks; each selected row is trained. Both historical authored uniform-untrained query regressions now return trained rows as well, with 1,336 and 2,194 updates. These are coverage improvements, not equilibrium certificates or a guarantee for other timings/queries.

The realistic 6-/9-player 20-/100-BB preflop execution probes still show cumulative unknown-continuation visit rates of 95.06–99.07% after 1,000 updates. This metric counts unknown visits during training, not final exact reach-weighted unknown-policy mass. Three complete-hand probes reach maximum cumulative fallback rates 96.02%, 97.24% and 99.997%, despite trained selected rows. Root coverage and a legal complete hand cannot certify continuation quality.

## Remaining work

Broad preflop accuracy over substantial hidden ranges, higher stack-to-pot river games, all player counts/positions/stacks/antes, off-menu wager response quality, and coherent whole-hand re-solving remain unverified. Sparse future-card/private-hand information sets remain the principal measured obstacle. Larger budgets are independently useful on selected finite controls but are not an accuracy stop criterion for arbitrary games. A genuine broad certificate requires scope-matching independent bounds; approximate attacks can only establish lower bounds on weakness.

All prior artifacts, source snapshots, failures, protocols and denominators are retained. The historical chain audit freshly verifies2,457 unique artifact hashes across the two prior receipts. See `output/solver-accuracy-broad/audit-v1.json`, `artifact-chain-audit-v1.json` and `progress-receipt-v1.json` for hashes and exact counts. The implementation patch and reconstructed old test bytes are independently checked against the earlier receipt. No owner histories/caches were used; all execution was hidden/headless. The full goal remains open in [.scratch/solver-accuracy-broad/spec.md](../../../.scratch/solver-accuracy-broad/spec.md).

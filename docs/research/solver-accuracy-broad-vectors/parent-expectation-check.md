# Conditional multiplayer range vectors: expectation checks and rejected adoption

Date: 2026-11-15. Status: **partial broad accuracy; isolated prototype, no production adoption**.

The conditional exact-card vector estimator passed frozen-policy expectation and implementation checks. Compatible-hand batching reduces wasted collision draws, but the measured five-second profiles still leave extensive untrained continuations. Production remains `general-range-dcfr-v6` / `shared-general-profile-v6`, with its corrected eligible-pot settlement, unchanged five-second default and experimental ordinary-practice scope. These results do not supersede any previous failed finite-game case.

## Primary-source boundary

[TexasSolver PCfrSolver, pinned00f4f16](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) stores per-hand vectors and applies current strategies across actions. Its constructor fixes two players and its action/chance routines explicitly use `1-player`. That is useful evidence for range-vector work sharing, but it is not a multiplayer private-deal estimator, preflop reference, or ICM convergence certificate. The local downloaded source is `output/solver-accuracy-texas/source-research-v1/TexasSolver/`.

[OpenSpiel external-sampling MCCFR, pinned4956843](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py) enumerates updater actions and samples opponent/chance actions. Its constructor comments explicitly distinguish multiplayer importance-weighted averaging from the faster simple averaging convention, including the zero-opponent-policy problem. This motivates an explicit own-reach averaging check; it does not establish that this prototype converges to Nash in multiplayer ICM. The local pinned source was read directly.

The following estimator and counterexamples are original derivation and executable checks, rather than claims copied from either engine. Independent background source research remains pending; this parent report does not represent a completed second review.

## Estimator

Let normalized board-compatible priors be w_j(h_j). For updater i, sample the other configured seats in fixed seat order, **including folded seats**, without conditioning on updater cards. At opponent seat j, available prior mass is Z_j and proposal probability is w_j(h_j)/Z_j. Retain kappa = product_j Z_j. If a seat has no support, record a zero attempt; do not silently retry until successful.

After those private cards and the known public board are removed, M cards remain. Sample k future public cards without using the updater's hole cards as blockers. For a compatible updater combo, the true ordered-runout probability is 1/(M-2)_k, while proposal probability is 1/(M)_k. Thus chi = (M)_k/(M-2)_k. The atomic flop observation is still canonicalized as in production; the proposal ratio is computed on ordered draws without multiplying by the number of presentation orders.

For a uniform B-of-N updater subset chosen before the latent world, assign each included compatible combo W(h) = w_i(h) kappa chi N/B; collisions receive zero. Each conditional marginal has its full-vector weight in expectation.

For the improved proposal, first sample the other seats and runout, enumerate the K updater combos compatible with that latent world, and draw b=min(B,K) uniformly without replacement. Conditional inclusion is tau=b/K, so W(h)=w_i(h) kappa chi/tau. A K=0 world is an explicit zero attempt. The factor K/b is essential when K varies. This selection concerns a hypothetical sampled world and uses no actual acting player's private cards.

At an opponent action with current policy sigma and positive proposal q=(1-epsilon)sigma+epsilon/A, returned child values carry sigma(a)/q(a). At an updater information set, let Q be the product of sampled opponent-prefix proposal probabilities, rho_minus the corresponding current-policy product, and rho_i the updater's own prefix reach. Regret increments use W rho_minus/Q times the action-value advantage; descendant opponent corrections are already in the returned values. Own-average increments use W rho_i/Q times sigma_i, **without rho_minus**. Updater actions are enumerated and never enter Q.

All deltas use a frozen policy until the iteration commits. This matters when multiple rows share one sampled public subtree. Policy keys contain only actor, own exact cards, visible board and public action history. Sampled future cards and other private hands cannot enter them.

The raw checks use product priors before the common legal-joint normalization. That normalization is a single positive constant and cancels in normalized strategies. Likewise, a fixed omitted chance or inclusion factor can be only a common positive scale: raw-unit mismatch alone is not proof of strategy bias. Omitting a world-dependent private normalizer can alter conditional hidden-card probabilities and reverse the preferred action, as tested below.

Zero-support draws advance the declared attempted-update clock. They do not allocate game nodes or consume traversal randomness. Resource, deadline and invalid-utility failures roll back the trainer's pending rows, updates and traversal RNG. This prototype stops on those limits and does not claim resumable sampler transactions.

## Exact checks and implementation checks

Artifacts are under `output/solver-accuracy-broad-vectors/`; every results directory is a new immutable output.

| Check | Result | Evidence |
| --- | --- | --- |
| Exact rational toy, weighted colliding3-player priors, one future card | All268 regret/average entries equal full enumeration for B1/2/3 | `math-results-v1/artifacts/report.json` |
| Mutations |18 meaningful wrong estimators detected; omit-inclusion at B=N correctly unchanged | Same report |
| Private-normalizer counterexample | Fast action EV changes from -1/3 to +5/11 if correction is omitted; slow action EV0 | Same report |
| Own-average counterexample | Policies1/4,3/4 with opponent-prefix reach0,1 should average1/2; opponent-weighting gives3/4 | Same report |
| Actual TypeScript operator | Six epsilon/batch controls match exact fixture; maximum error1.67e-16 | `operator-check-v2/artifacts/report.json` |
| Raw sampler | Complete latent-draw enumeration for B1/2/3 and one/two future cards; explicit zero-support and all9 configured seats | `sampler-check-v2/artifacts/report.json` |
| Compatible subset algebra |3456 exact conditional marginal equalities | `feasible-operator-protocol-v1/manifest.json` |
| Actual operator on compatible subset trees | Six controls, maximum error1.12e-16,4 atomic abort checks and zero-support clock | `feasible-operator-check-v1/artifacts/report.json` |
| Actual compatible sampler | Complete weighted collision-support draws; varyingK, one/two future cards; all12 ordered2-of-4 unequal-weight samples; explicit zero support and9 seats | `feasible-sampler-check-v1/artifacts/report.json` |
| Real Hold'em wrapper | Four positions per batching mode,64 attempts each: direct terminal utility versus rank-comparison kernel, and cache versus uncached, bitwise trainer/RNG equality | `holdem-feasible-check-v1/artifacts/report.json` |
| Full batch equivalence | Raw full-vector and compatible full-vector committed trainer/RNG/root policies identical | Same report |
| Visible information | Root ignores unrevealed runout; flop ignores turn/river order | Same report |
| Final-policy coverage diagnostic | All-covered/none-covered controls, deterministic fresh worlds, full-uniform-prior restriction | `final-coverage-check-v2/artifacts/report.json` |
| TypeScript | All isolated prototype TS and imported code typecheck | `typecheck-v3/receipt.json` |

The utility kernel groups **terminal relative rank comparisons**, not policy information sets or hand-strength buckets. Opponent cards and runout are fixed within a vector. It computes exact production settlement/ICM separately for each needed comparison outcome and supports only the built-in chip/ICM valuations. Direct per-combo terminal calculations are the control. This is not an independent payout oracle; the earlier corrected terminal audit remains the payoff evidence.

The initial typecheck caught a utility interface incompatible with Float64Array; only its return type was generalized to Readonly<ArrayLike<number>>. The initial coverage harness rejected compiler-provided equal unnormalized ALL weights; it now verifies equal positive weights and full unique physical support rather than assuming prior sum1. Failed command receipts remain preserved. These were isolated harness defects, not production solver repairs.

## Five-second development comparisons

All cases here are exposed development cases. No new unseen acceptance claim is made. The same5000ms,100000-update,250000-information-set caps apply. Two-player TexasSolver agreement is not used to grade multiway games.

The first17-slot, single-process pilot (`development-v1`, `development-results-v1`) was negative overall: rawB1 failed the3-player river control, both raw batches failed the6-player river control, and six-player ALL preflop B8/B32 hit the information-set cap. Because a single process can carry memory/GC effects between slots, the next comparison starts a fresh hidden Node process per slot with the same2GB heap cap. The first pilot is retained, not replaced.

Fresh-process protocol manifest SHA256: `a9ca40265061fcb635f5997cc4c4778ac29eb865039cefb46634c0ba7d1eaba5`. Results: `fresh-process-results-v1/artifacts/report.json`. Finite river quality is maximum exact unilateral gain divided by root pot, with a1% gate. Preflop rows have **no accuracy grade**.

| Case | Method | Attempted updates | Information sets | Root rows covered | Stop / finite river result |
| --- | --- | ---: | ---: | ---: | --- |
|6-player weighted river, seed61511 |v6 |55,292 |1,805 |2/2 |5s;0.974554% gain, pass |
| Same |compatibleB2 |44,223 |1,816 |2/2 |5s;0.413069% gain, pass |
|6-player ALL preflop20BB chip EV |v6 |19,629 |136,713 |1326/1326 |5s; ungraded |
| Same |rawB8 |2,723 |200,193 |985/1326 |5s; ungraded |
| Same |compatibleB8 |2,116 |224,568 |1185/1326 |5s; ungraded |
| Same |compatibleB32 |810 |249,699 |1283/1326 |resource limit; ungraded |
|9-player ALL preflop100BB ICM |v6 |12,136 |124,880 |1326/1326 |5s; ungraded |
| Same |rawB8 |2,868 |117,405 |650/1326 |5s; ungraded |
| Same |compatibleB8 |2,214 |131,099 |1021/1326 |5s; ungraded |
| Same |compatibleB32 |1,359 |216,196 |1288/1326 |5s; ungraded |

Compatible selection eliminates the sampled zero-row attempts in these ALL cases and improves coverage relative to rawB8. It does not recover v6's complete root support within the same budget. Larger batches consume more distinct logical information sets per public path and see fewer independent private/runout samples. These are measured throughput/coverage trade-offs, not an argument that updater iteration counts are interchangeable across methods. Timed counts and gains depend on machine load and run; previous failing seeds remain evidence even if a later timed run passes.

## Fresh final-policy coverage

Training fallback is a cumulative measurement while policies are changing. A new diagnostic instead freezes the completed profile and samples512 fresh physical deals per slot with seed350123. It uniformly deals every configured seat, then the public runout, without reusing either training sampler. This diagnostic accepts only full uniform board-compatible ALL support. Each simulated decision queries the acting player's own private cards and currently visible board and samples from the completed average policy, including the declared uniform fallback for an untrained row. No training takes place during the probe.

Protocol manifest SHA256: `13fa6100d823ae43f45a867cef8ca772c16edad35030fe1c368b2aa6b52c7392`. Results: `final-coverage-results-v1/artifacts/report.json`. Each solver is trained anew in a fresh hidden process; these are separate timing runs from the table above.

| Case | Method | Root probe decisions untrained /512 | Trajectories reaching untrained continuation /512 | All reached decisions untrained |
| --- | --- | ---: | ---: | ---: |
|6-player20BB chip EV |v6 |0 |512 |83.1772% |
| Same |compatibleB8 |52 |512 |85.1448% |
| Same |compatibleB32 |15 |512 |81.7756% |
|9-player100BB ICM |v6 |0 |512 |89.8546% |
| Same |compatibleB8 |117 |512 |90.7211% |
| Same |compatibleB32 |12 |512 |84.9041% |

All3072 probe trajectories completed without the128-decision truncation ceiling. **Every sampled postflop decision in every profile was untrained.** For v6 specifically, the six-player probe saw288 postflop decisions and the nine-player probe saw301; all used the supplied uniform fallback. These are finite sample observations, not a claim that no trained postflop row exists anywhere.

This exposes a practical limitation hidden by complete root coverage. It is not an exploitability estimate, and unknown rows are not automatically bad actions. Self-play can also avoid poorly covered branches that an opponent would attack. It nevertheless prevents describing these broad preflop profiles as verified. A coherent production practice hand recalculates after each action; this probe measures a frozen profile, not that changing-policy whole-hand system. Re-solving may improve local decisions, but it does not supply a continuation guarantee for the earlier root strategy.

## Decision and next frontier

Do not adopt this prototype or increase ordinary-practice grading. No production source, default budget, legal raise rule, saved data or dependency changed in this investigation. All64 ordinary-practice categories remain experimental/ungraded. V6's previous corrected acceptance26/28 and exposed regression22/24 results, with their failures, remain authoritative for those historical runs.

The evidence now separates three questions: the vector estimator's expectation is checked in declared finite fixtures; practical root coverage remains worse than v6 in these broad probes; and both methods have extensive fresh continuation gaps. Another batch-size sweep cannot by itself solve the latter.

The next implementation investigation should address information-state growth and a defensible continuation model. Exact suit symmetries are a candidate only after verifying that the complete configured weighted priors and root public board are invariant under the proposed suit permutations, retaining public reveal history and correct quotient aggregation. Arbitrary weighted/posterior ranges cannot silently share those rows. A continuation approximation would instead require explicit abstraction scope, independent deviation diagnostics, validation under hidden-range/ICM changes and coherent whole-hand re-solving tests. Neither alternative has been implemented or verified here.

Before any later adoption, require new source-bound fixed-update checks, an exposed comparison with matched resources, fresh final-policy coverage/attack diagnostics, and then a frozen unseen acceptance set spanning the original broad objective. Finite-game BR checks certify only their declared game; attacks remain lower bounds. No general multiplayer Nash convergence theorem is inferred from these tests.

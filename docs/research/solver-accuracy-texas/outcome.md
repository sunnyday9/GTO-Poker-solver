# TexasSolver-informed accuracy repair — 2026-11-14

Status: this diagnosis/repair/verification stage is complete. Broad strategy accuracy remains partial, with ten new weighted five-second failures and untrained practice selections retained.

The three previously retained singleton-range river failures improve enough to pass the unchanged five-second gates. A harder, newly frozen weighted hidden-range matrix improves from **10/24 to 14/24**, with ten candidate failures retained. This is a measured sampler/compute-allocation repair, not a universal GTO result.

## Diagnosis against public source

The review pins public TexasSolver to `00f4f16d1c11af53d3b32d04f27432616d50cdde` and OpenSpiel to `4956843d7375e29a4c986425c66f897d7ac15340`. Raw source/API responses and SHA256 manifests are in `output/solver-accuracy-texas/source-research-v1`; the full mathematical/source review is [texas-source-review.md](texas-source-review.md).

TexasSolver enumerates all declared betting actions over private-range vectors and updates both players each iteration. Our heads-up implementation already has that structure. The remaining six-/nine-player failures used a different branch: single-path private-deal outcome sampling, selected when the public betting tree exceeds 512 nodes. The failed finite trees contain 2,641 and 4,609 nodes. Moreover, the prior scheduler allocated half its updater episodes to the root actor; five or eight other players shared the remainder. These finite-budget choices increased variance and undertrained other players. See the pinned [action traversal](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L408-L525) and [player loop](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L769-L821).

The review found no demonstrated algebraic error in the existing outcome-sampling regret/average formulas: they structurally match the primary [OpenSpiel implementation](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/outcome_sampling_mccfr.py#L104-L153). The causal evidence is the controlled ablation below, rather than a claim that the old estimator was mathematically invalid.

TexasSolver hardcodes two players; its utilities/opponent indexing cannot simply be copied into multiplayer ICM. Its averaging recurrence also differs from our own-reach-weighted published DCFR average. We retained that heads-up operator and wrote an independent multiplayer estimator. [Constructor/scope](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp#L19-L48), [vendor averaging](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/trainable/DiscountedCfrTrainable.cpp#L89-L130).

An important reference warning emerged: the older pinned console source used a chance denominator subtracting two private cards; current public source subtracts four. Our current range-vector implementation already subtracts four. This warrants no new local denominator patch, and it means the old native binary must continue to qualify against independent best responses rather than being treated as ground truth. Both source pins and line-level evidence are preserved in the review; the old binary/source/results were not overwritten.

## Controlled reproduction and ablations

All 284 source files bound by the preceding delivery receipt matched before this task changed production code. The pre-change `src/` tree is frozen under `baseline-v1`, and prior results remain unchanged. `repro-v1` calls the actual shared `GeneralSolver`, with seed 31019, 10,000 completed updates and exact information-respecting finite-game best responses. It fails all three controls in 6.7 seconds of total controller time.

Worst unilateral gain at the same 10,000-update budget:

| Exposed control | Old scheduler/outcome sampler | Balanced rotation only | Balanced external traversal |
| --- | ---: | ---: | ---: |
| Six-player chip EV | 1.291229 chips | 1.246752 chips | 0.002558 chips |
| Six-player ICM | 7.880712 prize units | 2.092114 prize units | 0.091936 prize units |
| Nine-player chip EV | 4.936279 chips | 2.165479 chips | 0.080510 chips |

Balanced rotation alone passes only the ICM control; the traversal change passes all three. The estimates retain their actual units. The independent gates remain 0.12 chips, 4.5 prize units, and 0.18 chips respectively. The raw development protocols capture a source-hash subset; the first external prototype did not yet include its new module in that subset. It is therefore development evidence, not a fully frozen acceptance certificate. The later acceptance snapshot binds the complete candidate source/reference tree.

At five seconds, the wired external sampler records gains **0.001478 chips, 0.036910 prize units and 0.048230 chips**, versus the previous effort's **0.223346 chips, 7.104974 prize units and 0.273177 chips** on the same exposed games/seed. Different wall-clock runs finish different update counts; equal-update ablations separately establish the effect of the method. These singleton-range results are restricted public-range controls.

## Implemented method and boundaries

`external-cfr.ts` traverses every updater action and samples each opponent from a 0.1 uniform-mixture proposal. Positive opponent support is essential to average own-reach strategies behind zero-policy opponent actions. The updater's sampled-prefix regret factor is private-deal importance × opponent-policy reach / proposal reach; its average factor is private-deal importance × own reach / proposal reach. Every sampled opponent return also receives policy/proposal correction. Enumerated updater actions do not enter proposal reach.

This deliberately avoids OpenSpiel's simple multiplayer averaging shortcut. Its primary comments explain why a separate full averaging pass is otherwise needed; our positive-proposal estimator instead averages only the updating player's rows with explicit inverse proposal reach. [Primary external-sampling discussion](https://github.com/google-deepmind/open_spiel/blob/4956843d7375e29a4c986425c66f897d7ac15340/open_spiel/python/algorithms/external_sampling_mccfr.py#L34-L50).

All strategic changes commit only after a complete updater traversal. A 4,096-visit bound and pre-commit deadline preserve bounded/atomic behavior; aborted passes may retain allocations or RNG advancement, but no regret/average/visit updates. Public action sizes and re-raises remain uncapped by this resource rule. The five-second default, 100,000 maximum default updates and 250,000 information-set budget remain unchanged.

External traversal is selected when each active player's declared range contains at most 64 combos; broader ranges retain the cheaper single-path sampler. This public work forecast is independent of actual hidden cards, strengths and observed outcomes. The unrestricted external prototype was too costly to cover many distinct private combos in five seconds, and both old untrained practice queries remained untrained. The guard does not certify accuracy below 64 combos; it manages a measured computation trade-off. Active updater rotation is balanced under either private-deal sampler, and each updater separately cycles all root-range strata.

The new engine is `general-range-dcfr-v4`, with practice revision `shared-general-profile-v4`. Old v3/v2 and legacy records remain restorable as supplied evidence. The frozen current scope is `practice-candidate-scope-external-cfr-2026-11-14-v4-v2.json`; the superseded v4 scope is retained. All 64 ordinary-practice cells remain experimental/ungraded. ADR 0006 records the decision and its trade-off.

## Independent estimator and terminal checks

The new test enumerates all 16 proposal paths in a three-player tree with two sampled opponents, non-unit private importance/iteration weight, nontrivial own reach and a zero-probability opponent action. Expected regret **and** own-reach average increments match full-action CFR to the 1e-12 test tolerance. A separate exact rational derivation also agrees. Resource exhaustion and deadline tests commit no partial strategy; an independently measured skewed-proposal Kuhn control converges within its fixed EV/exploitability tolerance.

The unchanged heads-up vector operator remains bitwise identical on fixed-update flop, turn, river and sampled-preflop controls (`heads-up-equivalence-v1.json`). This is method preservation on bounded controls, not a new five-second heads-up acceptance run.

For the new weighted games, `terminal-audit-v2` exhaustively compares **120 compatible private worlds, 349,632 public states and 179,208 terminal outcomes**. Independent integer awards match exactly; chip/ICM utility error is at most **2.2737367544323206e-13**. Legal actions and active betting transitions match. The first audit attempt compared inert terminal pending/current-bet fields too strictly and stopped; its failure is retained. The corrected audit still compares all actionable betting state, contributions, folds, histories, awards and utilities. This is no evidence of a payoff/settlement defect causing the measured weighted-game failures.

## New weighted multiplayer acceptance

Twelve new authored river games cover 3/6/9 players, chip EV/ICM, dry/paired boards, altered button positions, weighted explicit ranges and card collisions. Up to four players have alternative private combos; the joint worlds are enumerated independently with blockers. Inputs, seeds 61511/72931, source, evaluator and gates were frozen before outcomes. Protocol SHA256: `49708ad136a9309800d29caa3995fbaf33daa05cf3c3ba4a397c703e23e21f9f`.

Both engines receive the same five-second / 100,000-update / 250,000-information-set budgets, with engine order alternating by case/seed. All **48/48** slots evaluate; no execution failure or missing reference is filtered out. Each player's chip gain must be at most 1% of starting pot; prize gain must be at most 1% of the declared total payouts. The prize-pool criterion is a declared project target, not a universal standard or a chip-pot normalization.

| Weighted river stratum | Prior engine passes | Candidate passes |
| --- | ---: | ---: |
| Three-player chip EV | 2/4 | 2/4 |
| Three-player ICM | 4/4 | 4/4 |
| Six-player chip EV | 0/4 | 0/4 |
| Six-player ICM | 3/4 | 4/4 |
| Nine-player chip EV | 0/4 | 0/4 |
| Nine-player ICM | 1/4 | 4/4 |
| Total | **10/24** | **14/24** |

Four failures become passes, no pass becomes a failure, and ten weighted candidate runs still fail. Four numerical comparisons worsen despite no pass-to-fail gate regression; these remain in the paired CSV and audit. The largest worsening is about 0.02747 percentage points of that case's declared scale. This set is harder/different than the preceding heads-up 24/24 set and must not be presented as the same denominator.

No production algorithm was tuned after these acceptance outcomes. The failing weighted cases are now exposed development data. Longer-budget curves for representative failed chip-EV games are separate diagnostic evidence, not replacement acceptance results.

![Paired weighted gains](../../../output/solver-accuracy-texas/paired-weighted-gains-v1.png)

## Longer-budget diagnosis of remaining failures

The frozen source was then measured on three exposed weighted chip-EV failures at seed 61511. The five-second column is the unchanged acceptance result; 15/60-second rows are separately frozen development measurements with an explicit 1,000,000-update ceiling, not the shipped default's 100,000 ceiling.

| Weighted board-1 game | 5 seconds | 15 seconds | 60 seconds |
| --- | ---: | ---: | ---: |
| Three players | 1.035544% pot | 0.829347% | 0.923193% |
| Six players | 1.631784% pot | 0.185529% | 0.049186% |
| Nine players | 2.223310% pot | 0.232724% | 0.012140% |

All six longer runs pass the 1% pot gate. Six-/nine-player error declines substantially with more work, supporting limited computation/sampling as a major cause on these cases. Three-player error is non-monotonic and still near the gate at 60 seconds, so this is not evidence of uniform convergence or proof that all multiplayer error is merely runtime. Only one seed and one failed board per player count were extended. The other weighted failures remain unresolved at five seconds, and the product default was not increased.

## Integration and unresolved accuracy

`npm run check` passes **66 files / 442 tests**, TypeScript and production build, exit 0. The existing academy chunk advisory remains. Fresh-profile UI/worker QA passes 17/17 without page errors, preserving EN/zh-CN layouts, cancellation, five-second default and restore behavior.

The actual compiled shared worker uses `external-action-sampling` on all three original failures. Its returned root distribution is bitwise equal to a standalone replay stopped at the worker's exact completed-update count; the replay's full profile independently passes all three numerical gates. This connects the deployed five-second path to the measured engine while clearly distinguishing browser-root comparison from Node full-profile evaluation. Ordinary broader practice remains experimental.

The two authored previous queries whose selected rows were uniform-untrained remain uniform-untrained in both the unrestricted external prototype and the final guarded method. Their failures are retained as coverage/quality limitations, not relabeled as trained or patched with a privately conditioned fallback. Broad ranges, history-budget splitting, sparse private-combo coverage and re-solving/range-factorization error remain relevant unresolved accuracy limits.

All eight new whole-hand runs complete, covering six/nine seated players, both objectives, off-menu betting, side pots/refunds, public posterior updates and save restoration. They contain **59** actual five-second worker decisions, including all four streets across the authored-prefix cases. **Two** selected rows are uniform-untrained; the changed trajectories mean these are not a paired count of exactly the same decisions as the previous effort. All hand quality grades remain null. All **54/54** compiled conditional preflop responses also retain their independent EV passes, reusing the same two exhaustive equity experiments rather than claiming 54 new equity experiments.

The maximum recorded decision time in those hands is 5,069 ms, excluding worker startup/transport. Deadlines remain soft latency bounds.

The final audit verifies all **85,664** saved acceptance policy rows (maximum probability-sum error 3.33e-16), every source/slot/grade identity, three saved-profile replays including two failed weighted cases (exact EV/BR agreement, zero solver calls), compiled root equality, scope/worker hashes and unchanged prior artifacts. All **1,792** artifacts bound by the preceding delivery receipt remain byte-identical. Maintained tests intentionally updated for v4 have byte-exact prior versions verified against that receipt under `baseline-v1/maintained-tests/`.

The final receipt and CSV bind current code, frozen candidate/baseline/reference identities, every measured/operational result, preserved failures, research evidence and the scoped implementation patch. Unsupported ordinary-practice categories were not promoted.

## Reproduction

Use only new output directories. `diagnose.ts` is the fast fixed-update reproduction/ablation harness; the original red run and all candidate runs are preserved. Frozen acceptance can be rerun with the protocol's `source/scripts/solver-accuracy-texas/run.ts`, protocol path and a new output path. The hidden command wrapper uses isolated C: handles and preserves raw exit codes/logs. Source/API manifests, scope lineage, failed harness attempts and the final delivery receipt make the observed version explicit.

To reproduce the fixed-update comparisons against immutable baseline source, run `node --import tsx scripts/solver-accuracy-texas/diagnose.ts NEW_DIRECTORY 10000 120000 baseline` (expected numerical-failure exit 2), replacing the last argument with `balanced` or `external` for the controlled ablations. The latter two instrument updater scheduling only on the frozen singleton controls. `ablation-replay-audit.json` verifies all nine fixed-update gains and player-visit counts reproduce exactly; the original before-edit experiments remain preserved separately.

Multiplayer CFR does not inherit the heads-up zero-sum Nash theorem; ICM utilities and repeatedly resolved full hands require separate evidence. Broad preflop equilibrium, unrestricted wagering, ordinary practice accuracy and a universal GTO certificate remain unverified.

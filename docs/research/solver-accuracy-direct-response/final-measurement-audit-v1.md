# Direct-response experiment: final independent measurement audit

Date: 2026-11-16. Scope: read-only metadata, source/input hashes, selected-table digests and arithmetic across all 60 frozen training jobs and all 60 recorded replay outcomes. This reviewer did **not** run a solver, poker tree, replay, training job or new quality case. Small independent JSON/hash/arithmetic scripts inspected existing artifacts only. Existing sources, results and prior audits were not edited.

**Conclusion:** the final analysis agrees with the underlying records. The bounded population candidate has **zero numerical gates and zero budget-qualified candidates** in 32 jobs: 26 exported selected profiles all fail the original finite-game gate, and six jobs remain without a selected profile. The 28 actual-v9 baselines have 19 finite numerical gates and nine failures. This candidate is not supported for adoption. Completion of this finite experiment does not complete the broad solver-accuracy goal or grade any of the 64 ordinary-practice categories.

## Denominator and integrity checks

Frozen protocol SHA-256: `666afb42906acd08a7bb37c9b8293becc2d4b6450b151eee7325276372e7c104`. All **774 live/snapshot source pairs** and all manifest-bound inputs matched. The denominator remains 14 cases and 60 jobs: 28 uniform cold population jobs, 28 actual-v9 baseline jobs, and four additional-work historical warm population jobs. Cohorts and timing contracts were checked against each bound job/case entry; none was removed or replaced.

All six training group receipts and six replay group receipts exit 0, with matching protocol/group identities and complete unique ten-job membership. All 60 original child receipts and 60 replay child receipts exit 0; there are no hidden hard-timeout successes. Exit 0 means the process accounted for its result: candidate deadline/resource/expansion limits remain unsuccessful algorithm outcomes.

The final `analysis-command-v1` receipt exits 0 and reports six terminal groups, 60 terminal jobs, no pending groups, 60 planned replays, `broadGrade=null`, `goalComplete=false` and 64 ordinary categories ungraded. This audit independently reproduced its per-job flags, method/cohort/budget family totals and replay counts rather than accepting only that summary.

Across **54 selected profiles**, **325 persisted selected component records** had their live SHA-256 policy fingerprints recomputed from schema/player/rootScope/canonical exported rows. All matched their record/selected digests, the selected weights and last completed round's exact fingerprint matrix, and the replay's before/after matrix. The remaining working population after an aborted later round was not substituted for the selected profile. All selected replay gains match the original recorded gains within absolute `1e-8`; the source-bound replay additionally checks every player's value and BR value, exact selected metadata and independently evaluated root pot. Replay results report zero training updates.

All **61 completed population rounds** were checked for dimensions, tensor profile counts, complete planned grid traversal, unchanged component fingerprints, per-player `BR - baseline = gain`, tensor/behavioral baseline agreement and restricted/outside/full decomposition. All full original gain vectors have one finite entry per player. Gate scales, numerical sensitivity allowances, selected/process qualifications and algorithm-budget classifications agree with the records. Thirty-two source-trainer before/after fingerprint pairs (28 baselines plus four warm captures) agree; the single shared historical checkpoint file still matches its bound job SHA.

The observed actual-v9 baseline dispatches are 16 full-action chance-sampling jobs and 12 adaptive-action-sampling jobs. These are actual GeneralSolver calls on the declared 3/4/6-player finite cases, not an outcome-only replacement. This does not establish performance for other player counts, streets or broader inputs.

## Reproduced outcome totals

| Population outcome | Jobs | Exported selected profiles | Original finite numerical gates | Budget-qualified candidates |
| --- | --- | --- | --- | --- |
| Deadline | 14 | 8 | 0 | 0 |
| Expansion limit | 15 | 15 | 0 | 0 |
| Resource limit | 3 | 3 | 0 | 0 |
| **Total** | **32** | **26, all selected failures** | **0** | **0** |

| Other evidence | Count |
| --- | --- |
| Actual-v9 baseline profiles evaluated | 28 |
| Baseline finite numerical gates | 19 |
| Baseline selected numerical failures | 9 |
| Complete selected-profile replays passed | 54 |
| Replays explicitly not measured because no selected profile | 6 |

The population denominator includes 12 fresh cold candidate jobs, all selected and failing; the four warm jobs remain exposed development with original training excluded. The two baseline seeds per case are separate observations, not independent fresh cases or proof of statistical superiority. The limited positive baseline results must be retained, but do not qualify the failed candidate or establish broad GTO accuracy.

The six no-selected jobs are **008, 012, 016, 020, 024 and 028**. Their deadline/unmeasured obligations remain visible rather than becoming wins, selected-profile failures or missing denominator rows. Job 020 specifically retains the actual early ICM construction/capture deadline: null gains, no initial evaluation, no selected profile, measured scale/gate zero and a separate declared payout gate **10.5**. Its replay is `not-measured`. The final analyzer's correction preserves that legitimate frozen result; it neither fabricates an ICM measurement nor reruns the job.

Algorithm times and process times were independently matched to their source records and kept separate. The largest recorded population deadline overrun is about **168.9344ms**, consistent with cooperative checks rather than hard preemption. No late result was counted as a budget-qualified candidate. Baselines use five seconds of training plus separate complete evaluation; warm starts exclude their original training. Thus even the baseline numerical passes are not five-second end-to-end latency or repeated re-solving qualification.

## Fresh omitted-policy witness: job 041

Job 041 is `fresh-direct-response-2-3-icm`, a 60-second cold population job that stops at the three-round expansion limit. Its final selected population has three policies per player, 27 independent component tuples, 295 public nodes and 27 compatible hidden worlds. The selected profile and complete replay fingerprints agree.

| Player | Restricted population gap | Outside gap | Full original gain |
| --- | --- | --- | --- |
| 0 | 0 | 12.621480915598562 | 12.621480915598562 |
| 1 | 0 | 1.4063322298616328 | 1.4063322298616328 |
| 2 | 0 | 4.673728077089426 | 4.673728077089426 |

Its gate is 1.55 prize units and sensitivity allowance approximately `0.0000740059390937`. Players 0 and 2 exceed the gate; player 1 is below it. The profile therefore fails the all-player requirement. These numbers are not an average across players.

The exact arithmetic is `fullGain = (populationBest - baseline) + (originalBR - populationBest)`. Here the first term is zero for every player, while original-game responses still improve outside the three-policy populations. Thus zero restricted gap at the selected grid point is insufficient for original-game acceptance. This is an actual fresh finite witness of omitted-policy error, not merely the earlier exposed singleton trap. It does **not** prove that larger populations would succeed, that more rounds monotonically improve multiplayer profiles, or that the underlying poker game is solved by restricted equilibrium search.

The relevant primary-source measurement definition remains pinned OpenSpiel's [NashConv implementation](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191), which computes original-game unilateral improvements. Its separately named [exploitability helper](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L109-L143) is restricted to two-player constant-sum games. The local decomposition is arithmetic, and the complete finite response oracle remains the necessary evidence beyond the restricted meta-game.

## Limits and disposition

No arithmetic, selected-profile identity, denominator or replay-classification discrepancy was found in the final audited artifacts. These checks support the recorded negative candidate result and limited baseline numerical evidence. They do not independently validate every betting/ranking/settlement rule: replay and extraction share reference betting/settlement, and computations use floating arithmetic with a declared sensitivity diagnostic rather than formal intervals.

Keep the population candidate unpromoted and preserve all failed profiles, deadlines, resource/expansion limits and six unmeasured selected-profile obligations. The completed finite river experiment remains narrower than arbitrary legal integer wagers, other streets and broad ranges, all 2–9-player categories, default five-second end-to-end behavior and per-action production re-solving. All 64 ordinary-practice categories remain ungraded. The original broad accuracy goal remains incomplete.

This note audits this stage's final metadata; it does not claim to have independently re-audited every artifact in the main agent's separate historical-version preservation/seal work.

## Reviewed hashes

SHA-256; paths below are under `F:/poker gto solver/`.

| Source/result | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-direct-response/analyze-v2.py` | `d15f881eaa067f814d38a376367971007ccd9331f53c1312e799bd32d6ed227a` |
| `scripts/solver-accuracy-direct-response/replay-driver-v2.py` | `0d6014463d0c79309d380d9ef4f7946f373a09a169307f13e77c51cd2125b1fa` |
| `scripts/solver-accuracy-direct-response/replay-v3.ts` | `db36c7fe6f8b9e5558eaded0d49a03c1fa93c4f249c2f1506b3d91fe4b6a7a24` |
| `output/solver-accuracy-direct-response/analysis-command-v1/artifacts/report.json` | `4fa7274dfd0fdea38bd8b2b8a3e8de78d710a32bb104b3552c83678639226427` |
| `output/solver-accuracy-direct-response/analysis-command-v1/receipt.json` | `9be5efb25bb66c50dc3a386a0c7071284aeb6960028bcd67b691577c793d1c8a` |
| `output/solver-accuracy-direct-response/group-4-v1/artifacts/job-041/artifacts/report.json` | `ec3373b47806b16b98d0ffa1425ccfc85d68a6dfa59a07ba9c9fa2a6f0411865` |
| `output/solver-accuracy-direct-response/replay-group-4-v1/artifacts/job-041/artifacts/report.json` | `bddb9c798577870ce88b91521147672183daf710062654bec9d40009df67f4ce` |

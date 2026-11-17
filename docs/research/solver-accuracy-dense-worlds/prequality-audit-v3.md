# Dense-world V3 profiles and runner: independent prequality audit

Date: 2026-11-17. Read-only review before a new quality/convergence run. No solver, tree, replay, benchmark or controls were executed by this reviewer. Existing hash-bound source/results and prior audits were not edited; this is the sole new audit file. The rejected population experiment, prior nine v9 finite failures, nineteen limited baseline numerical gates and all 64 ungraded ordinary-practice categories remain preserved.

**Finding:** V3's complete external-policy evaluation, actor-information boundary and non-vector observation fingerprints are consistent with the intended finite-game contract. Existing exposed controls support those mechanics. Two actual stop/final-point identity gaps and incomplete exceptional-step timing were found in the initial job runner; the separately reviewed job-v2 repair and real red/green controls below address them while retaining the bound original. No further concrete blocker was identified in that final delta. These were measurement/runner issues, not a discovered CFR recurrence or nonclairvoyant-BR error. No new quality-protocol outcome is claimed.

## External profile and diagnostic policy

[DenseWorldCfrV3.evaluate](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/dense-v3.ts:105>) accepts a complete profile keyed by player, full public history and sorted own combo. It copies actions/frequencies, rejects duplicates, invalid distributions and a wrong player count, requires the complete row count, then requires every canonical row and identical action order. An extra unknown row cannot replace a missing canonical row silently. No actual opponents' cards or source-world identity selects the actor's policy. The selected fixed profile supplies both baseline expectations and fixed opponents for each unilateral response.

The response algorithm retains the audited V2 grouping: counterfactual prefix mass includes chance and other players' action probabilities, uses 1 at all target edges, and maximizes only **after** summing matching hidden worlds per target own-hand/public node. It then applies that one chosen action across those worlds. This matches the information-set aggregation-before-max structure in pinned OpenSpiel [BestResponseAction](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/algorithms/best_response.cc#L185-L217); the earlier recurrence audit supplies the local derivation. No multiplayer equilibrium guarantee is inferred.

Validated external distributions are normalized again into the scratch policy buffer. Saved table frequencies therefore identify the captured profile, while internal evaluation may differ at normalization-rounding precision. Do not claim byte-identical payoff computation merely because fingerprints match; independent full replay and the declared absolute/sensitivity tolerances remain necessary. Evaluation modifies scratch state only; later training reconstructs current policies/reaches/values from committed state. Its own deadline remains separate from an expired constructor/training deadline.

[captureSolverPolicies](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/observe.ts:15>) queries the actual GeneralSolver **average** at every complete finite template row. [captureSolverCurrent](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/current.ts:8>) instead normalizes positive regrets, with uniform fallback for the default non-vector trainer. This is a diagnostic current profile, not a change to product average output or gameplay. Both provide only actor/own/public lookup arguments. The runner excludes the heads-up vector path; the generic observer fingerprint does not cover active vector state, so no all-dispatch or two-player-vector observation claim follows.

The new [solverFingerprint](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/observe.ts:9>) binds the trainer checkpoint (numeric rows, action RNG and successful-episode clock), separate world RNG, attempts, phase and successful external/outcome update counts. Static inputs/model/budgets and derived public caches/elapsed wall time are outside this digest. The capture helpers compare it before/after lookup, and the runner also checks the dense reference fingerprint around evaluation. This is substantially stronger than numeric-only observation evidence. It does not mean observation has no CPU/cache/wall-deadline cost: the internal sampler's wall clock continues during diagnosis.

The output point files are **frozen policy snapshots plus state fingerprints**, sufficient for table replay/identity checks. They do not store a resumable GeneralSolver numeric/RNG payload. A fingerprint is not a training-checkpoint resume contract.

## Existing mechanical evidence

Every source hash listed in profile-controls-v3, mechanical-controls-v3, response-controls-v3 and job-controls-v1 matched the reviewed bytes. Those four receipts and typecheck-v4 all exit 0. No control was rerun.

The profile controls cover 3/4/6-player chip and ICM, six configurations, each with singleton private ranges and actual **full-action chance-sampling** dispatch. Two solvers execute sixteen step calls under the same seed; lookup/evaluation at steps 4 and 16 leaves their full fingerprints equal. External-profile values/BR/gains agree with the preserved finite oracle within absolute `1e-8`; missing, invalid and reversed-menu profiles reject. This is fixed-work nonperturbation evidence for those exposed full-action configurations, not an adaptive support-65, long-wall-clock or broad-quality proof. Uniform unreachable-hand fallback is now explicitly asserted for current and average exports.

The recurrence rerun and ten-configuration response rerun retain the previous complete-world/row controls, zero-reach cases, hidden-world trap and finite-oracle comparisons. The three-mode job control reaches counter 16 in sampler trajectory, dense trajectory and dense cold modes, with complete average/current points and matching dense observed/cold fingerprints. It is an exposed update-limit control. It does not exercise the no-successful-update stop, resource-return or partial-observation failure paths identified next.

## Initial job-runner findings

[job.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/job.ts>) hash `d97d48a708c9a3c454cea395b431faa6af4aaef683a8a090db0c12c9347d5884` was reviewed as the control-bound initial version.

1. **Successful counter alone is not terminal state identity.** Final observation reuses an earlier point whenever `getCounter()===lastSavedCounter`. A GeneralSolver step can change attempts, world/action RNG or phase without committing another episode; a rejected full-action traversal may also have created zero rows. Thus `final-existing-point.json` can refer to an earlier fingerprint despite a changed terminal sampler state. Dense rejected passes preserve committed state, but that does not justify the sampler shortcut. Reuse should require matching full fingerprints, or explicitly distinguish the previous complete selected policy from the changed final state. Persist a terminal counter/fingerprint independently so a failed final observation remains unmeasured instead of being inferred from the last point's successful counter.

2. **Returned stop reasons can be mislabeled.** `solver.step()===false` sets only a local stopped flag. Unless the episode cap was reached, the later assignment labels it `training-budget`. Actual GeneralSolver also returns false for resource-limit (information/compatibility cap) and its 600,000ms internal wall deadline, potentially before thirty seconds of accumulated step time. Those reasons must be preserved from diagnostics/phase. A generic training-budget label must not hide a resource or inner-wall stop in aggregate accounting.

3. **Exceptional attempted work is not always charged.** The `trainingMs` increment follows a try/catch that rethrows non-deadline dense errors. That failed step's elapsed work is then omitted from the accumulated timer. If the timer is defined as all attempted step time, charge it in a finally path, including failure. Construction failures can likewise leave `setupMs=0` while total elapsed/stage records preserve the attempt; final analysis must not read that placeholder as zero resource cost.

4. **Cold eligibility needs the actual pre-certification boundary.** The five-second cold deadline covers construction, template/bookkeeping and training, while `trainingMs` alone deliberately excludes setup. A synchronous numeric commit can finish after its last precommit deadline check. Record explicit elapsed-before-certification and final commit timing and declare the cold qualification rule; do not infer a five-second cold result from `trainingMs<=5000` or a generic stopped status. Full profile tabulation/BR after training is separately budgeted, not evidence of end-to-end latency.

These are source-proven paths, not claims that a fresh quality case has already triggered them. Existing three-mode counter-16 controls remain valid within their scope. Bound source bytes must be retained if repairs are introduced.

## Point publication and partial files

A point first evaluates/saves average and current outputs, checks source/reference fingerprints, writes its point record, and only then appends that record to the committed `points` list. This is a sensible pair-publication boundary. If the second output, validation or record write fails, earlier table files can remain as orphan/partial evidence while the report retains only earlier complete points. Final consumers must use committed point identities and status, not scan filenames for the largest point number or treat `points.at(-1)` automatically as a fully captured terminal state. The console's last reported average gains are also only the last complete observation if a later observation failed.

Each table's digest binds role, physical root and complete own/public action rows through FrozenFinitePolicy. The record binds both outputs to one counter/fingerprint and their evaluations. Independent replay must reconstruct the bound root, recompute all table digests, verify both output identities, and compare original per-player values, BR and gains. Fast reference evaluation cannot replace that final replay obligation; nor can a passed replay retroactively make a timed-out algorithm budget-qualified.

## Planned experiment boundary

The planned 56 jobs are 28 sampler trajectories (two fixed seeds per case), 14 deterministic dense trajectories and 14 dense cold jobs across all fourteen now-exposed prior fixtures. Keeping passing and failing baselines avoids restricting diagnosis to the nine failures. This is not a new fresh-acceptance denominator.

Trajectory timing is thirty seconds of accumulated step calls excluding construction, checkpoint capture/evaluation and I/O. The sampler additionally retains its 600,000ms internal wall cap and one-million-update cap. Dense construction/iteration retains a 120-second global cap plus per-pass remaining-training deadline. Dense cold is a separate five-second construction/bookkeeping/training contract followed by separate certification. All caps, missing points, errors, partial files and unfinished milestones must remain visible. Observation time can exhaust wall caps without consuming the accumulated training timer; fixed-work equality does not erase that limit.

Dense versus adaptive production changes action enumeration, player-update scheduling and chance treatment, while pass/episode/target/world work differ. It is not a pure chance-variance ablation. The current profile is diagnostic; only direct original all-player deviations can assess each frozen independent profile. No trajectory milestone, low restricted gap or correct CFR recurrence supplies a multiplayer Nash certificate. No adoption, broad 2–9-player/four-street/practice-re-solving qualification or five-second end-to-end claim follows. All 64 ordinary categories remain ungraded.

## Reviewed-byte record

SHA-256, paths under `F:/poker gto solver/`:

| Source | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-dense-worlds/dense-v3.ts` | `582d436d166e381ee09a12d335e3ef9a9d6f76263365959f2e5d1d20b42f6cda` |
| `scripts/solver-accuracy-dense-worlds/observe.ts` | `8752dfabe224e2a38320e819c4a7c47f6ffbb95aaadb4c01b79fdaf3f1c1edcf` |
| `scripts/solver-accuracy-dense-worlds/current.ts` | `131d16361f504d479de61fde482d6fd8e4b18964abd6207f4535bd63bd61d550` |
| initial `scripts/solver-accuracy-dense-worlds/job.ts` | `d97d48a708c9a3c454cea395b431faa6af4aaef683a8a090db0c12c9347d5884` |
| `scripts/solver-accuracy-dense-worlds/driver.py` | `9246f16c7732c3774c3e91fa3c07ffcb938f5374fe2f858e3ea138cc29450008` |

| Existing report (`output/solver-accuracy-dense-worlds/.../artifacts/report.json`) | SHA-256 |
| --- | --- |
| `profile-controls-v3` | `c72c99e5c95b734fbc6a41039216008452f33fd5a9210fe835be135feb9dfc14` |
| `mechanical-controls-v3` | `423720fd43fdd89f97f8d41d54059a1a20e5ba21651b94a733ee34def8b17d1d` |
| `response-controls-v3` | `6272e6f98091a4c20c08c1a511a92c63875d5dbd2f03da4dcfda2a4184a280e7` |
| `job-controls-v1` | `056b11d8aab95fee09230bb0216fb67a9427cb4262af3edf56001edc657e669c` |

## Separately reviewed runner V2 and final replay addendum — 2026-11-17

New [job-v2.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/job-v2.ts>) preserves the original runner and fixes the identified paths. Final-point reuse now requires both successful counter and complete source fingerprint equality. Independent terminal counter/fingerprint and `finalStateCaptured` are recorded even after an observation error; an earlier complete point remains explicitly distinct from an uncaptured tail. A false return from GeneralSolver retains resource, inner-wall, update or other stop phase instead of automatically becoming training-budget. A finally block charges every attempted step and advances last-commit timestamp only when its counter increased. Explicit elapsed-before-final-certification complements setup/training/observation/commit times. Cold interpretation must still use the declared wall boundary and actual commit times, not trainingMs alone; this is diagnostic timing rather than end-to-end qualification.

The current driver invokes job-v2. The new protocol defines all fourteen prior fixtures as exposed diagnosis while preserving their prior cohort metadata, seven groups of eight, the fixed 56-job method/clock denominator and unchanged resource/numerical boundaries. The reviewed freezer verifies the 785-source parent and parent artifacts, binds inputs/new sources/audit, and snapshots them before new group outputs. This reviewer read that source but did not execute the freezer or claim its eventual manifest already exists.

Existing job-controls-v2 and typecheck-v5 receipts exit 0. The corrected [check-stops-v2.py](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/check-stops-v2.py>) additionally tests actual runner seams on the exposed tiny game:

- **Resource/final fingerprint:** on the second sampler call, the injected method changes attempts and phase to resource-limit without another successful episode. The retained old-runner `resource-stop-red-v2` exits 1 with the misclassification assertion. New `resource-stop-green-v3` exits 0 and verifies resource status, terminal counter 1, a third complete final point despite the unchanged successful counter, and exact terminal fingerprint capture.
- **Failed work:** an injected step performs work then throws before a commit. Retained `failed-work-red-v2` exits 1 because the old runner records zero training time; `failed-work-green-v3` exits 0 and verifies positive charged failed work and error status. The source's finally path supplies the complete elapsed-time accounting, beyond that positive-time assertion.

These are genuine old-source/new-source failure controls, not fresh strategy-quality cases. Four earlier launcher attempts (`resource-stop-red-v1`, `resource-stop-green-v2`, `failed-work-red-v1`, `failed-work-green-v2`) all exit 1 because Windows rejected the absolute `--import` hook path before job execution. Their old checker/results remain preserved. They do not demonstrate either solver failure or a failed repair. The corrected checker uses the hook's file URI. Both successful reports bind the original runner, new runner and corrected checker; all hashes matched current files.

The new [replay.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/replay.ts>) checks live/snapshot source hashes and bound inputs, reconstructs every final complete average/current table, recomputes its digests against both saved file and point record, and independently evaluates all players' values, BR values, gains and root pot through the preserved finite evaluator (absolute `1e-8`). It requires the exact output pair `average,current` and unchanged table fingerprints. If terminal state was captured it also checks point counter/fingerprint against terminal metadata; otherwise it explicitly reports the last complete point as nonterminal. No-point jobs are not-measured. Shared reference rules and floating finite menus remain the evidence boundary, and successful lookup replay does not confer a budget or broad pass.

All three exposed mode final points replay both outputs successfully (`replay-controls-job-0/1/2-v1`, each exit 0); typecheck-v6 also exits 0. These were read-only source/receipt reviews, not reruns. All future final profiles still require their own actual independent replay; these three known mechanical points are not a substitute for the 56-job denominator.

| Final reviewed source/report | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-dense-worlds/job-v2.ts` | `311381c127068d72e90a8ea8f0a96501363891746d615cb3c5d85cfc3b7a23f2` |
| `scripts/solver-accuracy-dense-worlds/check-stops-v2.py` | `20240895d6fa76cd8d7ed3941335a43930ff428d346e03dc40a3856000d47911` |
| `scripts/solver-accuracy-dense-worlds/replay.ts` | `8afed1ec966a69c2850916033efd51e22f154ea9fa038e39fdec1ead090f5373` |
| `docs/research/solver-accuracy-dense-worlds/protocol.md` | `ba5996dbf872f98676578e3e3bf85790842f9744324032fdb203ebd23869741f` |
| `job-controls-v2/artifacts/report.json` | `57f1869e95f48dd83865236667c103e1b84f89fb4be97deee6d1c1d06194d463` |
| `resource-stop-green-v3/artifacts/report.json` | `db7f05ab608ed2b2bbb0c26f2555adf7c2622436d3fb32203a06e3d57573d882` |
| `failed-work-green-v3/artifacts/report.json` | `96ac95f995e5104a2eaaab26b5b1e5ad5d9cd92970a6350cc828799a5de15d4c` |
| `replay-controls-job-0-v1/artifacts/report.json` | `1ccd526bd2f95ec451d0f690b6c6b05cedb2d45ffcbecbd9abcf0241dca68fd5` |
| `replay-controls-job-1-v1/artifacts/report.json` | `ee927948b646ae424935b031edc31133f0930f2a95e7b45b58a77d7c0085ea6c` |
| `replay-controls-job-2-v1/artifacts/report.json` | `cb08214f862b23d68b91a5fb124c7d80a6194ddbe33fe9fd6d09f36451d0f755` |

The final scope remains exposed finite-river diagnosis only, no fresh acceptance, no adoption, mandatory final independent replay, all prior failures retained and all 64 ordinary-practice categories ungraded.

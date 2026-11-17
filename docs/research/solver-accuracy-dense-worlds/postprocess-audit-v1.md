# Dense-world diagnosis postprocessing: independent audit V1

Date: 2026-11-17. Read-only source and metadata review while the 56-job diagnosis is still running. No solver, response tree, replay or new quality case was executed by this reviewer. Small JSON/hash/arithmetic checks inspected completed groups 0 and 2 and two existing canonical replays only; no solver/tree modules were imported. Frozen training sources, existing results and earlier audits were not edited. This is the sole new file.

**Finding:** the reviewed completed-group data and canonical replay identities are consistent. The initial postprocessors had real failure/milestone/reuse-accounting gaps; the shared helper and binding checks reviewed below address those source paths. This remains partial measurement evidence, not final 56-job accounting, a fresh acceptance experiment, adoption or a broad GTO certificate. All 64 ordinary-practice categories remain ungraded.

## Frozen basis and reviewed completed evidence

Protocol SHA-256 is `da5dbd2b01e921ab26942d192ffe192346a55c1dcfcabd3d9c1131609950df31`, with 811 frozen sources, fourteen exposed-diagnosis fixtures and 56 jobs: 28 sampler trajectories, fourteen dense trajectories and fourteen dense cold probes. Manifest/input identities were checked. No full historical/source-packet re-audit is claimed here while timed jobs are active; source verification in the reviewed postprocessing checks all live/snapshot source pairs and inputs when it runs.

The sixteen original child receipts from completed groups 0 and 2 exit 0. Their job/case/kind/seed/protocol identities, complete average/current point pairs, successful-clock ordering, terminal capture and per-player `BR-value=gain` arithmetic agree with their records. Independent metadata checks cover **88 committed points and 176 output evaluations**, including gate/allowance arithmetic and no early fixed/time labels. Every inspected final state is explicitly captured. Numerical flags remain limited finite-game flags; thirteen of these sixteen final averages meet their respective numerical gates, but only the two canonical replays reviewed here were independently checked by this child. Do not turn this partial count into a final or replay-qualified pass rate.

For canonical replay jobs 000 and 003, all twelve saved component payload digests (two outputs × three players × two jobs) were recomputed and matched file, point and replay digests. This avoided rebuilding a public tree: the physical-root scope was taken from a SHA-bound parent artifact for the exactly identical fixture. The replay records' job/point/counter/terminal-capture fields and all gain entries match current final complete points. Both canonical receipts exit 0. This is artifact identity/arithmetic verification, not a replay rerun.

Representative checked observations:

| Job | Method | Final successful counter | Largest average gain | Gate | Recorded stop |
| --- | --- | --- | --- | --- | --- |
| 000 | root65 chip sampler seed195701 | 35032 episodes | .03999159898 | .06 chips | training-budget |
| 001 | root65 chip sampler seed196798 | 33896 episodes | .03729103091 | .06 chips | training-budget |
| 002 | root65 chip dense trajectory | 5541 passes | .01654249176 | .06 chips | training-deadline |
| 003 | root65 chip dense cold | 899 passes | .04000924317 | .06 chips | training-deadline |
| 016 | older six-player chip sampler seed195701 | 492101 episodes | .05920560338 | .12 chips | training-budget |
| 017 | same fixture sampler seed196798 | 461801 episodes | .05203894576 | .12 chips | training-budget |
| 018 | same fixture dense trajectory | 69 passes | .34212842792 | .12 chips | training-deadline |
| 019 | same fixture dense cold | 4 passes | .96825365225 | .12 chips | training-deadline |

These are all-player profile gates: a row passes only when every player's gain plus its declared sensitivity allowance is within the gate. No averaging players or replacing an original-game gain by restricted regret is permitted. The root65 cold profile's largest gain plus allowance is still below .06, and both outputs were already independently replayed. Its last commit was at **4997.2473ms**, whereas elapsed before final certification was **5000.4652ms**. This supports a within-deadline committed numerical state followed by cooperative stop overhead, not a strict five-second return or end-to-end latency claim. The six-player cold failure is retained rather than hidden by the root65 result.

The longer sampler trajectories show lower measured gains on these exposed formerly failing chip cases. Their thirty-second accumulated-step clock excludes setup/observations, so they are not repaired five-second production baselines. Dense comparisons additionally change scheduling/action/chance treatment as already declared; no pure chance-variance causal conclusion follows.

## Initial source findings and corrected accounting

The initially read `analyze.py` / `replay-driver.py` snapshots had SHA-256 `47de548de7cc6dc61ed241f0e6a1dd701719427eb38bfda4b36c920b7eba373f` / `cb66c092be176bb4101eef26572c8989db0fb76d713b2ea63538d701aeb6102b`. These postprocessing helpers are outside the immutable 811-source training manifest; the findings did not change trained work or invalidate the checked numerical records.

- A fixed milestone was classified only by whether the terminal counter reached it. A crossed threshold whose checkpoint failed could therefore be absent from the “unreached” list despite no committed observation. The corrected analyzer separately records emitted, unemitted and crossed-but-unemitted fixed milestones, as well as missing time labels and genuinely unreached counters. A missed observation is not backdated to its threshold.
- The initial analyzer asserted replay exit 0 whenever a result/receipt existed, and the replay driver asserted the same on canonical reuse. A legitimate failed/timed-out replay with partial output would stop aggregation instead of becoming an explicit unresolved error. The new helper returns a retained error for completed failures/timeouts and does not restart it. Running/incomplete destinations remain a distinct guarded state, rather than being silently replaced.
- Canonical reuse initially accepted exit/job/status metadata without binding it to the current protocol/input/source and final exported profile. The shared protocol verifier and new payload-binding checker now supply that chain. Matching payoff vectors alone would not establish policy identity.
- Numerical flags initially had no explicit cold timing view. The new `coldTiming` records last-commit budget/overrun, elapsed-before-certification and its overrun, with `strictDeadlineGuaranteed=false`. These are timing diagnostics separate from numerical, replay and terminal-capture flags. A zero last-commit placeholder without a complete profile must not be treated as measured cold success.

## Shared helper and replay binding source review

[postprocess.py](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/postprocess.py>) verifies the fixed protocol manifest SHA, all live/snapshot source hashes and inputs once per analyzer/driver command. Successful replay reuse additionally checks the recorded replay command's protocol and original-artifact paths and the original report's protocol/job identity. Nonzero exit or hard timeout returns an error record with receipt identity; successful-process/no-result likewise remains an error. An existing destination without a terminal receipt is guarded rather than restarted.

[replay-bindings.ts](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/replay-bindings.ts>) performs metadata/table validation without training or evaluating responses. For a passed replay, it checks the actual current last complete point, counter, terminal counter/capture flag, exact average/current output pair, complete FrozenFinitePolicy fingerprints and finite gain agreement. It returns protocol/original-report/replay-report and table SHA-256 bindings. A not-measured replay requires no complete point. When terminal state was captured, point counter/fingerprint must match its independent terminal metadata. These checks prevent an old different selected profile from being accepted merely because a canonical directory exists.

The reviewed [replay driver](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/replay-driver.py>) still waits for all seven bound training groups before its batch workload, validates original child receipt state, reuses already validated canonical results, and records new nonzero/timed-out replays as errors. The corrected analyzer consumes only terminal training groups, so live report/receipt publication does not become partial final accounting. All 56 planned jobs remain present, including pending groups and original process failures.

The [analyzer](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/analyze.py>) checks complete point numbering and monotone counter/training-time order, exact output pair, unchanged source fingerprints, declared world traversal counters, dimensional consistency, zero-sum baseline arithmetic, per-player original response differences, gate/allowance arithmetic and terminal-state identity. It checks table/player shape and matching stored digests at every point; actual payload fingerprints are recomputed for the canonical final replay binding. Intermediate curves are source-bound diagnostic tables, not independently response-replayed observations.

`finalAverageNumerical` and `finalCurrentNumerical` require a complete final point, successful original process and explicit terminal capture. Replay status remains separate, as the report boundary states. A measured numerical point after an algorithmic stop is distinct from finishing a training target, cold budget, successful independent replay or adoption. Stale complete prefixes remain visible but cannot acquire terminal numerical flags when `finalStateCaptured=false`.

Original all-player BR gain is the relevant metric, consistent with pinned OpenSpiel's [NashConv computation](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191). The sensitivity allowance is not a rigorous interval enclosure. Passing on these exposed finite river priors/actions neither verifies arbitrary wagers/earlier streets nor supplies a multiplayer convergence theorem.

## Evidence boundary and pending stage

This review covers the corrected source paths plus existing groups 0/2 and canonical replays 000/003. It does not certify later groups, future replays or all 56 outcomes. Full final accounting must retain missing milestones/observations, stale or missing terminal profiles, numerical failures, deadline/resource/process/replay errors and every original fixture/seed. No retry may silently replace an original failure.

Retain the distinction among successful sample episodes, all-world dense passes, accumulated step time, total process time and the separate cold constructor/training budget. The current policy is a diagnostic alongside the product average. No fresh acceptance, end-to-end five-second or practice integration claim is made; all 64 ordinary categories and the full broad accuracy goal remain unresolved. Postprocessor source/control hashes must be bound separately from the frozen training manifest in the eventual measurement packet.

## Reviewed result hashes

SHA-256; paths under `F:/poker gto solver/`:

| Artifact | SHA-256 |
| --- | --- |
| `output/solver-accuracy-dense-worlds/group-0-v1/artifacts/report.json` | `7bc6fe9085413bf95518cce7fe8aa07d31ef0e227ec6bacb20036138a35e6983` |
| `output/solver-accuracy-dense-worlds/group-2-v1/artifacts/report.json` | `c6a5e1be85fb0ea01f716fe045775739f7cf5b0b275662664f2b2c7a790eccfb` |
| `output/solver-accuracy-dense-worlds/replay-job-000-v1/artifacts/report.json` | `051a3aac109ec343bea02026523ed8280db98ac588e08fa28fc4b3a8f3382e23` |
| `output/solver-accuracy-dense-worlds/replay-job-003-v1/artifacts/report.json` | `c1ebd9dc57c44c9ced33cb2e0378628914faa71e55e4ca9cd66c2bbd4abcac36` |

## Stable helper/control addendum — 2026-11-17

The final source review includes shared `milestone_accounting()`, used by analyzer and controls. It distinguishes a crossed-but-unemitted threshold, an emitted threshold, an unreached threshold and unknown terminal counter. In the sixteen inspected jobs, dense trajectories 002/006/018/022 have no `training-ms-30000` label even though their later final observation retains the actual terminal time/state. The analyzer correctly retains that unemitted label rather than inventing a threshold-time checkpoint.

Existing postprocess-controls-v1 and typecheck-v7 receipts exit 0. The nine control checks cover milestone distinctions; absent replay pending; failed terminal with partial pass-looking report; hard timeout; successful exit with no report; incomplete existing replay guard; validation of real canonical 003; wrong-point rejection; and changed-policy-table/stale-digest rejection. The corrected helper reads the actual payload and binding metadata, not just the replay status. These are existing metadata/lookup controls, explicitly zero training updates and zero added quality cases; they were not rerun by this reviewer. The controls report does not contain an embedded source-hash table, so the current reviewed source pins below and the eventual source/artifact seal must retain their provenance together.

At this addendum, all seven training group receipts were read and each exits 0: 56 original jobs are terminal. Replay batches are still in progress. This is **not** a final measurement audit or a claim that all 56 replays pass; source/control completeness and whole-stage outcome completeness remain separate.

| Current postprocessing source/report | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-dense-worlds/analyze.py` | `501f69e65cb4967cc68413c79a900125fe96cffab4d262d5de5b307ad437d5f7` |
| `scripts/solver-accuracy-dense-worlds/replay-driver.py` | `fd4dfad82ad44866d613f8c8b4749b1fef2e02e03a4738158655e9a57145d9ad` |
| `scripts/solver-accuracy-dense-worlds/postprocess.py` | `adffd8b58619e22a39169668730fcef52d35d8b44fdcb7e54561acfc645cee67` |
| `scripts/solver-accuracy-dense-worlds/replay-bindings.ts` | `16e5ded12f27de5093d51ca3646d7edb1de423b9ac089057b90a602b4cb896ea` |
| `scripts/solver-accuracy-dense-worlds/postprocess-controls.py` | `81a0d909fb84412deccd687f6d3ae2afe97763221c18c45c6acae562de35e8f0` |
| `output/solver-accuracy-dense-worlds/postprocess-controls-v1/artifacts/report.json` | `5ddd8aefa7e2288376d3014cbb2147e32205e3c145f5f4622993a73266e579f9` |

No further concrete blocker was identified in these final postprocessing source paths. Invalid or stale replay bindings intentionally block trust rather than being silently repaired; ordinary completed replay failures remain error records. New quality acceptance, adoption and broad classification are not authorized by these controls.

## Proposed seal: independently checked accounting

[seal.py](<F:/poker gto solver/scripts/solver-accuracy-dense-worlds/seal.py>) was source-reviewed without execution. A read-only **metadata union** of the actual prior receipts independently gives 36,105 logical historical path/hash commitments after the parent's 757 additional artifacts. The parent's 2,818 receipt-listed artifacts are all present in its 2,822 captured output artifacts. Exactly four extra paths are the parent progress receipt and its seal command's receipt/stdout/stderr. Adding those 2,822 nonconflicting parent outputs gives **38,927** commitments. Future reconstruction uses the previous receipt list plus parent receipt artifacts and **761 = 757 + 4** explicit carry-forward entries. No parent artifact path was missing from that metadata union.

The one historical path-resolution entry remains carried forward. The sealer checks preserved historical bytes at the resolved archive path and separately checks the live path's recorded replacement hash. It verifies frozen live/snapshot sources before final source capture, requires completed analysis/control/group records, snapshots all new sources/documents, and retains partial broad status/no adoption/64 ungraded categories. Its actual historical-file SHA verification uses four worker threads; that full 38,927-file verification was **not** run by this reviewer during timed training. Readiness assertions occur after the historical pass, so the sealer must continue to be invoked only after training/replay finalization as planned. The arithmetic/source review does not substitute for its eventual successful runtime receipt.

Reviewed seal source SHA-256: `a9228850b533b089d5a47c07ce9518775be89588390144e34a585c49cacd88c2`. This note does not pre-certify a not-yet-created receipt or final source packet.

## Narrow future-cache source finding

The next cache proposal has a prior partial analogue: [CachedState in finite-training.ts](<F:/poker gto solver/scripts/solver-accuracy-continuations/finite-training.ts:18>) memoizes terminal returns within a fixed physical world's cached child tree. That finite setup is not a drop-in bounded cache for current GeneralSolver; its old fixture compiler also omits an explicit betting-rule field. Production [HoldemState.settle](<F:/poker gto solver/src/solver/holdem.ts:176>) already memoizes per instance, but [PositionState.child/returns](<F:/poker gto solver/src/solver/general-solver.ts:54>) reconstruct state wrappers across shared public-node visits and retains no cross-world terminal payoff cache. Range-profile precomputation/all-in equity kernels and tournamentValuation's post-settlement memo are separate existing mechanisms.

A later isolated cache experiment should bind the full exact physical deal, including unrevealed runout, public terminal and immutable config/initial-pot/valuation context; prove matched-work numeric/RNG/clock equality; and preserve uncached fallback at its capacity. An arbitrary valuation callback is not assumed pure, and final stacks alone do not identify generic bounty/knockout utility. No such implementation or training was part of this audit, and no performance or strategy-quality gain is claimed.

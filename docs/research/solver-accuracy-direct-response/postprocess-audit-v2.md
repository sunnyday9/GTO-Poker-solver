# Direct-response postprocessing: independent V2 audit

Date: 2026-11-16. Read-only review of the new analyzer, replay driver and replay reader after the group-0 measurement audit. No solver/replay/control execution, fresh quality evaluation, heavy local test or process change was performed. This is a source/metadata audit while the frozen quality run continues, not final 60-job accounting. Prior notes and frozen sources/results are unchanged. The actual early-ICM analyzer defect found below is addressed in the final-byte addendum; no further concrete blocker was identified for the reviewed frozen-output contract.

The training protocol remains SHA-256 `666afb42906acd08a7bb37c9b8293becc2d4b6450b151eee7325276372e7c104`: 774 sources, 14 cases, 60 jobs. These new postprocessing files are additional measurement sources, not replacements inside that training-source manifest. Their final bytes and outputs require their own recorded binding. The original analyzer SHA `e81c81ceda0eb9a2968dd153201ec91f43e6f3278441c1bc929f68acc74846f7` and original replay-driver SHA `3d379b9f29f3114ad6a68dd25293d90d3783eed45c191a4360aa716f25164884` were rechecked unchanged.

## Source-level repairs

[Replay driver V2](<F:/poker gto solver/scripts/solver-accuracy-direct-response/replay-driver-v2.py:6>) requires all six training groups to have terminal phase receipts and matching complete ten-job/protocol group reports before beginning replay jobs. It checks original child receipt identity and terminal/hard-timeout state. A replay is classified passed/not-measured only with exit 0, no hard timeout and a corresponding allowed result status; otherwise it is an error. This closes the earlier premature-absence and report-status-with-failed-process acceptance paths. It does not retry a failed measurement or convert a missing original selected profile into a response certificate.

[Replay V3](<F:/poker gto solver/scripts/solver-accuracy-direct-response/replay-v3.ts:15>) recomputes each loaded frozen component's fingerprint, compares the entire player/component fingerprint matrix and selected weights to the last completed round, or singleton baseline capture, and then evaluates the selected profile. It also compares initial root pot with the preserved independent finite evaluator's root pot. The previous full per-player value/BR/gain and unchanged-fingerprint checks remain. This supplies the exact selected-identity check that payoff-vector equality alone could not establish. For an aborted later population expansion, the comparison deliberately uses the last completed round, not the larger working population.

This remains complete finite floating-arithmetic replay through the preserved reference betting/settlement code, not another independent rules implementation or an interval proof. The root-pot comparison checks the scale used by measurement; it does not by itself certify all physical rules or an unrestricted action game.

The analyzer V2 changes address several earlier source paths: terminal phase/group readiness before consuming child reports; complete protocol/group job membership; separate raw numerical and selected/process-qualified numerical flags; independently derived allowance/gate and candidate method/status/time qualification; exact selected weights/digests versus completed-round metadata; replay exit/timeout/protocol/job checks; explicit `rel_tol=0` in arithmetic assertions. It retains all 60 jobs, method/cohort/timing families, missing/error/resource/deadline outcomes, `broadGrade=null`, `goalComplete=false` and all 64 ordinary categories ungraded. Final quality interpretation must still join a selected numerical profile to its successful complete replay; a pre-replay numerical/budget counter is not itself a replay-qualified acceptance count.

## Actual early-ICM accounting defect identified during review

The initially reviewed analyzer V2 derived ICM scale unconditionally as total payouts and asserted equality with the child report, even when no initial evaluation existed. Frozen job-v2 initializes scale to zero and only installs its measured scale after successful capture. Thus early failed construction/capture legitimately leaves `gains=null`, `selectedProfile=false`, `scale=0`, `gate=0` and no initial-evaluation file. Treating those placeholders as inconsistent measured payouts would stop the analyzer and lose unresolved jobs from final accounting.

This occurred in an existing terminal output, **job 020**, `acceptance-supported-outcome-1-icm`: deadline at `finite-context-and-source-capture`, `PopulationLimit: Finite-response deadline`, algorithm time `5004.0166ms`, no selected profile or initial evaluation, null gains and zero placeholder scale/gate. The fixture's declared total-payout scale is 1050. The initially reviewed unconditional equality therefore would compare 1050 to 0 and fail. This is a postprocessing bug, not an invalid frozen training result or a request to rerun the job. Job 016 is an analogous early chip-EV deadline; the original zero fallback happened to handle its missing initial context.

Correct measurement must distinguish a declared ICM gate, which can be known from the fixture, from whether an initial finite context/selected profile was actually measured. Retain the early error/deadline and false qualification with null gains; do not fabricate a payoff measurement, replace the frozen placeholder result, drop the job or run a hidden retry. Any source correction reviewed after the initial finding is recorded separately below.

Job-020 report SHA-256: `e1e6e69811091b7c60cb3b673bd9fd1e70b6ddb3c3b117bf1b4580727eba5dc6`, at `F:/poker gto solver/output/solver-accuracy-direct-response/group-2-v1/artifacts/job-020/artifacts/report.json`. Its protocol SHA matches the frozen experiment. This audit inspected existing metadata only and did not evaluate another case.

## Evidence boundary and final obligations

The new replay driver is intentionally unable to start its replay workload while later training groups remain nonterminal; no successful new full-stage replay is claimed here. The source-level repairs should be paired with recorded controls/typechecking and eventual real replay receipts before final acceptance. New postprocessor source hashes must be retained alongside their output/command receipts because they are outside the immutable 774-source training manifest.

The metric remains each original-game player's best-response value minus actual profile value, as in pinned OpenSpiel's [NashConv implementation](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/exploitability.py#L149-L191). A selected profile's identity, its numerical gain, algorithm-budget status and replay/process status are separate obligations. The declared sensitivity expression is not a rigorous error enclosure. These repairs do not change poker policies, limits, trained work, failed cases, finite-menu restrictions or the two-player/multiplayer theorem boundary.

All 60 jobs and their replay obligations must remain in the denominator, with cold candidate, actual-v9 baseline and historical warm starts separate. Pending jobs/groups must remain pending. No complete-stage result, candidate promotion, unrestricted poker guarantee, five-second end-to-end latency claim or per-action production re-solving qualification follows from this source audit. The prior group-0 numerical failures and all broader ungraded obligations remain.

## Reviewed-byte record

Initial new-file SHA-256 values, before the analyzer's early-ICM correction:

| Source under `F:/poker gto solver/` | SHA-256 |
| --- | --- |
| `scripts/solver-accuracy-direct-response/analyze-v2.py` initial reviewed snapshot | `ebda82e03133939cfb819bdcc0341c23bb90874a67ca0f88ae51e3dd37047098` |
| `scripts/solver-accuracy-direct-response/replay-driver-v2.py` | `0d6014463d0c79309d380d9ef4f7946f373a09a169307f13e77c51cd2125b1fa` |
| `scripts/solver-accuracy-direct-response/replay-v3.ts` | `db36c7fe6f8b9e5558eaded0d49a03c1fa93c4f249c2f1506b3d91fe4b6a7a24` |

## Final-byte early-ICM correction addendum — 2026-11-16

The finished [analyze-v2.py](<F:/poker gto solver/scripts/solver-accuracy-direct-response/analyze-v2.py:31>) was read again after the pre-seal edit. Its final SHA-256 is **`d15f881eaa067f814d38a376367971007ccd9331f53c1312e799bd32d6ed227a`**. It now checks measured scale/gate equality only when an initial evaluation exists. Without one it instead requires null gains, no selected profile and zero frozen measured placeholders, while retaining a separately derived `declaredGate` (10.5 for existing job 020). The raw numerical predicate is false for null gains; selected numerical and budget qualifications are consequently false. This fixes the demonstrated job-020 accounting obstruction without changing or rerunning that result, fabricating its unmeasured payoff, or weakening evaluated-profile scale checks.

The terminal outer-phase receipt guard and `pending-group` skip are present in the final bytes, so a report currently being produced/copied cannot be consumed as a terminal child group. The original V1 files remain byte-identical to the prior audit. Driver V2 and replay V3 hashes remain `0d6014463d0c79309d380d9ef4f7946f373a09a169307f13e77c51cd2125b1fa` and `db36c7fe6f8b9e5558eaded0d49a03c1fa93c4f249c2f1506b3d91fe4b6a7a24`, respectively.

This final addendum is based on source plus the already recorded job-020 metadata. The main agent reports syntax parsing passed; this reviewer did not rerun parsing or execute the analyzer/replays, and no corresponding new complete-stage runtime result is certified here. Full-length per-player finite evaluation, digest recomputation and replay outcomes still require their eventual actual replay receipts. The separate raw/selected/budget counts remain diagnostic until joined to that replay evidence. Training group 3 was reported terminal and group 4 live at the final review handoff; all 60 jobs/replays and their earlier failures remain in scope.

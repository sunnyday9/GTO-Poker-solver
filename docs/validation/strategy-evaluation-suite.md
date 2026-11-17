# Bounded independent evaluation suite

Ticket17 provides an explicit CLI over independent references. Its result remains **partial**: ordinary-support strategic references are unavailable, earlier-street profiles have resource gaps, and multiway response subgames remain conditional. A completed execution does not establish suitable strategy training or enable strategy grading.

Run from `F:\poker gto solver` with Node and the repository dependencies installed:

```powershell
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --inspect
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --development
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --freeze
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --verify
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --collect
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --smoke
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --full
node --max-old-space-size=512 --import tsx scripts/strategy-evaluation-suite/run.ts --read full
```

`--inspect` checks artifact presence without preparing references or invoking a policy. `--development` records the unchanged baseline on separate development inputs, including a fresh river development comparison and original child development artifacts. It checks their source/manifest binding and compares eleven production policy files against the saved pre-repair baseline and the frozen candidate scope. No policy tuning is performed. The candidate changes product applicability to experimental rules practice; strategy bytes remain unchanged.

`--freeze` requires that development artifact, pins all canonical positions, complete child manifests, seeds, budget configurations, source identities and candidate applicability before aggregate held-out queries. It copies source bytes and child manifests into the suite output. A frozen aggregate cannot be overwritten. Changed source, child manifest or evidence bytes cause verification failure and require a separately declared version. Reference compilation stays in the separately budgeted child preparation commands; aggregate pinning has a120second preparation limit.

`--collect` retains prior smoke/full child artifacts with original timestamps and hashes as historical evidence. It reports whether their manifest hashes match. Those independently invoked results are not relabeled as fresh aggregate measurements, a new independent baseline, or a policy improvement. Finite-chance v1earlier stress outputs are ancillary and excluded from the canonical denominator. Missing canonical child manifests prevent freezing; no fixture or result is invented.

Fresh smoke uses one pinned policy seed per sampled position and all eight deterministic river positions. Full uses all twenty pinned independent seeds per sampled position. The spec minimum is eight river positions, eight earlier-street positions, sixteen six-player positions and sixteen nine-player positions. The current manifest retains ten earlier-street positions and eighteen positions for each multiway player count: 54 positions and 928 full case/seed slots. Development cases remain outside that denominator. The multiway input matrix is checked for every street × objective × stack-regime cell. All reference failures, incomplete profiles, timeouts, errors and unexecuted slots remain visible.

The runner enforces a120second aggregate smoke budget, a3600second aggregate full budget, and a hard60000ms child kill per case/seed. Every worker gets `--max-old-space-size=512`; this is a V8 heap limit, not a512MiB RSS guarantee. Child exit code, signal, wall time and stdout/stderr are retained; parent peak RSS and hardware/runtime are recorded. Worker RSS is retained when the child emits it. Missing telemetry is not substituted with an estimate. Each worker is a single process and cannot evade its timeout with synchronous CPU work. Work abandoned at the total limit produces resource exits. Final artifact writing and observed elapsed time are retained, so a run exceeding its declared limit cannot be mistaken for a pass.

River measurements retain their actual scope:200updates in smoke and10000updates in full for the standalone deterministic exact river engine. They are neither the quick-river3000update profile nor the sampled practice32update policy. Deterministic river comparisons have no policy-seed confidence interval. Sampled earlier/multiway workers call the actual default practice policy at32updates/1000ms per query, without an iteration override.

Within a sampled frozen finite profile, alternatives use the same exact reference worlds. Per-case/player mean gains receive conservative simultaneous95%Hoeffding bounds across all required sampled position/player comparisons only after every pinned seed is measured. The gain bound derives from the declared chip or prize utility range. Every individual seed must still satisfy the applicable quality gate; a mean cannot hide a failure. Complete-profile gates require a complete independent reference and an actual complete profile. Conditional values retain their conditional interpretation. Raw action-value/gap comparisons and their original units, baselines, uncertainty and unresolved ties remain in child records. No aggregate EV is formed across different objectives or games.

Artifacts live under `output/fresh-user-repairs/evaluation-suite/`: the frozen manifest/digest, source snapshot, development baseline, historical report, latest smoke/full JSON and readable Markdown, plus uniquely named run directories with per-case raw files. These files retain policy coverage/fallback diagnostics, action frequencies, latency, error and resource information when supplied by the child. Child JSON capture is limited to 32 MiB; overflow is explicitly recorded as a resource exit and a trimmed payload cannot pass. Raw stdout stays in per-case files, with paths in the aggregate report. Resource preflight and retained timing bytes are independently verified and copied during freezing. No missing diagnostic is turned into a numerical quality score.

Each completed aggregate invocation also writes `extracts/{river,earlier,six,nine}.json` under its unique run directory. These files use `riverlab.aggregate-child-evidence.v1`, cite the parent report SHA-256 and aggregate/child manifest hashes, and preserve every case/seed row and per-case interval. They provide direct per-stratum evidence without impersonating a standalone child run or overwriting historical child reports. A missing standalone full report does not block a fresh aggregate run when child manifests and development evidence verify.

Worker status, exit code and stdout completeness are checked before result JSON is read. A killed or nonzero-exit worker cannot supply scored evidence from a partial file. A successful worker with missing or malformed JSON receives an incomplete row with the read/parse error; raw files remain available and later case/seed slots continue. Unreadable diagnostic records likewise remain incomplete rather than aborting the aggregate denominator.

Exit0 means read, preparation or identity verification completed. Fresh benchmark execution exits2 because its evidence remains partial. Missing or changed pins throw an execution error. Application startup and the ordinary unit-test command do not launch smoke or full evaluation. Focused checks use portable temporary fixtures and a tiny child-timeout probe:

```powershell
npx vitest run tests/strategy-evaluation-suite.test.ts
npx tsc --noEmit -p scripts/strategy-evaluation-suite/tsconfig.json
```

Current execution results belong to the generated smoke/full reports; this document does not claim all required strategic gates passed. R3 remains incomplete while applicable references, samples, coverage or ordinary-support evidence are missing.

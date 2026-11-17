# Local Beta Real-Backend Acceptance — 2026-11-17

## Result

**Passed on backend-v7.** The acceptance ran the production Vite bundle in a fresh headless Chrome context and sent UI/API requests through a preview proxy to the actual `src/server/main.ts` HTTP server. The server launched real child solver processes and used an isolated C: job directory. No mock API, owner hand history, profile, or cache was used.

The run completed in 38.7 seconds (the hidden command runner recorded 44.4 seconds). It checked import, a persisted active training checkpoint, queue controls and selected-matrix state in English and Simplified Chinese, process restart/recovery, chip-EV and ICM results, saved-result review, library backup/restore, cached review with the backend offline, and process/evidence cleanup.

## Source and build identity

- Current source manifest: [`backend-final-source-v1/manifest.json`](../../output/local-beta-readiness-2026-11-17/backend-final-source-v1/manifest.json), 193 files under `src/`.
- Source aggregate SHA-256: `c1f7ed22ed00f3c911a9ec07dc703cc32e985b389d8d4532eb81c8e34bcf5b34`.
- Baseline manifest byte SHA-256: `e775ac41df9bff8ae7a5c168132dc7434c850a63020f1ace49ae74ece8d50e66`.
- Production build asset SHA-256: `dd39c6eba12fb4b8d53d29c42f4aff3ae603cd50b74385cded904ba2c2334768` (38 assets). The retained F: build copy was re-hashed and matched.
- The harness verified that `src/` matched the explicit baseline before building and remained byte-identical at the end.

## Workflow evidence

| Check | Result | Evidence |
| --- | --- | --- |
| Source/build identity | Passed | Source matched the frozen manifest; 38 built assets matched the retained build hash. |
| Real HTTP server and child start | Passed | Protocol 4; objectives, queue, snapshot restore, and training checkpoints advertised; fresh job directory started empty. Server listened on loopback port 8144. |
| Fictional import and active checkpoint | Passed | Authored `TMDEMO004` parsed into 6 decisions. A precomputed `JSON.stringify` size for the fixture request was 74,591 bytes (over 64 KiB); it carried 12,000 Unicode table-name code points. The actual browser request’s persisted `input.hand.raw` exactly matched the browser fixture. Child `outcome-cfr-abstract-v1` checkpoint sidecar: 130,818 bytes at cursor 3. |
| Queue controls and selected matrix | Passed | Real prioritize, stop, and resume actions were observed through the backend API and reflected in the selected matrix. English and zh-CN queue labels/actions passed. After restart, the scheduler started the prioritized job before the older waiting job. |
| Shutdown, restart, and checkpoint recovery | Passed | The server persisted the active job as queued with a shutdown event, retained the `.training` sidecar, then resumed it under a new server PID/attempt and emitted `training-resumed`. The acceptance’s private IPC wrapper invoked the existing server SIGTERM handler; both server processes exited 0 without forced termination. |
| Chip-EV and ICM studies | Passed | Same hand and settings produced distinct immutable IDs. Both studies completed all 6 decisions. The USD ICM objective used the 2 seated players plus 2 outside players (4-player field), payouts of `[200000, 120000, 80000, 50000]` minor currency units, and `exact-icm` results. |
| Saved-result review and backup | Passed | Opened the completed ICM study in the saved-results UI; 169 strategy matrix cells with results were present. Downloaded and parsed a 352,297-byte library ZIP containing 3 hands, 3 source artifacts, and 5 snapshots, including both completed chip-EV/ICM studies. |
| Restore and offline review | Passed | Restored that ZIP in a fresh zh-CN context at 375×812. With the backend stopped, the cached result matrix and exact original hand text remained reviewable; 5 server-unavailable API reads were attempted, 0 writes/requeues occurred, and the page had no horizontal overflow or app page errors. |
| Cleanup and identity | Passed | Both backend PIDs exited code 0, neither required taskkill; the exact recorded backend/runner PIDs were absent afterward, no `session-child.ts` remained under either backend PID, and port 8144 was closed. Build, logs, job files, and checkpoint sidecars were copied to F: and hash-verified before the isolated C: work tree was removed. |

## Evidence files

- Final acceptance report and per-check timings: [`backend-v7/report.json`](../../output/local-beta-readiness-2026-11-17/backend-v7/report.json); pass receipt: [`backend-v7/latest.json`](../../output/local-beta-readiness-2026-11-17/backend-v7/latest.json).
- Hidden runner command, exit code, and stdout/stderr hashes: [`backend-runner-v7/receipt.json`](../../output/local-beta-readiness-2026-11-17/backend-runner-v7/receipt.json); raw runner logs are beside it.
- Retained production build and asset manifest: [`backend-v7/build/`](../../output/local-beta-readiness-2026-11-17/backend-v7/build/) and [`backend-v7/build-manifest.json`](../../output/local-beta-readiness-2026-11-17/backend-v7/build-manifest.json).
- Backend logs and isolated persisted jobs/checkpoints: [`backend-v7/`](../../output/local-beta-readiness-2026-11-17/backend-v7/) and [`backend-v7/session-jobs/`](../../output/local-beta-readiness-2026-11-17/backend-v7/session-jobs/). The copied job-store manifest SHA-256 is `f6441fc98ed59304a3a7e821f2b116b12c813fbc33df694d5a231af40add5912`; it includes the recovered chip-job `.training` sidecar.
- Backup used for restore: [`backend-v7/fictional-library.zip`](../../output/local-beta-readiness-2026-11-17/backend-v7/fictional-library.zip).

The production build emitted the existing advisory warning for a minified chunk over 500 kB, but completed successfully and its retained assets matched the recorded hash. During the intentional offline phase, the still-open online page’s background polling caused Vite preview to log `ECONNREFUSED` for port 8144 after the backend had been stopped. The fresh offline context itself made five intercepted read requests and no write requests; this expected proxy log is retained in the runner stderr.

## Retained harness attempts

The earlier backend-v1 through backend-v6 output directories remain intact; any reports and logs they recorded are preserved, and none are counted as passes or overwritten. Backend-v1 has no recorded workflow checks or failure cause, so its outcome is unproven. Backend-v2 timed out before a checkpoint; its child log showed an inherited eval flag causing `ERR_INPUT_TYPE_NOT_ALLOWED`, so the launch wrapper was corrected. Backend-v3 recorded a generic queue assertion failure. Backend-v4 exposed a localized queue-button selector that was too exact because the UI appends the queue count. Backend-v5 observed stale selected-matrix text immediately after the backend reported cancellation; the harness now waits for the localized terminal state. Backend-v6 passed its first seven checks and reached offline restore, then caught an init-script `localStorage` access on the opaque initial `about:blank` document. Backend-v7 guards that document and listens for page errors after page creation; the full offline flow then passed. No production-source edit was made by this acceptance task.

## Scope limits

These are functional lifecycle and persistence checks using repository-authored fictional hands. The solver budgets were bounded for workflow coverage. The run does **not** measure strategy quality, certify GTO strength, establish human usability, or validate a hosted multi-user service. It does not run the repository-wide `npm run check`; the package agent separately reported its package-v7 clean install/build checks.

## Re-running

Use fresh evidence directory names; the harness refuses to overwrite an existing output path. This was the backend-v7 command:

```powershell
py -3 scripts/solver-accuracy-next/hidden-command.py output/local-beta-readiness-2026-11-17/backend-runner-v7 node --import tsx scripts/check-local-beta-acceptance.mjs --evidence=output/local-beta-readiness-2026-11-17/backend-v7 --baseline=output/local-beta-readiness-2026-11-17/backend-final-source-v1/manifest.json
```

For a later run, use unused `backend-vN` and `backend-runner-vN` paths and a newly reviewed baseline if production source changes.

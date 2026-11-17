# Six page-review findings repaired

Date: 2026-11-17 (Asia/Shanghai). Workspace: `F:\poker gto solver`.

All six findings from `output/page-code-review-2026-11-17/review.md` are implemented and pass their original-symptom browser regressions. Work was delegated to three `gpt-6-luna` subagents with reasoning effort `max`, as requested. The parent orchestrator reviewed the changes, integrated the queue callback, and ran combined verification.

## Resulting behavior

| Finding | Change | Verification |
| --- | --- | --- |
| FLOW-1: note/bookmark lost update | `saveAnnotation` merges partial patches against the current row in an IndexedDB transaction covering hands and annotations. App submits only changed fields and merges UI updates functionally. Removed hands reject annotation writes. | Storage tests cover concurrent patch orders and deletion. Browser checks both UI orders and persistence after reload of the original hand. |
| UI-1: all-street state lost on navigation | App retains the lazy workspace after its first visit, including entry through either sidebar or workspace navigation; hidden instances receive `active=false`. | Six-player river / AA inputs survive navigation. The existing inactive-worker cancellation contract is preserved. |
| FLOW-2: queue Resume leaves selected study stale | Queue actions explicitly notify `useSessionAnalysis.refreshJob`. Refreshed results apply to any tracked hand only when hand/study identity remains current. Polling and refresh share read epochs; selection revisions reject obsolete responses. | Mock HTTP browser flow covers Resume, Stop, a delayed pre-Stop running response, and resuming an unselected hand before selecting it. No trainer is launched. |
| UI-2: exported answers count as unseen transfer | Complete-reference export marks every disclosed variant revealed through the learning-records adapter. Existing attempts and durable draft identities are retained; repeated exports are idempotent. | Helper tests verify disclosure, draft/attempt preservation and fresh-evidence exclusion. Browser exports all 16 postflop cases and confirms the later correct response remains practice, with zero fresh-transfer credit. |
| UI-3: river worker startup throws globally | Worker construction and message sends report recoverable errors. Partially created workers and timers are cleaned up; ordinary worker errors suppress the uncaught browser event. | Injected constructor and `postMessage` failures both display errors. Subsequent retry enters running state, and Stop terminates the stub worker. No numerical training is needed for this test. |
| FLOW-3: legacy settlement display uses current awards | Practice computes the completed hand's version-aware `resultOf(h)` and uses it for both terminal seat stacks and pot rows. | Authored legacy fixture renders preserved `[100,99,98,8,7,6]` stacks and three historical tier pots. Maintained settlement tests retain current-rule behavior for new/unfinished hands. |

The production v9 algorithm and default budgets were not changed. Eight solver/practice core source files have identical before/after SHA-256 hashes, including GeneralSolver, its worker, Holdem, range profile, external and supported-outcome CFR, shared practice policy and its worker. Experimental dense/cache prototypes remain unadopted. Practice remains experimental and ungraded; these repairs do not add a strategy-quality claim.

## Verification

- **Full `npm run check`: passed.** All **482 tests across 78 files**, TypeScript `--noEmit`, and the Vite production build completed in the same successful command. The prior review's checkpoint timeout did not recur in this run. Vite retains its existing large-chunk warning.
- **Browser regression command: passed.** All six original-symptom checks passed on the repaired `dist` build. The same regression command first failed on all six symptoms against the preserved pre-fix build.
- **Responsive smoke: passed.** Twenty-four combinations cover review, all-street, learning catalog, beginner route, full classroom and practice setup in English/Simplified Chinese at 1366/375 pixels, with reduced motion. No unexpected page errors or document horizontal overflow occurred. Representative screenshots were visually inspected.
- **Focused checks:** storage patch regression and full storage suite passed; two new test files add three learning-export / historical-display tests. The browser regression exercises queue and worker React paths directly.
- Source review checked the changed code and removed no historical evidence. No temporary debug instrumentation was found in changed production files.
- A Luna subagent independently reviewed the other agents' queue, worker-error and reference-export changes read-only after integration and reported no actionable regressions.

All browser sessions used fresh headless contexts and repository-authored fictional data. API traffic was intercepted for these regressions. Temporary preview servers and browsers were closed. No owner histories, profiles, caches or learning data were inspected; no visible windows, audio, external messages or strategy benchmarks were started.

The first repaired-build browser run had five successful regressions and all 24 smoke checks, but its note-reload assertion inspected the default newest demo instead of the originally edited hand. The harness now explicitly reselects the original hand; no application change was needed for that correction. Both runs are retained. The final successful run is `browser-green-v2`.

## Changed implementation and regression files

- `src/ui/App.tsx`, `src/storage.ts`, `tests/storage.test.ts`.
- `src/ui/JobQueuePanel.tsx`, `src/ui/useSessionAnalysis.ts`.
- `src/ui/AppliedWorkshop.tsx`, `src/tutorial/learning-records.ts`, `tests/tutorial-reference-export.test.ts`.
- `src/ui/useRiverSolve.ts`.
- `src/ui/PracticeWorkspace.tsx`, `tests/practice-legacy-display.test.tsx`.
- `scripts/check-page-review-fixes.mjs`.

Re-run the integration script using a fresh output directory and a built frontend:

```powershell
node --import tsx scripts/check-page-review-fixes.mjs output/page-review-fixes-new-run --dist=dist --smoke
```

The script uses an existing Playwright installation and Chrome headlessly. It asserts functional symptoms; its mocked worker/API cases establish UI recovery and synchronization, not live trainer performance or numerical accuracy. Human accessibility and learning efficacy were not certified.

## Evidence

- [Full check stdout](<F:/poker gto solver/output/page-review-fixes-2026-11-17/maintained-check-v1/stdout.txt>) and [receipt](<F:/poker gto solver/output/page-review-fixes-2026-11-17/maintained-check-v1/receipt.json>).
- [Pre-fix red results](<F:/poker gto solver/output/page-review-fixes-2026-11-17/browser-red-v1/artifacts/results.json>).
- [Final browser results](<F:/poker gto solver/output/page-review-fixes-2026-11-17/browser-green-v2/artifacts/results.json>) and [receipt](<F:/poker gto solver/output/page-review-fixes-2026-11-17/browser-green-v2/receipt.json>).
- [Source changes against agent baselines](<F:/poker gto solver/output/page-review-fixes-2026-11-17/source-diff-v1.patch>).
- [Core-source before hashes](<F:/poker gto solver/output/page-review-fixes-2026-11-17/solver-scope-before.json>) and [unchanged after hashes](<F:/poker gto solver/output/page-review-fixes-2026-11-17/solver-scope-after.json>).
- Coordination: `.scratch/page-review-fixes-2026-11-17/spec.md` and `plan.md`. Original source copies are under the three separate `baseline-*` output directories.

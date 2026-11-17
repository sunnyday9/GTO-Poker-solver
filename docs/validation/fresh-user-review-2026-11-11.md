# Fresh-user review — 2026-11-11

Background-only exploratory testing of the current production build. No visible browser, desktop application, audio playback, or external service was opened. Application source was not changed. Reports, browser evidence and a fictional fixture were written locally.

The application works across the three requested areas, but important recovery and teaching gaps remain. The strongest functional findings are an assessment case lost on refresh, completed river results erased by the automatic-compute checkbox, and an unsolicited hidden river solve on first load. Practice currently supplies playable opponents but little feedback on the learner's decisions.

## Test environment and scope

- Windows; Node 24.14.1; headless Chromium through Playwright CLI; separate temporary browser profiles with empty libraries and learning histories.
- Tested the rebuilt production assets through the real local server at `127.0.0.1:52731`. Solver jobs were isolated under `output/playwright/fresh-user-2026-11-11/session-jobs/`; the owner's normal `.local/session-jobs/` cache was not used.
- Desktop sizes included 1440×1000, 1366×768 and the browser's initial 1280×720. Chinese mobile samples used 375×812 with reduced motion.
- Practice: one default six-player ICM hand, one nine-player ICM hand, and five six-player chip-EV hands. Exercised human calls/folds/a legal minimum raise, manual action continuation, speed selection, completed-hand review, pause and refresh recovery. These are small exploratory samples, not estimates of playing strength.
- Tutorial: fresh catalog, foundation modules 1 and 2, independent submissions, refresh recovery, case exhaustion, catalog progress, and module-1 demonstrations in PKR 201/301/401. Not every activity in all 64 modules was manually exercised.
- River solver: full-range default solve, action-tree navigation, invalid duplicate board cards, automatic/manual compute controls, supplied polarized example and JSON export.
- Session solver: imported one existing fictional preflop demo as a standalone text file; all six recorded decisions completed. Stop/resume restored a compatible training checkpoint. Reloading with API requests blocked reopened the cached result.
- No Nexus automation, external strategy benchmark, tuning campaign or human learner study was performed. Numerical test success and successful completion do not validate full-game GTO strength.

## Findings in recommended order

### 1. High — refresh can make an independent concept check unattainable

**Observed:** In foundation module 2, I opened an independent case and refreshed before submitting. The lesson position returned, but the current case and response did not. That case was already marked exposed, so only one unseen independent case remained. I answered the remaining case correctly and reached **1/2**, with **0 unseen** cases. Repeating the first case cannot supply the missing independent credit. Other modules remain freely navigable, but this module's independent pass and normal completion route cannot be achieved with the remaining case bank.

**Reproduce:** Learn → module 2 → Submit & review → Independent check → Choose unseen case → refresh → Learn → Resume saved module → same assessment mode. The first opened case is unavailable as fresh evidence. A wrong first answer or assistance can similarly exhaust a two-case bank; that consequence follows from the eligibility rules, although the refresh path was the browser reproduction.

**Improve:** Persist and resume the active attempt and its draft, preserving its actual assistance/submission history. Provide additional genuinely different assessment cases after mistakes or assisted practice. Offer a recovery path that does not require erasing unrelated academy history or relabeling repeated cases as unseen.

**Acceptance:** Refreshing an unanswered, unassisted case resumes that same attempt without consuming a second case. A learner who needs help can later establish the two-case check on different unseen cases.

**Owning code:** [ExercisePractice.tsx](../../src/ui/ExercisePractice.tsx), component-local `current`/`response` state and `start`; [learning-records.ts](../../src/tutorial/learning-records.ts), `beginExercise` and `eligibleIndependent`; [foundation-exercises.ts](../../src/tutorial/foundation-exercises.ts), two assessment roles per module. **Evidence:** [refresh walkthrough](../../output/playwright/fresh-user-2026-11-11/tutorial-refresh.json).

### 2. High product gap — playing a hand does not teach the learner how to improve it

**Observed:** Reviewing my own completed decision displayed **“Human decision. No solver grade was computed.”** The review supplied decision-time cards, pot and call cost, but no comparison of my action with alternatives, explanation, targeted exercise, or direct study handoff. AI decisions can show their computed mixes, so the interface gives more strategy information about the opponents than about the learner's own response.

This is an acknowledged feature boundary rather than a hidden grading defect, but it is the most important improvement if the goal is AI practice **training**.

**Improve:** Add a post-hand review loop: select one human decision → explain its inputs and relevant concept → compare supported alternatives under explicit assumptions → route to a matching tutorial exercise or saved study. Where estimates are too weak, explain what can and cannot be concluded. Keep numerical grades unavailable when their evidence does not support them.

**Acceptance:** After a completed hand, the learner can identify one decision to work on, understand the reason, and immediately practice a related case without copying the spot manually.

**Owning code:** [PracticeWorkspace.tsx](../../src/ui/PracticeWorkspace.tsx), completed-hand decision review. **Evidence:** [practice review screenshot](../../output/playwright/fresh-user-2026-11-11/practice-review.png).

### 3. High validation need — opponent computation is sparse enough to limit training value

**Observed:** Across the five chip-EV hands, 23 AI decisions reported public range coverage between **2.7% and 25.1%**. **16/23** reported an untrained continuation rate of at least **90%**. The two separate ICM samples also contained very high fallback rates. The public model and hand-specific response perform at most 32 update steps each by default. Several sampled hands quickly became large preflop confrontations.

These diagnostics do not prove that any particular action was wrong or quantify exploitability. They do show that substantial parts of the continuation model were untrained in this sample. The app correctly labels opponents experimental and GTO quality unmeasured; retaining that disclosure is necessary.

**Improve:** Make useful training quality an explicit product criterion. Evaluate representative positions against suitable independent references or analytical cases before offering strategy scores. Expose low-evidence status close to the relevant decision. Investigate budgets, coverage and continuation modeling using measured results; increasing updates alone is not proof of improved poker strategy.

**Acceptance:** A documented evaluation supports the intended opponent/training claim, and insufficiently trained decisions are visibly distinguished from evidence suitable for instruction.

**Owning code:** [policy.ts](../../src/practice/policy.ts), `preparePublicDecision`/`computePolicy`; [PracticeWorkspace.tsx](../../src/ui/PracticeWorkspace.tsx), policy diagnostics. **Evidence:** [five-hand chip-EV trace](../../output/playwright/fresh-user-2026-11-11/practice-chip-flow.json). Coverage is public range coverage; fallback is the reported untrained continuation diagnostic, not a probability that the action is incorrect.

### 4. Medium — disabling automatic computation erases a completed river result

**Observed twice on automatically completed solves:** The matrix showed **169/169 classes and 1,081 combos**, with export enabled. Unchecking **Compute automatically after edits**, without editing the spot, changed the page to **Ready to compute**, **0/169 classes**, **0 computed combos**, and disabled export.

**Improve:** Separate the permission to schedule future computation from the stored result for the current request. Keep a compatible completed snapshot available when the automatic-compute preference changes. Define separately whether an already running job should stop.

**Acceptance:** Turning automatic computation off after completion preserves the matrix, node inspection and JSON export until the input request changes or the user explicitly discards the result.

**Owning code:** [useRiverSolve.ts](../../src/ui/useRiverSolve.ts), `enabled` and the effect's disabled branch. **Evidence:** [before/after record](../../output/playwright/fresh-user-2026-11-11/fresh-landing-workers.json).

### 5. Medium — first load starts a hidden full-range solve

**Observed in an additional empty browser context:** With only **Session review** visible and no clicks, a solver worker received a `start` message about **620 ms** after navigation. It solved both 169-class ranges, covering 1,070,190 compatible hand pairs and reporting about 3.2 seconds of solver time. The hidden solver had already reached its target before I entered that workspace.

**Improve:** Mount/start the custom river solver when the learner first enters it, or require explicit computation. Preserve an existing result when switching areas, while making any intentional continued job visible and controllable. Entering Learn or Practice from an empty profile should not independently trigger a default river study.

**Acceptance:** A fresh visit to Session review, Learn or Practice sends no custom river `start` message until an explicit relevant action. Test worker creation and messages, not only backend HTTP mutations.

**Owning code:** [App.tsx](../../src/ui/App.tsx), always-mounted hidden `SolverWorkspace`; [SolverWorkspace.tsx](../../src/ui/SolverWorkspace.tsx), automatic defaults. **Evidence:** [worker instrumentation](../../output/playwright/fresh-user-2026-11-11/fresh-landing-workers.json).

### 6. Medium — course progress still emphasizes obsolete fixed checkpoints

**Observed:** I answered both independent module-1 cases correctly without assistance. The lesson footer reported **Independent concept check passed**, but its catalog card still displayed **0/16 fixed checkpoints · 0/16 work reviewed**, with no visible independent-check progress. The uncompleted written self-review is legitimate; the missing concept-pass count is the confusing part.

**Improve:** Display independent checks passed, written work self-reviewed, and transfer evidence as separate current measures. Keep fixed checkpoints as historical information where needed. Use the same concept-evidence calculation in the lesson, course overview, catalog and module navigation.

**Acceptance:** Passing the two independent cases changes the catalog's concept progress to 1/16 without falsely completing the written work.

**Owning code:** [academy-progress.ts](../../src/tutorial/academy-progress.ts), `courseCounts`; [AcademyWorkspace.tsx](../../src/ui/AcademyWorkspace.tsx), catalog card and lesson completion calculation.

### 7. Medium usability — practice displays BB but requires chip arithmetic for raises

**Observed:** The table/action buttons displayed calls such as **2 BB** and **All-in 38.2 BB**, while the adjacent raise entry required chips and showed a range such as **150–1910 chips**. There were no minimum/half-pot/pot presets for the learner. I successfully entered a legal minimum raise, but had to switch units to do so. The completed-decision selector also displayed raw values such as **Raise to 1995**, while the table used BB.

**Improve:** Let the learner enter a raise in BB with exact chip conversion, or offer a consistent unit toggle. Add legal minimum and common sizing buttons, clearly distinguishing raise-to total from additional chips paid. Localize and label units consistently in action history and review selectors.

**Acceptance:** A learner can enter the legal minimum or a chosen pot fraction using the table's displayed unit, with no manual conversion and no change to integer-chip betting rules.

**Owning code:** [PracticeWorkspace.tsx](../../src/ui/PracticeWorkspace.tsx), controls, `actionName`, review options. **Evidence:** action-control strings in the [chip-EV walkthrough](../../output/playwright/fresh-user-2026-11-11/practice-chip-flow.json).

### 8. Medium design recommendation — simplify the beginner's immediate route

**Observed:** Foundation module 1 combines five support stages, three learning tabs, an animation with its own playback controls, concept modes, separate workbook work, and a 16-module navigator. One Chinese mobile lesson state was about **6,452 px** tall at a viewport height of 812 px. Nothing overflowed horizontally, but finding and understanding the primary next action required navigating several control groups. Compact mode helps, but starts unchecked and must first be discovered.

**Improve:** Give a beginner one prominent next activity at a time: recognize → see explanation → try one question → receive feedback → continue. Keep the ranking ladder, references, alternate routes and written projects available through progressive disclosure. Preserve free module navigation and advanced access.

**Acceptance:** A fresh learner can identify the next action and reach the first question without having to choose among multiple overlapping navigation systems. Verify this with real beginner observations; the automated walkthrough cannot establish learner efficacy.

## Successful checks

| Check | Result |
| --- | --- |
| `npm run build` | Passed production TypeScript/Vite build |
| `npm test -- --reporter=dot` | 293 tests passed across 40 files |
| Practice six-/nine-player gameplay | Completed sampled hands without observed application errors; legal human minimum raise accepted |
| Practice save/reload | Saved data preserved; table restored paused |
| Chinese 375px layouts | Sampled tutorial, practice and solver document widths remained 375px |
| Reduced motion | Sampled manual teaching states remained accessible; automatic animation play was disabled under reduced motion |
| Tutorial independent answers | Correct first responses recorded independently; two-case pass shown in the lesson |
| PKR 201/301/401 examples | Next-step and final-state controls changed the displayed state correctly |
| River navigation/input validation | Check branch moved to IP; duplicate board cards produced a clear error |
| River export | Downloaded a `riverlab.web-solve.v2` snapshot with normalized BB values |
| Session backend | 6/6 decisions completed, no coverage issues, compatible checkpoint restored after stop/resume |
| Cached session review | With API requests blocked after reload: saved results offline, 169 classes / 1,326 preflop combos available |

Browser-runner selector/time-out mistakes were corrected or excluded; they were not counted as application defects. This review does not establish comprehensive accessibility compliance, numerical independence of the solver, curriculum mastery, or tournament playing strength.

## Suggested implementation sequence

1. Repair assessment attempt recovery and provide additional fresh cases; preserve evidence provenance.
2. Preserve river snapshots when changing automatic computation; stop default hidden computation.
3. Align current course progress everywhere.
4. Build a post-hand teaching loop and improve practice sizing controls.
5. Establish opponent-quality evidence and simplify the beginner path with real learner testing.

Artifacts are under [output/playwright/fresh-user-2026-11-11](../../output/playwright/fresh-user-2026-11-11/). Their traces contain fictional or isolated test data only.

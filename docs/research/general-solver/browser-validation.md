# Production browser validation — shared general solver

Date: 2026-11-13. Independent browser QA against the final production `dist` announced after `npm run check` (63 files, 429 tests, TypeScript and Vite). This report covers engineering behavior and sampled interface checks; it does not establish solver accuracy, exploitability or playing strength.

## Execution and isolation

- Runner: `output/general-solver/browser-qa/run.mjs`; authoritative receipt: `output/general-solver/browser-qa/result.json`.
- Final complete run: **14/14 checks passed**, 21,600 ms total, below the declared 120-second journey ceiling. A fresh headless Chrome user-data directory was created underneath the QA output folder. No owner browser profile, owner saves, backend jobs, Git operations or visible applications were used.
- Vite preview served the existing production build on an ephemeral loopback port. Real bundled Web Workers executed; the Worker wrapper observed messages and termination without mocking or changing calculations.
- All API and external requests were aborted. Five observed requests were read-only `GET /api/health`; no network mutation occurred. Expected connection-refused console messages from those blocked probes were excluded from unexpected console errors. There were zero page errors or other console errors. Audio, narration and popup creation were blocked.
- Profile and screenshots remain under `output/general-solver/browser-qa/`. All browser contexts and the preview server were closed after the run.

Production worker identity and SHA-256:

| Artifact | SHA-256 |
| --- | --- |
| `dist/index.html` | `B75CCD7B16D1AFCC802D1D78A9F6439266019E74D6674E3120F3505B6E41921F` |
| `dist/assets/general-worker-BnlW60Ra.js` | `4ACCC58D20992B2E5079CC4987D89801A64C13520DFE085F991BAB051F5A2AD0` |
| `dist/assets/policy-worker-5vauzIUj.js` | `45AFFCE22D1FDF7ABAABA1E536E8DA3B40F61A42DE55FD013F916AD58B493CE6` |

## Observed results

| Journey | Evidence |
| --- | --- |
| Heads-up preflop, default ranges, one second | Real engine `general-profile-hybrid-cfr-v2`; actor seat 1, pot 75, remaining 1975 / 1950. Rendered heading matched worker accounting. |
| Weighted explicit ranges | Seat 1 `AsKd:0.5 AhKc:1`, seat 2 `QsQd:1 QhQc:0.5`; two actor rows returned. `AsKd` and `KdAs` each displayed the identical single unordered-combo row. |
| Flop / turn / river, default ranges, one second each | Real worker result on every street, positive completed updates; actor seat 2, pot 100, remaining 1950 / 1950. Board changes cleared the previous weighted support/filter. |
| Facing a flop bet | Public prefix `call check r:100`; actor seat 1, pot 200, remaining 1950 / 1850. Rendered accounting matched. |
| Nine-player river ICM, button seat 9, one second | Nine range fields; actor seat 1, pot 450, all remaining stacks 1950; generated legal calls/checks displayed. 1,648 completed updates, 824/1,081 root combos covered. |
| Worker error | Duplicate board cards produced a visible alert, removed the prior result and terminated the failed worker. |
| Cancel | Started a 30-second job and cancelled immediately; owned worker terminated and no result was emitted. |
| Leave solver workspace | Started another 30-second job, entered Practice; owned worker terminated. Reentering the solver displayed no stale result. |
| Real practice AI | Verified default selector 5 seconds; chose human seat 4 (zero-based value 3), started, folded, waited for exactly one real AI policy record, and paused immediately. Recorded engine `general-profile-hybrid-cfr-v2`, revision `shared-general-profile-v2`, submitted and recorded budget 5,000 ms. The completed worker terminated. Action speed remained a separate selector. |
| English and Simplified Chinese, 1366 and 375 px | Both solver and paused practice document widths matched their viewports; no document horizontal overflow. All solver inputs had labels. Street control received focus with a visible solid outline. Eight screenshots captured; Chinese mobile solver and practice plus English desktop practice were visually inspected. |

The sampled practice record reported 9,103 updates, 60,000 information sets, `resource-limit`, 3,847 ms elapsed, a trained-average selected row, and 98.77% observed untrained continuation rate. A five-second budget is a ceiling; this run ended earlier at its information-set limit. Root support coverage alone does not establish well-trained continuations or strategic quality. The nine-player run reported 99.89% untrained continuation rate. These diagnostics remain material limitations despite successful worker execution.

## Evidence limits and retained failures

The production journey is sampled: it does not enumerate every player count, dealer button, seat to act, legal action history, range grammar, historical save version or complete practice hand. It does not replace the separate solver/property/storage tests. The browser inspected the actor-query message keys and confirmed no top-level deal/holes payload; code/unit review must establish the full hidden-information boundary.

Two earlier harness attempts are retained: `harness-selector-failure.json` and `harness-seat-and-layout-failure.json`. The first used exact implicit select labels although descendant option text participates in the label. The second used ambiguous Playwright `selectOption('3')` (it matched visible label 3 before value 3), and an unscoped Street locator that also matched the All-street region. Only QA selectors were corrected, using `{value:'3'}` and scoped labels. The later full run independently passed every journey in a fresh profile. No production source was changed by this reviewer.

Minor localization observation: the worker's validation error `Duplicate or invalid cards.` is passed directly into the UI. Chinese normal-path labels were checked; Chinese validation-message translation was not exercised in this run and raw worker errors remain a potential English-language fallback. This was sent to the implementation owner rather than patched by the independent reviewer.

## Final localized-copy follow-up

The implementation owner corrected the error presentation and phase/traversal labels, then rebuilt production assets. A separate isolated headless replay at 2026-11-13 10:33 UTC passed **7/7 affected checks in 5,003 ms**. The original 14/14 run, screenshots and retained harness failures remain unchanged. Follow-up runner: `output/general-solver/browser-qa/run-i18n.mjs`; receipt: `output/general-solver/browser-qa/result-i18n.json`; screenshots: `i18n-*.png` in the same output directory.

- Executed another real one-second general worker solve: 15,309 updates, 1,326 actor rows, seat 1/pot 75, remaining 1975 / 1950. Completed worker terminated.
- English progress displayed `Time limit reached · Outcome sampling`; Chinese displayed `达到时间上限 · 结果采样`. Neither displayed the raw wire identifiers. Both result states had document widths equal to 1366 and 375 px viewports, including the rendered result table.
- Submitted duplicate flop board `As As Kd` independently in both languages. Both real workers emitted the same unchanged error and terminated. Chinese displayed `公共牌或底牌格式有误，或同一张牌重复出现。请使用 As、Kd 等格式，并核对街次对应的公共牌数量。`; English retained `Duplicate or invalid cards.`. No stale result remained. Chinese mobile error screenshot was visually inspected. Error-state widths matched their viewports.
- Zero page/unexpected console errors. The sole blocked network probe was read-only `GET /api/health`. Fresh profile, browser context and preview server were closed after this follow-up.

The prior localization observation is resolved for the exercised duplicate-card error and progress states. Other categorical validation branches were not individually replayed. Practice was not replayed because this follow-up changed only the position-workspace presentation; both bundled worker hashes remained byte-identical to the complete run. New `GeneralSolverWorkspace-BTh-pcrn.js` SHA-256: `644BB7DB57D5B514D3F02395EB24CC6119043BF6BF552E391B164C48F1130483`.

The first localized-copy replay also passed 7/7 (`result-i18n-initial.json`). The final replay only normalized screenshot scroll/focus before capture and repeated the affected checks; original full-run artifacts were not changed.

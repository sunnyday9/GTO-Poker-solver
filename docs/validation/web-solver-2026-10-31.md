# Web solver integration — 2026-10-31

This records the initial small-range integration. The later [full-range milestone](full-range-solver-2026-10-31.md) replaces its 256-joint-hand browser limit and enumerating worker engine.

The website computes real, bounded heads-up river chip-EV strategies using the reference engine in a module worker. The comprehensive multiway MTT, payout, and bounty objectives remain open.

## Automated checks

`npm run check` passed: 49 tests across six files, followed by TypeScript checking and a production Vite build. Four tests use the already-downloaded historical import corpus; the remaining 45 are self-contained.

Seven new tests cover:

- Condition parsing, compact boards, per-combo weights, units, and invalid inputs.
- Browser adapter frequencies and action EVs compared with the CLI adapter at the same exact CFR iteration.
- Response-node conditioning, normalized combo probabilities, terminal nodes, and illegal paths.
- Untrained uniform fallback withheld from the displayed matrix and browser range limits enforced.
- Independently specified Bayesian action evidence: a value-only shove makes the bluff-catcher's call EV −150 and fold EV −50 in the polarized 100-chip-pot game; an impossible shove path has no rows.
- Correct averaging of each combo's mixed-strategy EV, including frequency/EV covariance.
- Replay copying restricted to the start of a heads-up river, preserving the board and pot and leaving the opponent range blank.

These extend the existing numerical benchmark/rules tests. Adapter agreement establishes that the web and CLI use the same numerical results; it is not a separate algorithmic correctness oracle. Independent mathematical/evaluator evidence remains documented in `solver-core-2026-10-31.md`.

## Browser checks

Used Playwright CLI against the production preview at `http://127.0.0.1:4173/`, in an isolated automation browser profile. Local QA scripts and downloaded snapshots are retained under ignored `output/playwright/`.

Checked the following flows in the rendered application:

- Default automatic solve populates 169 cells, with computed frequencies only for supplied, trained combos.
- Changing pot from 100 to 160 immediately removes old frequencies/export and generates the legal 80-chip half-pot bet.
- A repeated board card displays an error and clears the previous result.
- Rapid board/pot/stack edits produce the latest conditions, including an OOP 60-chip all-in size.
- Manual mode waits for an explicit compute action. Stop cancels computation, including a debounced pending job.
- Navigating through check/shove and response actions changes the acting player; fold ends the hand and clears all strategy colors.
- Weighted `KK:0.5` versus `AA` expands to 18 compatible hand pairs on the example board, with three exact KK combos available for selection. A 25% bet edit changes the displayed legal size.
- Overlapping range entries produce an engine validation error and leave no stale matrix/export.
- Switching between solver and session review preserves conditions and the existing result. Arrow keys move matrix selection.
- Fictional demo import continues to open session review. Unsupported roots explain their limitation; a valid river copies board/pot/stacks and visible hero cards, leaves opponent ranges blank, and computes after the user supplies a range.

No browser page errors occurred in the main condition/navigation/layout run.

The main rendered-layout run checked widths 1920, 1512, 768, and 375 CSS pixels. None had horizontal document overflow. Matrix cell widths were approximately 74.30, 44.15, 35.84, and 24.61 pixels, respectively. A first 375px check found undersized cells; the final CSS expands the matrix within the page margins and the repeated check passed. Desktop and mobile screenshots were visually inspected.

## Exported result reproduction

Downloaded four results through the web export button, then recreated fresh sessions from their specifications and iteration counts. Exploitability, combo probabilities, frequencies, and action EVs matched to within 1e-9. The default root also matched the CLI root-strategy adapter.

| Snapshot | Conditions | Iterations | Exploitability, chips |
| --- | --- | ---: | ---: |
| Default root | 100 pot, 100/100 stacks, original board | 2,530 | 0.4677239763 |
| After check | Same game, IP response | 2,530 | 0.4677239763 |
| Pot edit | 160 pot, 100/100 stacks | 1,740 | 0.7136048075 |
| Rapid edits | 180 pot, 60/100 stacks, river 4h | 545 | 0.8564783036 |

Each met its configured 0.5%-of-starting-pot target in this run. Progress publication is time-based, so repeated browser runs can stop at different iteration counts. These results certify only the declared finite games and do not establish full-NLH or tournament equilibrium quality.

## Practical limits

The browser supports two players on a five-card river, integer chips, 256 compatible joint deals, up to three configured pot fractions, and a 1–3 aggressive-action cap. It has time, traversal, information-set, and iteration budgets. Unsupported or oversized inputs produce diagnostics. Earlier streets, multiway web solving, ICM training, and bounty-aware strategy remain unimplemented. Current site/account-export compatibility is unchanged by this integration.

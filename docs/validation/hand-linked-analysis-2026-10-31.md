# Hand-linked automatic analysis — 2026-10-31

## Cause and behavior change

The standalone river solver computed real strategies, but session review still rendered the earlier `StrategyMatrix` display without a numerical result. There was also no hand-level job queue, range configuration, result cache or recorded-path lookup. Consequently, importing demos never populated their review matrices.

Session review now uses the same computed strategy renderer as the standalone workspace. A hand's configured river root queues automatically, computes in a background worker, queries the exact recorded action paths and saves those decision results in IndexedDB. The hand library shows queued, computing, solved, partial, needs-ranges and unsupported states. The review opens configured hands at the hero's first river decision and provides previous/next analysed-decision controls.

Two eligible authored demos declare `ALL` versus `ALL` study ranges. They are not inferred ranges. Real imports start with both range inputs blank; explicit valid configuration starts analysis automatically. Known hero and showdown cards do not become starting ranges. Recorded board, pot, stacks and positions stay fixed to the source hand.

| Demo | Coverage |
| --- | --- |
| TMDEMO001 | Heads-up river; root, 600-chip bet, 1,800-chip raise and terminal call paths |
| TMDEMO005 | Heads-up river; root, first check and terminal second check |
| TMDEMO002 | All-in runout with no remaining river betting decision |
| TMDEMO003 | Hand ends preflop; earlier-street solving is not implemented |
| TMDEMO004 | Hand ends on the turn; earlier-street solving is not implemented |

These are chip-EV river subgames. They do not solve the entire imported hand, ICM, bounty utility or an unrestricted betting game. Larger recorded trees can exhaust the time/iteration budget and remain explicitly partial.

## Regression loop

Executed the same Playwright CLI reproduction before and after the change:

```powershell
npx --yes --package @playwright/cli playwright-cli -s=riverlab run-code --filename=output/playwright/hand-solution-repro.js
```

The script imports/selects TMDEMO001, advances to the river and requires computed cells in `.replay-panel`. Before the fix it timed out with no computed frequencies. After the fix it returned `computedCells: 169`. The reproduction script and additional browser QA scripts remain in ignored `output/playwright/`.

## Automated checks

`npm run check` passed 64 tests in eight files, TypeScript checking and a production Vite build. Sixty tests are self-contained; four use the optional pinned historical import corpus.

New hand-analysis tests verify authored-demo eligibility, specific unsupported reasons, exact recorded betting fractions/paths, fixed recorded root conditions, serialized and deduplicated jobs, completed-node attachment, stale-reply rejection, condition invalidation, cancellation, cached restoration without retraining, out-of-tree coverage diagnostics, and persistence-failure retry.

Storage tests build a version-one database with a hand, source and note, then verify its version-two upgrade preserves all three and adds analyses. Tests also verify analysis export, deletion cascade and refusal of stale writes after hand deletion. Library export now has schema 2 and includes analyses; archive import/restore remains unimplemented.

## Browser checks

Playwright CLI exercised the built local preview in an isolated automation profile:

- Both eligible demos automatically produced attached matrices, using declared study ranges. The hero's actual combo was selected at the hero response; no river frequencies appeared at preflop or terminal states.
- Replay moved through West's 600-chip bet, Hero's raise to 1,800 and West's terminal call. Stored node counts were four for TMDEMO001 and three for TMDEMO005. No wager was rounded to an unrelated configured action.
- The other three demos displayed the specific limitations above.
- Reloading restored saved results with unchanged saved timestamps and no new hand analysis.
- A separate authored fixture with a new ID was uploaded through the real file input as a non-demo hand. Both starting ranges were initially empty. Explicitly configuring `QQ` versus `ALL` automatically computed and saved its four recorded nodes; the configuration and result restored after reload.
- Editing the uploaded hand's ranges immediately cleared its previous matrix. Overlapping entries produced an engine error and did not restore stale frequencies. Correcting the ranges triggered a new solve.
- Rendered review widths 1512, 768 and 375 had no horizontal document overflow. Matrix cells measured approximately 43.0, 35.84 and 24.61 CSS pixels. Desktop and mobile screenshots were inspected. No browser page errors occurred in either main review/upload run.
- Final shared-renderer regression checks also passed for standalone condition edits and response navigation. Previous/next analysed-decision controls selected the correct cached hand nodes. A downloaded strategy included hand ID TMDEMO001, root cursor 23, declared demo range origin and exact path `r:600`. The final review layout retained at least 24.7px cells at 375px width, with no browser errors.

In the recorded demo run, TMDEMO001 hit the 30-second time budget at 1,740 iterations and 12.035 chips exploitability (0.617% of the 1,950-chip starting pot), above its 0.5% target. Its matrix was available and explicitly labeled partial. The uploaded `QQ`-versus-`ALL` fixture hit its 3,000-iteration budget and was also labeled partial. These are workflow/coverage checks, not claims of full-hand convergence or current GGPoker account-export support.

## Persistence and matching limits

The cache binds exact hand content, parser version, root cursor and solver request to the current engine/schema identifiers. Changed roots/conditions do not reuse old results. Stored data contains evaluated recorded nodes, not the trainer's regret state. Alternative branches can be explored in the separate solver workspace. Invalid or out-of-tree recorded actions produce explicit coverage errors even if a root solve met its accuracy target. Saved results remain local to the browser profile and origin.

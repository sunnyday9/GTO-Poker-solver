# Full-session analysis and bilingual UI validation

Date: 2026-10-31. Local Windows / Node.js 24. No deployment, cloud solve or private account export was involved.

## Automated checks

`npm run check` passed 74 tests in 10 files, including the five optional corpus tests, followed by TypeScript checking and a production Vite build. Without the downloaded historical corpus there are 69 self-contained tests.

New coverage includes:

- All recorded decisions in the five fictional demos compile from legal public prefixes across all four streets.
- Changing recorded future board cards and actual hero cards leaves the earlier decision input unchanged.
- Outcome-sampling training on Kuhn poker approaches its independently measured game value and lowers exact exploitability (60,000 iterations per player; exploitability below 0.04).
- A complete preflop sweep covers all 169 classes and 1,326 combos; every evaluated action has finite EV and actual sample counts. Posterior range propagation responds to the observed action.
- Nine-player postflop sampling checks finite multiway EVs, explicit partial root coverage and future-policy fallback.
- Missing root coverage stops range propagation rather than treating unknown action frequencies as zero; a partial result cannot silently supply invented downstream ranges.
- Full actual blind posts take precedence over inconsistent level headers; short all-in posts preserve the nominal blind and minimum raise.
- All recorded decisions in all 62 optional historical hands compile. Four level-header/post mismatches found during this check were handled using full recorded posts. This corpus was not fully trained.
- Server-rendered matrix regression checks verify 169 dynamic cells, action frequencies, exact combo choices, EV values and conditional session content. Chinese presentation preserves card notation and solver payloads.

## Local backend integration

`npx tsx scripts/check-session-backend.ts` passed against the production local server on port 4173 after restart. Integration settings were deliberately small: one sweep, two evaluation rollouts per action, two seconds of training per decision, aggression cap one. These are workflow checks, not strategic-quality evidence.

| Fictional hand | Decisions computed | Recorded decision streets |
| --- | ---: | --- |
| TMDEMO001 | 14 / 14 | Preflop, flop, turn, river |
| TMDEMO002 | 9 / 9 | Preflop; subsequent all-in runout has no decision |
| TMDEMO003 | 6 / 6 | Preflop; hand ends before the flop |
| TMDEMO004 | 6 / 6 | Preflop, flop, turn |
| TMDEMO005 | 8 / 8 | Preflop, flop, turn, river |

All 43 decisions and 53,555 exported combo rows were audited for normalized frequencies, normalized conditional row weights, finite action EVs, actor/cursor agreement, and public board-prefix length. Every fold action loses exactly the chips invested by that player since the hand began. Identical submissions reuse job identities and saved results. Existing completed decisions survived a server restart and were reused by the integration check.

The integration check also verified rejection of foreign origins, invalid compute settings and non-JSON submissions; cancellation and retry; and purging two profiles of a disposable fictional hand, including rejection of stale child-process writes after deletion. Restarting a partially trained decision does not restore its regret accumulators; that recovery path reuses completed nodes and retrains the interrupted node by design.

A live Study-profile job for TMDEMO002 was also interrupted by restarting the server after three of its nine decision results had been saved. The same job restored those completed decisions and progressed to seven of nine afterward. Other completed Study jobs remained available. This checks partial-job recovery beyond merely reopening completed caches.

## Browser checks

The production frontend and local API were exercised together on port 4174, then the existing in-app port-4173 preview was switched to the new server and reloaded. The existing five-hand browser library restored, and its default Study-profile jobs queued automatically. The live page showed completed decisions accumulating while the browser remained usable.

The browser workflow checked all five demos and every street containing a recorded betting decision. All such matrices had 169 computed classes at the checked demo nodes. Streets without decisions were disabled. Actor/street navigation, action-distribution details and cached result reuse after reload passed.

English → Simplified Chinese → English switching passed. Chinese locale persisted after reload and updated the document language. Original player names and card notation stayed unchanged. Screenshots were reviewed at 1512, 768 and 375 pixel viewports; there was no horizontal page overflow. Measured matrix-cell widths were approximately 43, 35.8 and 24.6 pixels respectively. No browser runtime errors were observed.

Regression checks passed for the separate full-range river workspace: all 169 classes, check-response navigation, immediate invalidation after pot edits, rejection of duplicate board cards without stale frequencies, advanced attached river configuration, and switching back to full-session analysis. Chinese help was also exercised.

Ignored local artifacts are under `output/playwright/`: `session-review-qa.js`, `river-regression-qa.js`, `session-zh-1512.png`, `session-zh-768.png`, `session-zh-375.png`, `session-en-desktop.png` and `session-zh-help.png`. They document local tests; they are not published assets or poker strategy benchmarks.

## Limits on the conclusion

The import → background jobs → per-decision matrix workflow now covers all recorded streets. This does **not** establish accurate full-game GTO, calibrated poker-strategy confidence, tournament prize equity or bounty strategy. Low budgets can produce nearly uniform root policies and high continuation-fallback rates. Evaluation sampling errors do not measure equilibrium error. Only the finite heads-up river specialization has the existing measured best-response diagnostic. See [the method and assumptions](../research/multistreet-method.md). The comprehensive MTT solver objective remains open.

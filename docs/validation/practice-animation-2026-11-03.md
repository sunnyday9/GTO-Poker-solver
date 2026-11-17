# Practice action animation · 2026-11-03

The practice table now stages each action before showing the next actor and any newly available board cards. Bets, raises, calls and all-ins move a labelled stack of chips from the acting seat toward the pot. Raises distinguish the street total from the additional chips paid. Folded cards move away; checks use a small tap cue and explicitly add no chips. Each seat retains its latest action badge. Forced blind/ante contributions are labelled, and community cards have a short reveal animation.

Normal pacing holds each event for1.5 seconds; Slow uses2.4 seconds and Fast650ms. Continue now skips the current presentation. Pause freezes the presentation clock, CSS motion and following AI computation; navigation returns paused. Reduced-motion mode removes movement while retaining labels, explanations and readable pacing. Layout measurements target the actual seat/pot rectangles on desktop and mobile. No sound or new external service is involved.

The controller commits and saves a legal action once; presentation uses its public pre-action cursor until the cue finishes. Reload restores the committed state paused without applying the action again. A small public-only presenter derives paid chips and raise-to totals from legal replay; it contains no cards or policy input. Betting rules, policy quality/claims, study identities and persistence schemas are unchanged. Replacing a session also clears any previous review-card reveal even when both old and new hands are numbered1.

## Verification

`npm run check` passed: **284 tests /39 files plus production build**. Three new independently derived cases distinguish75 additional chips from a100-chip raise total after a25-chip SB, a50-chip BB call, the final preflop check versus a postflop bet, and a capped30-chip all-in call. Hidden-card changes leave the public presentation facts unchanged.

| Browser evidence | Checks | Scope |
| --- | ---: | --- |
| [Action sequence](../../output/playwright/practice-animation.txt) |35|Controlled worker replies: all six action kinds across four streets; keyboard raise, chip labels, pause beyond original duration, manual continuation, delayed board disclosure, full hand |
| [Access and recovery](../../output/playwright/practice-animation-access.txt) |19|Nine seats, Chinese/English,375/320px reflow, hidden cards, navigation pause, reduced-motion labels without movement, reload without duplicate action, actual native CFR smoke and speed control |
| [Existing practice UI regression](../../output/playwright/practice-animation-regression.txt) |20|Deterministic check/call fixture with fast-forwarded presentations; four streets, next hand/button, reveal/review, reload, languages, keyboard/reduced-motion/mobile |
| [Production build](../../output/playwright/practice-animation-production.txt) |6|Compiled CSS keyframes and native worker, pause, single acting seat, prior-session reveal reset |
| **Total** |**80**|Automated UI evidence; controlled replies do not validate strategy strength |

All final suites reported zero page errors. Production preview ran at4174; normal development remains5173. The initial CLI click used a stale reference prefix, was rejected without mutation, then reran from a fresh snapshot. No incomplete run is counted.

Visually inspected [paused desktop action](../../output/playwright/practice-action-paused.png) and [nine-seat Chinese mobile action](../../output/playwright/practice-action-zh-mobile.png). The existing large academy-bundle build advisory remains. No human comprehension study, screen-reader certification or GTO quality measurement is claimed. Native/external strategy benchmarking and long-running tuning remain paused.

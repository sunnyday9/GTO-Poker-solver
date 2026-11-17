# Final-table practice · implementation and verification · 2026-11-03

## Delivery and claim boundary

A distinct Practice / 决赛桌练习 area now supports six or nine starting players, one human, editable seat/stacks/blinds/per-player antes and descending regular payouts. Human actions are untimed. The table supports legal arbitrary integer wagers, check/call/fold/all-in, every street, showdowns, side pots, uncalled returns, ties, eliminations, moving occupied button and heads-up conventions. Further hands continue until human bust or a champion. Fixed blinds and the complete seated field are explicit; bounty formats are excluded.

This delivers the playable software milestone, **not the exact-GTO strategy requirement**. Opponents sample genuine average distributions from the existing outcome-CFR trainer. The adapter fixes the acting combo, restarts compatible opponent/folded-card ranges uniformly each decision, uses coarse future-card features and restricted bet sizes, and has substantial untrained continuation coverage. Conditional opponent training against the fixed acting hand is not a coherent full-table equilibrium. Chip EV and one-hand exact small-field ICM are separate objectives. No multiplayer exploitability, Nash gap, full-game accuracy, playing-strength or human-learning result was measured. See the [policy audit](../research/practice-policy-audit-2026-11-03.md) and [open quality ticket](../../.scratch/final-table-practice/issues/06-validated-gto-opponents.md).

The real nine-player ICM browser sample recorded nine AI decisions, all32 passes, max reported policy elapsed542ms; continuation fallback rates were1,1,0.9643,0.9167,1,1,0.8333,1,0. These are small operational observations, **not** timing guarantees or strength evidence. In particular, 100% untrained continuation in several decisions is material. Details expose budget, engine, episodes, root updates, elapsed time and fallback, without grading human decisions from realized winners.

## Isolation and recovery

`src/practice/session.ts` owns legal replay and tournament progression. `actorQuery` explicitly copies only actor cards, visible board, public betting prefix/configuration, payouts, objective and independently generated policy seed. Actual other holes, future runout, Deal and deal RNG never enter worker queries. Independent belief simulations use the existing compatible-deal sampler. A deterministic test changes every hidden opponent card/future card while preserving actor information and obtains identical queries and action mixes.

Policy work starts only during an active dealt AI turn. Workers are terminated on pause, navigation, reset, completion, failure and cleanup. Replies require the current session/hand/action-count/actor identity and an active running view; stale completions cannot advance another state. A6-second watchdog stops unavailable computation with an explicit retry, never a heuristic substitute.

The new localStorage key is `riverlab-final-table-v1`. Resume validates/replays legal events and recomputes stacks/finishes, ignoring supplied cached totals. Metadata restored from storage is marked supplied evidence. Unsupported/corrupt bytes remain downloadable; routine loading does not overwrite them. Reload and leaving the area pause play. Reset offers an explicit replacement setup and safe cancellation. Exports include completed hands only, with decision-time boards separately retained. Completed-hand and decision selectors support review; no human solver grade is invented. Browser storage owns the full deal for resume and is not intended to protect cards from the local user inspecting developer tools.

Tutorial/academy content and their persistence contracts, personal hand imports, study identities and solver/review workflows were retained. App navigation adds the separate area and keeps the last study workspace. PokerCard gained only an optional concealed-card accessibility label. A small existing HoldemState ledger correction separates an early-win uncalled bet from the awarded pot while preserving all final stacks/utilities. Its independently derived failing fixture was110 combined, corrected to10 awarded +100 returned. Full existing tests passed.

## Verification

Final `npm run check`: **281 tests /38 files passed; production build passed**. This includes all268 existing tests and13 new practice tests. New fixtures cover both sizes and all streets, conservation, capped forced posts and actorless settlement, folded money, contribution tiers/refunds, odd chips, short-raise reopening, invalid wager/stale reply rejection, safe restore/metadata, active-deal export exclusion, simultaneous-bust prizes, deterministic6→2→1 progression and actor-only policy invariance. Tests do not establish strategy strength.

| Browser suite | Assertions | Evidence type and coverage |
| --- | ---: | --- |
| [Six-seat flow](../../output/playwright/practice-flow.txt) |20|Actual CFR workers, human action, completed hand/human bust, captured DTOs, card concealment, export, reload and workspace returns |
| [Nine-seat UI](../../output/playwright/practice-ui.txt) |20|Explicit check/call worker fixture: all four streets, keyboard raise, showdown/reveal, next hand/button, cancellation, paused reload, EN/zh,320/375px and landscape, reduced motion and keyboard focus |
| [Real nine-seat ICM/recovery](../../output/playwright/practice-recovery.txt) |14|Actual CFR9 AI decisions, complete hand, conserved chips, next hand, actual worker cancellation, injected failure then native-worker retry, reset cancellation, unchanged other localStorage/IndexedDB counts and zero backend mutations |
| [Production frontend](../../output/playwright/practice-production.txt) |8|Built4174 preview, compiled worker and completed hand, corrupt-byte preservation/recovery, Chinese mobile, zero page errors |
| [Forced-post session endings](../../output/playwright/practice-edge.txt) |10|Explicit deterministic controller fixtures: six-player human bust and nine-player human champion, zero-action terminal hands and no further dealing |
| **Total** |**72**|Scripted software observations; deterministic UI fixtures are not policy or human evidence |

The browser profiles were isolated CLI profiles; no existing owner's records were used or cleared. Final successful suites report no observed page errors. The first flow attempt asserted before lazy mounting, and the first keyboard check used programmatic focus without keyboard modality; both checks were corrected and rerun. The first visual audit found low-contrast outer text, corrected before final screenshots. No incomplete attempt is counted. Separate earlier records remain historical baseline evidence.

Screenshots visually inspected: [six-seat desktop](../../output/playwright/practice-six-desktop.png), [nine-seat Chinese desktop](../../output/playwright/practice-nine-zh-desktop.png), [nine-seat Chinese mobile](../../output/playwright/practice-nine-zh-mobile.png), [production Chinese mobile](../../output/playwright/practice-production-zh-mobile.png) and [terminal champion fixture](../../output/playwright/practice-champion.png). The last production mobile screenshot includes the final compact header navigation, SB/BB markers and concealed-card labels. Reflow checks and keyboard observations are sampled functional evidence, not screen-reader/WCAG certification.

The Vite build retains the existing academy chunk advisory (about747kB minified); practice itself is lazy-loaded (~26kB JS,28kB policy worker). Slow-device performance, full campaigns across every configuration, statistical strategy quality and genuine human observations remain unmeasured.

## Project state

[Plan](../../.scratch/final-table-practice/plan.md) and tickets01–05 have implementation complete; triage labels remain the configured five-state vocabulary with a separate Implementation field. Ticket06 remains partial/unmet. Current checkout is not a Git repository; no repository was initialized and no push/commit was performed. Development remains at127.0.0.1:5173; isolated production preview uses4174. No native Nexus automation, external benchmarking, expensive tuning, paid solver or long-running research was started. Tutorial owner pilot20 remains pending genuine observations as before.

# Beginner tutorial functional validation

Date: 2026-11-01, Asia/Shanghai.

The user chose complete beginners, including poker rules. The first milestone is implemented as **Interactive tutorial** / **互动教程** beside the existing review and river workspaces. See [scope and acceptance](../../.scratch/interactive-tutorial/spec.md).

## Implemented behavior

Five bilingual lessons cover best-five rules and rankings, betting/position/BB, river call pricing, ranges/combos, and mixed-frequency notation with model limits. Each has a checkpoint, explanations, retry and practice. Pot odds, blockers and illustrative frequencies have adjustable controls. Lessons are freely navigable; the sequential Next button requires the current checkpoint to be passed. Completing the path offers session review explicitly, without loading demo histories.

Progress schema 1 / course version 1 lives at `riverlab-tutorial-progress-v1`, separate from IndexedDB, library archives, language choice and local solver jobs. Stored lesson IDs are validated and deduplicated. Unavailable/corrupt/incompatible storage leaves learning usable with a visible message. Reset has inline confirmation and only removes that key. There is no cross-tab progress synchronization; progress is not included in library backups.

## Evidence

- `npm test -- tests/tutorial.test.tsx tests/i18n-ui.test.tsx tests/bb-units.test.tsx tests/storage.test.ts tests/archive.test.ts`: **34 tests passed across 5 files**. Tutorial coverage includes call-price assumptions, combo removal, authored best-five example checked with the existing evaluator (no training), malformed/incompatible/disabled storage, isolated reset, both-language renders and completion restoration.
- `npm run build`: **passed**, TypeScript and production Vite assets. Vite reports a non-fatal main-chunk size warning at approximately 510 kB minified / 167 kB gzip.
- [Reproducible browser check](../../scripts/check-tutorial-ui.mjs), Playwright CLI, isolated browser profile, static dev frontend on `127.0.0.1:5173`: **35 assertions passed**, no page runtime errors and no backend mutation requests during the flow.
- Browser flow: unanswered gating; wrong/correct feedback; retry without duplicate completion; heading focus; all five checkpoint completions; calculator EV update; suited/offsuit blocker removal; keyboard 0/100% frequency endpoints; Chinese switching; lesson/completion/language after reload; reset cancel/confirm; preserved language setting; return to session review.
- Layout checks: every English lesson at 375 × 812; Chinese completion/last lesson at 375 × 812; landscape at 812 × 375; reduced-motion emulation; desktop at 1440 × 1000. Desktop and Chinese mobile screenshots were visually inspected for layout and legibility.
- Ignored local artifacts: `output/playwright/tutorial-check-result.txt`, `tutorial-desktop-en.png`, `tutorial-mobile-zh.png`.

The browser script expects a fresh isolated English tutorial profile. Run against the static development server using the two Playwright CLI commands at the top of the script. It resets progress within that isolated profile after exercising the full path. Do not run it against a personal browser profile containing tutorial progress you want to retain.

## Preservation and limits

Solver implementation, session-review storage, saved-study/archive schemas, server/job lifecycle, original histories and player notes were not edited. Browser checks used a separate origin/profile with no imported histories. They do not establish that a particular existing personal library was restored or migrated. Existing storage/archive checks passed; no migration was introduced. The original `4173` browser origin and `.local/session-jobs/` were not used for tutorial browser checks.

Strategy benchmarking, native desktop strategy validation and strategy tuning remain paused. No new strategy-accuracy, exploitability or equilibrium-quality evidence is claimed. Teaching frequencies are authored, call pricing is conditional arithmetic, and combo counts are enumeration. This milestone has one checkpoint per lesson and does not yet include guided full-hand play, advanced side-pot exercises, or saved-study-driven training.

## Content references

The introductory rules and street structure were checked against [PokerStars' Hold'em rules](https://www.pokerstars.com/poker/games/texas-holdem/). Ranking order and definitions were checked against [PokerStars' traditional hand rankings](https://www.pokerstars.com/poker/games/rules/hand-rankings/). The call-price denominator was checked against [PokerStars Learn's pot-odds explanation](https://www.pokerstars.com/poker/learn/lesson/pot-odds/). Lesson prose, questions and scenarios are authored for this application; these references do not certify its solver or tournament model.

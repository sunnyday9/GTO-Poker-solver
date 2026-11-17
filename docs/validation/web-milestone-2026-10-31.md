# Web import and replay milestone

Checked locally on Windows, 2026-10-31 (Asia/Shanghai). This report concerns the import/replay web milestone, not completion of the comprehensive MTT solver.

## Automated evidence

`npm run check` passed: TypeScript type checking, 23 Vitest tests with the optional historical corpus present, and the Vite production build.

The tests cover:

- Five authored fictional hands: full-street six-max play, nine-max multiway all-in/side pots, a preflop fold-out with an uncalled refund, short-handed play, and a split pot.
- Chip conservation through every authored replay step; no future board or prematurely revealed opponent cards.
- Raise-to versus increment accounting, antes, uncalled returns, side-pot contribution layers, and heads-up positional labels.
- Malformed, incomplete, duplicate-card, unsupported-action, over-stack, and inconsistent-summary records.
- UTF-8 BOM/CRLF handling, UTF-16 decoding, ZIP import, decompression limits, and preservation of unsupported-file diagnostics.
- IndexedDB persistence, deduplication, conflicting-ID preservation, notes, source-text export data, and deletion.
- Four public historical GGPoker fixture files totaling 62 hands, all parsed and chip-reconciled.

The optional corpus comes from the source-owned regression data in [fpdb-3](https://github.com/jejellyroll-fr/fpdb-3/tree/d0305cda39b2edcf8de591189d68eceafd8eefd0/regression-test-files/tour/GGPoker/Flop), pinned at commit `d0305cda39b2edcf8de591189d68eceafd8eefd0`. The app does not bundle those histories or that project's parser. `scripts/fetch-regression-fixtures.py` verifies checksums before enabling this additional coverage. The self-contained suite has 19 tests when the corpus is absent.

The strategy-matrix addition includes four tests covering the 169-class partition of all 1,326 private-card combos, board-blocked counts through the river, exact-card class mapping, and valid probability mass versus unavailable results. The optional six illustrative action mixes are invented display samples, not trained strategies.

## Browser evidence

Playwright CLI drove local Chrome against the web application. Observed checks include:

- Demo import, street navigation, river/result replay, and recorded hero stack reconciliation.
- Note and bookmark survival across reload, repeated-import deduplication, table-capacity filtering, source-text display, and switching from a longer hand to a shorter hand.
- A real browser file-chooser upload of the historical public bounty fixture through the app's import worker; the hand was imported and replayed.
- Responsive layouts at 375, 768, and 1440 CSS pixels with no document-level horizontal overflow.
- Import guide dismissal with Escape.
- No warning/error-level browser console entries in the observed development run.
- The production build was served separately on port 4173. Its import worker, fictional demo replay, step controls, and desktop/mobile layouts passed browser checks. A ZIP upload correctly skipped five duplicate records.

Local screenshots and browser-check snippets are under ignored `output/playwright/`. They contain fictional demo records and the public historical test data, not a user's account exports.

The matrix-specific production browser check additionally verified all 169 cells, initial hero selection, arrow/Ctrl+Home navigation, illustrative frequency display, missing-data handling, board blockers, and resetting selection/example mode. Widths 375, 768, 1512, and 1920 were checked for overflow and at least 24-pixel-wide cells (within subpixel rounding). The initial 375-pixel check found a target-width issue, which was fixed before the passing rerun. The illustrative screenshot is `output/playwright/strategy-matrix-example.png`.

## Evidence limits

- No current GGPoker account/client exports were supplied or tested; historical format coverage is not current-client certification.
- Replay uses recorded awards and is not an independent poker-room settlement oracle or a complete legal-betting validator.
- No GTO training, equilibrium quality, ICM values, PKO/mystery-bounty valuation, or profitable-play claim is established.
- No authenticated poker client, live table capture, native solver, synchronized backend, or remote deployment has been tested or implemented.

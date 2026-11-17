# Tutorial visual readability

The user requested pictures because the original tutorial felt too text-dense. This update changes presentation without changing exercise IDs, answers, course version, saved progress, solver behavior or study storage.

## Result

- A locally served ImageGen illustration introduces the course, with fixed dimensions and no essential in-image text. [Asset and full generation prompt](../../public/tutorial/README.md).
- Every lesson starts with two short key points. Existing detailed prose is preserved under **Read the full explanation** / **阅读完整讲解**, closed initially.
- The first lesson shows actual private/board cards and a toggle identifying the five cards in AAA77. Unused cards are dimmed and explicitly named.
- Betting has a clickable preflop/flop/turn/river illustration, revealing 0/3/4/5 board cards respectively.
- Pot odds includes a labeled chip equation that updates with the pot/bet sliders. The chip stacks are symbolic; BB labels give the actual amounts.
- Ranges show four illustrated suited AK pairs; the existing blocker counter remains interactive.
- Frequencies use a proportional ring and text labels that update with the existing slider. Frequencies remain explicitly authored teaching examples, not win rates or certified strategies.
- All teaching labels and controls use English/Simplified Chinese. The decorative header image needs no translation.

## Verification

- `npm test -- tests/tutorial.test.tsx tests/i18n-ui.test.tsx tests/bb-units.test.tsx`: 19 tests passed across 3 files.
- `npm run build`: TypeScript and Vite build passed. Existing non-fatal main bundle warning remains (approximately 519 kB minified).
- [Browser script](../../scripts/check-tutorial-ui.mjs): 45 assertions passed in an isolated profile, no runtime errors and no backend mutation requests. Added checks cover image decoding, collapsed/expanded full prose, exactly five highlighted cards, correct street reveals, chip equation updates and translated disclosure controls. Original answer/retry/progress/reload/reset and keyboard checks also passed.
- Every English lesson fits 375px without horizontal document overflow; Chinese completion/frequency lesson fits 375px; landscape 812px fits. Desktop and Chinese mobile screenshots were visually inspected.
- Evidence: `output/playwright/tutorial-visual-check-result.txt`, `tutorial-desktop-en.png`, `tutorial-mobile-zh.png`.

No strategy benchmarking or native strategy validation was resumed. The decorative illustration is generated artwork, while teaching cards/chips/charts are deterministic HTML/CSS so their content remains exact and accessible.

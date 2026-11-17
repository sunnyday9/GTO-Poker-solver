# Poker platform integration feasibility

Checked: 2026-10-30, Asia/Shanghai.

Scope: GGPoker, PokerStars, and 888poker as candidate sources for a personal NLH MTT study tool. These are documentation findings, not account-level or client-level validation. No accounts were created, no clients were installed, and no hands were played. This is a shortlist, not an exhaustive market survey.

## Findings

| Platform | Published client/browser evidence | Own-hand import route | Strategic advice during play |
| --- | --- | --- | --- |
| GGPoker | Official download page lists Windows, Mac, Android, and iOS clients. It does not establish a browser table suitable for a Chrome content script. [Download page](https://ggpoker.com/download/) | Official PokerCraft article describes exporting hands for solver study, with a 90-day availability window. [PokerCraft](https://legal.ggpoker.com/blog/pokercraft-analyze-your-ggpoker-statistics/) | SEP section 2 prohibits external real-time assistance, including charts. [Network policy](https://legal.ggpoker.com/network/security-ecology-policy/) |
| PokerStars | Official mobile page advertises mobile browser play as well as an app; that alone does not verify Windows Chrome table compatibility or extensions. [Mobile platforms](https://www.pokerstars.com/mobile/) | Desktop settings can save hand-history files; text histories can also be requested. Mobile cannot save histories locally. [Hand-history help](https://www.pokerstars.com/help/articles/save-hand-histories/) | Live action advice is prohibited. Advanced GTO/ICM tools are additionally prohibited whenever its client software is open, including between hands. [Third-party tools policy](https://www.pokerstars.com/poker/room/prohibited/) |
| 888poker | Conflicting official pages: the dedicated webapp page says browser play is unavailable; the desktop marketing page still advertises Instant Play. Treat browser integration as unverified. [Webapp notice](https://www.888poker.com/mobile-poker/webapp/), [desktop page](https://www.888poker.com/desktop/) | Official features page documents saving played hands to local text files through Hand History settings. Current regional client behavior still needs testing. [Features](https://www.888poker.com/poker-software/features/) | The UK agreement's poker appendix prohibits advice based on other players' current actions. This is UK-specific evidence, not a finding about every regional agreement. [UK agreement, Appendix 1](https://www.888.com/security-and-privacy/user-agreement-uk/) |

## Engineering implications

Chrome content scripts run in web pages and access page DOM. Therefore, ordinary content-script integration cannot inspect a separate native poker client's table. A Chrome interface can still accept exported histories; a native companion could implement explicit local-file import. This is an engineering inference from [Chrome's content-script documentation](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), not a tested poker integration.

Recommended first data path: GGPoker PokerCraft export -> explicit user import -> normalized hand record -> replay -> session review. PokerStars is a second candidate for desktop file import. This recommendation concerns supported data acquisition, not a claim of live-advice permission or solver accuracy.

The reviewed policies conflict with the initially requested live GTO overlay. After these findings, the user accepted GGPoker history import, replay, and post-session review, then selected a regular web application instead of a Chrome extension. A separate practice environment remains optional future work.

## Remaining verification

- Identify the actual account region and client version before selecting a platform adapter.
- Obtain user-owned tournament export samples and verify their grammar, encoding, timestamps, button/seat positions, antes, action amounts, showdown visibility, and result reconciliation.
- Check whether exports include payouts, total remaining field, off-table stacks, current bounties, and mystery-bounty inventory. Availability of these MTT inputs is unverified; absent values cannot be silently inferred.
- Resolve 888poker's contradictory browser pages through the actual regional product before implementing a browser adapter.
- No authenticated page inspection, file-export test, DOM/canvas assessment, or browser-extension compatibility test has been performed.

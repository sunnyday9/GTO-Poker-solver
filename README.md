# GTO Poker Solver — Riverlab local beta

**Version:** `0.1.0-local-beta.1`  
**Scope:** single-user local application; not a hosted or public service.

Riverlab imports completed no-limit Texas Hold'em tournament histories for replay and study. It provides a strategy matrix, bounded background analysis, saved-study review, bilingual controls, learning activities, and a separate final-table practice game. Data stays in the current browser profile and the local server's job directory.

Download the source package and checksum/manifest assets from the [local beta prerelease](https://github.com/sunnyday9/GTO-Poker-solver/releases/tag/v0.1.0-local-beta.1). Extract the ZIP into an empty folder, then use the commands below. This release requires Node.js and npm; it is a source package, not a desktop installer. The repository and source package include the existing [MIT license](LICENSE).

The [GitHub release guide](docs/release/github-beta-2026-11-17.md) explains checksums, verification evidence and the genuine pilot still awaiting observations. English and Simplified Chinese are available in the application.

## Start and stop

Use Node.js 24.x and npm 10 or newer. From a fresh project folder, run:

```powershell
npm ci --include=dev
npm run build
npm run start
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). The server binds to loopback and serves both the built app and local analysis API. Keep the terminal open while using the app. Press **Ctrl+C** in that terminal to stop the server cleanly. `npm run dev` and `npm run preview` serve the frontend without the full-session solver backend.

The server writes full-session job data under `.local/session-jobs/` in this project folder by default. To keep that data in a stable location when installing releases into separate folders, set `RIVERLAB_JOB_DIR` before starting the server:

```powershell
$env:RIVERLAB_JOB_DIR = 'F:\RiverlabData\session-jobs'
npm run start
```

Choose a directory you control, use the same directory on later starts, and run only one server against it at a time. `RIVERLAB_PORT` changes the server port; use the matching URL in the browser.

## Storage, backup, and updates

Browser library data is stored in IndexedDB for the exact browser origin. For example, `127.0.0.1:4173` and `localhost:4173` are separate origins, as are different ports and browser profiles. Open the same URL and profile to return to the same library. The server's job directory is separate from browser storage.

Use **Backup and restore** in the app to export the hand library, source text, notes, study settings, and saved results to a ZIP. Restore previews a merge before applying it. Imported unfinished studies stay paused; the portable backup does not contain active trainer checkpoints. Keep original hand-history exports as well as app backups. Learning records and practice sessions use separate storage; do not assume the library ZIP contains them.

For an update, create a backup in the open app first, then stop the running server. Unpack the new version into a new folder, run the install and build commands above, then start that version on the same port and browser origin. Keep the previous folder until the new version starts and the library is available. If using the default job directory, each versioned folder has a separate `.local/session-jobs/`; set a stable `RIVERLAB_JOB_DIR` to preserve server-side job state across folders. Compatible jobs recover on server startup; stopped jobs remain paused until resumed. Incompatible or damaged training checkpoints can trigger a visible recovery warning while separately saved results remain available.

To roll back, stop the new server and start the previous folder again, using the same browser profile, host, and port. Do not run two versions against the same job directory at once. See the [local beta operator guide](docs/release/local-beta-2026-11-17.md) for recovery details.

## Solver scope and evidence limits

Session review and the all-street workspace support two to nine seated players, with chip-EV analysis and experimental one-hand ICM or bounty objectives. Many earlier-street and multi-player calculations use sampled abstractions. Outputs describe the supplied study and compute budget; they do not certify full-game equilibrium or the quality of a real player's decisions.

Final-table practice currently records `general-range-dcfr-v9` with policy revision `shared-general-profile-v9`. It recalculates after actions, permits legal re-raises, and uses a five-second default AI budget. Practice remains experimental: all 64 ordinary-practice support cells are ungraded, and the opponents are not validated full-game GTO opponents. Restricted solver comparisons and engineering checks do not change that boundary. See the [current TexasSolver-informed outcome](docs/research/texas-repair/outcome.md) and [v9 page-review repairs](docs/validation/page-review-fixes-2026-11-17.md).

Human learning efficacy has not been measured. The owner-run pilot materials are in [docs/release/pilot-2026-11-17](docs/release/pilot-2026-11-17/); do not treat supplied or imported learning records as participant observations.

Supported imports are English GGPoker PokerCraft NLH tournament text and ZIP files within documented size limits. Current client/account exports have not been validated. Cash games, Omaha, short deck, multiple runouts, and tournament-summary files are unsupported. See [solver and import details](docs/solver.md).

## Development checks

```powershell
npm run check
```

This runs the maintained automated suite and production build. Passing these checks establishes software behavior covered by those checks; it is not a strategy-strength, public-hosting, or human-usability certification. Release-specific evidence and remaining gates are recorded in the [local beta operator guide](docs/release/local-beta-2026-11-17.md).

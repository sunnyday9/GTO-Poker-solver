# Local beta operator guide

**Release candidate:** `0.1.0-local-beta.1`  
**Date:** 2026-11-17  
**Operating model:** one user on one computer, with the server bound to loopback.

This is a controlled local beta candidate. The application has no account service or hosted multi-user isolation. Do not expose the local server to a network or treat the candidate as approval for public hosting. Solver coverage is not an accuracy certificate; human learning efficacy also remains unmeasured. See the build-specific acceptance and security reports in `docs/validation/` before deciding whether the candidate meets your local-use needs.

The prepared source archive is under `output/local-beta-readiness-2026-11-17/package-final-v1/`, beside its exact manifest and checksum receipt. Keep those files with `output/local-beta-readiness-2026-11-17/final-release-receipt.json`, which binds the archive, clean installation and local tag `local-beta/0.1.0-local-beta.1`. Require a passing final receipt before using a copied candidate. Output evidence is retained separately and intentionally omitted from the source ZIP. The [release record](../validation/local-beta-readiness-2026-11-17.md) explains the verification and remaining human gate.

## Install and run

Use Node.js 24.x and npm 10 or newer. The start command runs `tsx` from `devDependencies`, so install development dependencies even if you only plan to run the application:

```powershell
npm ci --include=dev
npm run build
npm run start
```

Open `http://127.0.0.1:4173/`. Keep the terminal open. Press **Ctrl+C** in the same terminal to stop the server cleanly. The service listens on `127.0.0.1` only. `npm run dev` and `npm run preview` serve frontend development or preview pages; they do not provide the full-session job backend.

The default job store is `.local/session-jobs/` under the project directory. To carry backend jobs between separately unpacked release folders, set a stable directory before each start:

```powershell
$env:RIVERLAB_JOB_DIR = 'F:\RiverlabData\session-jobs'
npm run start
```

Choose the path deliberately and keep one server process at a time on a given job directory. If you set `RIVERLAB_PORT`, open the corresponding port in the browser. The browser origin includes its scheme, host, and port.

The browser's river and practice workers run in the open app page. Closing the tab ends those browser workers. Full-session jobs run in the separate server process and continue while that server remains up. A page that is already loaded can review cached studies with the backend stopped; the application is not an installable offline app, and a refresh or new page load needs the local server.

## Recreate the source bundle

From the repository root, use a new output directory each time; the packager refuses to overwrite one:

```powershell
python scripts/local-beta-release.py package --out output/local-beta-readiness-2026-11-17/package-vN
python scripts/local-beta-release.py verify --package output/local-beta-readiness-2026-11-17/package-vN
```

The allowlist and file-size limits are defined in the script. The archive contains source, tests, selected operational documentation, and its exact file hashes. It omits `node_modules/`, `dist/`, `output/`, `.local/`, `.scratch/`, and private or generated caches. The manifest reports separate runtime, test, documentation, and complete source digests; it preserves raw file bytes because the frozen v9 scope evidence checks byte-level hashes. The pilot `candidate-binding.json` is included in the archive and file inventory but omitted from those digest inputs so it can bind back to the digest without a cycle. The archive SHA-256 is recorded in the external manifest and receipt.

For a candidate check, copy the ZIP to a fresh temporary directory, verify it, extract it, run `npm ci --include=dev`, then `npm test`, `npm run build`, and a real loopback server smoke using fictional demo data. Record the Node/npm versions, the exact archive and manifest hashes, command exit codes, and any omitted historical artifact-dependent tests. Do not publish the private package to npm or attach runtime data, backups, or output artifacts to it.

## Where data lives

The hand library, original source text, notes, and browser-side saved study snapshots live in IndexedDB for the exact browser origin and browser profile. These are different origins and therefore separate libraries:

- `http://127.0.0.1:4173/`
- `http://localhost:4173/`
- `http://127.0.0.1:<another-port>/`

Use the same URL and browser profile to reopen the same library. The backend job store is separate and can be shared by different local origins if they use the same `RIVERLAB_JOB_DIR`. Do not copy or edit job files while the server is running.

The app also has separate learning-record and practice-session storage. Export the academy workbook with its own workbook export/restore flow. Practice saves remain in localStorage for the same browser profile and origin; there is no portable backup/restore for an unfinished practice session. **Export completed hands** produces review material and does not back up or restore an in-progress practice save. The hand-library ZIP is not a full browser-profile backup. Keep original hand-history files outside the browser as well.

## Back up and restore

Before an update, use **Backup and restore** in the app to download a library ZIP. It includes the library's source text, hands, notes/bookmarks, per-hand study settings, and computed study snapshots. The restore flow validates the archive and previews its merge before applying it. Existing notes and setups are protected unless replacement is explicitly selected.

Legacy JSON library backups remain readable. Imported completed studies can be reviewed from the restored browser snapshot. Unfinished imported studies stay paused until explicitly resumed; a library backup does not carry the server's active trainer checkpoint. Preserve the original history exports and any separate learning/practice exports.

## Update and rollback

Keep releases in separate versioned folders. This makes rollback straightforward and retains each folder's default `.local/session-jobs/` directory.

1. While the app is open, download a library backup and export the academy workbook separately if needed. Practice saves are origin/profile-local; completed-hand export is review material, not a session backup.
2. Stop the current server with **Ctrl+C**. If using a stable `RIVERLAB_JOB_DIR`, copy that directory while the server is stopped; the library ZIP excludes server-side jobs and checkpoints. With the default per-folder path, keep the previous release folder as the recovery copy.
3. Unpack the new candidate into a new, empty folder. Keep the previous version in place.
4. In the new folder, run `npm ci --include=dev`, `npm run build`, and `npm run start`.
5. Open the same browser profile at the same host and port. Confirm the existing library appears before removing any older folder.

If using a stable `RIVERLAB_JOB_DIR`, the old and new application share backend state. Never run both versions against that directory at once. Versioned jobs and checkpoints are checked for compatibility; an incompatible checkpoint may restart its affected decision with a visible warning. If using the default job directory, the new folder starts with a separate job store and the old folder's store remains available for rollback.

To roll back, stop the new server, then run `npm run start` from the previous folder with the same browser origin. The browser library remains tied to the browser profile and origin; restarting the previous release returns its server-side job directory when the default per-folder path was used. Keep the backup until the restored library and studies have been reviewed.

## Recovery behavior

On server restart, queued work is recovered and compatible training checkpoints can resume. Explicitly stopped or cancelled work remains paused until you select Resume. Completed decision snapshots are stored separately from trainer checkpoints. A backup restore recovers portable results, not an in-progress trainer. Check the app's job history and recovery warnings after a restart or version change; do not assume a missing or incompatible checkpoint has recovered silently.

If the application fails to start after an update, stop that process, return to the prior versioned folder, and use the same browser origin. Keep both folders and the backup while investigating. Avoid deleting `.local/session-jobs/` or browser data as an initial recovery step.

## Evidence and remaining limits

The release record in `docs/validation/` identifies the exact build, machine-run workflows, security findings, and unresolved gates. The [page-review report](../validation/page-review-fixes-2026-11-17.md) describes the recent interface repairs; its mock API regressions are not live-backend acceptance evidence. The [pilot bundle](pilot-2026-11-17/owner-guide.md) is for an owner-run study with real participants. No participant observations or learning gains may be inferred from the prepared worksheets.

The active all-street/practice engine is `general-range-dcfr-v9` with practice revision `shared-general-profile-v9`. Most full-session estimates use bounded sampled abstractions; experimental one-hand ICM and bounty objectives depend on supplied inputs. All 64 ordinary-practice support cells remain ungraded. No result establishes unrestricted GTO strength, public-hosting readiness, or human learning efficacy.

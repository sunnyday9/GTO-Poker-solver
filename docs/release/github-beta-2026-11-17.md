# GitHub local beta prerelease

Version: `0.1.0-local-beta.1`. Public tag: `v0.1.0-local-beta.1`.

This publishes the accepted local beta as a source package for one user on one computer. The server binds to loopback. Public source distribution does not add hosted accounts, network deployment, tenant isolation or a strategy-strength guarantee. Practice remains experimental/ungraded, with accepted engine `general-range-dcfr-v9`, revision `shared-general-profile-v9`, legal re-raises and the five-second default.

## Download and install

Download the assets from the [prerelease page](https://github.com/sunnyday9/GTO-Poker-solver/releases/tag/v0.1.0-local-beta.1):

- `riverlab-0.1.0-local-beta.1-source.zip` — source, tests, selected operational documentation, authored fixtures and MIT license.
- `manifest.json` and `receipt.json` — exact archive inventory and SHA-256 values.
- `verification.json` — portable machine-verification summary, publication commit identity and explicit scope limits.
- `SHA256SUMS.txt` — checksums for the published assets.

The public archive is rebuilt from the publication snapshot with the existing license and portable documentation. All 192 runtime source files, configuration/lockfiles and image bytes match the accepted local candidate. The manifest's broader runtime inventory also includes two asset-provenance Markdown files; removing their workstation paths changes that inventory digest without changing application behavior. The exact difference is recorded in `verification.json`. The original local candidate and its receipts remain historical evidence and are not overwritten by publication.

Compare the downloaded ZIP's `Get-FileHash -Algorithm SHA256` result with `SHA256SUMS.txt`. Keep the ZIP, manifest and receipt together. After extraction, the packaged verifier can check the archive and every member hash:

```powershell
python scripts/local-beta-release.py verify --package 'C:\RiverlabDownloads\local-beta'
```

Here the package argument is the folder containing the downloaded ZIP, manifest and receipt, not the extracted project. Use Node.js 24.x and npm 10 or newer; the exact release checks use Node.js 24.14.1. From the extracted project:

```powershell
npm ci --include=dev
npm run build
npm run start
```

Open `http://127.0.0.1:4173/` and keep the terminal running. Stop with Ctrl+C. Development dependencies are required because start uses `tsx`. Keep the same browser profile, host and port to reopen browser-origin data. The [operator guide](local-beta-2026-11-17.md) covers separate browser/job storage, library backups, checkpoints, updates and rollback.

## Evidence and boundaries

The local preparation passed 487 workspace tests / 79 files, TypeScript/build, six original-symptom browser regressions and 24 bilingual responsive checks. A separate actual-server journey passed nine workflow checks using fictional fixtures, real child solvers, restart/checkpoint recovery, separate chip-EV/ICM identities, saved review, backup/restore and cached review with the server stopped. The final public archive receives its own clean install/tests/build/live HTTP-child smoke; exact accepted results and hosted CI identity are in `verification.json` on the release.

Source-only clean installs intentionally exclude optional public-history and output-only historical captures: 481 tests pass and two optional-fixture tests are skipped across 79 test files. Authored maintained functionality tests remain included. Windows CI runs the maintained suite/build and verifies all 24 frozen v9 source hashes. No accuracy-optimization campaign is part of CI or this release.

The focused local security assessment has partial coverage. A Low backup ZIP expansion-bound finding was fixed; fragmented UTF-8 transport identity was separately repaired. A nonblocking structural ZIP limitation remains: a complete supported local member containing schema-valid JSON can be accepted without a central-directory/EOCD check. Actual expansion and semantic reconstruction limits still apply. This is not a hosted-service security certification.

Historical validation reports retain their original dates, outcomes and scope, with workstation path references made portable in this publication copy. Their ignored `output/` artifacts are historical local evidence, not files promised in this download. The release's portable verification summary is the current distribution receipt; it does not depend on another person's workstation paths.

## Genuine owner-run pilot

[Bilingual pilot materials](pilot-2026-11-17/owner-guide.md) are prepared. Actual participants remain **0/5**, with at least two English and two Simplified Chinese beginners intended. Record the public tag and exact archive checksum with each genuine observation. No recruitment, fabricated participants, learning-gain claim or unrestricted GTO claim accompanies this release.

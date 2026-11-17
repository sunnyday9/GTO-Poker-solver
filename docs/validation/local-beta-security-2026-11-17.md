# Local beta security review - 2026-11-17

## Result

The Codex Security Standard scan completed with one Low CWE-409 finding in the pre-fix scan snapshot: a forged ZIP size can bypass the backup reader's 128 MiB expanded-size guard and make the UI process more data than the metadata advertises. The mapped working-source fix is in place and the focused archive suite passes 11/11.

Canonical generated scan report:
`C:\Users\Zixuan Zhou\.codex\state\plugins\codex-security\scans\local-beta-security-source-v1\unversioned_20261117T053315Z_pjlyopen\report.md`

This workspace note summarizes the finding and source mapping. The canonical report in the Codex Security scan directory is authoritative.

## Finding: ZIP metadata can understate actual expansion

In the scanned snapshot, `readArchive` totals ZIP-declared `originalSize` metadata before `fflate.unzip` and checks the returned entry size only after inflation. A forged ZIP advertised a valid 95-byte schema-4 JSON prefix but expanded to 134,217,729 bytes (128 MiB + 1) from a 131,198-byte input. Locked `fflate` 0.8.3 returned the 95-byte prefix; JSON parsing accepted it. The measured run took 678 ms. This establishes a local availability issue if a user explicitly selects a crafted backup; it does not demonstrate remote selection, exfiltration, or persistent library corruption. Severity: Low.

The fix in `src/library/archive.ts` streams ZIP input in 16,384-byte compressed chunks, counts actual emitted bytes before buffering, rejects at the hard 128 MiB limit, and checks declared-size equality when present. Its internal test seam can only lower the production cap. The focused regression and surrounding archive tests are in `tests/archive.test.ts`.

## Reviewed surfaces

| Surface | Outcome | Notes |
| --- | --- | --- |
| Hand-history text and ZIP import | No issue found | 20 MiB input, 10 MiB per file, 40 MiB total expanded bytes, 2,000 entries, 16,384-byte feeds and actual-output bounds. |
| Portable backup ZIP parsing and restore | Reported; fixed in working source | One Low CWE-409 finding in the immutable snapshot; focused regression and backend ZIP restore journey passed. |
| Loopback HTTP origin and mutations | No security issue found | Loopback bind, Host/Origin checks, and JSON content-type gate. A separate fragmented-UTF-8 body reliability issue was fixed by root. |
| IndexedDB library storage and restore | No issue found | Semantic reconstruction and transactional restore. |
| Local job/checkpoint paths and bounds | No issue found | Hash-derived IDs, size checks, magic/checksum, stored identity and supported schema/engine checks. |

## Validation

- Forged-size pre-fix reproduction: 131,198 compressed bytes; 95 bytes declared; 134,217,729 bytes expanded; 95 returned and parsed as schema 4.
- `npm exec -- vitest run tests/archive.test.ts`: 1 file passed, 11 tests passed.
- Parent backend-v7: 9/9 checks passed, including ZIP backup/restore and checkpoint restart.
- Parent package-v7: clean install, maintained tests, production build and hidden server smoke passed. It remains interim; final distribution packaging, pilot binding and reviewed Git tag are parent-owned steps.

## Scope and limitations

The scan target was a byte-preserving source-only copy of 1,207 files / 12,466,287 bytes, snapshot digest `codex-security-snapshot/v1:sha256:76d5680d456c5ccaad027a69d59fb6d68ad237863538dc8a90cd60f41a45a122`. Review covered 16 focused application paths plus the archive test and lockfile; 1,207 is inventory size, not the number of reviewed files. Coverage is partial. Broad solver strategy/accuracy, unrelated UI, docs/examples/scripts, and hosted or multi-user security were excluded.

The initial whole-workspace launch timed out without an ID. The non-Git inventory may enumerate ignored files, so its exact traversal is unknown. No owner content was intentionally opened as a fixture, but no claim is made that the timed-out launcher never traversed ignored bytes. Recovery used an isolated source-only copy and fictional validation inputs. No owner profile, cache or player data was used.

The desktop scan reference was reported missing during the original preflight and was present and read during recovery. Daybreak advisory access was not granted; no account control or protected-output route was bypassed. The existing Standard scan completed through the authorized Codex Security tools. No independent audit worker was available during that scan because all four task slots were occupied.

## Final integration disposition

The later independent Luna/max integration review found no P1/P2 blocker in the mapped archive and HTTP fixes or release packaging. Root's final combined check passed 487 tests / 79 files, TypeScript and production build; six browser regressions and 24 bilingual responsive checks also passed. Evidence: `output/local-beta-readiness-2026-11-17/integration-review-v1/review.md`, `final-check-v2/` and `final-browser-v1/`.

One nonblocking structural ZIP limitation is deferred: the streaming reader may accept a complete local member payload with schema-valid JSON without requiring a central directory/EOCD. Actual emitted-byte bounds, supported-member checks and semantic reconstruction still apply. This is not a demonstrated expansion bypass, data-loss or remote attack path. The final package, clean-install and local tag identity are reconciled by the external receipt described in [the release record](local-beta-readiness-2026-11-17.md). No new Daybreak advisory/protected-output request was made for final preparation.

# Preserve UTF-8 source identity over the local HTTP API

Date: 2026-11-17 (Asia/Shanghai).

The parent reproduced a local release reliability defect: the JSON reader converted each incoming Buffer to text independently. HTTP chunk boundaries can divide a UTF-8 character, so the preserved hand text could change while the request remained valid JSON. That changes the immutable study identity and prevents the browser from matching its intended request to the server result.

The authored TMDEMO004 fixture was given a fictional Chinese hero name. A real HTTP request deliberately split one character inside the `raw` field across two writes. Before the fix the endpoint returned HTTP 200, but the expected ID `f83d5b33f88bba300265b914e95a965b2966d4b46e3b2482d5589cf362283a07` became `99d6e8c3868fb7f48618530ab1b703a55ad1ff9f9cf192a919ccd67390a5e99b`. The same probe after the fix returned HTTP 200 and the exact expected ID.

`src/server/json-body.ts` now uses one streaming UTF-8 decoder and rejects invalid/incomplete encoding. It counts actual incoming bytes against the existing 20,000,000-byte request limit before decoding. `src/server/main.ts` uses this reader for its JSON endpoints. No solver algorithm, practice budget, schema or strategy-quality label changes.

Three maintained regressions cover every split boundary in a Chinese/emoji JSON body, one-byte chunks, exact/over byte limits, malformed/incomplete UTF-8 and malformed JSON. They passed in the focused run; final combined verification is recorded in [the release report](local-beta-readiness-2026-11-17.md). Reproduce with `npm test -- tests/http-json-body.test.ts`. The final actual-backend acceptance also checks persisted Unicode fixture text against its browser-side source.

Evidence is retained outside the source/package commit under:

- `output/local-beta-readiness-2026-11-17/http-unicode-red-v1/`: authored probe source, response identities and server log.
- `output/local-beta-readiness-2026-11-17/http-unicode-green-v1/`: identical probe against the repaired reader, matching identity and server log.

Both probes used an unused loopback port, a new C: temporary job directory and a hidden server process. Submitted fictional work was cancelled before stopping that server. No owner records were used as fixtures. These are functional transport checks, not strategy-strength evidence.

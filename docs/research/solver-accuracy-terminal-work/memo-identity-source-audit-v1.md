# Memo V3 identity encoding: source audit v1

2026-11-17. Independent read-only source/metadata review; no timing, solver, training or quality run was performed. This note concerns the new `terminal-memo-v3.ts`; prior [V2 source](memo-source-audit-v1.md), [controls](memo-controls-audit-v2.md) and [timing failures/successes](memo-work-measurement-audit-v1.md) remain preserved. Independently verified that all853 live/snapshotted sources bound by the completed V2 work protocol remain unchanged, including V2 memo SHA-256 `92d462537d99a186786cbefbf98b0ba28959ebbe2155257ef897f76d9db2317c`.

## Representation change and key soundness

Compared [`terminal-memo-v3.ts`](../../../scripts/solver-accuracy-terminal-work/terminal-memo-v3.ts) directly with V2. Ownership branding, cloned/frozen request, original chip callback, ICM baseline/formula, copied/frozen finite utility vectors, unknown-callback passthrough, stock-method checks, heads-up passthrough and numeric capacity constants are unchanged. V3 changes config/public key encodings and skips terminal-key preparation when terminal entries/key bytes are zero or even one utility vector cannot fit. The same `evaluate` function still runs on that bypass; an enabled ICM stack memo remains an independent mode. Thus it is not literally identical key/counter work, although the known pure utility calculation is unchanged.

The first eligible frozen configuration object is retained and encoded as `i0`. Typically this is the owned solver config; source does not explicitly require its identity to equal the owner's config. Any other eligible frozen config gets `v` plus complete JSON content. Within this adapter, no second config can acquire `i0`; `i0` and `vJSON` are disjoint. Frozen native config and frozen primitive stacks/bet-size arrays make the identity stable. Foreign value-equal configs can share a canonical value encoding, whereas an equal copy of the first config may miss its identity entry. Such missed reuse is safe. The callback's immutable owner context still independently fixes starting stacks/payouts for general ICM.

For public betting data, an adapter-local `WeakMap<object,number>` assigns strictly increasing IDs through the bounded admission counter. IDs range from1 through at most `terminalEntries` (validated maximum100000), remain exact integers and are never decremented or reused after garbage collection. Consequently two admitted data objects cannot share an ID. [`HoldemState` construction](../../../src/solver/holdem.ts#L83) freezes the data object and all seven arrays (`remaining`, `committed`, `roundBets`, `folded`, `pending`, `lastActedAt`, `history`); the guard checks this premise before using an identity. Their native contents are primitive values.

After ID admission fills, unadmitted data uses `v` plus full data JSON, while admitted data uses `i` plus its ID. These encodings are disjoint. Admission count never shrinks, so an overflow object cannot later switch to an ID when an earlier weak key is collected. Equal-valued unadmitted native snapshots can safely share a canonical entry. Equal-valued distinct admitted snapshots may instead use different IDs and miss; correctness requires no false hit, not maximal reuse.

Both schemes retain the entire physical holes/board serialization, player value and initial pot in the terminal key. The last-world shortcut still checks deal and frozen array references. Neither public identity nor an actor's information-set/observation key substitutes for hidden world identity. The unchanged native state/deal/prototype checks preserve the demonstrated instrumentation passthrough. The deterministic known-callback and immutable-context premises from V2 remain necessary; arbitrary callbacks are still not enrolled by name or descriptor.

This proves the relevant implication for native eligible calls: **an equal retained terminal key selects the same deterministic utility context and inputs**. It does not prove V2/V3 hit counts, admissions or timing are equal. Shorter keys and identity-distinct value-equal snapshots can change effective capacity occupancy and reuse frequency even with unchanged numeric caps.

## Existing controls and accounting

Verified source hashes and exit0 receipts for `memo-v3-controls-v1`, `memo-v3-scope-controls-v1` and `memo-v3-typecheck-v1`. The first report contains all84 records (14 exposed cases×6 capacity/modes,128 episodes); each case retains the same fingerprint across its six runs. Checked every recorded terminal/ICM admission cap, public-ID admission cap, key-payload cap and shared value-cell cap. `helperKeyBytes` is zero in every record: IDs have no retained serialized public-key payload. This does not make the WeakMap or numeric entries free of heap cost.

The scope report contains all64 singleton tuples (players2–9×4streets×chip/ICM), with each per-cell file matching its aggregate row. All execute16 calls without stopping. The56 private-deal cells retain numeric/RNG fingerprints; the8 vector cells check roots/selected diagnostics with null full-vector fingerprints. The corrected inherited tests additionally cover native immutability, changed public data, a genuinely changed winning runout, immutable returned utilities, unknown callback effects and instrumented settlement passthrough. Source diffs show only V3 import/source-hash target changes in these copied checks. They are not a newly exhaustive dedicated test of every foreign-config/ID lifetime case; the disjointness/lifetime reasoning above is a separate source derivation.

| Current source/artifact | SHA-256 |
| --- | --- |
| `terminal-memo-v3.ts` | `e893814b3692417bca421d8c824b5d9ae46e33bc9b1ccd42ba9189ad5b14dd47` |
| `check-memo-v4.ts` | `a7236071a5ac3537b8862f57cf5aaa6100dd7d0833ed1360c4d4506030b73649` |
| `check-memo-scope-v2.ts` | `b7d35613bf69526522b2f87349c36a014897a52a8ced98dd677b00bcc170fd23` |
| `tsconfig-memo-v3.json` | `2544697709b64e35b7db49491e4dd78135f8a3b89671f481a46d0cb35bc2042c` |
| `memo-v3-controls-v1/artifacts/report.json` | `0efcc07097bf9c54a7a02efe3a4e272c5de6bb05bcfc6369124f298c833070b3` |
| `memo-v3-scope-controls-v1/artifacts/report.json` | `d0360d68a44e087b88b75649087d0ce8f2fd3e99442bf9abd07d930562440ecb` |
| `memo-v3-typecheck-v1/receipt.json` | `0ae70fdd9d70865651acc4cadaaf63e27cd49b317c0b1569b4c0cc24d918f722` |

Source files are under `scripts/solver-accuracy-terminal-work`; artifacts under `output/solver-accuracy-terminal-work`. Runtime receipt hashes are `8b4ec7ebfe123f4fe2c55c6f09f0ee9051c57bfa5264ac29db57521d2fda8c91` and `e9116e3d6272a7acca55db5d0d68e6449a38761cc7ec76b7ce750b97f39103e4`, respectively.

## Readiness boundary

No concrete semantic collision or payoff-equivalence blocker was found in the reviewed native owned chip/general-ICM path. Entry/value-cell/string-payload caps are logical, not all-heap or deadline guarantees; ICM keys, constant config/world strings, weak-map overhead and temporary allocations retain separate costs. Source-derived purity is not a multiplayer convergence claim.

The announced56-job baseline/combined-V3 timing protocol (two orders per each of two seeds,14 exposed cases,1024 completed work) remains pending here. Balancing both orders within each seed addresses that specific design limitation; it does not establish runtime independence, a speedup, repair of V2's adaptive regressions or equal-wall-budget strategy quality. No BR/gain/fresh acceptance was added, no candidate is promoted, production remains unchanged and all64 ordinary-practice quality categories remain ungraded.

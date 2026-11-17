# Full-range river solver — 2026-10-31

This update addresses the sparse matrix from the first integration. The browser now uses exact combo-vector CFR on a shared public betting tree. Its default is `ALL` versus `ALL`, covering 1,081 board-compatible combos per player and 1,070,190 compatible ordered joint deals. On the example board, every one of the 169 hand classes has a computed action distribution.

`ALL` is a uniform river study range. It does not infer tournament ranges from prior streets. This milestone remains heads-up river chip EV, with declared bet sizes and a finite aggression cap; earlier-street, multiway, payout and bounty solving remain open.

## Numerical verification

`npm run check` passed 55 tests in seven files, TypeScript checking and a production Vite build. Four tests use the optional historical import corpus; 51 are self-contained.

The six new range-engine tests cover:

1. Weighted, nondegenerate small-game differential comparison: 150 simultaneous CFR iterations against the enumerating reference. Compared root and response-node frequencies, conditional probabilities, continuation EVs, game value, exact best responses and exploitability.
2. Unequal stacks, tied boards, odd starting pots, exact overlap blockers and zero-sum settlement, compared with the reference.
3. Full-range counts and coverage: one iteration reaches all 1,081 combos and 169 classes at both the river root and the check response. Probability sums and zero-sum values are checked.
4. Independent analytic polarized river benchmark: 10,000 iterations approach the 25-chip centered value, 50% bluff betting and 50% bluff-catching, with measured exploitability below 0.3 chips.
5. Board-impossible classes: on `As Ah Ad Ac 2s`, all ace-containing classes are blocked and 144 classes remain. Overlapping ranges and wholly incompatible inputs are rejected.
6. Twelve independently generated weighted games with different boards, unequal stacks, 1–3 aggressive-action caps, and shared-card collisions. Exact uniform-policy values and information-set best responses match the enumerated oracle.

Existing browser-adapter tests now exercise the vector session; the original CFR and enumerated node adapter remain separate correctness references. Exactly indifferent actions may break ties differently under floating-point arithmetic, so general bitwise identity between implementations is not claimed.

## Performance evidence

Command:

```powershell
npm run solver -- river-range --spec examples/solver/river-full-range.json --iterations 3000 --target 0.5 --out output/solver/full-range-validated.json
```

Observed result:

| Measure | Result |
| --- | ---: |
| Compatible combos per player | 1,081 |
| Compatible ordered joint hands | 1,070,190 |
| Allocated information sets | 17,296 |
| Iterations | 1,400 |
| Elapsed, including setup/evaluation | 6.406 seconds |
| OOP centered value | −3.5545815601 chips |
| Exploitability | 0.4658082202 chips |
| Stop reason | Accuracy target reached |

The initial pot is 100 chips. This result met the configured 0.5%-of-pot target in its finite tree. A separate 1,000-iteration run completed in 3.620 seconds with exploitability 0.6004128452 chips. These are individual local measurements, not a controlled performance comparison or a cross-device latency guarantee.

The engine builds public states once and stores per-combo numeric arrays. Sorted showdown sweeps and per-card inclusion-exclusion avoid expanding every private hand pair at each terminal node. It enumerates the compatible pair count once during setup, without allocating one betting tree per pair. Exact suits and exact hand ranks are retained; no strength buckets or private-pair sampling are used.

## Browser verification

Playwright CLI exercised the built preview at `http://127.0.0.1:4173/` in an isolated automation profile:

- Full-range default: every grid cell, including 72o, has a computed distribution. The example reports 169 classes and 1,081 computed combos.
- After a half-pot bet, the IP matrix also covers all 169 classes. Six exact AA combos plus the class average are selectable.
- Editing OOP to `AA` immediately invalidates the full matrix and recomputes just the included class; other cells explicitly say excluded from the input range.
- Invalid input clears all prior frequencies. A four-ace board shows 144 computed classes and identifies blocked ace cells.
- Stopping an active full-range solve terminates computation. Small-range and polarized presets remain available.
- Desktop/tablet/mobile widths 1920, 1512, 768 and 375 have no horizontal document overflow. Cell widths were about 74.30, 44.15, 35.84 and 24.61 CSS pixels.
- No browser page errors occurred. Desktop and mobile screenshots are retained in ignored `output/playwright/`.

One browser run reached 0.490% of the starting pot after 1,341 iterations in about 5.9 seconds. Worker publication is time-based, so stopping iterations and timings differ between runs. Exported root and response snapshots are retained for numerical reproduction.

Both exported snapshots were reproduced with fresh sessions from their saved specifications and iteration counts. All 1,081 combo distributions matched, with zero frequency/exploitability differences; the maximum action-EV difference was 7.11e-15 chips and the maximum conditional-probability difference was 2.17e-19. This checks export/runtime consistency; the independent algorithmic checks are the reference and analytic tests above.

## Limits and artifact compatibility

Numeric buffers are bounded to 8,000,000 Float64 slots (64 MB decimal), with additional object and runtime overhead. Public trees are limited to 4,096 nodes; browser jobs stop at the target, 50,000 iterations or roughly 30 seconds. Reaching a budget does not imply convergence.

The web/`river-range` review snapshot is `riverlab.web-solve.v2`, engine `range-vector-ts-cfr-v1`. It is separate from the older enumerating CLI's resumable regret checkpoints. Historical validation reports describing a 256-joint-hand browser limit record the earlier implementation and are superseded by this milestone.

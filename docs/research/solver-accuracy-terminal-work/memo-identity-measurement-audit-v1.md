# Memo V3 identity timing: measurement audit v1

2026-11-17. Independent read-only source/metadata/arithmetic review. No solver, training, benchmark, tree or replay execution was performed. This new note preserves the [V3 source audit](memo-identity-source-audit-v1.md), [V2 timing results](memo-work-measurement-audit-v1.md) and all failed/superseded versions.

## Complete denominator and retained identity

Protocol SHA-256 `04907f4780f264cbb195e0361e9c1e9dddb637730ba99e9f47cf4c34f32ad7aa` binds868 sources and56 jobs. Independently verified every current/snapshot source hash and input hash, all seven8-job group receipts/reports, all56 child receipts/aggregate reports and112 individual mode files. All56 children and seven outer groups terminated exit0. The analysis records56 planned, terminal and measured jobs, with no pending, missing or discarded outcome.

Every aggregate report agrees with its bound job/case/seed/order/protocol; individual mode files equal their aggregate records. Analysis fields and original-report digests match raw artifacts. Every mode completes1024 episodes in1024 calls. Each baseline/combined pair has equal root rows, continuation counts, traversal, phase and the complete declared numeric/trainer/world/action-RNG/attempt/updater fingerprint. All112 phases are `running`; `target-complete` refers to fixed requested work, not convergence. Capture is outside the elapsed timer and source asserts that observation does not alter this fingerprint.

Verified the full design:14 exposed cases×2 seeds×AB/BA, where A is baseline and B is combined V3. Both orders occur separately for each seed195701 and196798. This improves the prior order/seed balance but retains same-process carryover, inter-mode capture/JSON allocation, JIT/GC and machine-load effects.

## Clocks, caps and ratios

All raw setup/training/elapsed-before-capture/last-commit values are finite and nonnegative. Last commit lies between setup completion and elapsed-before-capture; setup plus training fits within that total. The reviewed [`memo-identity-work.ts`](../../../scripts/solver-accuracy-terminal-work/memo-identity-work.ts) starts before clone/compile/factory construction and stops this total before fingerprint/root/export. Process startup, protocol verification and capture/export are excluded. The external180-second process cap and inner solver limit remain distinct; no hard five-second or end-to-end cold latency is measured.

Independently recomputed all56 combined/baseline total-elapsed ratios and all14 four-value medians exactly. Every analysis case has four qualified jobs. All logical entry, public-ID admission, terminal-key payload and shared value-cell caps hold; helper-key bytes are zero and recorded terminal/ICM capacity misses are zero. Numeric IDs and zero serialized helper payload still consume memory; these counters are not total heap bounds.

| Exposed cases | Median combined/baseline total-time ratios |
| --- | --- |
| Full-action3/4players:0,1,8–13 | 0.668245,0.509921,0.618482,0.646305,0.549830,0.460309,0.592642,0.487542 |
| Adaptive6players:2–7 | 1.088245,1.062748,1.011996,0.966527,1.113349,0.997196 |

Thus the eight full-action medians span0.460309–0.668245; four of six adaptive medians exceed1. More materially, **every adaptive AB ratio is below1 and every adaptive BA ratio exceeds1**, for both seeds in all six cases. The pooled medians do not establish an order-independent benefit or cost. For example, adaptive case2 has AB ratios0.9360/0.9645 and BA ratios1.2120/1.3328. Reporting only its1.0882 median would conceal substantial order dependence.

These descriptive results do not support global replacement. They also cannot establish a controlled percent improvement of V3 over V2: V3 uses two-mode blocks, while the earlier experiment used four-mode blocks and a different treatment order design. Similar fixtures/seeds do not make their process/runtime histories equal. Earlier V2 adaptive regressions remain evidence.

## Additional immutable-context controls

Read [`check-memo-context-v2.ts`](../../../scripts/solver-accuracy-terminal-work/check-memo-context-v2.ts), its source-bound report and exit0 runtime/typecheck receipts. The control covers changed initial pot, first-config identity versus a foreign frozen config, mutable-config passthrough, mutation of the caller request followed by a **new world/cache miss**, separately owned payout tables, and six explicit legacy-rule contexts with32 matching step calls and final sampled fingerprints/root rows. These are direct callback/context and mechanical checks, not poker-quality or response certificates.

The retained V1 context control exit1 came from an invalid hardcoded starting-stack fixture whose total did not match the original direct terminal context. V2 shifts two original stacks by+1/−1, preserving their total. This repairs test conservation; it is not evidence of a cache-mathematics red/green. The unchanged V3 memo source remains `e893814b3692417bca421d8c824b5d9ae46e33bc9b1ccd42ba9189ad5b14dd47`.

## Pins and remaining decision boundary

| Artifact | SHA-256 |
| --- | --- |
| `memo-identity-analysis-command-v1/artifacts/report.json` | `e4f612245c91f3cfc3a3b231040035c38ac7fd5b29383b8219808e2f24bbe236` |
| `memo-identity-analysis-command-v1/receipt.json` | `7f9cf8f93c3ee7ce01b58c6a38839d0f759ea5f7afa7f5121057143df5bad98e` |
| `memo-context-controls-v2/artifacts/report.json` | `d92041728d451679b6e2e7eeb891675f3e70030d1f83215960379e94edbf81f7` |
| `memo-context-controls-v2/receipt.json` | `aa877d3f3b70cf5802d4ffc15ba0968718d2b83c8aeae2baafdb01cbe8fa1cb1` |
| `memo-context-typecheck-v2/receipt.json` | `00f93fff1109981eb4665bc460efd0da2b1f0bdc656d1f35c986d71c1f56044a` |
| `scripts/solver-accuracy-terminal-work/check-memo-context-v2.ts` | `ed081f76e0ffe975306ef9c9fcb5bdf328faf6ce8154719a2cc5720c59a03a61` |

Result paths are under `output/solver-accuracy-terminal-work`. The retained V1 context-failure receipt SHA is `e60d9405e5c0fea0f398eb98e29dc5c275b66a2f97ba5664497b2683c89b10eb`. No concrete raw-identity, cap or ratio-arithmetic defect was found.

The1024-episode timing window may underrepresent later cache warming; neither warming nor additional updates proves improved multiplayer deviations. The next meaningful quality experiment must retain one global candidate through actual five-second construction/training, old failures and genuinely fresh frozen cases including adaptive dispatch, with complete all-player response/resource accounting. Selecting an adaptive bypass from these small exposed outcomes would require an explicit development-selection boundary and would not grade the broad goal.

No BR/gain/fresh quality case was added here. Production remains unchanged, no global candidate is adopted, all64 ordinary-practice quality categories remain ungraded and the broad accuracy objective remains incomplete.

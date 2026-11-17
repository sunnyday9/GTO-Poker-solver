# Exact all-in equity-kernel review — 2026-11-14

Status: no confirmed mathematical or semantic defect found in the inspected optimization. Independent probability, terminal-value, fallback, cache-reuse and resource/abort controls passed. This concerns operator equivalence; it does not validate the resulting strategy at five seconds. No production or historical benchmark source/result was edited by this reviewer.

Reviewed `range-profile.ts` SHA256: `63007e33ed6f4cc00213e801a3787b948ed909ecc4fa18a2da17887393079ae4`. The review result binds general-solver, Hold'em and independent-ranking source hashes as well; no source drift occurred during its execution.

## Mathematical contract

For each compatible exact private-hand pair, the kernel stores player-0 win and tie probabilities after enumerating all remaining public cards. Incompatible pairs have the negative sentinel and contribute no mass. Enumeration uses the same 45/44 per-deal denominators and private-card masks as the original full operator. Sorting the public-board cache key is valid because terminal all-in settlement has no intervening decisions and depends on the final card set.

At use time the code applies the **current** opponent-reach vector and the current node's three outcome payoffs. Player 0's expected value weights its win/tie/loss outcomes; player 1 reverses player-0 win/loss before applying its own payoff column. Consequently the cached object is independent of strategy, reach, contribution history and utility adapter. Only the card probabilities are shared across iterations/nodes. No counterfactual reach, action value or responding decision is cached.

Folded terminals bypass this operator. Sampled preflop traversals already supply a complete five-card runout, so they also bypass the incomplete-board kernel.

## Independent controls

Harness and evidence: `output/texas-repair/review/equity-kernel-review.{ts,json}`, raw stdout/stderr and native exit-zero receipt. Result SHA256: `c95d2cd39dc8ff887a7d0d8e1a6b4f10112863fbd2b241ae78fa61b402251ab9`. The harness completed in approximately 1.26 seconds of JavaScript work.

The independent reference loops over each compatible private pair, removes **both** hands from the deck first, enumerates its remaining unordered boards, and uses the separate 21-five-card-subset `rankSeven`. This differs from the production kernel's public-board-first vector masks and ordered traversal. Integer win/tie counts are divided only after enumeration. Controls included:

- A weighted wet flop with identical-combo and partial-card collisions.
- A weighted paired turn with further blocker cases.
- A four-aces turn where both hands have a king kicker and every compatible river ties.
- Both target players and two materially different opponent-reach vectors, including zero entries, using the same cached kernel.
- A short all-in call facing a larger bet: original stacks `[3,5]`, root pot4, OOP bets2 and IP calls its remaining1. Literal payoff rows are `[-3,+3]`, `[0,0]`, `[+3,-3]`; unmatched bet money must return correctly.
- A separate nonlinear three-player-field ICM payoff adapter with fixed outside stack7 and payouts `[100,60,10]`. The adapter was an original exhaustive finishing-order calculation and its three terminal payoff vectors were checked against literal final stacks. This validates kernel transport of nonlinear outcome utilities; it is not certification of production ICM or multiplayer equilibrium.

**64 terminal rows** were compared against both the independent probabilities and the original operator forced by disabling the optional kernel on the review instance. Cache reuse across changed reaches and reversed board order preserved the same object/storage count. All checks passed:

| Quantity | Maximum absolute discrepancy |
| --- | ---: |
| Kernel probability versus independent pair-first enumeration | 4.3853809472693683e-14 |
| Kernel value versus independent probability/payoff mixture | 1.0746958878371515e-12 |
| Kernel value versus forced original enumerating operator | 1.0742517986273015e-12 |

The larger value discrepancy occurs after probabilities are multiplied by prize-unit payoffs. Report these actual unit-dependent errors rather than describing every EV difference as 1e-14. They remain well below the 1e-10 value tolerance used here. Win/tie accumulation order and reconstructing loss as `1-win-tie` explain small floating-point differences; this optimization is not bitwise identical to the old arithmetic order.

A separate 50-pass legal preflop probe retained zero equity kernels and zero kernel bytes. Its artifacts are `kernel-preflop-probe.{ts,json}` in the same review directory. This confirms the intended bypass on that representative sampled preflop path, not broad preflop strategy quality.

## Resource and abort behavior

Kernel allocations are limited to **4,000,000 Float64 scalars = 32,000,000 bytes** (decimal 32 MB), and they count toward the separate **96 MiB** persistent numeric budget along with policy tables. If an optional new kernel cannot fit, the method returns undefined and retains the original enumerating operator. A new table's budget calculation also includes already allocated kernel scalars.

Boundary controls injected near-limit accounting values without allocating huge buffers: both the kernel cap and aggregate persistent cap triggered fallback, and table allocation rejected a request that would exceed the aggregate budget after including an existing kernel. These establish guard/accounting behavior; they are not an empirical maximum-process-memory stress test. Card-layout caches, object overhead and temporary arrays have their separately documented limits and are not all included in that 96 MiB number.

A deadline was made to expire after partial flop accumulation. The actual periodic clock check threw at check128; the kernel map, committed kernel scalar count and completed passes remained zero. The new kernel is inserted only after its full enumeration returns. Completed earlier card layouts may survive, as already permitted; partially accumulated equity matrices do not. Strategy updates retain the prior post-traversal deadline/transactional checks.

## Performance and validation boundaries

Kernel construction costs approximately private-pair count times public-runout count. The original rank/mass operator can be cheaper for a single very broad-range terminal. In particular, a flop root facing all-in can have few public decisions yet many private pairs: a memory-fitting kernel may still be expensive before the first completed update. Memory admission alone is therefore not a time-performance guarantee; a conservative work forecast/fallback is worth considering. This review flags the complexity risk, not a measured regression on that stratum. Periodic deadline checks also remain a soft-latency mechanism between potentially substantial ranking/pair loops.

The prior first-validation results are now exposed development evidence. Freeze the final optimization/source identity before new postflop boards/seeds and retain the old frozen run unchanged. The independently enumerated preflop references remain regression controls because this kernel is outside their sampled complete-runout path.

# Exact continuation updates expose a remaining library limit

Date: 2026-11-15. Status: **partial**. The broad verification goal remains active. Production stays v6, the default stays five seconds, and all64ordinary-practice categories remain experimental/ungraded. No prototype is adopted.

The exact finite-menu operator passes its update checks, but none of the fixed or response-expanded continuation candidates passes the original-game1%unilateral-gain gate. Removing sampling produces much smaller within-library gains in several cases without removing profitable original-game deviations. This is evidence against treating more accurate optimization of the present small library as a sufficient broad solver repair.

## Verified implementation

The [operator derivation and limits](operator.md) describe the bounded physical-world/public-tree implementation, frozen updates, actor-view policy inputs, own-action conditioning, hidden-history average multiplicity and atomic numeric commits. It avoids enumerating joint private menu choices.

Forty controls compare80frozen updates against the actual explicit private-menu full-CFR tree, including weighted blockers, folded/all-in seats, genuine side pots, chip/ICM, zero policies, stochastic/fixed/pure/witness policies and cutoffs0/1. Maximum errors are2.132e-14for regrets and7.106e-15for raw averages. Seven resource/deadline controls pass, including interruption after evaluation starts. TypeScript checking passes; the failed earlier adapter typecheck remains preserved. These are mechanics checks within declared finite games, not a new settlement oracle or a multiplayer convergence theorem.

TexasSolver remains the pinned heads-up range-traversal reference linked in the derivation. The current public source does not turn these multiplayer/ICM experiments into a two-player zero-sum guarantee. The preceding primary-source investigation and all earlier failed cases remain in scope.

## Frozen fixed-library comparison

`output/solver-accuracy-exact-menu/development-v1/manifest.json`, SHA256 `aa122f4a588877652521152191b9e3a349ce0c107bba6134e48e926f678805a7`, froze24slots before outcomes. Every slot ran in a fresh hidden Node process with2GBheap; all exited0. Constructor and updates share a cold5sor15s deadline. Each family is either four diagnostic policies or the exact six-option library reconstructed from the previous saved response witnesses; identities and witness hashes are checked.

These are already exposed authored river cases, despite legacy `unseen`/`fresh` case names. “Original game” means their complete downstream declared river action game before the artificial policy cutoff, not unrestricted preflop Hold'em.

The table reports the maximum original-game gain, as percent of root pot for chip EV or total payouts for ICM. Every continuation entry fails the1%gate.

| Case | Library | Exact5s | Sampled5s | Exact15s | Sampled15s |
| --- | --- | ---: | ---: | ---: | ---: |
| Six-player weighted chip | Diagnostic4 |16.363744%|18.441215%|16.849542%|16.604903%|
| Six-player weighted chip | Saved6 |8.074099%|11.218277%|7.216049%|10.901647%|
| Three-player open ICM | Diagnostic4 |4.788688%|4.196486%|4.791309%|4.527325%|
| Three-player open ICM | Saved6 |1.211801%|1.546020%|1.141637%|1.204866%|

Maximum restricted-library gains for exact diagnostic ICM are only.003803%at5sand.003234%at15s, while original-game gains remain about4.79%. Exact saved6at15s leaves.515045%maximum within-library gain in the six-player case and.065899%in ICM. The residual cannot be diagnosed by subtracting maxima across different players; `analysis-v1/report.json` records the decomposition separately for each reported worst seat.

Uncut controls remain necessary:

| Case | Matched uncut5s | Production v6 5s | Matched uncut15s | Production v6 15s |
| --- | ---: | ---: | ---: | ---: |
| Six-player chip |.596252% pass|1.432772% fail|1.268177% fail|.537873% pass|
| Three-player ICM |.690042% pass|2.401080% fail|1.037156% fail|1.620354% fail|

These are individual timed runs. More time is not monotonic, sampled results can vary, and previous failed runs are not replaced by a later pass. Exact simultaneous full-profile updates and sampled balanced-player updates also differ in schedule; this experiment tests practical optimization headroom, rather than proving that every difference is caused by sampling variance alone.

Exact setup took roughly.315–.385sfor six-player cases and.072–.092sfor the reported ICM5scases. Typed numeric storage in the six-player diagnostic run was about1.30MB; whole-process memory is recorded separately. The fixed benchmark's `trainingMs` field includes final checkpoint serialization, despite the manifest's intended exclusion. Its actual update deadline still includes constructor plus updates; `diagnostics.elapsedMs` was captured before serialization. No speedup claim uses the mislabeled field. Source/results are preserved without rewriting them.

## Response expansion under a common cold budget

The follow-up protocol `feedback-development-v1/manifest.json`, SHA256 `f3f90de09248baa757a29d401cc556520ee9b5d5c5f460dbd529efa63f68c66d`, froze three attempted rounds before its outcomes. It starts with four diagnostic options, adds an independent original-game best-response witness after each completed round, and resets exact LCFR for the expanded family. Remaining wall time is divided among remaining rounds. Intermediate teachers, constructors and checkpoint I/O count against the common5s/15sdeadline; final grading is outside training. All four fresh hidden children exited0.

| Case/budget | Original-game gain by completed round | Final outcome |
| --- | --- | --- |
| Six-player5s |16.343735% →7.130581%| Fail; third setup hit deadline, retain second profile |
| Six-player15s |16.514411% →7.990966% →7.757432%| Fail |
| ICM5s |4.755674% →1.351155% →1.046242%| Fail |
| ICM15s |4.786866% →1.339915% →1.012358%| Fail |

The15sICM result remains a failure. Its worst seat's1.012358%gain consists of.043471%within-library and.968887%missing-policy loss. Six-player15sworst gain7.757432%contains.895921%within-library and6.861511%missing-policy loss. These are same-seat decompositions. Another player can have a larger restricted residual.

Exact teachers are not free: the six-player5ssecond response evaluation alone took about1.01s, leaving insufficient time for the next constructor. Final independent teacher/grade data is retained even when the resulting new policy is not used. The experiment does not establish that repeated response expansion converges in multiplayer or yields a useful cross-street blueprint.

## Decision and remaining work

Retain the exact operator as a finite correctness/optimization diagnostic. Reject these small continuation libraries for production. Broad input execution, defined continuations, smaller restricted gains and a near-threshold exposed result do not constitute broad GTO verification.

The next algorithm work must address useful continuation coverage over broad private ranges and public chance, rather than merely run this fixed library longer. A variance-control method on the actual uncut solver is another testable route, provided its estimator remains correct and it improves original-game gains and downstream coverage. Any learned/shared value baseline must be distinguished from a strategy abstraction and tested for unbiasedness before runtime claims. No such improvement has been implemented or validated in this stage.

The original frontier remains required: all streets, realistic weighted/broad ranges and posteriors,5/10/20/40/100BBand unequal stacks/antes, limps/raises/three-/four-bets/shoves/off-menu wagers, chip/prize objectives, fresh acceptance, actual compiled workers and coherent whole-hand re-solving. Legal re-raises, per-action recalculation, tutorials/saves and English/Chinese support remain unchanged. Historical source snapshots and results are checked separately by the stage receipt. No owner histories/jobs/caches, visible apps, dependencies or Git initialization were used.

# Equal-eligibility pot correction and independent replay

Status: engineering correction verified; broad GTO accuracy remains partial and the full user goal remains active. Current shared engine is `general-range-dcfr-v6`, practice revision `shared-general-profile-v6`, with the five-second default unchanged. All64 ordinary-practice categories remain experimental and ungraded.

## A concrete payoff error

Three live players each contribute6 and tie; two folded blinds contributed1 and2. Every chip of the21 pot is contestable by the same three players. V5 independently rounded accounting slices5,4,12, paying8/7/6 instead of7/7/7. The original production reproduction, immutable v5 source, native PokerKit comparison and red test are retained. V6 coalesces adjacent contested tiers with identical **pre-showdown eligibility**, then allocates integer chips. It preserves genuine side pots with different eligible players and keeps unmatched refunds separate.

The distinction matters: with the same contributions but the1/2-chip players still live all-ins, the eligibility sets differ. The real5/4/12 pots must remain separate even if the same three players win each. Tests preserve8/7/6 there under this project's successive-winner odd-chip convention. Five button rotations, a refund and an existing dead pot are covered. The educational helper uses fractional splits and has no integer-rounding defect; contribution-layer displays remain accounting slices.

This rule interpretation follows official pot/dead-money/equal-division definitions and the requirement to split genuine side pots separately. It is an inference applied to this exact case, corroborated by an independent implementation; it is not a claim that an official source published this exact21-chip example. [Primary-source review and independent arithmetic](folded-tier-pot-merging.md), [architectural decision](../../adr/0008-pot-eligibility-before-integer-splitting.md).

The previous locally authored terminal evaluator repeated per-tier rounding and therefore missed the same semantic error. Its dated349,632-state audit is preserved, rather than relabeled as independent confirmation of this correction. The new evaluator independently groups complete eligible-set keys, while production coalesces adjacent runs. Adjacent coalescing is sufficient because contribution-based eligible sets can only shrink with stake height. An independent96,875-case set-arithmetic check supports that nesting argument.

## Qualified independent rules comparison

Pinned PokerKit0.7.7 was installed separately; all package Python files are verified against the official wheel bytes. No project dependency changed. Original Python adapters manually replay authored cards/actions and rotate every button position correctly, including the distinct heads-up mapping. They compare actors, streets, chips, calls and every integer raise amount, not just the solver's wager menu.

The final240-trace set includes fresh private-deal seeds, predictable all-button public-board ties, and exposed curated/regression fixtures. It is not240 unseen strategy games. The replay records4,477 completed actions including checked prefixes and2,024,989 successful integer-wager queries. Its raw outcome classes are deliberately retained:

| Result | Traces | Interpretation |
|---|---:|---|
|Fully matched|217|Actions, original eligible pot mass, independent ranking and native final stacks match|
|Actions/pots matched; native odd-chip convention excluded|10|Genuine integer remainders are allocated differently by the package|
|Raw minimum-raise disagreements|12|Eleven unmatchable-excess declaration boundaries and one vendor short-opening issue|
|Known incomplete-BB mismatch|1|Package calls60/raises160; this project preserves nominal100/200|

The five folded-tier regression rotations match native7/7/7; the five live-short-stack controls retain their genuine pot boundaries. Original harness failures are also retained: the first adapter captured eligibility after automatic mucking, and it omitted or double-counted a winner's uncollected live wager/refund. Subsequent adapters force-show authored cards, inspect eligibility before killing hands, and canonicalize sole-winner funding from native contributions. Those were adapter errors, not dozens of production defects.

For the eleven excess-wager cases, no live opponent can exceed the current wager. Independent monetary checks show the surplus is unmatchable and refunded. Reviewed official rules do not explicitly settle whether the nominal declaration must be prohibited or immediately returned. Equal payouts do not prove equivalence for arbitrary public-label-conditioned profiles or action likelihoods. No local raise cap was added. [Covered-opponent analysis](covered-opponent-raises.md).

The remaining package discrepancy is different: a player checked before the first19-chip all-in with a100 minimum. The package permits119; this project does not reopen that checker. Current TDA49A and explicit TDA-hosted interpretations support the local restriction. Additional tests preserve an unacted player's full raise and the distinction between a checker and an intervening caller facing cumulative shorts. [Primary-source investigation](checked-short-opening.md). These qualifications prevent treating a package as universal ground truth.

## Rechecked terminal values and finite strategies

The corrected independent terminal audit covers26 fixtures,202 compatible private worlds,478,852 public/private states and244,750 terminal outcomes. Integer stacks agree exactly; maximum chip/ICM utility discrepancy is3.64e-12. This checks the declared finite action trees, not all unrestricted poker states.

Two paired strategy engines are evaluated using the **corrected** reference, including the old v5 engine. Four fresh folded-contribution tie controls were added to ten exposed realistic-chip cases. Separate old weighted failures were also rechecked:

| Matrix | Candidate v6 | Baseline v5 | Boundary |
|---|---:|---:|---|
|Scaled weighted river plus four tie controls, two seeds|26/28|26/28|56 paired slots, five seconds each|
|Earlier exposed weighted river regressions|22/24|Not rerun here|24 current-engine slots under corrected utility|

All80 slots were evaluated. V6 still fails scaled three-player ICM seed94723 at2.103169% of total payouts and scaled nine-player chip EV seed94723 at1.058572% of root pot. The earlier three-player board1 and six-player board2 seed61511 regressions remain failures at1.294571% and1.601666% root pot. All raw policies, timings and numerical regressions remain in the reports. Historical gains measured against the previous utility are not interchangeable with these corrected-game gains.

OpenSpiel2.0.2 independently recomputes exact information-respecting best responses on a failed three-player ICM profile and a nine-configured/three-active tie profile. Errors are at most1.42e-14. The adapter exposes own cards and public board/history only. This independently checks BR over supplied finite graphs; the Windows wheel still lacks native UniversalPoker, so it does not independently construct a full NLHE game.

## Historical data and compiled execution

Correcting a payoff can otherwise invalidate later hands in an older practice save. New hands carry `eligible-pots-v2`. Completed unversioned historical hands replay the original `contribution-tiers-v1` results, preserving later starting stacks through legal replay without trusting cached awards. Unfinished restored hands have no historical award to preserve and continue under corrected rules. An authored two-hand fixture generated by immutable v5 proves this behavior in unit tests and the actual browser.

Sampled study checkpoints now bind `eligible-pots-v2` in their trainer context. An actual old v5 checkpoint is rejected before changing trainer state, preventing old and new regret utilities from mixing. The existing ADR0003 recovery path restarts an incompatible unfinished decision with a warning while preserving completed study results. Old v5/v4/v3/v2 policy records still restore as supplied evidence.

The final full check passes454 tests in71 files and a production build. Three additional short-opening rule regressions and a final typecheck pass. All18 final headless UI checks pass, including legacy multi-hand restoration, both languages, cancellation and unchanged five-second defaults. Five compiled-worker controls match fixed-update Node replay root distributions bit for bit and pass their restricted independent gain gates. Three complete authored hands have37 actual AI decisions, all selected rows trained. Their worker asset hash is identical to the final tested asset. Legal replay, posterior advancement, save/restore and conservation checks pass; this is not whole-hand equilibrium certification.

`audit-v1.json` verifies the frozen protocols, current strategy-core identity, scope lineage, source changes limited to persistence after the first v6 matrix, and byte identity of3,366 prior artifacts. V5 receipts/maps/reports remain immutable. Source, implementation patch and stage receipts accompany this report. No owner histories/jobs/strategy caches or visible windows were used.

## Full goal remains open

This fixes a real terminal-utility defect; it does not solve sparse broad-range continuation training or prove multiplayer convergence. The next investigation is a conditional range-vector external sampler: sample opponents' private worlds but update a whole updater range, with exact blocker/chance corrections and independent operator expectations before production adoption. Final-policy coverage and deviation probes must distinguish lower-bound attacks from equilibrium upper bounds. Broad preflop, higher branching, action abstraction and coherent whole-hand re-solving remain in scope; ordinary practice remains ungraded.

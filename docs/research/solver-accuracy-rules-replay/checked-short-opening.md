# Checked player facing a first short opening all-in

Date: 2026-11-14. Status: **current TDA rule plus explicit TDA-hosted interpretation support the local no-raise restriction**. No production or existing evidence file was edited. New sources/probe receipts are under `output/solver-accuracy-rules-replay/checked-short-opening-research-v1/`.

## Ruling for the reported v6 boundary

Reported trace: `authored-9way-button1-scale50-mixed`, step17, nominal BB/postflop minimum100. A checks0, B checks0, C makes the first wager by going all-in19, D folds, E calls19, F calls all-in19; action returns to A, which has419 behind. No intervening player increased the live wager beyond19.

**A may call19 or fold; A cannot raise to119 under the reviewed TDA rule.** Checking is prior action for this purpose. The opening all-in19 is less than the100 minimum; being the first wager does not exempt it from the reopening condition. Calls of19 add pot money but do not increase the amount A faces. Remaining deep opponents do not change that individual reopening restriction.

Consequently, this mismatch is evidence of a **PokerKit rules boundary**, not grounds to loosen local `lastActedAt=0`, `currentBet=19`, `lastFullRaise=100` handling. The parent owns the exact nine-seat production replay; the new independent package probe below isolates the same semantics in six seats.

## Primary evidence and authority boundary

Current official **TDA2026 version1.1, Rule49A**, verified from the current page rather than assuming an older rule number, says that no-limit/pot-limit short all-in wagers do not reopen action for already-acted players who are not facing a full bet/raise when action returns. Its wording includes a short **bet**, not merely a later raise. [Official current TDA rules](https://www.pokertda.com/view-poker-tda-rules/).

More decisively, the TDA-hosted **“Revision needed to re-opening language?”** discussion explicitly resolves the checked-before-first-short-bet distinction. On Sept18,2012, reply5, forum administrator MikeB writes:

> you still can't checkraise a short all-in unless there are additional intervening bets to bring the total up to a full bet.

K-Lo's reply7 specifies that an initial checker cannot raise when a later opening all-in is below the minimum and is only called. MikeB confirms that interpretation in reply8. Nick C's reply9 also agrees and distinguishes it from a prior full bet; reply10 confirms the clarification. The thread ends without reversing that conclusion. [TDA-hosted discussion, replies5–10](https://www.pokertda.com/forum/index.php?topic=746.0).

This is a primary statement by participants on the organization's own rules forum, including its administrator; it is historical interpretation, not a newly enacted2026 illustration or a universal ruling for every house. Its conclusion matches current Rule49A rather than contradicting it.

A second TDA-hosted discussion gives the structurally exact example: minimum1000, A checks, B checks, C all-in600. Reply1 limits A/B to fold/call; reply3 explicitly treats checking as action. It also distinguishes a not-yet-acted player, who may raise. [“Can you raise a short all-in?”, May31,2012, replies1–3](https://www.pokertda.com/forum/index.php?topic=663.0). That corroborating page was read through the web tool; its raw-download TLS failure is retained in the manifest rather than claiming a saved HTML receipt.

## Cases that must remain distinct

| Player's last action and subsequent live wager | Raise right under this interpretation |
| --- | --- |
| Checked0; first opening all-in19, then only calls; minimum100 | No: faces19, below100 |
| Has not acted; faces opening all-in19; minimum100 | May raise if other conditions permit; a full raise adds100, total119 |
| Called19; later short all-in38; minimum100 | No: now faces only19 more |
| Checked0; successive shorts bring current wager to100 | Reopens for this checker, which now faces100 |
| Called19; same successive shorts bring current wager to100 | Does not reopen for this caller, which faces81 more |
| Checked0; an intervening player makes a full raise from19 to119 | Reopens: faces119; normal minimum increment/right rules apply |

The relevant quantity is the increase faced since **that player's** last action, tested against the current full-bet/raise requirement. Do not give all players the same global reopen flag; do not remove the legal119 raise of a player who has not yet acted.

## Independent PokerKit probe and likely mechanism

`pokerkit-checker-probe.py` uses the previously qualified isolated C: install of official PokerKit0.7.7 (`df801084e55fada19e75971abba9185ac97d3ccb`). It creates an authored six-seat hand, calls through preflop, explicitly deals the flop, and reproduces check/check/all-in19/fold/call19/call-all-in19. PokerKit then allows the initial checker to raise to119. A second authored control calls19 before another all-in raises the total to38; PokerKit allows that19 caller to raise to138 as well. Both permissions conflict with the TDA reopening interpretation above. The probe completed successfully; it tests package behavior, not rule correctness.

Pinned source explains the mechanism: a street initializes `completion_betting_or_raising_amount` to0; the first19 increment satisfies its comparison against that0 and clears the already-acted set. It then stores19. A second19 increment can again clear the set, even though the street minimum remains100. Minimum raise-to separately consults the100 street minimum, yielding119 or138, so a plausible minimum amount does not establish that this actor has the right to raise. [Street initialization](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L4287-L4291), [minimum amount](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L4692-L4707), [acted-set update](https://github.com/uoftcprg/pokerkit/blob/df801084e55fada19e75971abba9185ac97d3ccb/pokerkit/state.py#L5034-L5060).

The downloaded topic746 HTML/text, source manifest, six-seat script and JSON result are new artifacts. Direct raw downloads of the current TDA page and pinned package source hit TLS errors; byte-identical copies of earlier same-day primary-source receipts were saved with explicit provenance. No older receipt was altered.

Retain this as an explicit PokerKit adapter qualification exclusion and preserve the local checked-short-opening restriction. Add independently authored controls for the table above if expanding production rule tests. This conclusion does not resolve the separate covered-opponent surplus convention or close broad strategy verification.

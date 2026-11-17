# Compact continuation policies: correct mechanics, insufficient strategy quality

Date: 2026-11-15. Broad accuracy status: **partial**. Production remains v6; no prototype is adopted, no five-second default changes, and all64ordinary-practice categories remain experimental/ungraded.

Compact continuation policies are implemented across streets with checked actor views, private selections, behavioral lifting, rollout expectations and transactional updates. The diagnostic policy library is strategically too weak. Exact best-response-driven expansion improves the exposed finite cases initially but does not reach the1%original-game gain gate after the frozen three rounds. Saved-profile replay separates missing-policy loss from residual optimization loss rather than attributing every failure to compute time.

Here “original game” means the complete downstream game from a declared authored river root, before the artificial policy cutoff. It does not mean the complete preflop-to-showdown game or unrestricted no-limit Hold'em. Cross-street information tests use explicitly restricted runout sets. No result below certifies broad preflop, multiplayer/ICM convergence or coherent whole-hand re-solving.

## Source and implementation

[TexasSolver PCfrSolver at00f4f16](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/PCfrSolver.cpp) remains a heads-up range/action-traversal reference. Its two-player utility machinery is not a multiplayer continuation oracle. The present private selector and sampling operators are independent project implementations with explicit multiplayer tests.

The [Pluribus supplement, pp23–24](https://noambrown.com/papers/19-Science-Superhuman_Supp.pdf) motivates information-consistent private continuation choices, including a fixed sampled-policy representation. Its separately trained blueprint and qualified unsafe search are not reproduced here. The preceding [source frontier](../solver-accuracy-continuations/primary-source-frontier.md) retains the two-player zero-sum restrictions of safe solving and the absence of a suitable trained global blueprint.

`policies.ts` defines a narrow actor observation: acting player's own cards, currently visible board, public history, legal actions and public chip data. It supplies two explicitly diagnostic modes:

- **Stochastic** uniform behavior and fold/passive/raise variants, multiplying matching action weights by5and renormalizing. Passive includes both check and call by this experiment's definition; no exact Pluribus replica is claimed.
- **Fixed sampled** deterministic actions generated from the declared library seed and exact actor observation. Repeated occurrences of the same observation choose the same action. This is a different policy library from the stochastic expected-value model.

`continuation.ts` makes each active player's policy selection private through the sealed `HiddenChoice` adapter. Folded/all-in seats do not choose, but their cards and utility effects remain in the physical world. Policy evaluation can enumerate downstream action expectations or run fresh complete rollouts. No single random payoff is persistently cached as though it were an expected value.

The behavioral lift uses weights

`w_k = menu_probability(k) * product(pi_k(own past continuation action | information visible then))`.

It normalizes those weights before mixing the policies at the current decision. Log weights avoid avoidable underflow. Public replay reconstructs every past visible board and legal action from own cards plus current public observations; filler cards are used only for card-independent public betting replay. No filler payoff or opponent private card enters a policy query. A zero-own-reach history has a declared uniform distribution.

`profile.ts` shares a matched conditional-compatible private-deal sampler across its uncut and continuation controls. A transactional width-one vector external-CFR adapter updates the selected active player, with balanced attempted-update clocks and explicit zero-support draws. Abort controls restore policy allocations/numeric state and all chance/traversal/rollout RNG states. Public betting caches contain only immutable public data. An ICM memo keys exact final stacks within one fixed objective/profile and is never an actor information source.

Local-action average coverage and learned menu coverage are reported separately. A defined diagnostic continuation is not reported as a trained local action row or a verified blueprint.

## Mechanics and boundary checks

Evidence paths below are under `output/solver-accuracy-policy-continuations/`.

| Check | Result | Evidence |
| --- | --- | --- |
| Compact river policy realization |24controls across6weighted/folded/side-pot fixtures, cutoffs0/1and stochastic/fixed modes; independent original-game values match within1.07e-14 | `policy-check-v1/artifacts/report.json` |
| Original versus restricted response | Original-game BR is at least the library-restricted BR in those controls | Same report |
| Own-history mutation | Omitting conditioning changes root value by0.0252053692chips | Same report |
| Stochastic utility expectation |144fixed joint menus, complete actual rollout proposal-path enumeration; exact conditional EV error at most1.43e-14 | Same report |
| Fresh versus fixed semantics | Stochastic repeated evaluations can change outcomes; fixed sampled policies remain stable; their values differ from stochastic expected values | Same report |
| Pure-plan special case |6first/last-policy controls agree with the earlier explicit complete-plan oracle | Same report |
| Input/public reveal boundaries |8preflop-root and16flop/turn-root controls exercise all streets in restricted two-runout games; own/visible-card DTO assertions and future-key mutation checks pass | `street-check-v2`, `root-street-check-v2` |
| Transactional scalar operator | Width-one external adapter matches independent three-player frozen expectation over16/8/4proposal trees; maxerror4.45e-16 | `width-one-check-v2` |
| Cache equivalence and rollback |18fixed64attempt profile controls, public cache/ICM memo on/off bitwise trainer/RNG/root equality;2atomic abort controls | `profile-check-v1` |
| Family interface change |12fixed64attempt controls reproduce frozen development-v1 defaults bitwise | `default-interface-check-v1` |
| Best-response witness export |6finite fixtures reproduce original reference values/BR and realize every exported response against the same opponents; duplicates removed and unsupported observations rejected | `witness-check-v1` |
| Restricted BR diagnostic |12controls match an explicit private-menu tree within1.43e-14; adding the exact response captures the same frozen-profile unrestricted BR | `restricted-check-v2` |

The initial width-one checker had a copied import pointing at the wrong directory; its failed receipt and pre-fix source remain preserved. Activev2passes. Some non-grading test metadata used chip-pot scaling for ICM, or160instead of150for the two-player payout sum. Those scale fields were corrected in versioned controls; values, best responses and asserted representation results are unchanged. Actual timed quality gates always used the correct root-pot/total-payout scale.

The cross-street generic BR evaluator is independent, but its tree/payoff construction uses production Holdem rules. It is an information/representation control, not a new independent rules oracle or full52card chance certificate. The earlier corrected terminal audit remains the independent payoff evidence.

Graph navigation used a fresh task-owned temporary copy. No archived graph was queried or its navigation timestamp touched in this stage.

## Five-second development comparison

Frozen manifest `development-v1/manifest.json`, SHA256 `5b544f8e89e01619fed5e62e994bf528d741f592053579836bd4b00e8cf0a3f2`. Results: `development-results-v1/artifacts/report.json`. All16slots use fresh hidden2GBNode processes and5000ms/100000updates/250000information-set budgets. These are exposed development cases, including legacy IDs containing “unseen”; no new unseen quality acceptance is claimed.

The three compact methods share the sampler, transactional external traversal and cache limits. V6 retains its own sampler/traversal, so differences relative to v6 are a whole-method comparison. The uncut control isolates the continuation change under the matched new sampler.

### Original-game river gains

The grade requires every player's exact information-respecting unilateral gain to be at most1%root pot for chips or1%total payouts for ICM.

| Declared river game | Method | Updates | Information sets | Maximum gain / scale | Grade |
| --- | --- | ---: | ---: | ---: | --- |
|6player weighted chip, seed61511 |v6 |58169 |1807 |1.438618% |fail |
|Same |matched uncut |24589 |1721 |1.067353% |fail |
|Same |stochastic diagnostic menu |13026 |30 |18.766562% |fail |
|Same |fixed sampled diagnostic menu |7631 |30 |41.411096% |fail |
|3player open ICM, seed94723 |v6 |63219 |536 |2.408188% |fail |
|Same |matched uncut |33928 |537 |0.854929% |pass |
|Same |stochastic diagnostic menu |17277 |30 |4.219450% |fail |
|Same |fixed sampled diagnostic menu |10476 |30 |5.136921% |fail |

Small state counts clearly do not certify accurate strategy. The uniform-derived library is rejected for adoption. No earlier failure is erased by the one matched-control pass or a later timed run.

### Broad preflop execution only

| Declared case | Method | Updates | Information sets | Trained local root rows |
| --- | --- | ---: | ---: | ---: |
|6player20BB chip ALL |v6 |20776 |143747 |1326/1326 |
|Same |matched uncut |2918 |151293 |408/1326 |
|Same |stochastic diagnostic menu |4268 |29495 |567/1326 |
|Same |fixed sampled diagnostic menu |3254 |24991 |450/1326 |
|9player100BB ICM ALL |v6 |12016 |123728 |1326/1326 |
|Same |matched uncut |2817 |102447 |279/1326 |
|Same |stochastic diagnostic menu |2945 |31315 |293/1326 |
|Same |fixed sampled diagnostic menu |2277 |25872 |228/1326 |

All are execution-only, with no accuracy grade. The compact methods save state but also cover fewer root rows within five seconds. Their continuation policies being defined everywhere does not repair that root support or prove downstream quality. All stops in this run are time-budget stops; no failed slot is discarded.

## Response-driven library expansion

The independent river evaluator was extended to export deterministic information-respecting best-response policies. Each response maps actor, own exact cards and public history to a legal distribution; it contains no actual opponent cards or hidden selection. The exported tables are bound to the declared finite river fixture and are not generalized into a broad blueprint.

Frozen manifest `oracle-development-v1/manifest.json`, SHA256 `435513407094a2cca30616b6282d10c00f5e87804458205ca03e213e8f48451d`, prescribes three rounds before outcomes. Each round trains for5seconds, obtains exact full-game responses, appends a nonduplicate joint response option and restarts with the declared new seed. The final evaluated profile uses6options; its final newly exported response is retained for possible future expansion but is not falsely counted as already trained.

Comparators train once for15seconds with the same250kinformation-set limit and300kupdate cap. Response computation and evaluation are additional work and are retained in wall time. This is not a five-second practice result. All stages execute even if an earlier stage passes; there is no “stop on a lucky pass” selection.

| Case | Round / method | Options | Maximum original-game gain / scale | Grade |
| --- | --- | ---: | ---: | --- |
|6player chip |round0 |4 |18.558562% |fail |
|Same |round1 |5 |4.406759% |fail |
|Same |round2 |6 |9.374672% |fail |
|Same |15s matched uncut |— |1.268527% |fail |
|Same |15s v6 |— |0.513446% |pass |
|3player ICM |round0 |4 |4.176929% |fail |
|Same |round1 |5 |3.843572% |fail |
|Same |round2 |6 |1.798067% |fail |
|Same |15s matched uncut |— |1.083775% |fail |
|Same |15s v6 |— |1.441095% |fail |

Expansion helps initially, but the six-player sequence is not monotonic and neither final expanded profile passes. Its training time totals roughly15seconds per case; including evaluation/witness work, elapsed time is17.277seconds for six-player chip and15.452seconds for three-player ICM. All6child processes exit0and all strategy failures remain in the report.

This does not establish multiplayer convergence, a safe re-solving theorem, a general blueprint or an advantage over v6. The library changes between rounds, so each round starts a new trainer rather than mixing regret rows with different action sets.

## Exact diagnosis from saved profiles

The restricted-response evaluator avoids enumerating all joint menus. For each possible target continuation it evaluates that policy against the opponents' realization-equivalent behavioral policies, then maximizes consistently within each target information set. The cost is proportional to the number of target policies, players, original public nodes and private worlds, rather than the Cartesian product of all menus.

Twelve small controls compare this implementation with an explicit private-menu tree. Saved checkpoints and response tables from all six expansion stages are then replayed with **zero training updates**. Replayed values, gains, response-table hashes and library identities match the saved results. Adding each known exact response makes that same frozen-profile deviation available in the expanded menu, with membership error0in these six replays.

For each player the measured original-game gain decomposes into:

`full_BR - profile_value = (restricted_library_BR - profile_value) + (full_BR - restricted_library_BR)`.

The first term is an optimization residual within the current library. The second is a missing-continuation residual at that same frozen profile. Maxima must not be subtracted across different players.

At the final six-player profile, the worst full-game responder is seat5(zero-based index4): **9.374672%pot =1.134602%within-library +8.240070%missing-continuation**. Another responder, seat3, has3.339973%within-library gain and essentially no missing-policy gap. Thus fixing only library capacity or only optimizer convergence is insufficient for that profile.

At the final three-player ICM profile, the worst responder is seat3: **1.798067%totalpayout =0.725159%within-library +1.072908%missing-continuation**. These are exact declared finite-game response measurements, not inference from loss curves or training-time fallback.

Evidence: `oracle-replay-v1/artifacts/report.json`. No new timed run was used to obtain this decomposition, and no claim is made that adding a response must monotonically improve a newly re-solved multiplayer profile.

## Decision and remaining work

Keep v6 unchanged. Retain the compact policy/selector mechanics and the exact response diagnostics, but reject the diagnostic libraries and the three-round expanded profiles for adoption. Active prototype TypeScript passes; original v6 and historical evidence remain subject to the final preservation audit.

The next concrete investigation should remove sampling variance from the current **finite** menu-game operator, using per-option continuation values against frozen opponent behavioral policies, and compare it with the existing exact small-game operator. This will help distinguish Monte Carlo variance from multiplayer learning dynamics in the within-library residual. It cannot eliminate the independently measured missing-policy term. Original-game best responses and response-driven expansion remain mandatory after any optimizer change.

For broader games, a useful complete continuation policy/value foundation is still absent. Four biased uniform policies or finite fixture-specific witnesses do not supply it. Broad weighted/all-street/preflop priors, hidden-range likelihoods, independent attacks, fresh unseen acceptance, actual compiled workers and coherent whole-hand re-solving all remain required. Approximate attacks are lower bounds; no general multiplayer/ICM Nash guarantee is inferred. The full objective remains active and unverified.

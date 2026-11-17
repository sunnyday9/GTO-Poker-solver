# Private continuation selector: finite implementation and falsification

Date: 2026-11-15. Broad accuracy status: **partial**. Production remains `general-range-dcfr-v6`; no ordinary-practice category is promoted and no five-second default changes.

The private continuation selector is implemented in isolated scripts and checked against complete original river Hold'em games. Complete continuation libraries preserve their declared games' values and information-respecting best responses. Incomplete libraries can report zero internal gain while hiding large original-game deviations. The learning harness therefore always grades the original uncut game.

This is an implementation/verification step toward a defensible broad continuation model. The tiny complete games below are not substituted for the original broad objective. Weighted/posterior preflop and multiplayer continuations, broad original-game deviations, actual worker behavior and coherent whole-hand re-solving remain open.

## Source and implementation scope

The preceding [primary-source frontier](primary-source-frontier.md), SHA256 `021c739619879369089586585e6656ce6b541707d80700426bff0ae14f0df2cc`, distinguishes Pluribus's practical multiplayer continuation menu from two-player zero-sum safety guarantees. Its linked [Pluribus supplement](https://noambrown.com/papers/19-Science-Superhuman_Supp.pdf) motivates private, information-set-consistent policy commitments. No vendor solver, averaging recurrence, global blueprint or safety theorem is copied into this experiment.

`scripts/solver-accuracy-continuations/hidden-choice.ts` represents simultaneous private selections sequentially. Later actors receive their own key and options, never earlier selections. Selected policies are used only to evaluate the terminal continuation. The generic context is internal research code; the actual Hold'em wrapper supplies keys from own cards and public observations.

`river-library.ts` enumerates every pure contingent continuation plan after a public cutoff. Each plan maps **all** of that player's future public decision histories to legal actions, including histories off the plan's own path. The selecting player can choose based on their own private cards. Plans cannot observe other players' cards or secret choices. The public betting layout can be shared across physical worlds; terminal payoffs are not shared across different private worlds.

Only finite river continuations are supported here. There is no unrevealed future board at these cutoffs; future-street chance and stochastic continuation policies require additional checks before extension. Players who are folded or all-in do not select a plan, but their cards still block private deals and their stacks/prize equity remain in utility calculations.

## Realization-equivalent policy lift

A private plan commitment creates correlation between the player's later actions. To evaluate the selected profile as an ordinary behavioral poker strategy, the plan mixture must be conditioned on that player's own observed continuation actions. For plan k with menu probability mu_k, its weight at a later history is:

`w_k = mu_k * indicator(plan k agrees with every own action since the cutoff)`.

The lifted action distribution sums these weights for plans prescribing each current action and divides by their total. A zero-own-reach history receives an explicitly declared uniform distribution; it has no effect on values under that player's unchanged earlier strategy. Opponents' private selections and cards do not enter this conditioning.

Simply averaging the original mixture again at every decision changes the strategy. The frozen two-player control detects a0.0644628756chip root-value error from that mutation. Revealing earlier private selections lets a later chooser obtain an additional0.4732693077chips in a three-player control. Both are actual adapter/evaluator controls, not informal examples.

For a future stochastic continuation policy pi_k, the corresponding candidate formula is `w_k = mu_k * product(own past continuation actions' pi_k probabilities)`. Each probability must use the information visible at that past decision. This formula is an implementation requirement for the next extension; it is **not implemented or verified for future streets in this stage**.

## Frozen representation protocols

Initial protocol `output/solver-accuracy-continuations/selector-protocol-v1/manifest.json`, SHA256 `283aadbdfffac642826ac41c9957d508c5c176664de8e48d8294aecf6bd9c457`, was frozen before outcomes. It declares actual two-player chip, three-player chip and three-player ICM river fixtures, weighted colliding private ranges, public cutoffs0and1, and three frozen policy seeds.

Results `selector-check-v1/artifacts/report.json` pass18controls. The selector tree is evaluated by the existing independent generic information-set BR evaluator. Its realized poker profile is separately evaluated by the corrected independent river rules/rank/ICM evaluator in the **original uncut game**. Maximum value error is8.89e-15 and maximum best-response error7.11e-15. These are finite numerical comparisons, not a general convergence result.

Expanded protocol `selector-expanded-protocol-v1/manifest.json`, SHA256 `ef7afd4ed5aac7ffbf9231f6a81575e81502d20f8d111bacd7e1c0157d77a243`, retains those exposed fixtures and freezes three new representation cases before their outcomes:

- Three configured seats, two active players and one folded blocker, with ICM utility for all seats.
- A short all-in third player and a genuine different-eligibility side pot, under chip utility.
- The same short-all-in/side-pot game under ICM.

Expanded results `selector-expanded-check-v1/artifacts/report.json` pass36controls in total, maximum value/BR error1.43e-14. In the new cases the selector order contains only seats0and1 while every physical deal and utility vector still includes seat2. These are fresh representation controls only; they are not unseen broad strategy acceptance.

Every complete library is compared at the same actual legal-action scope as the uncut game. The selector's `complete` finite-game flag describes the declared menu game. It cannot certify that a smaller menu covers the original poker strategy space.

## Missing-policy controls

The deliberately incomplete library contains one complete legal policy per player: the first enumerated pure plan. It has no alternative menu action, so its exact internal gains are zero. Against the same fixed policies, unrestricted original-game responses expose the missing continuations:

| Declared original game | Restricted gains | Original-game gains | Maximum missed gain |
| --- | --- | --- | ---: |
|2player chip |0,0 |4,0 |4chips |
|3player chip |0,0,0 |2.020408,3.979592,6 |6chips |
|3player ICM |0,0,0 |13.635569,28.002915,46.361516 |46.361516prize units |
|3configured/2active folded ICM |0,0,0 |12.632653,25.476190,0 |25.476190prize units |
|3player short-all-in side pot, chip |0,0,0 |1.224490,1.530612,0 |1.530612chips |
|Same side pot, ICM |0,0,0 |4.452690,5.565863,0 |5.565863prize units |

Restoring all contingent plans restores exact agreement with the original-game BR values, while leaving the executed frozen profile unchanged. This restores **detection of the weakness**, not strategy quality by itself. No existing production library defect is alleged: production v6 does not use this new continuation model.

## CFR operator checks at hidden selectors

`selector-operator-check-v1/artifacts/report.json` tests the actual hidden-choice adapter with production full-action and external-sampling CFR against an independently enumerated literal three-player payoff operator. It includes nonuniform policies, a zero-probability opponent action and information sets shared across earlier private selections.

Full-action deltas agree exactly. Exhaustive external proposal-tree expectations enumerate16,8and4traversal trees for the three updaters, with proposal mass1and maximum error4.45e-16. Thus the repeated information-set updates created by private simultaneous choices are checked at the actual trainer seam.

Raw own-average updates sum over the hidden histories in an information set. In this fixed menu game their multiplicities are1,2and4, constant per row; normalized averages remove that scale. Opponent-policy reach must not replace own reach. Changing menu definitions/support during training would change the declared game and requires new lineage and validation.

## Finite learning experiment

Protocol `selector-learning-protocol-v1/manifest.json`, SHA256 `adf9e88cfb034eb2e3c456c8015380b93123d1423cd9db822ba5c32465550edc`, was frozen before learning outcomes. All10slots run in fresh hidden2GBNode processes with5000ms,100000updates,250000information sets,8192visits per complete update and1Mworking-cache nodes. Two-player slots reach the update cap before5seconds; actual times are retained.

All methods sample the normalized, exactly enumerated compatible private-world distribution. No owner hands or caches are inputs. Per-physical-world fixture caches include exact terminal payoffs for these complete tiny games, and are bounded separately from information sets. They are not a broad-game blueprint, public value oracle or strategy cache.

The baseline is full-action LCFR in the original finite game, **not production GeneralSolver or its compiled worker**. Menu1 cuts after one public action; menu0 selects a complete plan at the root. Both enumerate the full legal continuation strategy space of their declared finite games. The singleton control deliberately does not.

Every learned profile's lifted value is checked against its direct selector-tree value. Complete libraries' internal BR values/gains also agree with original-game BR; maximum observed numerical disagreement is7.11e-15. The actual pass/fail grade always uses the original uncut independent evaluator, with per-player gain at most1%rootpot for chips or1%total payouts for ICM.

| Game | Method | Updates | Information sets | Private working states | Maximum original-game gain / scale |
| --- | --- | ---: | ---: | ---: | ---: |
|2player chip |uncut |100000 |8 |27 |0.0000001571% |
|Same |menu1 |100000 |8 |33 |0.0000001571% |
|Same |menu0 |100000 |4 |63 |0.0000001647% |
|3player chip |uncut |35874 |24 |100 |0.0000067162% |
|Same |menu1 |6250 |12 |1364 |0.0003062983% |
|Same |menu0 |1065 |6 |17476 |0.0082399205% |
|3player ICM |uncut |34748 |24 |100 |0.0000045716% |
|Same |menu1 |6458 |12 |1364 |0.0001852266% |
|Same |menu0 |1101 |6 |17476 |0.0022032955% |
|3player ICM |singleton0 |100000 |6 |16 |**28.9759475%**, fail |

Nine complete-game slots pass their finite gate. The restricted singleton reports zero internal gain yet fails the original-game gate, as required. No failures, limits or controls are discarded. All child exit codes are0; the intentional strategy failure is a retained evaluation result.

These games are deliberately small and strategically simple. The near-zero gains do not imply broad poker accuracy. Complete plan enumeration already grows from16joint choices in the two-player root case to4096in the three-player root case. The three-player menu1 method completes roughly5–6times fewer updates than the uncut baseline; menu0 completes roughly32–34times fewer. Fewer information-set rows do not mean less total work. This complete-plan implementation is an oracle/control for the next approximation, not a scalable production solution.

## Decision and next concrete extension

Keep production unchanged. Active isolated TypeScript passes in `selector-typecheck-v3/receipt.json`. Prior v6 failures, sparse continuation evidence, worker/whole-hand requirements and all64ungraded ordinary-practice categories remain in scope.

The next prototype should reuse the private selector with a small, explicitly diagnostic library of **stochastic complete continuation policies**, before claiming any blueprint quality. Required checks are now concrete:

1. Generalize the realization lift using own-action likelihoods and the public board visible at each past action. Reproduce the pure-plan controls as a special case and retain naive-lift and revealed-choice mutations.
2. Check rollout payoff expectations against exact downstream enumeration in these complete games. To estimate the EV of stochastic continuation policies, fresh training evaluations must resample their outcomes, or compute exact conditional EV. Persistently caching a single random outcome per private world/menu would train a different determinized game. Alternatively, explicitly declare a fixed sampled complete-policy library and evaluate that actual library; do not label its realized payoff as the stochastic baseline's expected value.
3. Keep all configured blockers, chance/proposal corrections, zero-support clocks and balanced updaters. Compare matched samplers and action traversal when measuring a continuation change.
4. Grade against original-game best responses wherever tractable. A four-policy library may supply a useful approximation or may reproduce the singleton failure; an internal convergence signal cannot settle that question.
5. Only then compare broader all-street3–9player authored inputs, matched five-second and offline budgets, independent attacks and complete re-solving procedures. Uniform/biased-uniform policies are diagnostic controls, not a validated global blueprint. Approximate attacks remain lower bounds.

No source inspected or test performed here supplies a multiplayer/ICM Nash-convergence or safe-re-solving theorem. The full user objective remains active and unverified.

The preservation audit caught a navigation-tool side effect: querying the archived graph updated `graphify-out/cache/last_query_stamp`. Its original18bytes were recovered within the current chat's recorded query time interval and restored only after matching the archived SHA256 exactly. The changed bytes and recovery receipt are retained in `navigation-stamp-recovery-v1/`. This repaired metadata does not change source, graph structure, strategy or test results. Future graph query/explain/path commands must use a fresh task-owned temporary copy, because those nominally read-only commands write a stamp beside the graph.

Source distinction for the next implementation: p24of the [Pluribus supplement](https://noambrown.com/papers/19-Science-Superhuman_Supp.pdf) describes compressing each continuation by sampling an action at each abstract information set and storing that action. This supplies a practical fixed-policy option, not permission to conflate fixed sampled policies with expected stochastic continuation values. A compact seeded implementation would still need identical actions at identical actor observations, explicit library/source identity, and original-game deviation evaluation. Its quality cannot be inherited from the paper's separately trained blueprint.

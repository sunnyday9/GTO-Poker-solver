# Independent evaluator review — 2026-11-13

Status: reviewed with supplemental small controls; no confirmed numerical defect found in the inspected bounded heads-up model. This is a review of the measurement method, not a report of candidate accuracy or certification of TexasSolver. No production/frozen-battery file was changed, and no long candidate/native cases were run by this review.

Reviewed files: `scripts/texas-benchmark/finite.ts`, `controls.ts`, `compare.ts`; relevant parser/export semantics in the pinned TexasSolver console source were researched separately in [reference-capabilities.md](reference-capabilities.md). `prepare.ts` was read to check the scope and frozen budget definitions.

## Executed independent checks

Artifacts under `output/texas-solver-benchmark/evaluator-review/`:

- `cross-check.ts` is the reproducible supplemental harness.
- `cross-check.json` retains every authored case, both evaluator results, source hashes and evidence limits.
- `receipt.json`, `stdout.txt`, `stderr.txt` record native exit 0, timestamps and hashes. Stderr is empty.

The harness completed in approximately 288 ms of JavaScript work, without source drift. Maximum absolute discrepancy across evaluated values, best responses and unilateral gains was **1.7763568394002505e-15**.

| Control | Independent comparison | Observed outcome |
| --- | --- | --- |
| Twenty deterministic authored river policies | New matrix evaluator versus existing `compileRiver` / `evaluateExact` world-tree evaluator; fractional weights, both players having multiple combos and one cross-player card collision | All root values, both best responses and both gains agree exactly in these cases |
| Three deterministic authored turn policies | New matrix/chance evaluator versus existing `compileProfile` / `evaluateEarlier` world-tree evaluator; all 44 legal rivers for fixed private hands | All values/BR/gains agree within 1.78e-15 |
| Hidden-opponent information-set trap | IP QQ against OOP AA at weight .75 / JJ at weight .25; OOP always bets, IP always calls | Value IP -1.5, legal IP BR -1.5, gains [0,.25]. A clairvoyant fold-against-AA/call-against-JJ responder would obtain -.75; that invalid improvement is correctly absent |

These comparisons use separately structured transition/traversal/BR implementations. They share the pre-existing independent `rankSeven` utility, so they do not independently validate hand ranking against a second ranking engine. The controls are supplemental authored measurement tests, not new TexasSolver-native answers or held-out candidate outcomes.

Harness SHA256: `7f8e0bdfd38533009e6df0f1b928be140d36353ed840cb6ce6d15d7666bcfdb5`.
Result SHA256: `fd3d4976e2d55b6dd5037002d925016231ddfe15c0b43b5404e235d470efc46c`.

## Best-response and chance reasoning

`finite.ts` carries matrices over compatible private-hand pairs. At a responding information set it scores each action by summing over hidden opponent hands **before choosing one action for the responder's own hand**. Opponent actions multiply counterfactual reach; the responder's own prior action probability is excluded. Branch values still include subsequent fixed-policy mixtures. Complete public history and revealed board distinguish decisions, and the callback receives the acting player's own cards only. This structure respects information sets in the tested perfect-recall betting model; it does not choose an action separately per fully observed private deal.

Root deal mass is proportional to the product of declared hand weights after board and cross-player collision removal. On each future card, the per-deal denominator is `52 - currentBoardLength - 4`, hence 45 then 44 from the flop, or 44 from the turn. The loop enumerates all public-card candidates; matrix validity masks remove those colliding with a private hand. Since legal private deals each have four distinct private cards and an identical count of remaining cards, those denominators are appropriate. Ordered flop runouts intentionally number 45*44, rather than unordered pairs, because turn decisions observe the first card. The separate early-all-in showdown path uses the same denominators and masks. A future weighted-multi-combo chance control would further exercise collision handling after reveals.

Utilities use a centered half-initial-pot chip baseline. Fold loses the folder's existing contribution plus half the initial pot; matched showdown wins half the initial pot plus the opponent's later contributions; equal-rank ties return the contribution difference divided by two. This is appropriate for the declared equal-stack, two-active-player, even-pot cases. It is not an odd-chip, rake, side-pot or ICM settlement implementation.

## Native import and matching gates

The importer maps TexasSolver's player order as 0=IP / 1=OOP, and converts native bet/raise **increments** into the current street's raise-to target. It checks the native action set against independently generated legal actions at every imported public node. Mismatched trees are retained as mismatches, not candidate strategy failures. Separate native strategy action-order checks prevent silently assigning probabilities to the wrong actions. Every compatible public future card is required; an omitted downstream decision or truncated street fails import. Impossible already-exposed card slots from the v0.2.0 export are ignored rather than included in chance mass. Probability rows are finite, nonnegative, normalized within declared transport tolerance, and normalized only by their own positive sum.

Native terminal/showdown leaves may be absent in the JSON. The specific empty all-in chance placeholder is accepted only when the independent state is already terminal; future settlement then enumerates the board itself. This exception must stay narrow. Missing reference rows are never replaced by uniform policies. Candidate uniform/untrained rows are instead read from `GeneralSolver.policyAt` and included in its best response, which is the correct boundary.

The comparator measures one already-trained public profile per case/seed: it does not re-solve every queried decision to assemble a misleading profile. `checkRules` separately compares production actions, transitions, histories and fold payoffs at imported nodes; production transition code is not used by the independent BR traversal.

TexasSolver's finite four-aggression/default-size behavior can differ from production's legal minimum/half-pot/pot/all-in menus. Imported action equality is therefore essential. A tree mismatch is an honest unmeasured-reference outcome. The reference's own independently measured per-player gain gate remains separate from the candidate's gate; frequency similarity is only diagnostic. A candidate can have low exact finite-game exploitability even when the selected reference is poorly converged, but that does not make the TexasSolver comparison a qualified external agreement result.

## Controls and evidence gaps

One confirmed **test-description gap**, rather than a demonstrated evaluator arithmetic defect: `controls.ts` lines 23–26 say the control has two hidden opponent hands, but `game` contains singleton ranges. Recording observation keys on that singleton cannot detect clairvoyant action maximization. The supplemental hidden-opponent trap above supplies the missing measurement check without modifying the frozen battery. Persist an equivalent real pooling assertion in a later conformance revision; preserve the old frozen source and label the new check supplemental.

Additional useful negative/conformance tests, beyond the successful small checks above:

1. Remove a deeper chance-card decision/strategy row; alter native actor/action order; change an increment; provide a malformed normalization. These should fail before any candidate grade.
2. Weighted multi-combo turn/flop chance controls, including an opponent hand eliminated by a new public card and exact zero-probability opponent branches. The executed river cases cover weighted initial collisions; turn cases cover all runouts but singleton private ranges.
3. A small matched deeper tree with a raise, re-raise, short all-in and reopening condition; exhaustively compare transitions and terminal payoffs. Current bounded equal-stack fixtures do not validate general multiway/reopening semantics.
4. An independent known-rank/odd-chip settlement battery if later expanding the model; do not apply this evaluator to such games merely because a request parser accepts them.

## Freeze and reporting safeguards

The comparator verifies frozen snapshot hashes at startup, but imports and executes live workspace modules; live hashes are compared at the end and retained as `sourceDrift`. Thus a clean `sourceDrift: []` is necessary when interpreting a frozen-candidate result. If drift is present, the output must be treated as invalid for that frozen candidate, even if individual numerical gates passed. This review's own six imported sources stayed unchanged. A future runner could execute snapshots directly or reject live drift both before training and after completion. This is a reproducibility caveat; no drift was observed in the executed supplemental checks.

The full requested-position grid and 64 scope-cell table are an **input coverage ledger**, not 64 validated external-reference cells. Preflop, active multiplayer, rake/ICM/bounty/side-pot claims remain outside this reference and evaluator. Keep unavailable, resource-exit, tree-mismatch and execution-error rows in their original categories. Two candidate seeds and a selected texture/range battery do not provide a population accuracy confidence interval or comprehensive mathematical proof.

Review conclusion: the inspected matrix best-response method is scientifically appropriate for the explicitly matched finite heads-up chip-EV games, with strong supplemental agreement on small river/turn controls. Broader strategy claims still require actual matched, complete, qualified reference profiles and the retained candidate measurements.

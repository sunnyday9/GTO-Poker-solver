# Practice three-bet diagnosis · 2026-11-03

Owner symptom: the practice AI appears to three-bet in unsuitable situations. No specific owner hand was supplied, so this is a separate deterministic model reproduction, not an assessment of that exact hand or comparison to a validated GTO reference.

Run: `npx tsx scripts/diagnose-practice-threebet.ts`.

Evidence: `output/playwright/practice-threebet-diagnosis.json`. Eight bounded32-pass policy queries, no external/native benchmark or tuning. Product policy and gameplay were not changed by this diagnosis.

## Confirmed modeling defect

Practice passes `raiseCap:1` to MultiStreetDecisionSolver. AbstractState.actions computes the current-street cap as root aggressions plus that value. Facing an open, a root three-bet consumes the only additional aggression; subsequent simulated opponents have no raising actions on this street. Actual HoldemState still permits legal four-bets.

Reproduction: six seats,2000-chip stacks, BB50 (40 BB), no ante, chip EV. UTG opens to150; next player acts. A simulated three-bet to250 leads to legal rule responses fold/call/raises350,613,975,2000, but the trainer permits only fold/call. This gives the root raise artificial protection from re-raises. It does not prove how much of the observed over-raising is caused by this defect; a controlled corrected-provider comparison is still needed.

## Other confirmed weaknesses

- Opponent priors restart uniformly at every decision. An opener's range is not narrowed by its raise, and earlier calls/folds do not update range weights.
- The acting hand is fixed in each conditional re-solve; this is not a coherent full-table equilibrium strategy profile.
- Only32 root passes are requested. In this reproduction, approximately98–100% of evaluated continuation decisions used the trainer's untrained uniform default. That rate describes the sampled evaluation continuations, not all possible decisions.
- At this root there are six abstract actions: one fold, one call, four raise sizes. Uniform action probabilities therefore allocate2/3 of their total probability to raising. No-data action mixtures need not resemble sensible poker categories.

For7s2h and seeds41–44, the actual computed sum of raising probabilities was54.7%,36.1%,33.9%,74.7%. ForAsAd it was98.9%,96.1%,88.1%,96.6%; selected sizing also varied substantially. These tiny samples demonstrate instability in the current approximation, not correct reference frequencies, confidence intervals, or measured exploitability. Some initial minimum raise mass and game variance can be affected by all the model weaknesses above.

The UI labels the action as a raise-to amount; the reproduction occurs in the policy distribution before rendering, so it cannot be explained solely by the new animations.

## Disposition

Current practice supports learning betting procedures but should not be used to learn GTO opening/three-betting ranges or judge strategic decisions. The exact-GTO quality requirement remains unmet. A credible remedy must address continuation-response coverage, range conditioning and a coherent policy model, then validate decision quality. Raising the cap, adding iterations, or manually suppressing three-bets alone cannot establish that remedy. Track remediation in `.scratch/final-table-practice/issues/08-threebet-model-defect.md`; retain the independent quality requirement in ticket06.

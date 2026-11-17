# Own-reach mixture arithmetic audit

Read-only audit, 2026-11-16. Reviewed[own-reach.ts](<F:/poker gto solver/scripts/solver-accuracy-policy-population/own-reach.ts>)SHA256`6e19c54b6830b68d9f884c17c8bff7e1c70a20dbf585601d5a4d53e8a826b57f`and[check-own-reach.ts](<F:/poker gto solver/scripts/solver-accuracy-policy-population/check-own-reach.ts>)against[own-reach-controls-v1](<F:/poker gto solver/output/solver-accuracy-policy-population/own-reach-controls-v1/artifacts/report.json>). Their hashes match, and the existing receipt records exit0. No controls were rerun. The prior foundation packet manifest remains`b5b9e11ba5716a5050b5143d568f109b630f2464089f01b86cce376bf9d15474`; this audit does not alter it or any previously bound source/document.

## Correct conditional-mixture formula

Let`J`be this player's privately selected complete-policy component, drawn once per hand with prior weights`w_j`, independently of chance and other players' component choices. For a complete own/public history`I`, define`r_j`as the product of the likelihoods of this player's previously observed actions under component`j`. Under that independence, component secrecy and perfect recall, other-player/chance factors cancel from the component posterior at that history. Thus

`posterior_j = w_j*r_j / sum_l w_l*r_l`

`sigma(a|I) = sum_j posterior_j*pi_j(a|I)`.

This is a probability/realization identity, independent of whether the game is zero-sum or has two or more players; it is not an equilibrium-convergence statement. OpenSpiel's pinned[policy aggregator initializes own reaches with mixture weights](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/policy_aggregator.py#L154-L165)and[updates them only on that player's actions](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/python/algorithms/policy_aggregator.py#L209-L244). The own-reach weighting also appears in the original[CFR behavioral-average definition, Eq.4](https://papers.neurips.cc/paper_files/paper/2007/file/08d98638c6fcd194a4b1e6992063e944-Paper.pdf#page=3). The cancellation/formula above is this audit's direct derivation under the stated semantic assumptions, not a claim that the helper establishes those assumptions.

The source implements this formula. Past rows contain one observed-action likelihood for each component, so they need not sum to one across components. Current policy rows, mixture weights and fallback must each be distributions over their appropriate common dimension. The source correctly treats these two kinds of input differently. Use component policy likelihoods, not a training exploration proposal, a counterfactual all-player reach, another player's action likelihood or the likelihood of unrevealed cards.

The two-decision control is substantive: equal mixture of complete policies`AA`and`BB`gives joint outcomes`[1/2,0,0,1/2]`. After observing the player's first action, its own component posterior becomes a point mass; resampling a component at each action instead gives`[1/4,1/4,1/4,1/4]`. Temporal dependence within one player's complete policy is required here; independence is between different players' initial component choices. The weighted example also checks exactly: prior`(1/4,3/4)`times likelihood`(.9,.2)`gives unnormalized`(.225,.15)`, posterior`(.6,.4)`, then policy`(.52,.48)`.

## Logs, zeros and numerical scope

The helper accumulates`log(w_j)+sum_t log(likelihood_tj)`, using negative infinity for a zero prior or an exactly zero likelihood. Zero-prior components cannot be revived by later likelihoods. Subtracting the largest finite log makes the largest scaled mass exactly`exp(0)=1`; normalization therefore avoids requiring the absolute reach products to be representable.

The provided underflow example is correct: represented positive likelihoods`1e-200`and`2e-200`on two own decisions correspond mathematically to reaches`1e-400`and`4e-400`. Their absolute double products vanish, but their log difference preserves posterior`(.2,.8)`within the stated tolerance. The report's approximate values are consistent with that calculation.

This does not preserve arbitrarily tiny **relative** posterior masses: sufficiently negative log differences can still exponentiate to zero. It also cannot recover a likelihood already rounded to zero before being supplied. Logs, sums and final renormalization use floating arithmetic, not exact fractions or an interval error certificate. Input normalization tolerance is`1e-12`; output total is checked within`1e-10`before renormalization. These are explicit numerical contracts, not poker-quality bounds.

When every prior-weighted own reach is exactly zero in the represented inputs, the posterior is undefined. The helper explicitly returns the provided legal fallback,`zeroOwnReach=true`and an all-zero posterior marker. That marker is intentionally not a normalized posterior and must not be consumed as one. The fallback copies caller input; it does not invent a different component distribution or claim the history was reached by the mixture.

## Unqualified integration and work boundaries

`maximumOwnDecisions`bounds only the number of supplied own-action rows. Arithmetic costs are`O(K*D+K*A)`for K components, D past own decisions and A current actions, with temporary space`O(K+A)`. The helper has no independent component/action cap or deadline; intended population/menu bounds remain caller obligations. The default512row bound alone is not a total-runtime or heap guarantee. No RNG or component draw is implemented.

The input arrays carry no actor identities, public histories or action labels. Equal row lengths cannot prove legal-menu alignment, correct temporal order, complete perfect-recall own trace, absence of opponent/chance likelihoods, or component secrecy. An actual trace builder must separately verify those properties and bind them to the same original-game policy tables. A shared/announced component index or forgotten own actions changes the conditional model; this arithmetic function cannot detect or repair it. Aggregation on full own/public histories may also differ from aggregation on an imperfect-recall context key.

I found no actual arithmetic defect in this helper for valid inputs within its intended dimensions. Its controls establish the stated small mathematical cases and explicit zero handling only. They do not qualify a public-trace adapter, mixed-policy poker payoff tensor, information-consistent response integration, actual game dispatch, re-solving or a deployed player. No poker-quality runs in this effort should precede the complete audit/seal of the upstream140-job root-index experiment. All64ordinary-practice categories remain ungraded.

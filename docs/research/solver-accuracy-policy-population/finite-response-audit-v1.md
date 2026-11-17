# Finite river response extraction audit v1

Read-only source/control review, 2026-11-16. Inspected[finite-responses.ts](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-responses.ts>),[finite-poker-adapter.ts](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-poker-adapter.ts>)and[check-finite-responses.ts](<F:/poker gto solver/scripts/solver-accuracy-policy-population/check-finite-responses.ts>). Their hashes match[finite-response-controls-v1](<F:/poker gto solver/output/solver-accuracy-policy-population/finite-response-controls-v1/artifacts/report.json>):

- extractor: `43f1bbd5b0b5a4d949faacc671d3ff79323e577738a19729e576bc9a9f06fc2c`
- adapter: `a602f5ab6d5dab356412240efde1d2113b7e4055b0d2419ccedec75f31376671`
- controls: `42300e0791312bf8a9e3ec47160294a021ab3a639618d6f6f013db24fa9d0722`

The existing runtime receipt records exit0. I did not rerun it, alter existing files or operate processes. These are exposed mechanics fixtures, not a candidate-quality experiment or fresh acceptance.

## Information-consistent response recurrence

The extractor enumerates every compatible private world from the declared finite river ranges and normalizes product-prior masses. At each public decision it first reads/copies/validates a distribution for every acting private hand. These rows are then fixed for all baseline/response passes within that evaluation ([policy capture](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-responses.ts:74>)). Callbacks receive public reference state, the acting player's own declared hand and the legal menu; the hidden-world hole-card vector is used only for private enumeration and terminal utility.

For a responding target, counterfactual reach includes world mass and the fixed opponents' action probabilities while excluding the target's own earlier choices. At a target node, action values are summed across hidden worlds with the **same target hand and public history before maximizing**. The chosen action is used for all those worlds; descendants are already optimized under the same information rule ([response recursion](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-responses.ts:81>)). Omitting target reach is correct: unreachable earlier target choices must not suppress a possible deviation. Normalizing the conditional reach would not change the maximizing action; a zero-mass information set may choose an arbitrary legal tie.

This is consistent with the pinned OpenSpiel[best-response information-set maximization](https://github.com/google-deepmind/open_spiel/blob/28400651ad397e075c5dbfeb1f11fe5d0651a8cf/open_spiel/algorithms/best_response.cc#L185-L217)and TexasSolver's[range-aggregated action response](https://github.com/bupticybee/TexasSolver/blob/00f4f16d1c11af53d3b32d04f27432616d50cdde/src/solver/BestResponse.cpp#L231-L246). Neither reference licenses maximizing separately after revealing another player's actual hand. I found no such clairvoyant choice in this implementation.

Each response row keys full public history and unordered own cards, in a table separately owned by the target. Board/root are fixed by the river fixture/trace. The[reader](<F:/poker gto solver/scripts/solver-accuracy-policy-population/finite-poker-adapter.ts:30>)copies/freezes action/probability arrays and validates actual public actor, board and menu at lookup; a missing table row throws instead of inventing a response fallback. Constructor format validation is not a proof that every caller-supplied row belongs to the root or that the table is complete; successful lookup and generation from the bound oracle supply that qualification. A richer exact-information response against a context-shared baseline is legal in the original declared game.

## Independent controls and their actual independence

The existing report provides six2/3/4player chip-EV/ICM comparisons to the repaired oracle, followed by replay of each extracted table against unchanged opponents. These check values, original response values, world/node counts and the public reader seam. Both evaluators share the independent reference's transitions/settlement, so this is conformance/regression evidence rather than another independently implemented poker-rules oracle.

The forward exhaustive-policy control is stronger evidence about the maximizing recurrence: it enumerates all16deterministic target policies per player in a small actual river fixture and computes only forward weighted payoffs. Its maxima`2.75`and`-4/3`match extraction; it does not reuse counterfactual maximization to obtain those maxima.

The AA-or-QQ versus KK trap also checks the intended information boundary directly. Under equal hidden holdings, calling gives expected utility0; folding gives`-2`; uniform baseline gives`-1`. A legal KK response chooses one call action across the hidden worlds. A per-world clairvoyant choice would instead average fold`-2`against AA and call`3`against QQ, yielding`.5`. The reported extractor returns0with exactly one target information row, rejecting the clairvoyant value.

The mixed-component control consumes the behavioral own-reach aggregate and replays extracted responses against the same fixed mixture. It never supplies opponents' chosen component indices to the responder. Together with prior realization controls this supports the tested hidden-component seam; it is not independent proof of every population tensor or every future component reader.

## Numerical, resource and scope boundaries

Fixtures and public states are copied/frozen. Positive compatible world masses are normalized via logs; relative or normalized world-mass underflow is rejected rather than silently dropping a world. Positive counterfactual reach that rounds to zero is also rejected. Terminal, continuation, expected values and final gains receive finite checks. These are useful conservative numerical stops, not interval arithmetic. Floating sums, action comparisons, fixed first-action ties and the`1e-9`negative-gain tolerance can affect sufficiently close decisions. No exact-rational oracle claim follows.

Explicit caps bound attempted hand combinations, successful worlds, public nodes/depth, policy rows and logical world/node/player cells. They are not peak-memory or instruction-count guarantees. Time checks are cooperative at recursive/public nodes and finally; a synchronous policy callback or a large per-node hand loop can exceed the deadline before the next check rejects the evaluation. A hard process budget and retained resource outcomes remain necessary.

This is a **complete declared finite river menu**, with full board known and no future chance reveal. It is not all integer raises, a preflop/flop response oracle or a broad approximation bound. Removing the river restriction would require new reveal-aware information sets/chance validation, not merely a longer board loop. Independent ICM subset valuation preserves its own validation/numerical assumptions; the class does not turn that model into full-tournament utility.

No blocking extraction/own-information defect was found in this source review. Before population quality work, bind component fingerprints, immutable callback behavior, fixture/range/objective identity and exact public-root/menu semantics across both tensor and response evaluation. Retain source-bound actual-dispatch comparisons, fresh acceptance and original-game deviation checks. All64ordinary-practice categories remain ungraded; the successful mechanical controls do not change that status.

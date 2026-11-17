# Direct-deviation foundation, not a poker solver qualification

This effort implements only the small independent-population mathematics needed by [the proposed direct-deviation investigation](../solver-accuracy-root-index/direct-deviation-frontier.md). The upstream root-index140-job experiment is still running. No poker-quality experiment has started here; no production, shared solver, worker, saved data, gameplay rule, input range or ordinary-practice grade changed. All64categories remain ungraded.

`IndependentMetaGame`accepts an explicit payoff tensor for2–9players. Tensor rows enumerate complete-policy choices with the last player varying fastest. It computes product-marginal expected values and every player's pure population-response value. Prefix/suffix products integrate the other players without dividing by a possibly zero own probability, so a zero-support policy remains an available response.

The grid search enumerates weak integer compositions of a declared denominator for each player, then the full independent Cartesian product. It minimizes maximum restricted unilateral gap, then sum of restricted gaps, with deterministic first-enumerated tie breaking. Its result is explicitly `restricted-grid-search`, `broadGrade:null`, and `requiresOriginalGameResponses:true`. A low restricted gap is not a full-game acceptance result.

`responseGapDecomposition`checks the arithmetic identity `fullGain=restrictedGap+outsideGap`given independently qualified original-game response values. It supplies no response oracle, information-set representation or bound on missing outside policies. In particular, a singleton population has restricted gap0even when the original-game gain is positive.

## Qualified evidence

The current v3 Node and independent Python Fraction controls cover six tensors: two-player unequal policy counts, three-player coordination, zero-support responses, four-player general payoffs, nine-player singletons, and a nontrivial nine-player binary512-profile mixture. Python recursively enumerates profile products with exact rational input probabilities and separately checks expected/pure/gap values against the Node results. The1,331-point coordination grid finds restricted gap0; the singleton false-positive case still has full-game gain1/8and must not pass the declared1/10test gate. These are normal-form controls, not new poker results.

Invalid shape/probability, capacity, expired deadline, input copying, immutable configuration and numerical-overflow controls passed. The independent source review is [foundation-audit.md](foundation-audit.md), including its dated v3addendum. TypeScript checks passed. Detailed immutable command/source evidence lives under `output/solver-accuracy-policy-population/`.

Versions1and2remain preserved in `foundation-source-v1`and `foundation-source-v2`, with their passing controls. V2's finite-payoff/nonfinite-gap defect was subsequently minimized in `overflow-red-v2-source`: individual gap, sum and response-decomposition outputs become infinity for extreme finite inputs. `overflow-green-v3`now rejects all three with explicit `PopulationLimit`errors. Valid-scale tensor/grid formulas remain unchanged. These extreme inputs are not an explanation of the poker benchmark failures.

## Resource and claim limits

Default limits are20,000tensor profiles,300,000joint grid points and100,000,000logical payoff-cell terms. Population dimensions must be1–32per player, and the denominator1–1,000. Exceeding a limit aborts explicitly; it does not remove a player, policy, legal wager or failing case and continue. Search checks its deadline before grid construction, every256candidates and at completion. This is cooperative, not a strict wall-time or peak-heap guarantee; constructor and single-tensor evaluation have no deadline check. Logical scalar terms are not an instruction count.

Floating arithmetic controls and numerical-stop behavior are not formal machine interval certificates. No independent extensive-game component aggregation, best-response expansion, exact poker tensor generation, fresh poker acceptance, broad outside-response upper bound, actual five-second quality or per-action re-solving has been implemented or verified by this foundation. Those are required next steps, with full source/result/denominator freezing. The complete upstream stage and its lineage seal remain a dependency before new poker experiments. A small mathematical success cannot replace the original broad accuracy objective.

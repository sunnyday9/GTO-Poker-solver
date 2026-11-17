# Range-vector discounted profiles including preflop

The shared GeneralSolver now uses private-range vectors for heads-up positions. Tractable postflop public trees enumerate chance and use discounted CFR with alpha1.5, beta0 and gamma2. Large chance spaces, including preflop, sample public runouts. Large betting trees additionally sample public actions with explicit proposal/prefix importance corrections. Sampled traversals use iteration-weighted linear CFR so stochastic negative-regret evidence is retained. Other player counts retain the private-deal samplers, with linear iteration weighting.

This is an independent implementation informed by TexasSolver's range traversal and the published regret-discounting paper. It does not copy vendor code or reproduce TexasSolver's distinct averaging recurrence. TexasSolver's postflop console is an external reference for matched games; it supplies no preflop or multiway equilibrium certificate.

New engine/revision metadata distinguishes the method and coverage basis. Old records remain supplied evidence. Public policies never use actual hidden opponent cards or unrevealed board cards. Impossible joint ranges are rejected. All legal wager sizes and re-raises remain represented by the declared action model; computational limits stop work rather than changing poker rules.

Dense vectors raise the default logical information-set cap from60,000to250,000 while keeping the five-second default. Persistent numeric buffers and the working card cache have separate explicit bounds. Fixed-cap and matched-cap comparisons distinguish this change from algorithmic improvements. Input coverage and restricted passing benchmarks do not promote ordinary practice to verified GTO.

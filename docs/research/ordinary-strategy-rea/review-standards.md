# Independent Standards review

Reviewed 2026-11-13 against actual combined-patch bytes SHA256 `493aa03dbdaeed81d29e60a448cff9935fb4a0dfe9450f8bf69dfa7995c70c2a` and current changed files. The initially supplied `6c7b1065…` identified normalized-LF text before Windows newline conversion; the coordinator corrected the transport identity. No Git baseline was invented.

**Findings: zero introduced actionable Standards violations or baseline smells.** Applied `AGENTS.md`, `docs/agents/domain.md`, `CONTEXT.md`, checkpoint ADR 0003 and the review skill's heuristic baseline. Existing compressed formatting and tooling-enforced concerns were excluded.

- Estimator: `src/solver/outcome-cfr.ts:53–64` integrates only a fully terminal root. Root own/opponent/sample-prefix reaches equal one, so `chanceImportance * (utility - policyValue)` and `chanceImportance * policy` preserve the existing weighting. Mixed roots reuse the chosen child; internal sampled estimators remain unchanged (`:68–75`). The default remains false (`:41`). No new mathematical defect found.
- Persistence: `src/solver/session-solver.ts:109` rejects practice-specific options for portable training checkpoints; forwarding at `:147` leaves ordinary callers unchanged. Existing checkpoint continuation/storage regressions pass. `src/practice/session.ts:11,96` accepts absent/v2/v3 revisions and preserves supplied provenance; unknown revisions remain rejected.
- Scope: `src/practice/training-support.ts:3–7` binds the new revision and manifest while retaining disabled grading. Current manifest/source hash assertions pass. Updated scripts expect current metadata without altering strategy gates.

Independent headless verification: six focused files, **48 tests passed**, native exit 0: terminal-root, practice, training-support, session-solver, training-checkpoints and practice-policy-repair. No production files, owner data, windows or desktop surfaces were used.

**Gaps:** no independent wall-clock comparison for nine-player ICM; eager root-child construction adds bounded work even on mixed roots. The new atomicity test covers an initialized node. Full checkpoint equality after first-ever failed node allocation is not established: `outcome-cfr.ts:25–28,47` already inserts nodes before deferred delta commit. This is a pre-existing limitation, not an introduced regression. Broad strategy quality, held-out gates and full integration/build remain outside this Standards verdict.

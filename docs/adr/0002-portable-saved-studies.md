# Portable saved studies and paused restoration

Browser library schema 4 stores complete computed snapshots alongside lightweight summaries. A study selection binds the source hand, objective, compute settings and job ID. Server and browser derive the same identity; legacy BB identities remain unchanged. Reopening a selection does not start training or cancel other jobs.

Backups use a ZIP containing one `riverlab-library.json`; legacy JSON schemas 1–3 remain readable. Original hand text reconstructs betting facts before attached strategies are accepted. A deterministic merge preview preserves colliding source files and conflicting hands. The atomic write transaction recomputes that merge against current records; replacing notes/setups/artifacts requires an explicit checkbox.

Imported completed strategies can be reviewed without a running solver. Unfinished imported jobs remain paused until explicit resume, which may restore their completed decisions to the local manager. Existing active, completed or more complete server snapshots are preserved rather than combined with imported histories. Restore validates source context, format and units; imported strategy quality metrics are not independently verified.

This supports portable review without native mid-decision checkpointing or an offline service worker. Archive size is bounded at 128 MB compressed and expanded. Saved-study comparison remains a separate feature.

The separate saved-study comparison feature is now implemented through validated read-only snapshot loading. Its weighting, unit compatibility and missing-data behavior are documented in the system architecture and `docs/validation/study-comparison-2026-10-31.md`; it does not alter this restoration contract.

Local background trainers now have separate server-local checkpoints under ADR 0003. Restoring a library ZIP still restores computed results and pauses unfinished work; it does not import an active trainer or a claim that trainer state is available.

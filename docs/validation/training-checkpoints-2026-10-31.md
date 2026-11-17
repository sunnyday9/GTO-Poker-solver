# Local background training checkpoint validation

This milestone adds mid-decision recovery for both local background engines. Sampled CFR checkpoints contain regret/average-policy tables, RNG state, completed root updates, representative deals and active elapsed time. Exact river checkpoints contain typed regret/sum buffers, cumulative iterations, specification/budget context and elapsed time. Completed result snapshots remain separate.

## Automated evidence

The checkpoint tests establish deterministic continuation, rather than stronger poker strategy:

- Sampled CFR continued with identical random state, regrets, sums and episodes after restoration; malformed data was rejected without partially replacing existing tables.
- Sampled decision restoration preserved root coverage/representatives and produced exactly matching held-out action policies/EVs after equal additional updates. Changed seeds, priors and ICM+PKO payouts were rejected.
- Exact river continuation preserved typed buffers, policies, conditional EVs and exact finite-tree metrics after equal iterations. Invalid buffers, changed specifications/budgets and stale quality caches were handled.
- A full six-player fictional hand interrupted after its first saved update resumed to the same final decision policies as an uninterrupted run.
- A routing fixture confirmed that completed sampled river decisions are reused before training the unfinished cursor, rather than replaying all river decisions.
- Sidecar checks cover typed-buffer persistence, atomic temp-file replacement, identity/checksum rejection, crash recovery, cancelled/late-write isolation, purge, corrupt-file warnings and trainer retirement after completed-result persistence.
- Portable archive restoration strips server-local checkpoint-availability metadata and warnings.

`npm run check` passed all 130 tests across 16 files, including five optional historical-corpus checks, and the production TypeScript/Vite build.

## Actual process recovery

`npx tsx scripts/check-training-recovery.ts` passed using real forked compute processes and isolated caches under `output/training-recovery-PevrCv/`:

| Case | Saved training | Interruption and recovery | Result |
| --- | --- | --- | --- |
| Six-player sampled hand | 6 episodes, 0.005917 passes, 401,499 bytes | User cancellation remained paused; explicit resume restored trainer on attempt 2 | All 6 recorded decisions completed |
| Heads-up river hand | 1 exact river iteration, 1,806,717 bytes | Supervisor shutdown retained queued work; a fresh manager restored the trainer on attempt 2 | All 8 recorded decisions completed |

Both jobs emitted trainer-restored history events and removed obsolete trainer files after final results were saved. The JSON evidence contains checkpoint metadata, attempts, identities and final coverage. These demonstrations are not strategy-quality benchmarks.

The main port-4173 server was restarted with protocol-4 training-checkpoint capability. Its existing 11 saved jobs remained completed, with no cache recovery warnings.

## Browser evidence

Playwright CLI used a disposable profile and isolated server/cache on port 4174. One authored six-player demo was imported through the normal UI. Checks verified saved positive training progress, Stop remaining cancelled, checkpoint status after browser reload, successful Resume with attempt-2 trainer history, and a second explicit Stop. Queue-wide and per-hand checkpoint metadata were visible. The checkpoint HTTP field contained summary data rather than trainer tables.

English and Simplified Chinese controls/status passed at 1512 and 375 pixels, without page horizontal overflow or JavaScript page exceptions. Ignored artifacts are `output/playwright/training-checkpoint-qa.js`, `training-checkpoint-en.png`, `training-checkpoint-zh-1512.png`, `training-checkpoint-zh-375.png` and the deliberately paused isolated `output/training-ui-jobs/` cache. Original user library/cache data was not used for those tests.

## Practical behavior and limits

The worker saves after safe update boundaries, normally every three seconds and before action-EV evaluation, waiting for each write acknowledgment. A crash can repeat work since the latest saved checkpoint. Interrupted EV evaluation restarts; its intermediate rollouts are not checkpointed. Saved active trainer time carries across resumes; the stopped interval is excluded. Existing training budgets are checked at update boundaries, and setup, checkpoint I/O and evaluation can add overhead.

Sidecars are capped at 128 MB and use a request-bound, versioned Node/V8 payload with a SHA-256 checksum and atomic replacement. Engine/model/settings/priors/objective context must match before restoration. Local Node/V8 files are not portable interchange guarantees. Failed/oversized/incompatible checkpoints warn and retain completed decision results; affected training starts over when no compatible state can be used. Breaking trainer/rules changes must version the checkpoint contract.

Library ZIPs and job HTTP responses do not carry active trainer payloads. ZIP restoration does not imply the availability of server-local trainer state. Standalone browser-worker recovery and older enumerating CLI JSON imports are separate workflows. Native acceleration, complete future tournament/bounty dynamics, broader site fixtures, leak review/practice and strategy-quality validation remain open.

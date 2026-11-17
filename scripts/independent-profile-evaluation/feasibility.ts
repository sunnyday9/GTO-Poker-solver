import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus } from 'node:os';
import { developmentPosition, developmentFacingPosition } from './fixtures';
import { compileProfile, referencePlan } from './reference';
import { freezeProfile, verifyContestantGame } from './contestant';
import { evaluateEarlier } from '../independent-earlier-evaluation/profile';

const started = performance.now(), game = compileProfile(developmentPosition), correctness = verifyContestantGame(game), frozenAt = performance.now();
const candidate = freezeProfile(game, 1009, { deadline: started + 60000, maxQueries: 180 });
const freezeMs = performance.now() - frozenAt, evaluation = evaluateEarlier(game, candidate.policy);
const facingGame = compileProfile(developmentFacingPosition), facingCorrectness = verifyContestantGame(facingGame), facingStarted = performance.now();
const facingCandidate = freezeProfile(facingGame, 1009, { deadline: started + 60000, maxQueries: 178 });
const facingFreezeMs = performance.now() - facingStarted;
const msPerQuery = Math.max(freezeMs / candidate.queries, facingFreezeMs / facingCandidate.queries);
const report = { schema: 'independent.profile-feasibility.v1', developmentOnly: true, position: developmentPosition, seed: 1009, referenceHash: game.referenceHash,
  method: 'verified-singleton-Bayes; actual computePolicy remains unchanged',
  sourceHashes: Object.fromEntries(['contestant.ts', 'reference.ts'].map(file => [file, createHash('sha256').update(readFileSync(`scripts/independent-profile-evaluation/${file}`)).digest('hex')])),
  queries: candidate.queries, freezeMs, msPerQuery,
  facingDevelopment: { position: developmentFacingPosition, referenceHash: facingGame.referenceHash, queries: facingCandidate.queries, freezeMs: facingFreezeMs,
    correctness: facingCorrectness, evaluation: evaluateEarlier(facingGame, facingCandidate.policy) },
  estimatedFlopMsPerSeed: msPerQuery * 8104, estimatedTurnMsPerSeed: msPerQuery * 180,
  estimatedSupportedTurnCases20SeedsMs: msPerQuery * (4 * 180 + 2 * 178) * 20,
  plannedFlop: referencePlan({ ...developmentPosition, street: 'flop', board: developmentPosition.board.slice(0, 3) }),
  correctness, evaluation, cpu: cpus()[0]?.model, runtime: process.version, peakRssKiB: process.resourceUsage().maxRSS, elapsedMs: performance.now() - started };
mkdirSync('output/fresh-user-repairs/independent-profile', { recursive: true });
if (existsSync('output/fresh-user-repairs/independent-profile/development-feasibility.json')) {
  mkdirSync('output/fresh-user-repairs/independent-profile/feasibility-history', { recursive: true });
  const old = readFileSync('output/fresh-user-repairs/independent-profile/development-feasibility.json');
  copyFileSync('output/fresh-user-repairs/independent-profile/development-feasibility.json', `output/fresh-user-repairs/independent-profile/feasibility-history/${createHash('sha256').update(old).digest('hex')}.json`);
}
writeFileSync('output/fresh-user-repairs/independent-profile/development-feasibility.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));

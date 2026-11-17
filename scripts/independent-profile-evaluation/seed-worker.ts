import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { heldOutPositions } from './fixtures';
import { compileProfile } from './reference';
import { freezeProfile, verifyContestantGame } from './contestant';
import { evaluateEarlier } from '../independent-earlier-evaluation/profile';
import { ProfileResourceError } from './contract';

const [id, seedText, directory] = process.argv.slice(2), seed = Number(seedText), started = performance.now();
const manifest = JSON.parse(readFileSync('output/fresh-user-repairs/independent-profile/manifest.json', 'utf8'));
const pin = manifest.fixtures.find((fixture: { id: string }) => fixture.id === id), position = heldOutPositions.find(position => position.id === id);
if (!pin || !position || !Number.isSafeInteger(seed) || !manifest.seeds.includes(seed)) throw new Error('Worker requested unpinned input/seed.');
const hashFile = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
function checkPins() { for (const [path, hash] of Object.entries(manifest.allSourceHashes)) if (hashFile(path) !== hash) throw new Error(`Worker source identity mismatch:${path}`); }
checkPins();
const rowsPath = resolve(directory, `${seed}.records.jsonl`), resultPath = resolve(directory, `${seed}.json`), policyPath = resolve(directory, `${seed}.policy.json`);
writeFileSync(rowsPath, '');
let completedQueries = 0;
try {
  const game = compileProfile(position);
  if (game.referenceHash !== pin.referenceHash) throw new Error('Worker/reference hash mismatch.');
  const correctness = verifyContestantGame(game);
  const candidate = freezeProfile(game, seed, { deadline: started + 59000, maxQueries: 10000, onRow: row => {
    appendFileSync(rowsPath, JSON.stringify(row) + '\n'); completedQueries++;
  } });
  const independent = evaluateEarlier(game, candidate.policy);
  const actionComparisons = Object.entries(independent.actionValues ?? {}).flatMap(([informationSet, values]) => {
    const actions = Object.keys(values);
    return actions.flatMap((left, i) => actions.slice(i + 1).map(right => {
      const gap = values[left] - values[right];
      return { informationSet, left, right, gap, interval95: [gap, gap], halfWidth: 0, resolved: gap !== 0,
        method: 'Exact complete matched remaining-deck expectation; zero chance-sampling error.' };
    }));
  });
  checkPins();
  writeFileSync(policyPath, JSON.stringify(candidate.policy));
  const result = { id, seed, status: 'evaluated', completeProfile: true, independent, sumOfGains: independent.gains?.reduce((sum, gain) => sum + gain, 0),
    actionComparisons, correctness, queries: candidate.queries, requiredQueries: game.informationSets.size,
    publicBeliefChecks: candidate.publicBeliefChecks, policyHash: candidate.policyHash, referenceHash: game.referenceHash, gameHash: game.gameHash,
    rowsPath, policyPath, elapsedMs: performance.now() - started, peakRssKiB: process.resourceUsage().maxRSS, ordinarySupport: 'unvalidated',
    scope: 'Restricted two-actor betting tree (one-chip checking root or three-chip facing-bet root with short raise), singleton public ranges, matched complete remaining-deck chance; actual default32 policy.' };
  writeFileSync(resultPath, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ id, seed, status: result.status, queries: candidate.queries, completeProfileGate: independent.completeProfileGate, elapsedMs: result.elapsedMs }));
} catch (error) {
  const result = { id, seed, status: error instanceof ProfileResourceError ? 'resource-exit' : 'incomplete', completeProfile: false, completeProfileGate: 'not-evaluated', completedQueries,
    error: error instanceof Error ? error.message : String(error), resourceCounts: error instanceof ProfileResourceError ? error.counts : undefined,
    rowsPath, elapsedMs: performance.now() - started };
  writeFileSync(resultPath, JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result)); process.exitCode = error instanceof ProfileResourceError ? 2 : 1;
}

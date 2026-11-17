import { describe, expect, it } from 'vitest';
import { developmentPosition, developmentFacingPosition, heldOutPositions } from '../scripts/independent-profile-evaluation/fixtures';
import { compileProfile, referencePlan } from '../scripts/independent-profile-evaluation/reference';
import { freezeProfile, queryForInfo, verifyContestantGame } from '../scripts/independent-profile-evaluation/contestant';
import type { ProfileRow } from '../scripts/independent-profile-evaluation/contestant';
import { spawnBounded, runBoundedResult } from '../scripts/independent-profile-evaluation/execution';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { controls } from '../scripts/independent-profile-evaluation/controls';

describe('matched full-chance two-actor finite profiles', () => {
  it('enumerates all44 turn rivers and both actors, including check-through counterfactuals', () => {
    const game = compileProfile(developmentPosition);
    expect(game.worlds).toHaveLength(44);
    expect(game.informationSets.size).toBe(180);
    expect(new Set([...game.informationSets.values()].map(info => info.actor))).toEqual(new Set([0, 1]));
    expect(game.measurement).toBe('complete-finite-profile');
    expect([...game.informationSets.values()].some(info => info.board.length === 5 && info.state.history.slice(-3).join(';') === '1:check;0:check;/')).toBe(true);
  });
  it('declares preflop full-chance resource requirements instead of replacing them with tiny support', () => {
    const position = heldOutPositions[0], plan = referencePlan(position);
    expect(plan.chanceWorlds).toBe(34246080);
    expect(() => compileProfile(position)).toThrow('full-chance');
  });
  it('settles literal fold and showdown examples in chips and baseline-adjusted prize units', () => {
    for (const [objective, fold, showdown] of [['chip-ev', [-2, 2], [3, -3]], ['icm', [-20, 20], [30, -30]]] as const) {
      const game = compileProfile({ ...developmentPosition, objective });
      const root = game.worlds[0].root;
      if ('utility' in root || 'utility' in root.actions['r:1']) throw new Error('Expected both actors to choose.');
      expect(root.actions['r:1'].actions.fold).toEqual({ utility: fold });
      expect(root.actions['r:1'].actions.call).toEqual({ utility: showdown });
      expect(verifyContestantGame(game)).toEqual({ terminals: 396, correctnessGate: true });
    }
  });
  it('keeps actor queries public and detects bad, mismatched, partial and missing zero-reach policies', () => {
    const game = compileProfile(developmentPosition), first = game.informationSets.values().next().value!;
    const query = queryForInfo(game, first, 1009);
    expect(Object.keys(query).sort()).toEqual(['belief', 'identity', 'model', 'objective', 'own', 'payouts', 'pending', 'seed']);
    expect(Object.keys(query.model).sort()).toEqual(['actor', 'actors', 'board', 'config', 'cursor', 'data', 'recordedAction', 'schema', 'street']);
    expect(query.own).toHaveLength(2);
    expect(query.pending).toEqual([]);
    expect(controls().detected).toBe(true);
  });
  it('exports actual default32 actor policies and rejects an incomplete counterfactual profile', () => {
    const game = compileProfile(developmentPosition), first = game.informationSets.values().next().value!;
    const query = queryForInfo(game, first, 1009);
    expect(query.model.actor).toBe(1);
    expect(query.model.board).toHaveLength(4);
    const rows: unknown[] = [];
    expect(() => freezeProfile(game, 1009, { deadline: performance.now() + 10000, maxQueries: 1, onRow: row => rows.push(row) })).toThrow('query cap');
    expect(rows).toHaveLength(1);
    expect((rows[0] as { record: { passes: number } }).record.passes).toBe(32);
  });
  it('singleton Bayes shortcut preserves actual public posteriors and unchanged policy DTOs', () => {
    const game = compileProfile(developmentPosition), audited: ProfileRow[] = [], optimized: ProfileRow[] = [];
    for (const [auditPublicModels, rows] of [[true, audited], [false, optimized]] as const) {
      expect(() => freezeProfile(game, 1009, { deadline: performance.now() + 10000, maxQueries: 1, auditPublicModels, onRow: row => rows.push(row) })).toThrow('query cap');
    }
    expect(audited[0].actionLikelihoods!.every(frequency => frequency > 0)).toBe(true);
    expect(optimized[0].publicPasses).toBe(32);
    expect(optimized[0].posteriorHashes).toEqual(audited[0].posteriorHashes);
    expect(optimized[0].queryHash).toBe(audited[0].queryHash);
    expect(optimized[0].record.distribution).toEqual(audited[0].record.distribution);
  });
  it('hard-stops a CPU-bound child independently of worker cooperative deadline checks', async () => {
    const result = await spawnBounded(['-e', 'for (;;) {}'], 100);
    expect(result.status).toBe('timeout');
    expect(result.elapsedMs).toBeLessThan(3000);
  });
  it('rejects an evaluated JSON file written by a worker that exits unsuccessfully', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'profile-worker-'));
    try {
      const resultPath = join(directory, 'result.json');
      const worker = "require('node:fs').writeFileSync(process.argv[1],JSON.stringify({status:'evaluated',completeProfile:true,independent:{gains:[0,0],completeProfileGate:true}}));process.exit(7)";
      const output = await runBoundedResult(['-e', worker, resultPath], 3000, resultPath);
      expect(output.execution.status).toBe('finished');
      expect(output.execution.code).toBe(7);
      expect(output.result).toBeUndefined();
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it('exports a genuine facing-bet profile with a short raise and two-player continuation', () => {
    const position = { ...developmentPosition, stack: 7, facingBet: 2 as const };
    const game = compileProfile(position), root = game.worlds[0].root;
    if ('utility' in root) throw new Error('Expected an active actor.');
    expect(root.actor).toBe(0);
    expect(Object.keys(root.actions)).toEqual(['fold', 'call', 'r:3']);
    expect(game.root.state.remaining).toEqual([3, 1]);
    expect(game.root.state.currentBet).toBe(2);
    expect(game.startingPot).toBe(10);
    expect(game.informationSets.size).toBe(178);
    expect(verifyContestantGame(game)).toEqual({ terminals: 352, correctnessGate: true });
    expect(root.actions.fold).toEqual({ utility: [-4, 4] });
  });
  it('uses the shipped actual policy at a public facing-bet actor query', () => {
    const game = compileProfile(developmentFacingPosition), rows: ProfileRow[] = [];
    expect(() => freezeProfile(game, 1009, { deadline: performance.now() + 10000, maxQueries: 1, auditPublicModels: true, onRow: row => rows.push(row) })).toThrow('query cap');
    expect(rows[0].actor).toBe(0);
    expect(rows[0].record.distribution.map(action => action.id)).toEqual(['fold', 'call', 'r:3']);
    expect(rows[0].record.passes).toBe(32);
    expect(rows[0].actionLikelihoods!.every(value => value > 0)).toBe(true);
    expect(rows[0].posteriorHashes).toHaveLength(3);
  });
});

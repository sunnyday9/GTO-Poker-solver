import type { Hand } from '../domain/types';
import { isDecision } from '../domain/types';
import { replay } from '../domain/replay';
import { card } from '../solver/cards';
import { Deal, HoldemState } from '../solver/holdem';
import type { BrowserSolveSnapshot } from '../solver/browser-session';
import type { NodeStrategy } from '../solver/node-strategy';
import { formFromReplay, parseSolveForm } from '../ui/solve-conditions';
import type { SolveForm } from '../ui/solve-conditions';
import { DEMO_TEXT } from '../demo';
import { parseText } from '../domain/parser';

export interface RiverRoot { cursor: number; actors: [string, string]; form: SolveForm }
export interface AnalysisResult { summary: BrowserSolveSnapshot; nodes: Record<string, NodeStrategy>; errors: Record<string, string> }
export interface HandAnalysis {
  handId: string; handIdentity: string; rootCursor: number; form: SolveForm;
  origin: 'demo-study-ranges' | 'user-configured'; updatedAt: string; result?: AnalysisResult;
}
export const pathKey = (path: readonly string[]) => JSON.stringify(path);
export const handIdentity = (hand: Hand) => JSON.stringify([hand.id, hand.tournamentId, hand.parserVersion, hand.raw]);
export const analysisKey = (record: HandAnalysis) => JSON.stringify([record.handIdentity, record.rootCursor, parseSolveForm(record.form)]);

function rootState(hand: Hand, root: RiverRoot, form = root.form): HoldemState {
  const { specification } = parseSolveForm({ ...form, oopRange: form.oopRange || 'ALL', ipRange: form.ipRange || 'ALL' });
  const board = specification.board.map(card), unused = Array.from({ length: 52 }, (_, i) => i).filter(c => !board.includes(c));
  return HoldemState.river({ ...specification, ante: 0 }, new Deal([unused.slice(0, 2), unused.slice(2, 4)], board, false), specification.pot);
}
function eventAction(event: Hand['events'][number]): string {
  return event.kind === 'bet' ? `r:${event.amount}` : event.kind === 'raise' ? `r:${event.to}` : event.kind;
}

function findRoot(hand: Hand): { root: RiverRoot | null; reason: string } {
  const index = hand.events.findIndex(e => e.kind === 'street' && e.street === 'river');
  if (index < 0) {
    const street = hand.events.filter(e => isDecision(e)).at(-1)?.street ?? 'preflop';
    return { root: null, reason: `This hand ended on ${street}. The current engine solves heads-up river decisions; earlier streets are not supported yet.` };
  }
  const cursor = index + 1, state = replay(hand, cursor), live = state.players.filter(p => !p.folded);
  if (live.filter(p => p.stack > 0).length < 2) return { root: null, reason: 'This is an all-in runout. No river betting decision remains to solve.' };
  if (live.length !== 2) return { root: null, reason: `This river has ${live.length} players. Multiway solving is not supported yet.` };
  const order = [...live].sort((a, b) => ((a.seat - hand.button - 1 + hand.capacity) % hand.capacity) - ((b.seat - hand.button - 1 + hand.capacity) % hand.capacity));
  const root: RiverRoot = { cursor, actors: [order[0].name, order[1].name], form: { ...formFromReplay(hand, state), oopRange: '', ipRange: '' } };
  let publicState = rootState(hand, root); const sizes: number[] = []; let aggressions = 0;
  for (const event of hand.events.slice(cursor)) if (isDecision(event)) {
    if (publicState.player < 0 || event.player !== root.actors[publicState.player]) break;
    const action = eventAction(event);
    if (action.startsWith('r:')) {
      const fraction = (Number(action.slice(2)) - publicState.data.currentBet) / (publicState.pot + publicState.callCost) * 100;
      if (fraction > 0 && fraction <= 1000 && !sizes.some(n => Math.abs(n - fraction) < 1e-9)) sizes.push(fraction);
      aggressions++;
    }
    try { publicState = publicState.child(action); } catch { break; }
  }
  root.form.betSizes = [...sizes, 50, 100].filter((n, i, all) => all.indexOf(n) === i).slice(0, 3).map(n => String(n)).join(', ');
  root.form.aggressions = String(Math.max(2, Math.min(3, aggressions)));
  return { root, reason: '' };
}
export function riverRoot(hand: Hand): { root: RiverRoot | null; reason: string } {
  try { return findRoot(hand); }
  catch (error) { return { root: null, reason: error instanceof Error ? error.message : String(error) }; }
}

/** Replay matching is exact: never round an observed wager to a nearby configured action. */
export function replayPath(hand: Hand, record: HandAnalysis, cursor: number): { path: string[]; error: string } {
  const eligibility = riverRoot(hand), root = eligibility.root;
  if (!root) return { path: [], error: eligibility.reason };
  if (handIdentity(hand) !== record.handIdentity || root.cursor !== record.rootCursor) return { path: [], error: 'This analysis belongs to a different hand or root.' };
  if (cursor < root.cursor) return { path: [], error: 'This analysis starts on the river. Jump to the analysed river decision to view it.' };
  let state = rootState(hand, root, record.form); const path: string[] = [];
  for (const event of hand.events.slice(root.cursor, cursor)) if (isDecision(event)) {
    if (state.player < 0 || event.player !== root.actors[state.player]) return { path, error: 'The recorded action order does not match this solver root.' };
    const action = eventAction(event);
    if (!state.actions().includes(action)) return { path, error: `Recorded action ${action} is outside the configured betting tree. Edit the bet sizes or inspect the river start.` };
    try { state = state.child(action); } catch (error) { return { path, error: error instanceof Error ? error.message : String(error) }; }
    path.push(action);
  }
  return { path, error: '' };
}
export function recordedPaths(hand: Hand, record: HandAnalysis): string[][] {
  const unique = new Map<string, string[]>([['[]', []]]);
  for (let cursor = record.rootCursor; cursor <= hand.events.length; cursor++) {
    if (cursor !== record.rootCursor && !isDecision(hand.events[cursor - 1])) continue;
    const query = replayPath(hand, record, cursor);
    if (!query.error) unique.set(pathKey(query.path), query.path);
  }
  return [...unique.values()];
}
export function analysisCursor(hand: Hand): number {
  const root = riverRoot(hand).root;
  if (!root) return Math.max(0, hand.events.findIndex(isDecision));
  const hero = hand.events.findIndex((e, i) => i >= root.cursor && e.player === hand.hero && isDecision(e));
  return hero >= 0 ? hero : root.cursor;
}
export function configureHand(hand: Hand, form: SolveForm, origin: HandAnalysis['origin'] = 'user-configured'): HandAnalysis {
  const root = riverRoot(hand).root;
  if (!root) throw new Error(riverRoot(hand).reason);
  for (const key of ['board', 'pot', 'oopStack', 'ipStack', 'bigBlind'] as const) if (form[key] !== root.form[key]) throw new Error('Recorded board, pot, stacks and minimum bet must match the hand. Use the separate solver for a custom spot.');
  parseSolveForm(form);
  return { handId: hand.id, handIdentity: handIdentity(hand), rootCursor: root.cursor, form: { ...form }, origin, updatedAt: new Date().toISOString() };
}
const demos = parseText(DEMO_TEXT, 'authored-demo.txt', '', true).hands;
export function demoAnalysis(hand: Hand): HandAnalysis | null {
  if (!hand.demo || !demos.some(d => d.id === hand.id && d.raw === hand.raw)) return null;
  const root = riverRoot(hand).root;
  return root ? configureHand(hand, { ...root.form, oopRange: 'ALL', ipRange: 'ALL' }, 'demo-study-ranges') : null;
}
export function usableResult(record: HandAnalysis): boolean {
  const result = record.result;
  return !!result && !!result.nodes?.['[]'] && !!result.errors && result.summary?.schema === 'riverlab.web-solve.v2' && result.summary.engine === 'range-vector-ts-cfr-v1'
    && result.summary.phase !== 'running' && JSON.stringify(result.summary.specification) === JSON.stringify(parseSolveForm(record.form).specification)
    && result.summary.iterations > 0 && Number.isFinite(result.summary.quality?.exploitability);
}

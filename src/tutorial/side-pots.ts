import { card, rankHand } from '../solver/cards';

export type ShowdownPlayer = { id: string; contribution: number; hole: string[]; folded?: boolean };
export type PotTier = { amount: number; contributors: string[]; eligible: string[]; winners: string[] };
/** Educational single-board settlement. Fractional BB splits have no odd-chip rule. */
export function settlePots(board: string[], players: ShowdownPlayer[]) {
  if (board.length !== 5 || players.length < 2 || new Set(players.map(p=>p.id)).size !== players.length
    || players.some(p=>!p.id || !Number.isFinite(p.contribution) || p.contribution < 0 || p.hole.length !== 2)) throw Error('Invalid showdown inputs');
  const physical = [...board,...players.flatMap(p=>p.hole)].map(card);
  if (new Set(physical).size !== physical.length) throw Error('Duplicate physical cards');
  const ranks = Object.fromEntries(players.map(p=>[p.id,rankHand([...board,...p.hole].map(card))]));
  const awards = Object.fromEntries(players.map(p=>[p.id,0])), returns = { ...awards };
  const tiers: PotTier[] = []; let previous = 0;
  for (const level of [...new Set(players.map(p=>p.contribution).filter(c=>c>0))].sort((a,b)=>a-b)) {
    const contributors = players.filter(p=>p.contribution >= level), amount = (level-previous)*contributors.length;
    previous = level;
    if (contributors.length === 1) { returns[contributors[0].id] += amount; continue; }
    const eligible = contributors.filter(p=>!p.folded);
    if (!eligible.length) throw Error('No eligible live player');
    const best = Math.max(...eligible.map(p=>ranks[p.id])), winners = eligible.filter(p=>ranks[p.id]===best).map(p=>p.id);
    winners.forEach(id=>{ awards[id] += amount/winners.length; });
    tiers.push({ amount,contributors:contributors.map(p=>p.id),eligible:eligible.map(p=>p.id),winners });
  }
  return { tiers, awards, returns, ranks, total: players.reduce((sum,p)=>sum+p.contribution,0) };
}
export const bountyShowdown = {
  board: ['2c','5d','7h','9s','Jc'],
  players: [
    { id:'A',contribution:5,hole:['3c','4d'] }, { id:'B',contribution:8,hole:['Js','Jd'] },
    { id:'C',contribution:12,hole:['9h','9d'] }, { id:'D',contribution:12,hole:['7c','7d'] },
  ],
};
export const bountySettlement = settlePots(bountyShowdown.board,bountyShowdown.players);

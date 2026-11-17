import { Deal, HoldemState, validateConfig,CURRENT_BETTING_RULES,effectiveBettingRules } from '../solver/holdem';
import type { HoldemConfig, Settlement,BettingRules } from '../solver/holdem';
import { Random } from '../solver/game';
import { cardText } from '../solver/cards';
import { legacyPracticeSettlement } from './legacy-settlement';
import type { DecisionModel } from '../analysis/session-model';
import { validateBelief } from './belief';
import type { PublicBelief,PublicAction } from './belief';

export const PRACTICE_KEY = 'riverlab-final-table-v1';
export interface Setup { seats: 6 | 9; hero: number; stacks: number[]; smallBlind: number; bigBlind: number; ante: number; payouts: number[]; objective: 'chip-ev' | 'icm' }
export interface PolicyRecord { engine: 'outcome-cfr-abstract-v1'|'general-profile-outcome-mccfr-v1'|'general-profile-hybrid-cfr-v2'|'general-range-dcfr-v3'|'general-range-dcfr-v4'|'general-range-dcfr-v5'|'general-range-dcfr-v6'|'general-range-dcfr-v7'|'general-range-dcfr-v8'|'general-range-dcfr-v9';revision?:'public-belief-response-v2'|'public-belief-terminal-root-v3'|'shared-general-profile-v1'|'shared-general-profile-v2'|'shared-general-profile-v3'|'shared-general-profile-v4'|'shared-general-profile-v5'|'shared-general-profile-v6'|'shared-general-profile-v7'|'shared-general-profile-v8'|'shared-general-profile-v9';solver?:{coverageBasis?:'declared-public-tree'|'encountered-public-tree'|'sampled-visits';budgetMs:number;informationSets:number;rootCovered:number;rootTotal:number;phase:'running'|'time-budget'|'update-budget'|'resource-limit';traversal?:'adaptive-action-sampling'|'external-action-sampling'|'full-action-chance-sampling'|'outcome-sampling'|'range-vector-full-chance'|'range-vector-public-chance'|'range-vector-public-outcome';selectedRowSource:'trained-average'|'uniform-untrained'};bettingRules?:BettingRules;rangeCoverage?:number; objective: Setup['objective']; episodes: number; passes: number; elapsedMs: number; fallback: number; rootVisits: number; quality: 'unmeasured'; supplied?: boolean; distribution: { id: string; frequency: number }[] }
function validSolverMetadata(value:PolicyRecord['solver']):boolean{return !!value&&(value.coverageBasis===undefined||['declared-public-tree','encountered-public-tree','sampled-visits'].includes(value.coverageBasis))&&Number.isSafeInteger(value.budgetMs)&&value.budgetMs>=50&&value.budgetMs<=30000&&Number.isSafeInteger(value.informationSets)&&value.informationSets>=0&&Number.isSafeInteger(value.rootCovered)&&Number.isSafeInteger(value.rootTotal)&&value.rootTotal>=1&&value.rootTotal<=1326&&value.rootCovered>=0&&value.rootCovered<=value.rootTotal&&['running','time-budget','update-budget','resource-limit'].includes(value.phase)&&['trained-average','uniform-untrained'].includes(value.selectedRowSource);}
function validPolicyMethod(r:PolicyRecord):boolean{
 if(r.engine==='outcome-cfr-abstract-v1')return r.revision===undefined||['public-belief-response-v2','public-belief-terminal-root-v3'].includes(r.revision);
 if(!validSolverMetadata(r.solver))return false;
 if(r.engine==='general-profile-outcome-mccfr-v1')return r.revision==='shared-general-profile-v1';
 if(r.engine==='general-profile-hybrid-cfr-v2')return r.revision==='shared-general-profile-v2'&&['full-action-chance-sampling','outcome-sampling'].includes(r.solver?.traversal??'');
 if(r.engine==='general-range-dcfr-v3')return r.revision==='shared-general-profile-v3'&&['full-action-chance-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
 if(r.engine==='general-range-dcfr-v4')return r.revision==='shared-general-profile-v4'&&['full-action-chance-sampling','external-action-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
 if(r.engine==='general-range-dcfr-v5')return r.revision==='shared-general-profile-v5'&&['full-action-chance-sampling','external-action-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
 if(r.engine==='general-range-dcfr-v6')return r.revision==='shared-general-profile-v6'&&['full-action-chance-sampling','external-action-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
 if(r.engine==='general-range-dcfr-v7')return r.revision==='shared-general-profile-v7'&&['full-action-chance-sampling','external-action-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
 if(r.engine==='general-range-dcfr-v8')return r.revision==='shared-general-profile-v8'&&['adaptive-action-sampling','full-action-chance-sampling','external-action-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
 return r.engine==='general-range-dcfr-v9'&&r.bettingRules!==undefined&& r.revision==='shared-general-profile-v9'&&['adaptive-action-sampling','full-action-chance-sampling','external-action-sampling','outcome-sampling','range-vector-full-chance','range-vector-public-chance','range-vector-public-outcome'].includes(r.solver?.traversal??'');
}
export interface Move { actor: number; action: string; street: number; board: number[]; hole: number[]; pot: number; call: number; remaining: number[]; policy?: PolicyRecord }
export interface PracticeHand { number: number; seats: number[]; config: HoldemConfig; holes: number[][]; board: number[]; policySeed: number; moves: Move[];belief?:PublicBelief;settlementRules?:'contribution-tiers-v1'|'eligible-pots-v2' }
export interface Finish { seat: number; place: number; prize: number }
export interface Session { schema: 'riverlab.practice.v1'; id: string; setup: Setup; stacks: number[]; button: number; finishes: Finish[]; hands: PracticeHand[] }
export interface ActorQuery { identity: string; model: DecisionModel; own: number[]; payouts: number[]; objective: Setup['objective']; seed: number;belief?:PublicBelief;pending?:PublicAction[] }
export function defaults(seats: 6 | 9 = 6): Setup { return { seats, hero: 0, stacks: Array(seats).fill(2000), smallBlind: 25, bigBlind: 50, ante: 5, payouts: [1000,650,450,300,200,100,80,60,40].slice(0,seats), objective: 'icm' }; }
export function validateSetup(s: Setup): void {
  if (![6,9].includes(s.seats) || s.stacks.length !== s.seats || !Number.isInteger(s.hero) || s.hero < 0 || s.hero >= s.seats || !['chip-ev','icm'].includes(s.objective)) throw new Error('Invalid practice setup.');
  validateConfig({ stacks: s.stacks, button: 0, smallBlind: s.smallBlind, bigBlind: s.bigBlind, ante: s.ante, betSizes: [.5,1], maxAggressions: null });
  if (s.payouts.length !== s.seats || s.payouts.some((p,i)=>!Number.isSafeInteger(p)||p<0||(i>0&&p>s.payouts[i-1])) || !s.payouts[0] || !Number.isSafeInteger(s.payouts.reduce((a,b)=>a+b,0))) throw new Error('Provide descending nonnegative payouts for every seat.');
}
function entropy(): number { return crypto.getRandomValues(new Uint32Array(1))[0]; }
export function current(s: Session): PracticeHand { return s.hands[s.hands.length-1]; }
export function stateOf(h: PracticeHand, cursor = h.moves.length): HoldemState {
  let state = HoldemState.initial(h.config, new Deal(h.holes,h.board));
  for (const move of h.moves.slice(0,cursor)) { if (state.player !== move.actor) throw new Error('Practice action order mismatch.'); state = state.child(move.action); }
  return state;
}
function dealHand(s: Session, random: Random, policySeed: number): PracticeHand {
  const seats = s.stacks.flatMap((v,i)=>v>0?[i]:[]), cards = random.deal(seats.length*2+5);
  return { number: s.hands.length+1, seats, config: { stacks: seats.map(i=>s.stacks[i]), button: seats.indexOf(s.button), smallBlind:s.setup.smallBlind,bigBlind:s.setup.bigBlind,ante:s.setup.ante,betSizes:[.5,1],maxAggressions:null,bettingRules:CURRENT_BETTING_RULES }, holes: seats.map((_,i)=>cards.slice(i*2,i*2+2)), board: cards.slice(seats.length*2), policySeed, moves: [],settlementRules:'eligible-pots-v2' };
}
export function start(setup: Setup, random = new Random(entropy()), policySeed = entropy()): Session {
  validateSetup(setup);
  const s: Session = { schema:'riverlab.practice.v1', id:crypto.randomUUID(),setup:structuredClone(setup),stacks:[...setup.stacks],button:0,finishes:[],hands:[] };
  s.hands.push(dealHand(s,random,policySeed)); return settleSession(s);
}
export function identity(s: Session): string { const h=current(s); return `${s.id}:${h.number}:${h.moves.length}:${stateOf(h).player}`; }
export function actorQuery(s: Session): ActorQuery {
  const h=current(s),state=stateOf(h),p=state.player;
  if(p<0)throw new Error('No acting player.');
  // Explicit allowlist: no Deal, other holes, runout, deal seed or past showdown enters this DTO.
  const modelAt=(cursor:number,recordedAction:string):DecisionModel=>{const at=stateOf(h,cursor);return {schema:'riverlab.decision.v1',cursor,street:(['preflop','flop','turn','river'] as const)[at.data.street],actor:at.player,actors:h.seats.map(i=>`Seat ${i+1}`),board:at.deal.visibleBoard(at.data.street).map(cardText),config:structuredClone(h.config),data:structuredClone(at.data),recordedAction};};
  const pending=h.moves.slice(h.belief?.cursor??0).map((move,i)=>{const cursor=(h.belief?.cursor??0)+i;return {model:modelAt(cursor,move.action),action:move.action,seed:(h.policySeed+cursor*7919)>>>0};});
  return {identity:identity(s),own:[...h.holes[p]],seed:(h.policySeed+h.moves.length*7919)>>>0,objective:s.setup.objective,payouts:s.setup.payouts.slice(0,h.seats.length),belief:h.belief?structuredClone(h.belief):undefined,pending,
    model:modelAt(h.moves.length,state.callCost?'call':'check')};
}
export function finished(s: Session): boolean { return s.stacks[s.setup.hero]===0 || s.stacks.filter(v=>v>0).length===1; }
export function act(s: Session, action: string, policy?: PolicyRecord, expected=identity(s),belief?:PublicBelief): Session {
  if(expected!==identity(s))throw new Error('Stale practice decision.');
  const h=current(s),state=stateOf(h); state.child(action); // Validates arbitrary integer wagers, independent of AI sizing abstraction.
  if(policy&&effectiveBettingRules(policy)!==effectiveBettingRules(h.config))throw new Error('Policy betting rules mismatch.');
  const move:Move={actor:state.player,action,street:state.data.street,board:[...state.deal.visibleBoard(state.data.street)],hole:[...h.holes[state.player]],pot:state.pot,call:state.callCost,remaining:[...state.data.remaining],policy};
  if(belief)validateBelief(belief,h.seats.length,state.child(action).data.history,h.moves.length+1,s.setup.objective);
  const next={...s,hands:[...s.hands.slice(0,-1),{...h,moves:[...h.moves,move],belief:belief??h.belief}]};
  return settleSession(next);
}
function settleSession(s:Session):Session{
  const h=current(s),terminal=stateOf(h),next={...s,stacks:[...s.stacks],finishes:[...s.finishes]};
  if(terminal.player<0){
    const result=handSettlement(h,terminal); next.stacks=[...s.stacks];h.seats.forEach((seat,i)=>next.stacks[seat]=result.stacks[i]);
    const survivors=next.stacks.filter(v=>v>0).length;
    const busts=h.seats.filter(seat=>next.stacks[seat]===0).sort((a,b)=>s.stacks[b]-s.stacks[a]);
    next.finishes=[...s.finishes];
    for(let i=0;i<busts.length;){let end=i+1;while(end<busts.length&&s.stacks[busts[end]]===s.stacks[busts[i]])end++;
      const prize=busts.slice(i,end).reduce((sum,_,offset)=>sum+s.setup.payouts[survivors+i+offset],0)/(end-i);
      busts.slice(i,end).forEach(seat=>next.finishes.push({seat,place:survivors+i+1,prize}));i=end;
    }
    if(survivors===1)next.finishes.push({seat:next.stacks.findIndex(v=>v>0),place:1,prize:s.setup.payouts[0]});
  }
  return next;
}
export function nextHand(s: Session, random=new Random(entropy()), policySeed=entropy()): Session {
  if(stateOf(current(s)).player>=0||finished(s))throw new Error('Finish this hand before dealing.');
  let button=s.button;do{button=(button+1)%s.setup.seats;}while(!s.stacks[button]);
  const next={...s,button,hands:s.hands.map(({belief:_,...hand})=>hand)}; next.hands.push(dealHand(next,random,policySeed));return settleSession(next);
}
function handSettlement(h:PracticeHand,state:HoldemState):Settlement{return h.settlementRules==='eligible-pots-v2'?state.settle():legacyPracticeSettlement(state);}
export function resultOf(h:PracticeHand):Settlement|undefined{const state=stateOf(h);return state.player<0?handSettlement(h,state):undefined;}
/** Restore via legal replay, never trust cached stacks/finishes or supplied decision-time cards. */
export function restore(raw:string):Session{
  if(raw.length>8_000_000)throw new Error('Practice save is too large.');
  const value=JSON.parse(raw) as Session;
  if(value?.schema!=='riverlab.practice.v1'||typeof value.id!=='string'||!Array.isArray(value.hands)||!value.hands.length||value.hands.length>2000)throw new Error('Unsupported practice save.');
  validateSetup(value.setup);
  let rebuilt:Session={schema:value.schema,id:value.id,setup:value.setup,stacks:[...value.setup.stacks],button:0,finishes:[],hands:[]};
  for(const h of value.hands){
    if(rebuilt.hands.length){if(stateOf(current(rebuilt)).player>=0||finished(rebuilt))throw new Error('Invalid hand sequence.');do{rebuilt.button=(rebuilt.button+1)%rebuilt.setup.seats;}while(!rebuilt.stacks[rebuilt.button]);}
    const seats=rebuilt.stacks.flatMap((v,i)=>v>0?[i]:[]);
    if(h.config)effectiveBettingRules(h.config);
    const config:HoldemConfig={stacks:seats.map(i=>rebuilt.stacks[i]),button:seats.indexOf(rebuilt.button),smallBlind:rebuilt.setup.smallBlind,bigBlind:rebuilt.setup.bigBlind,ante:rebuilt.setup.ante,betSizes:[.5,1],maxAggressions:null,...(h.config?.bettingRules===undefined?{}:{bettingRules:h.config.bettingRules})};
    if(h.number!==rebuilt.hands.length+1||JSON.stringify(h.config)!==JSON.stringify(config)||JSON.stringify(h.seats)!==JSON.stringify(seats)||!Number.isSafeInteger(h.policySeed)||!Array.isArray(h.moves)||h.moves.length>512)throw new Error('Invalid practice hand.');
    if(h.settlementRules!==undefined&&!['contribution-tiers-v1','eligible-pots-v2'].includes(h.settlementRules))throw new Error('Invalid settlement rules.');
    new Deal(h.holes,h.board);
    rebuilt=settleSession({...rebuilt,hands:[...rebuilt.hands,{...h,config,settlementRules:h.settlementRules??'contribution-tiers-v1',moves:[]}]});
    for(const m of h.moves){if(stateOf(current(rebuilt)).player!==m.actor)throw new Error('Invalid actor.');
      const r=m.policy;
      if(r&&effectiveBettingRules(r)!==effectiveBettingRules(config))throw new Error('Invalid policy metadata: betting rules mismatch.');
      if(r&&(r.rangeCoverage!==undefined&&(!Number.isFinite(r.rangeCoverage)||r.rangeCoverage<0||r.rangeCoverage>1+1e-8)))throw new Error('Invalid policy range coverage.');
      if(r&&(!validPolicyMethod(r)||r.objective!==value.setup.objective||r.quality!=='unmeasured'||![r.episodes,r.passes,r.elapsedMs,r.rootVisits].every(n=>Number.isFinite(n)&&n>=0)||!Number.isFinite(r.fallback)||r.fallback<0||r.fallback>1||!Array.isArray(r.distribution)||r.distribution.length>16||!r.distribution.length||r.distribution.some(a=>typeof a.id!=='string'||!Number.isFinite(a.frequency)||a.frequency<0)||Math.abs(r.distribution.reduce((a,b)=>a+b.frequency,0)-1)>1e-8))throw new Error('Invalid policy metadata.');
      rebuilt=act(rebuilt,m.action,r?{...r,supplied:true}:undefined);
    }
    if(h.belief){if(!Number.isSafeInteger(h.belief.cursor)||h.belief.cursor<0||h.belief.cursor>h.moves.length)throw new Error('Invalid belief cursor.');const prefix=stateOf(current(rebuilt),h.belief.cursor);validateBelief(h.belief,seats.length,prefix.data.history,h.belief.cursor,value.setup.objective);current(rebuilt).belief=structuredClone(h.belief);}
    if(stateOf(current(rebuilt)).player>=0)current(rebuilt).settlementRules='eligible-pots-v2';
    // Metadata is supplied evidence on restore; do not let it execute actions or drive training.
  }
  return rebuilt;
}
export function reviewExport(s: Session): string {
  return JSON.stringify({schema:'riverlab.practice-review.v1',setup:s.setup,units:{raw:'chips',rawUnitsPerBB:s.setup.bigBlind,actionAmounts:'raise-to chips'},finishes:s.finishes,quality:'unmeasured',hands:s.hands.filter(h=>stateOf(h).player<0)},null,2);
}

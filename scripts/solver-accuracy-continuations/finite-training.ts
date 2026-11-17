import {HoldemState,Deal} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {generalInformationKey} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Random,type GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {chanceCfrIteration} from '../../src/solver/chance-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {Fixture} from '../solver-accuracy-rules-replay/reference';
import type {ProfileGame,ProfileTree,EarlierPolicy} from '../independent-earlier-evaluation/contract';
import {RiverLibrary,type ReadPolicy} from './river-library';
import {createHash} from 'node:crypto';
export function compileFixture(f:Fixture){return compileGeneralPosition({street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts});}
export function enumerateWorlds(f:Fixture){const worlds:{probability:number;deal:Deal}[]=[],board=f.board.map(card);const visit=(holes:number[][],mass:number)=>{if(holes.length===f.ranges.length){worlds.push({probability:mass,deal:new Deal(holes,board,false)});return;}for(const h of f.ranges[holes.length]){const cards=h.cards.map(card);if(new Set([...board,...holes.flat(),...cards]).size!==board.length+2*(holes.length+1))continue;visit([...holes,cards],mass*h.weight);}};visit([],1);const total=worlds.reduce((s,w)=>s+w.probability,0);if(!(total>0)||worlds.length>4096)throw Error('Invalid exact finite worlds.');return worlds.map(w=>({...w,probability:w.probability/total}));}
interface CacheBudget{nodes:number;limit:number}
/** Per-physical-world immutable fixture cache. Never shared between private
 * worlds, never queried for actor observations or used as a broad blueprint. */
class CachedState implements GameState{
 readonly player:number;private children=new Map<string,CachedState>();private utility?:readonly number[];
 constructor(readonly source:GameState,readonly budget:CacheBudget){if(budget.nodes>=budget.limit)throw new ResourceLimitError('Finite working-state cache limit.');budget.nodes++;this.player=source.player;}
 actions(){return this.source.actions();}informationKey(){return this.source.informationKey();}
 child(action:string){let next=this.children.get(action);if(!next){next=new CachedState(this.source.child(action),this.budget);this.children.set(action,next);}return next;}
 returns(){if(this.player>=0)throw Error('Nonterminal finite cache utility.');return this.utility??=(Object.freeze([...this.source.returns()]));}
}
class UncutState implements GameState{
 readonly player:number;constructor(readonly profile:FiniteTraining,readonly state:HoldemState){this.player=state.player;}actions(){return this.state.actions();}informationKey(){return generalInformationKey(this.player,this.state.deal.holes[this.player],this.state.deal.visibleBoard(this.state.data.street),this.state.data.history);}child(a:string){return new UncutState(this.profile,this.state.child(a));}returns(){return this.profile.compiled.valuation?this.profile.compiled.valuation.returns(this.state):this.state.returns();}
}
export interface FiniteBudget{seed:number;maxMs:number;maxUpdates:number;maxInformationSets:number;maxVisits:number;maxCacheNodes:number}
export class FiniteTraining{
 readonly compiled;readonly worlds;readonly library?:RiverLibrary;readonly roots:GameState[];readonly trainer:OutcomeCfr;readonly rng:Random;readonly started=performance.now();readonly cache:CacheBudget;
 phase='running';message?:string;
 constructor(readonly fixture:Fixture,readonly method:'uncut'|'menu0'|'menu1'|'singleton0',readonly budget:FiniteBudget){
  for(const[k,v]of Object.entries(budget))if(!Number.isSafeInteger(v)||v<(k==='seed'?0:1))throw Error('Invalid finite budget.');this.compiled=compileFixture(fixture);this.worlds=enumerateWorlds(fixture);this.cache={nodes:0,limit:budget.maxCacheNodes};this.trainer=new OutcomeCfr(budget.seed,budget.maxInformationSets);this.rng=new Random(budget.seed^0x6a09e667);
  if(method!=='uncut')this.library=new RiverLibrary(this.compiled,this.worlds[0].deal,method==='menu1'?1:0,method==='singleton0'?'first':'complete');
  this.roots=this.worlds.map(w=>new CachedState(this.library?this.library.root(w.deal):new UncutState(this,new HoldemState(this.compiled.model.config,w.deal,this.compiled.model.data)),this.cache));
 }
 step(){if(this.phase!=='running')return false;if(this.trainer.episodes>=this.budget.maxUpdates){this.phase='update-budget';return false;}if(performance.now()-this.started>=this.budget.maxMs){this.phase='time-budget';return false;}
  const sample=this.rng.choose(this.worlds.map(w=>w.probability));try{chanceCfrIteration(this.trainer,this.roots[sample],this.worlds[sample].deal.holes.length,1,this.budget.maxVisits,this.trainer.episodes+1);return true;}catch(error){if(!(error instanceof ResourceLimitError))throw error;this.phase='resource-limit';this.message=error.message;return false;}
 }
 read:ReadPolicy=(key,actions)=>{const node=this.trainer.nodes.get(key);if(node&&node.actions.join('|')!==actions.join('|'))throw Error('Finite policy action mismatch.');const total=node?.sums.reduce((s,v)=>s+v,0)??0;return total?node!.sums.map(v=>v/total):actions.map(()=>1/actions.length);};
 policy(player:number,own:readonly number[],history:readonly string[],actions:readonly string[]){return this.library?this.library.lift(player,own,history,actions,this.read):[...this.read(generalInformationKey(player,own,this.fixture.board.map(card),history),actions)];}
 diagnostics(){return{method:this.method,phase:this.phase,message:this.message,updates:this.trainer.episodes,informationSets:this.trainer.nodes.size,workingCacheNodes:this.cache.nodes,privateWorlds:this.worlds.length,layouts:this.library?[...this.library.layouts.values()].map(l=>({history:l.history,publicNodes:l.publicNodes,planCounts:l.plans.map(p=>p.length),jointChoices:l.jointChoices})):[],elapsedMs:performance.now()-this.started};}
}
export function finiteReference(profile:FiniteTraining){const f=profile.fixture,distributions:EarlierPolicy['distributions']={};let nodes=0;
 const build=(s:GameState):ProfileTree=>{if(++nodes>2000000)throw Error('Finite evaluation reference node limit.');if(s.player<0)return{utility:[...s.returns()]};const key=s.informationKey(),a=[...s.actions()],p=profile.read(key,a);distributions[key]=Object.fromEntries(a.map((action,i)=>[action,p[i]]));return{actor:s.player,informationSet:key,actions:Object.fromEntries(a.map(action=>[action,build(s.child(action))]))};};
 const gameHash=createHash('sha256').update(JSON.stringify({fixture:f,method:profile.method})).digest('hex'),game:ProfileGame={gameHash,referenceHash:'finite-complete-river-private-menu-v1',complete:true,objective:f.objective,units:f.objective==='chip-ev'?'chips':'prize-units',baseline:f.objective==='chip-ev'?'final-stack-minus-original-hand-starting-stack':'final-one-hand-prize-equity-minus-initial-prize-equity',scales:f.stacks.map(()=>f.objective==='chip-ev'?profile.compiled.pot:f.payouts.reduce((a,b)=>a+b,0)),startingPot:profile.compiled.pot,players:f.stacks.length,worlds:profile.worlds.map((w,i)=>({probability:w.probability,root:build(profile.roots[i])})),measurement:'complete-finite-profile'};
 return{game,policy:{gameHash,complete:true,distributions,provenance:'Computed finite-only profile with exact physical-world cache'} as EarlierPolicy,nodes};
}

import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {HoldemState} from '../../src/solver/holdem';
import {Random} from '../../src/solver/game';
import {PublicJointSampler} from './sampler';
const target=resolve(process.argv[2]);if(existsSync(target))throw Error('Never overwrite baseline probes');
const old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),result:any[]=[];
for(const c of old.filter((x:any)=>!x.fixture)){
 const compiled=compileGeneralPosition(c.position),rng=new Random(802713),sampler=new PublicJointSampler(compiled.priors,compiled.model.board,compiled.model.actor,rng),observations:any[]=[];
 for(const path of ['passive','uniform-legal'])for(let world=0;world<48;world++){
  const sample=sampler.sample(rng.integer(sampler.ranges[sampler.rootActor].length));if(!sample)throw Error('Probe sample has no support');let state=new HoldemState(compiled.model.config,sample.deal,compiled.model.data),steps=0;
  while(state.player>=0){if(++steps>256)throw Error('Probe trace bound');const p=state.player,actions=[...state.actions()];if(steps>1)observations.push({path,world,player:p,own:state.deal.holes[p],board:state.deal.visibleBoard(state.data.street),history:state.data.history,actions});const action=path==='passive'?(actions.includes('check')?'check':'call'):actions[rng.integer(actions.length)];state=state.child(action);}
 }
 result.push({id:c.id,observations,boundary:'Fixed authored probe observations, passive/check-call and uniform legal public paths with independent seed. Coverage only, not quality or an on-policy distribution.'});
}writeFileSync(target,JSON.stringify(result));

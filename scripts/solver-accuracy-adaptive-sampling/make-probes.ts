import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {HoldemState} from '../../src/solver/holdem';
import {Random} from '../../src/solver/game';
import {PublicJointSampler} from '../solver-accuracy-baselines/sampler';
const cases=JSON.parse(readFileSync(process.argv[2],'utf8')),out=resolve(process.argv[3]);if(existsSync(out))throw Error('Never overwrite adaptive probes');const results=[];
const positions=new Map<string,any>();for(const c of cases)if(!c.fixture)positions.set(c.id,c);
for(const c of positions.values()){
 const compiled=compileGeneralPosition(c.position),rng=new Random(802713),sampler=new PublicJointSampler(compiled.priors,compiled.model.board,compiled.model.actor,rng),observations=[];
 for(const path of ['passive','uniform-legal'])for(let world=0;world<48;world++){
  const sample=sampler.sample(rng.integer(sampler.ranges[sampler.rootActor].length));if(!sample)throw Error('Probe sample lacks support');let state=new HoldemState(compiled.model.config,sample.deal,compiled.model.data),steps=0;
  while(state.player>=0){if(++steps>256)throw Error('Probe public-depth bound');const p=state.player,actions=[...state.actions()];if(steps>1)observations.push({path,world,player:p,own:state.deal.holes[p],board:state.deal.visibleBoard(state.data.street),history:state.data.history,actions});state=state.child(path==='passive'?(actions.includes('check')?'check':'call'):actions[rng.integer(actions.length)]);}
 }results.push({id:c.id,observations,boundary:'Frozen independent-card passive and uniform-legal paths. Coverage only; no strategy grade or on-policy claim.'});
}writeFileSync(out,JSON.stringify(results));

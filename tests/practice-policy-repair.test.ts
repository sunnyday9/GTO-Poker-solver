import { describe,it,expect } from 'vitest';
import { start,defaults,act,actorQuery,current,restore,stateOf,nextHand } from '../src/practice/session';
import { Random } from '../src/solver/game';
import { MultiStreetDecisionSolver,initialPriors } from '../src/solver/session-solver';
import { computePolicy,preparePublicDecision } from '../src/practice/policy';
import { card } from '../src/solver/cards';
import { practicePolicyPrior } from '../src/practice/policy-prior';
import { OutcomeCfr } from '../src/solver/outcome-cfr';
import { conditionBelief,beliefPriors } from '../src/practice/belief';

describe('practice response tree and public beliefs',()=>{
  it('adding raise sizes does not increase initial aggression or alter the shared trainer default',()=>{
    for(const raises of [['r:100'],['r:100','r:150','r:200','r:2000']]){
      const s=start({...defaults(),objective:'chip-ev'},new Random(17),91),q=actorQuery(s),solver=new MultiStreetDecisionSolver(q.model,initialPriors(6),{seed:91,passes:1,evaluationSamples:2,secondsPerDecision:1,raiseCap:1,maxNodes:12000});solver.step();
      const state=[...solver.representatives.values()][0],fixture={...state,player:state.player,actions:()=>['fold','call',...raises],informationKey:()=> 'unvisited',child:(a:string)=>state.child(a),returns:()=>state.returns()};
      const trainer=new OutcomeCfr(1,12000,.6,practicePolicyPrior),p=trainer.policy(fixture);
      expect(p[0]).toBeCloseTo(1/3);expect(p[1]).toBeCloseTo(1/3);expect(p.slice(2).reduce((s,v)=>s+v,0)).toBeCloseTo(1/3);
      expect(new OutcomeCfr().policy(fixture)).toEqual(fixture.actions().map(()=>1/fixture.actions().length));
    }
  });
  it.each([{prefix:['r:125']},{prefix:['r:125','r:400']}])('retains legal re-raise responses after prefix $prefix',({prefix})=>{
    let s=start({...defaults(),objective:'chip-ev'},new Random(17),91);
    for(const a of prefix)s=act(s,a);
    const q=actorQuery(s),solver=new MultiStreetDecisionSolver(q.model,initialPriors(6),{seed:91,passes:1,evaluationSamples:2,secondsPerDecision:1,raiseCap:1,maxNodes:12000},undefined,{uncappedRaises:true});
    solver.step();let node=[...solver.representatives.values()][0];
    for(let i=0;i<3;i++){
      const raise=node.actions().find(a=>a.startsWith('r:'))!;
      expect(raise).toBeDefined();node=node.child(raise);
      expect(node.actions()).toEqual(node.state.actions());
      expect(node.actions().some(a=>a.startsWith('r:'))).toBe(node.state.canRaise);
    }
  });
  it('carries a public posterior to the next actor and restores it without exposing other hands',()=>{
    const s=start({...defaults(),objective:'chip-ev'},new Random(17),91),q=actorQuery(s),reply=computePolicy(q,2,100000);
    const next=act(s,reply.action,reply.record,q.identity,reply.belief),query=actorQuery(next);
    expect(query.belief?.cursor).toBe(1);expect(query.pending).toEqual([]);
    expect(query.belief?.history).toEqual([`${q.model.actor}:${reply.action}`]);
    expect(query.belief?.weights).toHaveLength(6);
    expect(restore(JSON.stringify(next)).hands[0].belief).toEqual(current(next).belief);
    const altered=structuredClone(next),h=current(altered),available=Array.from({length:52},(_,i)=>i).filter(c=>!query.own.includes(c)).reverse();let cursor=0;
    h.holes=h.holes.map((v,i)=>i===query.model.actor?v:available.slice(cursor,cursor+=2));h.board=available.slice(cursor,cursor+5);
    expect(actorQuery(altered)).toEqual(query);
  });
  it('Bayes-conditions the observed actor only, and composes successive action evidence',()=>{
    const q=actorQuery(start({...defaults(),objective:'chip-ev'},new Random(17),91)),priors=initialPriors(6),p=q.model.actor;
    const first=conditionBelief(priors,q.model,'r:125','chip-ev',cards=>cards.includes(priors[p][0].cards[0])?.8:.2);
    expect(first.weights[p][0]).toBeGreaterThan(first.weights[p][100]);
    expect(first.weights[(p+1)%6]).toEqual(first.weights[(p+2)%6]);
    const repeated=conditionBelief(beliefPriors(first,6),q.model,'r:125','chip-ev',cards=>cards.includes(priors[p][0].cards[0])?.8:.2);
    expect(repeated.weights[p][0]/repeated.weights[p][100]).toBeCloseTo(16);
  });
  it('reconstructs human/off-tree actions before the next solve, without using any private cards',()=>{
    let s=start({...defaults(),objective:'chip-ev'},new Random(17),91);s=act(s,'r:137');s=act(s,'call');
    const q=actorQuery(s);expect(q.pending?.map(e=>e.action)).toEqual(['r:137','call']);
    expect(JSON.stringify(q.pending)).not.toContain('hole');
    const publicA=preparePublicDecision(q,3,100000);
    const differentOwn={...q,own:['As','Ah'].map(card)};
    const publicB=preparePublicDecision(differentOwn,3,100000);
    expect(publicA.priors).toEqual(publicB.priors);
    expect(publicA.solver.trainer.checkpoint()).toEqual(publicB.solver.trainer.checkpoint());
    const reply=computePolicy(q,3,100000);s=act(s,reply.action,reply.record,q.identity,reply.belief);
    expect(current(s).belief?.cursor).toBe(3);expect(actorQuery(s).pending).toEqual([]);
    const invalid=structuredClone(s);current(invalid).belief!.weights[0][0]=-1;
    expect(()=>restore(JSON.stringify(invalid))).toThrow('belief');
    const legacy=structuredClone(s);delete current(legacy).belief;
    expect(actorQuery(restore(JSON.stringify(legacy))).pending).toHaveLength(3);
  });
  it('does not retrain opponents against the fixed acting hand during a private response',()=>{
    const q=actorQuery(start({...defaults(),objective:'chip-ev'},new Random(17),91));
    const pub=preparePublicDecision(q,3,100000),before=pub.solver.trainer.checkpoint();
    const priors=pub.priors.map(r=>r.map(h=>({...h,cards:[...h.cards]})));priors[q.model.actor]=[{cards:q.own,weight:1}];
    const solver=new MultiStreetDecisionSolver(q.model,priors,{seed:91,passes:8,evaluationSamples:2,secondsPerDecision:1,raiseCap:1,maxNodes:60000},undefined,{uncappedRaises:true,trainingPlayer:q.model.actor,opponentPolicy:s=>pub.solver.trainer.policy(s)});
    solver.trainer.restore(before);for(let i=0;i<8;i++)solver.step();
    expect(pub.solver.trainer.checkpoint()).toEqual(before);
    const after=new Map(solver.trainer.checkpoint().nodes);
    for(const [key,node]of before.nodes)if(key.startsWith('abstract:')&&!key.startsWith(`abstract:${q.model.actor}:`))expect(after.get(key)).toEqual(node);
  });
  it('binds beliefs to the advanced street and retains folded-card weights',()=>{
    let s=start({...defaults(),objective:'chip-ev'},new Random(17),91);
    for(let i=0;i<5;i++)s=act(s,'call');
    const q=actorQuery(s),belief=conditionBelief(initialPriors(6),q.model,'check','chip-ev',()=>1);
    const next=act(s,'check',undefined,q.identity,belief);
    expect(actorQuery(next).model.street).toBe('flop');
    expect(belief.history.at(-1)).toBe('/');
    expect(actorQuery(next).pending).toEqual([]);
  });
  it('carries belief weights through all streets, removes revealed blockers, and resets the next hand',()=>{
    let s=start({...defaults(),objective:'chip-ev'},new Random(17),91);const streets=new Set<string>();
    while(stateOf(current(s)).player>=0){
      const q=actorQuery(s),action=q.model.data.currentBet>q.model.data.roundBets[q.model.actor]?'call':'check';streets.add(q.model.street);
      const belief=conditionBelief(beliefPriors(q.belief,6),q.model,action,'chip-ev',()=>1);
      if(q.model.board.length){const known=new Set(q.model.board.map(card)),ranges=beliefPriors(belief,6);expect(ranges.every(r=>r.filter(h=>h.cards.some(c=>known.has(c))).every(h=>h.weight===0))).toBe(true);}
      s=act(s,action,undefined,q.identity,belief);
      expect(restore(JSON.stringify(s)).hands[0].belief).toEqual(current(s).belief);
    }
    expect([...streets]).toEqual(['preflop','flop','turn','river']);
    const next=nextHand(s,new Random(18),92);expect(next.hands.every(h=>!h.belief)).toBe(true);
    expect(actorQuery(next).pending).toEqual([]);expect(actorQuery(next).belief).toBeUndefined();
  });
});

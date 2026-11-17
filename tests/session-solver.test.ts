import { describe, expect, it } from 'vitest';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { isDecision } from '../src/domain/types';
import { compileDecisions } from '../src/analysis/session-model';
import { OutcomeCfr } from '../src/solver/outcome-cfr';
import { kuhn, kuhnWorlds } from '../src/solver/kuhn';
import { exactMetrics } from '../src/solver/metrics';
import { DEFAULT_SESSION_SETTINGS, initialPriors, MultiStreetDecisionSolver, propagateRanges } from '../src/solver/session-solver';
import { HoldemState } from '../src/solver/holdem';
import { publicDeal } from '../src/analysis/session-model';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const hands=parseText(DEMO_TEXT,'demo.txt','',true).hands;
describe('full-session public-prefix compilation and sampled training',()=>{
  it('compiles every recorded decision across all four streets, including the formerly unsupported demos',()=>{
    const streets=new Set<string>();
    for(const hand of hands){
      const compiled=compileDecisions(hand);
      expect(compiled.issues).toEqual([]);
      expect(compiled.decisions).toHaveLength(hand.events.filter(isDecision).length);
      for(const d of compiled.decisions){streets.add(d.street);expect(d.board).toHaveLength([0,3,4,5][d.data.street]);expect(d.actors[d.actor]).toBe(hand.events[d.cursor].player);}
    }
    expect(streets).toEqual(new Set(['preflop','flop','turn','river']));
  });
  it('never gives earlier decisions the recorded future board or actual private cards',()=>{
    const original=compileDecisions(hands[0]).decisions[0];
    const changed=structuredClone(hands[0]);
    changed.events=changed.events.map(e=>e.kind==='street'?{...e,cards:['2c','3d','4h','5s','6c'].slice(0,[0,3,4,5][['preflop','flop','turn','river'].indexOf(e.street)])}:e.kind==='deal'?{...e,cards:['7c','7d']}:e);
    expect(compileDecisions(changed).decisions[0]).toEqual(original);
    expect(JSON.stringify(original)).not.toContain('As');
  });
  it('uses full recorded blinds when the level header is already updated',()=>{
    const original=compileDecisions(hands[0]),changed=structuredClone(hands[0]);changed.bigBlind*=2;changed.smallBlind*=2;
    expect(compileDecisions(changed)).toEqual(original);
  });
  it('keeps nominal blinds when the recorded big blind is a short all-in',()=>{
    const config={stacks:[100,100,1],button:0,smallBlind:1,bigBlind:2,ante:0,betSizes:[1],maxAggressions:null};
    const state=HoldemState.posted(config,publicDeal(3,[]),[{player:1,amount:1,live:true},{player:2,amount:1,live:true}],2);
    expect(state.player).toBe(0);expect(state.callCost).toBe(2);expect(state.minimumRaiseTo).toBe(4);
    expect(state.child('call').data.committed[0]).toBe(2);
  });
  it('outcome-sampling CFR approaches the independent Kuhn value and reduces exact exploitability',()=>{
    const trainer=new OutcomeCfr(78),worlds=kuhnWorlds();
    const initial=exactMetrics(worlds,s=>trainer.policy(s));
    for(let i=0;i<60_000;i++)for(let p=0;p<2;p++)trainer.episode(kuhn.sample(trainer.rng),p);
    const result=exactMetrics(worlds,s=>trainer.policy(s));
    expect(result.value[0]).toBeCloseTo(-1/18,1);
    expect(result.exploitability).toBeLessThan(.04);
    expect(result.exploitability!).toBeLessThan(initial.exploitability!);
  });
  it('trains a preflop matrix with future dealing and propagates the recorded action range',()=>{
    const model=compileDecisions(hands[2]).decisions[0],priors=initialPriors(model.actors.length);
    const settings={...DEFAULT_SESSION_SETTINGS,passes:1,evaluationSamples:2,raiseCap:1,maxNodes:100_000};
    const solver=new MultiStreetDecisionSolver(model,priors,settings);
    for(let i=0;i<solver.groups.length;i++)solver.step();
    const result=solver.result('sample-budget');
    expect(new Set(result.node.rows.map(r=>r.handClass)).size).toBe(169);
    expect(result.node.rows).toHaveLength(1326);
    expect(result.equilibriumQuality).toBe('unmeasured');
    expect(result.node.rows.every(r=>r.actions.every(a=>Number.isFinite(a.ev)&&a.samples===2))).toBe(true);
    expect(result.node.rows.reduce((s,r)=>s+r.probability,0)).toBeCloseTo(1,9);
    const updated=propagateRanges(priors,result);
    expect(updated[model.actor].reduce((s,h)=>s+h.weight,0)).toBeCloseTo(1,12);
    expect(updated[model.actor].map(h=>h.weight)).not.toEqual(priors[model.actor].map(h=>h.weight));
  },30000);
  it('samples a nine-player postflop state with folded-card removal and multiway settlement',()=>{
    const config={stacks:Array(9).fill(40),button:0,smallBlind:1,bigBlind:2,ante:0,betSizes:[1],maxAggressions:null};
    let state=HoldemState.initial(config,publicDeal(9,['Ks','Qs','2d']));
    while(state.data.street===0)state=state.child(state.callCost?'call':'check');
    const model={schema:'riverlab.decision.v1' as const,cursor:0,street:'flop' as const,actor:state.player,actors:Array.from({length:9},(_,i)=>`P${i}`),board:['Ks','Qs','2d'],config,data:structuredClone(state.data),recordedAction:'check'};
    const solver=new MultiStreetDecisionSolver(model,initialPriors(9),{...DEFAULT_SESSION_SETTINGS,passes:1,evaluationSamples:2,raiseCap:1});
    // Limited training must expose only covered root combos, with explicit future fallback.
    for(let i=0;i<12;i++)solver.step();
    const result=solver.result('sample-budget');
    expect(result.node.rows).toHaveLength(12);expect(result.node.player).toBe(state.player);
    expect(result.node.rangeCombos).toHaveLength(1176);
    expect(result.node.rows.every(r=>r.actions.every(a=>Number.isFinite(a.ev)&&a.samples===2))).toBe(true);
    expect(result.continuationFallbackRate).toBeGreaterThan(0);expect(result.equilibriumQuality).toBe('unmeasured');
    expect(()=>propagateRanges(initialPriors(9),result)).toThrow('unknown frequencies as zero');
  },30000);
});
it.skipIf(!existsSync('output/reference/gg-fixtures'))('compiles all recorded decisions in the optional historical corpus',()=>{
  for(const name of readdirSync('output/reference/gg-fixtures').filter(f=>f.endsWith('.txt'))){
    for(const hand of parseText(readFileSync(`output/reference/gg-fixtures/${name}`,'utf8'),name).hands){
      const result=compileDecisions(hand);expect(result.issues,hand.id).toEqual([]);expect(result.decisions,hand.id).toHaveLength(hand.events.filter(isDecision).length);
    }
  }
});

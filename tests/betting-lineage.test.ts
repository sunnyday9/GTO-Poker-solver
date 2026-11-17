import {expect,it} from 'vitest';
import {start,defaults,current,restore,actorQuery,act,nextHand,stateOf} from '../src/practice/session';
import {computeSharedPolicy} from '../src/practice/shared-policy';
import {CURRENT_BETTING_RULES,LEGACY_BETTING_RULES,effectiveBettingRules} from '../src/solver/holdem';
import {Random} from '../src/solver/game';
import {compileGeneralPosition} from '../src/solver/general-position';
import {MultiStreetDecisionSolver} from '../src/solver/session-solver';
it('keeps an unfinished untagged historical game on its old tree, then deals a new canonical hand',()=>{
 let s=start({...defaults(),objective:'chip-ev'},new Random(17),91);delete current(s).config.bettingRules;s=restore(JSON.stringify(s));expect(current(s).config.bettingRules).toBeUndefined();expect(effectiveBettingRules(actorQuery(s).model.config)).toBe(LEGACY_BETTING_RULES);
 const q=actorQuery(s),reply=computeSharedPolicy(q,10000,16);expect(reply.record).toMatchObject({engine:'general-range-dcfr-v9',revision:'shared-general-profile-v9',bettingRules:LEGACY_BETTING_RULES});s=act(s,reply.action,reply.record,q.identity,reply.belief);expect(current(restore(JSON.stringify(s))).config.bettingRules).toBeUndefined();
 while(stateOf(current(s)).player>=0)s=act(s,stateOf(current(s)).callCost?'fold':'check');expect(current(nextHand(s,new Random(19),93)).config.bettingRules).toBe(CURRENT_BETTING_RULES);
});
it('binds new shared records to the canonical hand and rejects cross-tree records on write and restore',()=>{
 const s=start({...defaults(),objective:'chip-ev'},new Random(21),91),q=actorQuery(s),reply=computeSharedPolicy(q,10000,16);expect(reply.record.bettingRules).toBe(CURRENT_BETTING_RULES);const wrong={...reply.record,bettingRules:LEGACY_BETTING_RULES};expect(()=>act(s,reply.action,wrong,q.identity,reply.belief)).toThrow('betting rules');const next=act(s,reply.action,reply.record,q.identity,reply.belief);current(next).moves[0].policy!.bettingRules=LEGACY_BETTING_RULES;expect(()=>restore(JSON.stringify(next))).toThrow('betting rules');
});
it('rejects a new shared record whose rule lineage is missing',()=>{
 let s=start({...defaults(),objective:'chip-ev'},new Random(22),91);const q=actorQuery(s),reply=computeSharedPolicy(q,10000,16);s=act(s,reply.action,reply.record,q.identity,reply.belief);delete current(s).moves[0].policy!.bettingRules;expect(()=>restore(JSON.stringify(s))).toThrow('metadata');
});
it('rejects mixed-rule public conditioning instead of applying another tree likelihood',()=>{
 let s=start({...defaults(),objective:'chip-ev'},new Random(17),91);s=act(s,'r:137');const q=actorQuery(s);q.pending![0].model.config.bettingRules=LEGACY_BETTING_RULES;expect(()=>computeSharedPolicy(q,10000,16)).toThrow('incompatible betting rules');
});
it('supports explicit legacy standalone requests and rejects unknown saved rule identities',()=>{
 const c=compileGeneralPosition({street:'preflop',stacks:[200,200,200],button:2,smallBlind:1,bigBlind:2,ante:0,board:[],actions:[],ranges:['ALL','ALL','ALL'],objective:'chip-ev',payouts:[],bettingRules:LEGACY_BETTING_RULES});expect(c.model.config.bettingRules).toBe(LEGACY_BETTING_RULES);const s=start(defaults(),new Random(17),91),raw=JSON.parse(JSON.stringify(s));raw.hands[0].config.bettingRules='unknown';expect(()=>restore(JSON.stringify(raw))).toThrow('betting rules');
});
it('separates sampled-study checkpoint contexts across betting trees while preserving a legacy model',()=>{
 const c=compileGeneralPosition({street:'preflop',stacks:[3,4,5],button:2,smallBlind:1,bigBlind:2,ante:0,board:[],actions:[],ranges:['AsAd','KsKd','QsQd'],objective:'chip-ev',payouts:[],bettingRules:LEGACY_BETTING_RULES});delete c.model.config.bettingRules;const settings={seed:19,passes:32,evaluationSamples:2,secondsPerDecision:1,raiseCap:1,maxNodes:60000},old=new MultiStreetDecisionSolver(c.model,c.priors,settings);old.step();const checkpoint=old.checkpoint(),same=new MultiStreetDecisionSolver(c.model,c.priors,settings);same.restore(checkpoint);old.step();same.step();expect(same.trainer.checkpoint()).toEqual(old.trainer.checkpoint());const changed=structuredClone(c.model);changed.config.bettingRules=CURRENT_BETTING_RULES;const canonical=new MultiStreetDecisionSolver(changed,c.priors,settings),before=canonical.trainer.checkpoint();expect(()=>canonical.restore(checkpoint)).toThrow('Incompatible');expect(canonical.trainer.checkpoint()).toEqual(before);
});

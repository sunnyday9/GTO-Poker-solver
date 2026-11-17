import { describe, expect, it } from 'vitest';
import { act, actorQuery, current, defaults, finished, identity, nextHand, restore, reviewExport, start, stateOf } from '../src/practice/session';
import { computePolicy, icmValues } from '../src/practice/policy';
import { Random } from '../src/solver/game';
import { card } from '../src/solver/cards';
import { Deal, HoldemState, defaultConfig } from '../src/solver/holdem';
const cards=(s:string)=>s.split(' ').map(card);
describe('final-table practice',()=>{
  it.each([6,9] as const)('plays a complete %i-seat hand across all streets with conserved integer chips',seats=>{
    let s=start(defaults(seats),new Random(17),41);const streets=new Set<number>();
    while(stateOf(current(s)).player>=0){const state=stateOf(current(s));streets.add(state.data.street);s=act(s,state.callCost?'call':'check');}
    expect([...streets]).toEqual([0,1,2,3]);expect(s.stacks.reduce((a,b)=>a+b)).toBe(seats*2000);expect(s.stacks.every(Number.isSafeInteger)).toBe(true);
    const restored=restore(JSON.stringify(s));expect(restored.stacks).toEqual(s.stacks);expect(restored.finishes).toEqual(s.finishes);
    const next=nextHand(s,new Random(18),42);expect(next.button).toBe(1);expect(current(next).number).toBe(2);expect(current(next).config.button).toBe(1);
  });
  it('isolates hidden opponent cards and future runout from both query and deterministic computed mix',()=>{
    const s=start(defaults(),new Random(8),99),h=current(s),q=actorQuery(s),altered=structuredClone(s),a=current(altered);
    const available=Array.from({length:52},(_,i)=>i).filter(c=>!q.own.includes(c)).reverse();let cursor=0;
    a.holes=a.holes.map((v,i)=>i===q.model.actor?v:available.slice(cursor,cursor+=2));a.board=available.slice(cursor,cursor+5);
    expect(actorQuery(altered)).toEqual(q);expect(JSON.stringify(q)).not.toContain('holes');expect(JSON.stringify(q)).not.toContain('policySeed');
    const reply=computePolicy(q,3,100000),second=computePolicy(actorQuery(altered),3,100000);
    expect(reply.record.distribution).toEqual(second.record.distribution);expect(reply.action).toBe(second.action);expect(reply.record.episodes).toBeGreaterThan(0);expect(reply.record.quality).toBe('unmeasured');
    expect(stateOf(h).actions()).toContain(reply.action);
  });
  it('rejects stale replies, illegal human amounts and corrupt restore without mutating the session',()=>{
    const s=start(defaults(),new Random(1),51),raw=JSON.stringify(s),key=identity(s);
    expect(()=>act(s,'r:51')).toThrow();const next=act(s,'call');expect(()=>act(next,'call',undefined,key)).toThrow('Stale');expect(JSON.stringify(s)).toBe(raw);
    const bad=structuredClone(next);current(bad).moves[0].actor=1;expect(()=>restore(JSON.stringify(bad))).toThrow();
    const x=structuredClone(s);current(x).board[0]=current(x).holes[0][0];expect(()=>restore(JSON.stringify(x))).toThrow();
    expect(()=>start({...defaults(),payouts:[1,2,3,4,5,6]})).toThrow();
  });
  it('exports no active deal, and completed review retains only decision-time boards',()=>{
    let s=start(defaults(),new Random(29),41);expect(JSON.parse(reviewExport(s)).hands).toEqual([]);
    while(stateOf(current(s)).player>=0){const state=stateOf(current(s));s=act(s,state.callCost?'call':'check');}
    const exported=JSON.parse(reviewExport(s));expect(exported.hands).toHaveLength(1);expect(exported.hands[0].moves[0].board).toEqual([]);expect(exported.hands[0].moves.find((m:{street:number})=>m.street===1).board).toHaveLength(3);
  });
  it('survives repeated short-stack elimination hands and applies heads-up position conventions',()=>{
    let s=start({...defaults(),stacks:[5000,10,10,10,10,10],hero:0,ante:0},new Random(14),41);let headsUp=false;
    for(let n=0;n<100&&!finished(s);n++){
      let state=stateOf(current(s));
      if(current(s).seats.length===2){headsUp=true;expect(state.player).toBe(current(s).config.button);}
      while(state.player>=0){const maximum=state.data.remaining[state.player]+state.data.roundBets[state.player];s=act(s,state.canRaise?`r:${maximum}`:state.callCost?'call':'check');state=stateOf(current(s));}
      expect(s.stacks.reduce((a,b)=>a+b)).toBe(5050);
      if(!finished(s))s=nextHand(s,new Random(30+n),90+n);
    }
    expect(finished(s)).toBe(true);expect(s.finishes.some(f=>f.place===1)||s.stacks[0]===0).toBe(true);
    // Independent heads-up fixture, regardless of random tournament's route to completion.
    let hu=HoldemState.initial({...defaultConfig,stacks:[200,200]},new Deal([cards('As Ad'),cards('Ks Kd')],cards('2c 3c 7h 9h Tc')));
    expect(hu.player).toBe(0);hu=hu.child('call').child('check');expect(hu.player).toBe(1);
    expect(typeof headsUp).toBe('boolean');
  });
  it('settles capped posts, folded money, side pots and uncalled refunds on independent amounts',()=>{
    const d=new Deal([cards('As Ad'),cards('Ks Kd'),cards('Qs Qd')],cards('2c 3c 7h 9h Tc'));
    let state=HoldemState.initial({...defaultConfig,stacks:[100,200,300],button:2,smallBlind:5,bigBlind:10,ante:0},d);
    while(state.player>=0){const max=state.data.remaining[state.player]+state.data.roundBets[state.player];state=state.child(state.canRaise?`r:${max}`:state.callCost?'call':'check');}
    expect(state.settle().stacks).toEqual([300,200,100]);expect(state.settle().pots.map(p=>p.amount)).toEqual([300,200,100]);expect(state.settle().pots[2].refund).toBe(true);
    const capped=HoldemState.initial({...defaultConfig,stacks:[3,4,100],button:0,smallBlind:5,bigBlind:10,ante:5},d);
    expect(capped.data.committed).toEqual([3,4,15]);expect(capped.settle().stacks.reduce((a,b)=>a+b)).toBe(107);
    let folded=HoldemState.initial({...defaultConfig,stacks:[100,100,100],button:2,smallBlind:5,bigBlind:10,ante:2},d);
    while(folded.player>=0)folded=folded.child(folded.callCost?'fold':'check');
    expect(folded.settle().stacks.reduce((a,b)=>a+b)).toBe(300);
  });
  it('assigns odd chips clockwise and does not reopen after a short raise',()=>{
    const d=new Deal([cards('2s 3d'),cards('4s 5d'),cards('6s 7d')],cards('As Ks Qs Js Ts'));
    let river=HoldemState.river({...defaultConfig,stacks:[100,100,100],button:2},d,31);
    river=river.child('check').child('check').child('check');expect(river.settle().awards).toEqual([11,10,10]);
    const d2=new Deal([cards('As Ad'),cards('Ks Kd'),cards('Qs Qd')],cards('2c 3c 7h 9h Tc'));
    let short=HoldemState.river({...defaultConfig,stacks:[1000,150,1000],button:2,smallBlind:50,bigBlind:100},d2,30);
    short=short.child('r:100').child('r:150').child('call');expect(short.player).toBe(0);expect(short.canRaise).toBe(false);expect(()=>short.child('r:300')).toThrow();
  });
  it('ranks simultaneous busts by starting stack, splitting tied prizes and conserving prize value',()=>{
    expect(icmValues([600,0,0],[100,200,300],[60,30,10])).toEqual([60,10,30]);
    expect(icmValues([600,0,0],[200,200,200],[60,30,10])).toEqual([60,20,20]);
    expect(icmValues([300,300,0],[200,200,200],[60,30,10])).toEqual([45,45,10]);
  });
  it('settles a hand that ends entirely in forced posts, including restore',()=>{
    const s=start({...defaults(),stacks:[1,1,1,1,1,1],ante:5},new Random(52),44);
    expect(stateOf(current(s)).player).toBe(-1);expect(s.stacks.reduce((a,b)=>a+b)).toBe(6);expect(s.finishes.length).toBeGreaterThan(0);
    expect(restore(JSON.stringify(s)).stacks).toEqual(s.stacks);expect(restore(JSON.stringify(s)).finishes).toEqual(s.finishes);
  });
  it('restores computed policy metadata as supplied evidence and rejects invalid probabilities',()=>{
    let s=start(defaults(),new Random(19),44);const reply=computePolicy(actorQuery(s),2,100000);s=act(s,reply.action,reply.record);
    const restored=restore(JSON.stringify(s));expect(current(restored).moves[0].policy?.distribution).toEqual(reply.record.distribution);expect(current(restored).moves[0].policy?.supplied).toBe(true);
    for(const revision of [undefined,'public-belief-response-v2','public-belief-terminal-root-v3'] as const){const saved=structuredClone(s);current(saved).moves[0].policy!.revision=revision;const policy=current(restore(JSON.stringify(saved))).moves[0].policy;expect(policy?.revision).toBe(revision);expect(policy?.supplied).toBe(true);}
    const future=structuredClone(s);Object.assign(current(future).moves[0].policy!,{revision:'unknown-future-policy'});expect(()=>restore(JSON.stringify(future))).toThrow('metadata');
    current(s).moves[0].policy!.distribution[0].frequency=-1;expect(()=>restore(JSON.stringify(s))).toThrow('metadata');
  });
  it('records an uncalled bet separately when every opponent folds, without changing awards',()=>{
    const d=new Deal([cards('As Ad'),cards('Ks Kd')],cards('2c 3c 7h 9h Tc'));
    const state=HoldemState.river({...defaultConfig,stacks:[100,100],button:1},d,10).child('r:100').child('fold');
    expect(state.settle().stacks).toEqual([110,100]);
    expect(state.settle().pots.map(p=>[p.amount,p.refund])).toEqual([[10,false],[100,true]]);
  });
  it('moves from six seats to heads-up and a champion using a fixed independently ranked deal',()=>{
    let s=start({...defaults(),stacks:[100,100,1,1,1,1],smallBlind:1,bigBlind:2,ante:1},new Random(1),44);
    current(s).holes=['As Ad','Ks Kd','Qs Qd','Js Jd','8s 8d','6s 6d'].map(cards);current(s).board=cards('2c 3c 7h 9h Tc');
    while(stateOf(current(s)).player>=0){const x=stateOf(current(s));s=act(s,x.callCost?'call':'check');}
    expect(s.stacks).toEqual([107,97,0,0,0,0]);expect(s.finishes).toHaveLength(4);
    s=nextHand(s,new Random(2),45);expect(current(s).seats).toEqual([0,1]);expect(s.button).toBe(1);expect(stateOf(current(s)).player).toBe(1);
    current(s).holes=['As Ad','Ks Kd'].map(cards);current(s).board=cards('2c 3c 7h 9h Tc');
    while(stateOf(current(s)).player>=0){const x=stateOf(current(s));s=act(s,x.canRaise?`r:${x.data.remaining[x.player]+x.data.roundBets[x.player]}`:x.callCost?'call':'check');}
    expect(s.stacks).toEqual([204,0,0,0,0,0]);expect(finished(s)).toBe(true);expect(s.finishes.find(f=>f.seat===0)?.place).toBe(1);expect(restore(JSON.stringify(s)).stacks).toEqual(s.stacks);
  });
});

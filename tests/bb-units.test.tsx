import { describe,expect,it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { handBlindLevel,toBigBlinds } from '../src/domain/blinds';
import { bbAction,bbEventText,bbNode } from '../src/ui/bb-units';
import { parseBbSolveForm,toBbSolveForm } from '../src/ui/bb-solve-conditions';
import { DEFAULT_FORM } from '../src/ui/solve-conditions';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { compileDecisions } from '../src/analysis/session-model';
import { RangeRiverSolver } from '../src/solver/range-river';
import { SessionAnalysisPanel } from '../src/ui/SessionAnalysisPanel';
import type { RiverSpec } from '../src/solver/river';

const hand=parseText(DEMO_TEXT,'demo.txt','',true).hands[0];
describe('BB-normalized tournament analysis',()=>{
  it('normalizes each hand using its own level and includes its separate antes',()=>{
    const higher=structuredClone(hand);higher.smallBlind*=5;higher.bigBlind*=5;higher.totalPot*=5;
    higher.players.forEach(p=>p.startingStack*=5);
    higher.events.forEach(e=>{if(e.amount!==undefined)e.amount*=5;if(e.to!==undefined)e.to*=5;});
    const a=handBlindLevel(hand),b=handBlindLevel(higher);
    expect(b.bigBlind).toBe(a.bigBlind*5);expect(toBigBlinds(a.totalAnte,a.bigBlind)).toBe(toBigBlinds(b.totalAnte,b.bigBlind));
    const aa=compileDecisions(hand),bb=compileDecisions(higher);expect(aa.issues).toEqual([]);expect(bb.issues).toEqual([]);
    aa.decisions.forEach((d,i)=>{
      expect(d.data.remaining.map(n=>n/d.config.bigBlind)).toEqual(bb.decisions[i].data.remaining.map(n=>n/bb.decisions[i].config.bigBlind));
      expect(d.data.committed.map(n=>n/d.config.bigBlind)).toEqual(bb.decisions[i].data.committed.map(n=>n/bb.decisions[i].config.bigBlind));
    });
    // Equal chip winnings at different levels must not share a single BB divisor.
    expect(toBigBlinds(2000,200)+toBigBlinds(2000,1000)).toBe(12);
  });
  it('shares the rules-engine denominator, preferring full posts but not short all-in posts',()=>{
    const changed=structuredClone(hand);changed.bigBlind*=2;changed.smallBlind*=2;
    expect(handBlindLevel(changed).bigBlind).toBe(hand.bigBlind);
    const post=changed.events.find(e=>e.kind==='big-blind')!;post.allIn=true;post.amount=1;
    expect(handBlindLevel(changed).bigBlind).toBe(changed.bigBlind);
    expect(()=>toBigBlinds(100,0)).toThrow();expect(()=>toBigBlinds(NaN,200)).toThrow();
  });
  it('distinguishes a single big-blind ante from uniform per-player contributions',()=>{
    const level=handBlindLevel(hand),changed=structuredClone(hand),ante=changed.events.find(e=>e.kind==='ante')!;
    changed.events=changed.events.filter(e=>e.kind!=='ante'||e===ante);ante.amount=level.bigBlind;
    const actual=handBlindLevel(changed);expect(actual.antes).toHaveLength(1);expect(toBigBlinds(actual.totalAnte,actual.bigBlind)).toBe(1);
    expect(actual.totalAnte).not.toBe(level.totalAnte);
  });
  it('accepts fractional BB custom inputs and rejects invalid precision or values',()=>{
    const form={...toBbSolveForm(DEFAULT_FORM),pot:'5.125',oopStack:'20.25',ipStack:'35.001'};
    const request=parseBbSolveForm(form);expect(request.specification.bigBlind).toBe(1000);
    expect(request.specification.pot/request.specification.bigBlind).toBe(5.125);
    expect(request.specification.stacks.map(n=>n/1000)).toEqual([20.25,35.001]);
    for(const pot of ['0','-1','NaN','0.0001','100001'])expect(()=>parseBbSolveForm({...form,pot})).toThrow('BB');
  });
  it('preserves policies and BB action EVs when a divisible finite game is scaled to another blind level',()=>{
    const spec:RiverSpec={schema:'riverlab.river.v1',board:['Ks','Qs','2d','7c','3h'],pot:100,stacks:[100,100],button:1,smallBlind:50,bigBlind:100,betSizes:[1],maxAggressions:1,ranges:[[{hand:'KcKh',weight:1},{hand:'9s8s',weight:1}],[{hand:'AcKd',weight:1}]]};
    const factor=10,scaled={...spec,pot:spec.pot*factor,stacks:spec.stacks.map(n=>n*factor),bigBlind:spec.bigBlind*factor,smallBlind:spec.smallBlind*factor};
    const a=new RangeRiverSolver(spec),b=new RangeRiverSolver(scaled);
    for(let i=0;i<300;i++){a.step();b.step();}
    for(const path of [[],['check'],['r:100']]){
      const rawA=a.strategy(path),rawB=b.strategy(path.map(s=>s==='r:100'?'r:1000':s));
      const before=JSON.stringify(rawA),aa=bbNode(rawA,spec.bigBlind),bb=bbNode(rawB,scaled.bigBlind);
      expect(aa.pot).toBe(bb.pot);
      aa.rows.forEach((r,i)=>r.actions.forEach((action,j)=>{expect(action.frequency).toBeCloseTo(bb.rows[i].actions[j].frequency,10);expect(action.ev).toBeCloseTo(bb.rows[i].actions[j].ev,10);}));
      expect(JSON.stringify(rawA)).toBe(before);
    }
    expect(a.quality().exploitability!/spec.bigBlind).toBeCloseTo(b.quality().exploitability!/scaled.bigBlind,10);
  });
  it('renders BB amounts in actions and session matrices without altering the raw history',()=>{
    expect(bbAction({id:'r:500',label:'Raise to 500',color:''},200)).toBe('Raise to 2.5 BB');
    expect(bbEventText({kind:'ante',player:'Hero',amount:25,street:'preflop',text:'Hero: posts the ante 25'},200)).toBe('Hero: Ante 0.125 BB');
    const before=hand.raw,model=compileDecisions(hand).decisions[0];
    const html=renderToStaticMarkup(<SessionAnalysisPanel hand={hand} cursor={model.cursor} available error="" onJump={()=>{}} onCancel={()=>{}} onRetry={()=>{}}/>);
    expect(html).toContain('Pot 2.25 BB');expect(html).toContain('BB EV model');expect(hand.raw).toBe(before);
  });
});

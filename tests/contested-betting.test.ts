import {expect,it} from 'vitest';
import {Deal,HoldemState,validateConfig} from '../src/solver/holdem';
import {Random} from '../src/solver/game';
import {compileGeneralPosition} from '../src/solver/general-position';
import {start,defaults,current} from '../src/practice/session';
const stacks=[2000,2100,2200,2000,2100,2200],cards=new Random(991819).deal(17),deal=new Deal(Array.from({length:6},(_,p)=>cards.slice(2*p,2*p+2)),cards.slice(12),false);
const base={stacks,button:5,smallBlind:50,bigBlind:100,ante:10,betSizes:[.5,1],maxAggressions:null};
const reach=(config:typeof base&{bettingRules?:'contestable-increment-v2'|'permissive-increment-v1'})=>{let s=HoldemState.initial(config,deal);for(const a of ['fold','call','r:2090'])s=s.child(a);return s;};
it('removes a distinct raise when all live opponent round capacities stop at the current bet',()=>{
 const s=reach({...base,bettingRules:'contestable-increment-v2'});expect(s.player).toBe(5);expect(s.data.folded[2]).toBe(true);expect(s.canRaise).toBe(false);expect(s.actions()).toEqual(['fold','call']);expect(()=>s.child('r:2190')).toThrow('Illegal raise');
});
it('keeps both omitted and explicit legacy games unchanged, including the historical overage history',()=>{
 const legacy=reach(base),explicit=reach({...base,bettingRules:'permissive-increment-v1'});expect(explicit.actions()).toEqual(legacy.actions());expect(legacy.actions()).toContain('r:2190');const finish=(s:HoldemState)=>{while(s.player>=0)s=s.child(s.callCost?'call':'check');return s;};const called=finish(legacy.child('call')),overage=finish(legacy.child('r:2190'));expect(overage.settle().stacks).toEqual(called.settle().stacks);expect(overage.data.history).not.toEqual(called.data.history);
});
it('preserves raising with only one additional contestable chip and does not cap the actor to that opponent',()=>{
 const s=reach({...base,stacks:[2000,2101,2200,2000,2100,2200],bettingRules:'contestable-increment-v2'});expect(s.canRaise).toBe(true);expect(s.actions()).toContain('r:2190');expect(()=>s.child('r:2190')).not.toThrow();
});
it('allows a real dry-side-pot bet between the two deeper players',()=>{
 const d=new Deal([[0,1],[2,3],[4,5]],[6,7,8,9,10],false);let s=HoldemState.initial({stacks:[100,1000,1000],button:2,smallBlind:50,bigBlind:100,ante:0,betSizes:[.5,1],maxAggressions:null,bettingRules:'contestable-increment-v2'},d);for(const a of ['r:200','call','call'])s=s.child(a);expect(s.data.street).toBe(1);expect(s.data.remaining[0]).toBe(0);expect(s.canRaise).toBe(true);expect(()=>s.child('r:100')).not.toThrow();
});
it('does not let contestant capacity reopen a prior actor after a short all-in',()=>{
 const d=new Deal([[0,1],[2,3],[4,5]],[6,7,8,9,10],false);let s=HoldemState.initial({stacks:[1000,250,1000],button:2,smallBlind:50,bigBlind:100,ante:0,betSizes:[.5,1],maxAggressions:null,bettingRules:'contestable-increment-v2'},d);for(const a of ['r:200','call','r:250'])s=s.child(a);expect(s.player).toBe(2);expect(s.canRaise).toBe(false);expect(()=>s.child('r:350')).toThrow('Illegal raise');
});
it('retains cumulative full reopening after successive short all-ins',()=>{
 let s=HoldemState.initial({...base,stacks:[2000,2000,2000,400,2000,500],ante:0,bettingRules:'contestable-increment-v2'},deal);for(const a of ['r:300','r:400','call','r:500','call','call'])s=s.child(a);expect(s.player).toBe(2);expect(s.canRaise).toBe(true);expect(()=>s.child('r:700')).not.toThrow();
});
it('rejects unknown stored betting rules rather than silently treating them as either game',()=>{
 expect(()=>validateConfig(JSON.parse(JSON.stringify({...base,bettingRules:'unknown'})))).toThrow('betting rules');
});
it('selects canonical rules explicitly in new standalone requests and new practice hands',()=>{
 const c=compileGeneralPosition({street:'preflop',stacks:[200,200,200],button:2,smallBlind:1,bigBlind:2,ante:0,board:[],actions:[],ranges:['ALL','ALL','ALL'],objective:'chip-ev',payouts:[]});expect(Reflect.get(c.model.config,'bettingRules')).toBe('contestable-increment-v2');expect(Reflect.get(current(start(defaults(),new Random(17),91)).config,'bettingRules')).toBe('contestable-increment-v2');
});

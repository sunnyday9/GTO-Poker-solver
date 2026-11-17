import type { Hand } from './types';
import { isDecision } from './types';

/** Resolve the level once for rules and BB presentation. A short post is not a new level. */
export function handBlindLevel(hand:Hand){
  const first=hand.events.findIndex(isDecision),forced=hand.events.slice(0,first<0?hand.events.length:first);
  const antes=forced.filter(e=>e.kind==='ante').map(e=>({player:e.player!,amount:e.amount!}));
  const fullBlind=(kind:'small-blind'|'big-blind',fallback:number)=>{
    const post=forced.find(e=>e.kind===kind),player=hand.players.find(p=>p.name===post?.player);
    const dead=antes.filter(a=>a.player===post?.player).reduce((s,a)=>s+a.amount,0);
    return post?.amount&&player&&!post.allIn&&post.amount<player.startingStack-dead?post.amount:fallback;
  };
  return {smallBlind:fullBlind('small-blind',hand.smallBlind),bigBlind:fullBlind('big-blind',hand.bigBlind),antes,totalAnte:antes.reduce((s,a)=>s+a.amount,0)};
}
export function toBigBlinds(amount:number,bigBlind:number):number{
  if(!Number.isFinite(amount)||!Number.isFinite(bigBlind)||bigBlind<=0)throw new Error('A BB amount requires a finite value and a positive big blind.');
  return amount/bigBlind;
}

import {randomInt} from 'node:crypto';
export interface TicketHand{cards:number[];tickets:number}
export type TicketRanges=TicketHand[][];
export function validateTickets(ranges:TicketRanges,known:readonly number[]=[]){if(new Set(known).size!==known.length||known.some(c=>!Number.isInteger(c)||c<0||c>=52))throw Error('Invalid known cards');for(const r of ranges){const seen=new Set<string>();let total=0;if(!r.length)throw Error('Empty ticket range');for(const h of r){const key=[...h.cards].sort((a,b)=>a-b).join(',');if(h.cards.length!==2||new Set(h.cards).size!==2||h.cards.some(c=>!Number.isInteger(c)||c<0||c>=52||known.includes(c))||seen.has(key)||!Number.isSafeInteger(h.tickets)||h.tickets<=0)throw Error('Invalid ticket hand');seen.add(key);total+=h.tickets;}if(!Number.isSafeInteger(total)||total>1000000)throw Error('Ticket range total resource limit');}}
/** Independent integer-ticket choices followed by whole-world blocker
 * rejection. Conditional accepted probability is proportional to the exact
 * product of declared integer weights; no sequential renormalization bias. */
export function proposePrivate(ranges:TicketRanges,known:readonly number[],choose:(upper:number)=>number=randomInt):number[][]|null{
 const used=new Set(known),holes=[];for(const r of ranges){const total=r.reduce((s,h)=>s+h.tickets,0);let ticket=choose(total);if(!Number.isInteger(ticket)||ticket<0||ticket>=total)throw Error('Invalid integer draw');let selected:TicketHand|undefined;for(const h of r){if(ticket<h.tickets){selected=h;break;}ticket-=h.tickets;}if(!selected)throw Error('No selected weighted hand');if(selected.cards.some(c=>used.has(c)))return null;holes.push([...selected.cards]);selected.cards.forEach(c=>used.add(c));}return holes;
}
export function completeBoard(holes:readonly(readonly number[])[],known:readonly number[],count:number,choose:(upper:number)=>number=randomInt):number[]{
 const used=new Set([...holes.flat(),...known]),deck=Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c)),future=[];if(!Number.isInteger(count)||count<0||count>deck.length)throw Error('Invalid runout count');for(let i=0;i<count;i++){const n=choose(deck.length-i);if(!Number.isInteger(n)||n<0||n>=deck.length-i)throw Error('Invalid runout draw');const at=i+n;[deck[i],deck[at]]=[deck[at],deck[i]];future.push(deck[i]);}return future;
}

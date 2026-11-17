import {createHash} from 'node:crypto';
import {card,cardText} from '../../src/solver/cards';
import type {PolicyReader,PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {PublicOwnTrace} from '../solver-accuracy-policy-population/public-trace';
import {responseKey} from '../solver-accuracy-policy-population/finite-responses';
import type {ResponseRow} from '../solver-accuracy-policy-population/finite-responses';

/** A complete continuation table for one player, independent of a trainer or
 * an expired training deadline. Caller supplies an unbounded lookup-only trace;
 * bounded mixture/oracle stages wrap each callback with the job deadline. */
export class FrozenFinitePolicy implements PolicyReader {
 readonly player:number;
 readonly rootScope:string;
 readonly digest:string;
 #trace:PublicOwnTrace;
 #rows:readonly ResponseRow[];
 #table=new Map<string,ResponseRow>();
 constructor(trace:PublicOwnTrace,player:number,rows:readonly ResponseRow[]) {
  if(trace.limits.deadline!==Infinity||trace.rootBoard.length!==5||!Number.isInteger(player)||player<0||player>=trace.config.stacks.length)throw Error('Frozen policy requires lookup-only finite root/player');
  this.#trace=trace;this.player=player;this.rootScope=trace.scopeKey;
  const copied=rows.map(r=>{
   if(r.own.length!==2||r.actions.length!==r.frequencies.length||!r.actions.length||r.frequencies.some(v=>!Number.isFinite(v)||v<0||v>1)||Math.abs(r.frequencies.reduce((s,v)=>s+v,0)-1)>1e-12)throw Error('Invalid frozen policy distribution');
   r.own.forEach(card);if(r.own[0]===r.own[1])throw Error('Invalid frozen own cards');
   const key=responseKey(r.history,r.own);if(this.#table.has(key))throw Error('Duplicate frozen information row');
   const row=Object.freeze({history:Object.freeze([...r.history]),own:Object.freeze([...r.own].sort()),actions:Object.freeze([...r.actions]),frequencies:Object.freeze([...r.frequencies])});
   this.#table.set(key,row);return row;
  });
  this.#rows=Object.freeze(copied.sort((a,b)=>responseKey(a.history,a.own).localeCompare(responseKey(b.history,b.own),'en')));
  this.digest=this.fingerprint();Object.freeze(this);
 }
 fingerprint(){return createHash('sha256').update(JSON.stringify({schema:'frozen-finite-policy-v1',player:this.player,rootScope:this.rootScope,rows:this.#rows})).digest('hex');}
 exportRows(){return this.#rows;}
 policyAt():never {throw Error('Frozen policy requires own/public lookup');}
 policyAtPublic(input:PublicObservation) {
  const o=this.#trace.trace(input).current;
  if(o.player!==this.player)throw Error('Frozen policy actor mismatch');
  const r=this.#table.get(responseKey(o.history,o.own.map(cardText)));
  if(!r||r.actions.length!==o.actions.length||r.actions.some((a,i)=>a!==o.actions[i]))throw Error('Frozen policy missing information row/menu');
  return {frequencies:[...r.frequencies],covered:false,abstractCovered:false,source:'frozen-finite-component'};
 }
}

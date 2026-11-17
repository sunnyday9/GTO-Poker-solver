import type {PolicyReader,PublicObservation} from './evaluate';
type Row={frequencies:number[];covered:boolean;source?:string;abstractCovered?:boolean};
/** Fixed-profile evaluation cache. Own/visible/public inputs only; no shared
 * cache across profiles. Clearing affects time, never probabilities. */
export class CachedReader implements PolicyReader{
 private readonly rows=new Map<string,Row>();hits=0;misses=0;clears=0;
 constructor(readonly reader:PolicyReader,readonly maximum=10000){}
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){return this.reader.policyAt(player,own,board,history,actions);}
 policyAtPublic(o:PublicObservation):Row{
  const d=o.betting,key=JSON.stringify([o.player,o.own,o.board,o.history,o.actions,d.actor,d.street,d.remaining,d.committed,d.roundBets,d.folded,d.pending,d.lastActedAt,d.currentBet,d.lastFullRaise,d.aggressions]);let r=this.rows.get(key);if(r){this.hits++;return r;}
  this.misses++;r=this.reader.policyAtPublic?this.reader.policyAtPublic(o):this.reader.policyAt(o.player,o.own,o.board,o.history,o.actions);
  if(this.rows.size>=this.maximum){this.rows.clear();this.clears++;}this.rows.set(key,r);return r;
 }
}

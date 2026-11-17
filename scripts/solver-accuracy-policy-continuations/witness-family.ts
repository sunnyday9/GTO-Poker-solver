import {createHash} from 'node:crypto';
import {card,cardText,canonicalBoard} from '../../src/solver/cards';
import type {Fixture} from '../solver-accuracy-rules-replay/reference';
import type {ActorObservation,PolicyFamily} from './policies';
export interface ResponseRow{actions:string[];frequencies:number[]}
export type ResponseTable=Record<string,ResponseRow>;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function responseKey(player:number,own:readonly number[],board:readonly number[],history:readonly string[]){return JSON.stringify([player,own.map(cardText).sort(),board.map(cardText),history]);}
/** Finite-case witnesses only. Missing observations fail explicitly; these
 * tables are never generalized into a broad-game blueprint or fallback. */
export class WitnessFamily implements PolicyFamily{
 readonly id:string;readonly options:readonly string[];readonly witnesses:readonly ResponseTable[];
 constructor(readonly fixture:Fixture,readonly base:PolicyFamily,witnesses:readonly ResponseTable[]=[]){this.witnesses=[...witnesses];this.options=[...base.options,...witnesses.map((_,i)=>'witness:'+i)];this.id='finite-river-response-library-v1:'+hash({fixture,base:base.id,witnesses});}
 probabilities(option:string,o:ActorObservation):readonly number[]{if(this.base.options.includes(option))return this.base.probabilities(option,o);const index=this.options.indexOf(option)-this.base.options.length,table=this.witnesses[index];if(!table||JSON.stringify(canonicalBoard(o.board))!==JSON.stringify(canonicalBoard(this.fixture.board.map(card))))throw Error('Witness queried outside declared finite river scope.');const row=table[responseKey(o.player,o.own,o.board,o.history)];if(!row||row.actions.join('|')!==o.actions.join('|'))throw Error('Witness does not cover this actor observation.');return row.frequencies;}
 add(table:ResponseTable){const identity=hash(table);if(this.witnesses.some(t=>hash(t)===identity))return{family:this,added:false,witnessHash:identity};return{family:new WitnessFamily(this.fixture,this.base,[...this.witnesses,table]),added:true,witnessHash:identity};}
}

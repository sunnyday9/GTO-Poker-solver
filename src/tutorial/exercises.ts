import type { Text } from './course';
import { card } from '../solver/cards';

export type ExerciseRole = 'guided' | 'practice' | 'assessment' | 'transfer';
export type EvidenceBasis = 'rules' | 'analytic' | 'authored-hypothesis' | 'supplied-result';
export type NumericUnit = 'BB' | 'USD' | 'probability' | 'count' | 'ratio';
export type NumericResponse = { value: string; unit: NumericUnit | 'percent' };
export type Response = string | string[] | NumericResponse | Record<string, NumericResponse>;
export type Misconception = { code: string; value: number; feedback: Text };
export type NumericField = { id: string; label: Text; expected: number; unit: NumericUnit; tolerance: number; errors: Misconception[] };
type Common = { id: string; variantId: string; conceptId: string; unitId: string; version: number; role: ExerciseRole; basis: EvidenceBasis; prompt: Text; hints: [Text,Text]; explanation: Text };
export type Exercise = Common & (
 | { kind:'numeric'; field: NumericField }
 | { kind:'table'; fields: NumericField[] }
 | { kind:'choice'; options: {id:string;label:Text;misconception?:string;feedback:Text}[]; correct: string }
 | { kind:'cards'; cards:string[]; expected:string[] }
);
export type Grade = { correct:boolean; code:string; feedback?:Text; fields?:Record<string,string> };
const object = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
export function isResponse(v:unknown):v is Response {
  if(typeof v==='string')return v.length<=2000;
  if(Array.isArray(v))return v.length<=52&&v.every(x=>typeof x==='string'&&x.length<=64);
  if(!object(v)||Object.keys(v).length>16)return false;
  const numeric=(n:unknown)=>object(n)&&typeof n.value==='string'&&n.value.length<=64&&['BB','USD','probability','percent','count','ratio'].includes(String(n.unit))&&Object.keys(n).every(k=>['value','unit'].includes(k));
  return numeric(v)||Object.values(v).every(numeric);
}
/** No eval, locale-dependent parsing or unit inference. Fractions have finite, nonzero denominators. */
export function parseQuantity(response: NumericResponse, unit: NumericUnit):number | 'format' | 'unit' {
  if(unit==='probability'?!['probability','percent'].includes(response.unit):response.unit!==unit)return 'unit';
  let raw=response.value.trim(),percent=raw.endsWith('%');if(percent)raw=raw.slice(0,-1).trim();
  if(percent&&unit!=='probability')return 'unit';
  const decimal='[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)',pattern=new RegExp(`^(${decimal})(?:\\s*/\\s*(${decimal}))?$`),match=raw.match(pattern);
  if(!match)return 'format';const denominator=match[2]===undefined?1:Number(match[2]);
  const v=Number(match[1])/denominator/(percent||response.unit==='percent'?100:1);
  if(!Number.isFinite(v)||denominator===0)return 'format';return v;
}
function gradeField(field:NumericField,response:unknown):Grade {
  if(!isResponse(response)||!object(response)||typeof response.value!=='string'||typeof response.unit!=='string')return {correct:false,code:'missing-response'};
  const quantity=parseQuantity(response as NumericResponse,field.unit);
  if(typeof quantity==='string')return {correct:false,code:quantity==='unit'?'wrong-unit':'invalid-number'};
  if(Math.abs(quantity-field.expected)<=field.tolerance+1e-10)return {correct:true,code:'correct'};
  const error=field.errors.find(e=>Math.abs(quantity-e.value)<=field.tolerance+1e-10);
  return {correct:false,code:error?.code??'recheck-calculation',feedback:error?.feedback};
}
export function gradeExercise(exercise:Exercise,response:unknown):Grade {
  if(exercise.kind==='numeric')return gradeField(exercise.field,response);
  if(exercise.kind==='table') {
    const grades=exercise.fields.map(field=>[field.id,gradeField(field,object(response)?response[field.id]:undefined)] as const);
    const first=grades.find(([,g])=>!g.correct)?.[1];
    return {correct:!first,code:first?.code??'correct',feedback:first?.feedback,fields:Object.fromEntries(grades.map(([id,g])=>[id,g.code]))};
  }
  if(exercise.kind==='choice') {
    const selected=exercise.options.find(o=>o.id===response);
    return selected?{correct:response===exercise.correct,code:response===exercise.correct?'correct':selected.misconception??'recheck-reasoning',feedback:selected.feedback}:{correct:false,code:'missing-response'};
  }
  if(!Array.isArray(response)||response.some(c=>typeof c!=='string')||new Set(response).size!==response.length||response.some(c=>!exercise.cards.includes(c)))return {correct:false,code:'invalid-card-selection'};
  const correct=response.length===exercise.expected.length&&exercise.expected.every(c=>response.includes(c));
  return {correct,code:correct?'correct':'card-selection'};
}
export function validateExercise(e:Exercise):void {
  const validText=(v:Text)=>v&&typeof v.en==='string'&&v.en.trim().length>0&&typeof v['zh-CN']==='string'&&v['zh-CN'].trim().length>0;
  if(![e.id,e.variantId,e.conceptId,e.unitId].every(id=>/^[a-z0-9-]{1,100}$/.test(id))||!Number.isInteger(e.version)||e.version<1||!['guided','practice','assessment','transfer'].includes(e.role)||!['rules','analytic','authored-hypothesis','supplied-result'].includes(e.basis)||![e.prompt,e.explanation,...e.hints].every(validText)||e.hints.length!==2)throw Error('Invalid exercise contract');
  const fields=e.kind==='numeric'?[e.field]:e.kind==='table'?e.fields:[];
  if(e.kind==='table'&&(!fields.length||fields.length>16||new Set(fields.map(f=>f.id)).size!==fields.length))throw Error('Invalid table fields');
  for(const f of fields)if(!/^[a-z0-9-]+$/.test(f.id)||!validText(f.label)||!Number.isFinite(f.expected)||!Number.isFinite(f.tolerance)||f.tolerance<0||!['BB','USD','probability','count','ratio'].includes(f.unit)||(f.unit==='probability'&&(f.expected<0||f.expected>1))||f.errors.some(err=>!Number.isFinite(err.value)||!err.code||!validText(err.feedback)))throw Error('Invalid numerical key');
  if(e.kind==='choice'&&(e.options.length<2||!e.options.some(o=>o.id===e.correct)||new Set(e.options.map(o=>o.id)).size!==e.options.length||e.options.some(o=>!validText(o.label)||!validText(o.feedback))))throw Error('Invalid choices');
  if(e.kind==='cards') {const physical=e.cards.map(card);if(new Set(physical).size!==physical.length||!e.expected.length||new Set(e.expected).size!==e.expected.length||e.expected.some(c=>!e.cards.includes(c)))throw Error('Invalid card key');}
}
export function shuffledOptions<T>(values:readonly T[],seed:number):T[] {
  let state=seed>>>0;const out=[...values];for(let i=out.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[out[i],out[j]]=[out[j],out[i]];}return out;
}

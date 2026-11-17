import { text as t, type Text } from './course';
import { validateExercise, type Exercise, type NumericField, type NumericUnit } from './exercises';
export type PackTable={title:Text;columns:Text[];rows:(string|number|Text)[][];answer?:boolean};
export type WorkshopCase={id:string;title:Text;exercise:Exercise;intro:Text;board?:string[];hands?:{label:Text;cards:string[]}[];tables:PackTable[];reasoning:Text;writing:Text;future?:boolean};
export type Workshop={id:string;unitId:string;title:Text;families:{id:string;title:Text;cases:WorkshopCase[]}[];artifact?:{url:string;sha256:string;provenance:Text}};
export const quantity=(id:string,en:string,zh:string,expected:number,unit:NumericUnit='BB'):NumericField=>({id,label:t(en,zh),expected,unit,tolerance:unit==='probability'?.00005:unit==='count'?0:.00001,errors:[]});
export function packExercise(id:string,unitId:string,variant:number,prompt:Text,fields:NumericField[],reason:Text,basis:Exercise['basis']='analytic'):Exercise{
 const exercise:Exercise={id,unitId,variantId:'variant-'+(variant+1),conceptId:id.replace(/-[0-9]+$/,''),version:1,role:variant?'transfer':'guided',basis,kind:'table',fields,prompt,hints:[t('Separate given inputs from derived quantities; name the baseline and units.','区分题目条件与推导量，先说清基准及单位。'),reason],explanation:reason};validateExercise(exercise);return exercise;
}
export const printTables=(tables:PackTable[],locale:'en'|'zh-CN')=>tables.filter(x=>!x.answer).map(table=>table.title[locale]+': '+table.columns.map(c=>c[locale]).join(' / ')+'; '+table.rows.map(row=>row.map(v=>typeof v==='object'?v[locale]:v).join(' / ')).join('; ')).join('\n');

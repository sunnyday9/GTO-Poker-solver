import { text as t, type Text } from './course';
import { validateExercise, type Exercise, type NumericField, type NumericUnit, type ExerciseRole } from './exercises';
const roles:ExerciseRole[]=['guided','practice','assessment','assessment','transfer','transfer'];
export type Task={prompt:Text;fields?:NumericField[];options?:[Text,Text,Text];reason:Text;basis?:Exercise['basis']};
export const f=(id:string,en:string,zh:string,expected:number,unit:NumericUnit='BB'):NumericField=>({id,label:t(en,zh),expected,unit,tolerance:unit==='probability'?.00005:unit==='count'?0:.00005,errors:[]});
export const task=(en:string,zh:string,fields:NumericField[],reasonEn:string,reasonZh:string,basis:Exercise['basis']='analytic'):Task=>({prompt:t(en,zh),fields,reason:t(reasonEn,reasonZh),basis});
export const choose=(en:string,zh:string,correct:Text,wrong:Text,other:Text,reasonEn:string,reasonZh:string,basis:Exercise['basis']='analytic'):Task=>({prompt:t(en,zh),options:[correct,wrong,other],reason:t(reasonEn,reasonZh),basis});
export function unitBank(unitId:string,tasks:Task[],hints:[Text,Text],version=1):Exercise[]{
 if(tasks.length!==6)throw Error('Six distinct tasks required: '+unitId);
 return tasks.map((s,i)=>{const common={id:unitId+'-rollout-'+(i+1),variantId:'rollout-'+(i+1),conceptId:unitId+'-concept',unitId,version,role:roles[i],basis:s.basis??'analytic',prompt:s.prompt,hints,explanation:s.fields?t(s.reason.en+' Reference values: '+s.fields.map(f=>f.label.en+' = '+Number(f.expected.toFixed(10))+' '+f.unit).join('; '),s.reason['zh-CN']+' 参考数值：'+s.fields.map(f=>f.label['zh-CN']+' = '+Number(f.expected.toFixed(10))+' '+f.unit).join('；')):s.reason};
  const exercise:Exercise=s.options?{...common,kind:'choice',correct:'a',options:s.options.map((label,n)=>({id:'abc'[n],label,feedback:s.reason,...(n?{misconception:'recheck-assumption'}:{})}))}:{...common,kind:'table',fields:s.fields!};validateExercise(exercise);return exercise;
 });
}

import { parseSolveForm } from './solve-conditions';
import type { SolveForm } from './solve-conditions';
export type BbSolveForm=Omit<SolveForm,'bigBlind'>;
/** Custom studies use a 0.001 BB accounting quantum; imported jobs retain actual chip granularity. */
export const BB_ACCOUNTING_UNITS=1000;
export function toBbSolveForm(form:SolveForm):BbSolveForm{
  const {bigBlind,...rest}=form;
  const convert=(text:string)=>String(Number((Number(text)/Number(bigBlind)).toFixed(3)));
  return {...rest,pot:convert(form.pot),oopStack:convert(form.oopStack),ipStack:convert(form.ipStack)};
}
export function parseBbSolveForm(form:BbSolveForm){
  const units=(text:string,label:string)=>{
    const value=Number(text),scaled=value*BB_ACCOUNTING_UNITS;
    if(!text.trim()||!Number.isFinite(value)||value<=0||Math.abs(scaled-Math.round(scaled))>1e-7)throw new Error(`${label} must be positive, in increments of 0.001 BB.`);
    if(value>100_000)throw new Error(`${label} must not exceed 100,000 BB.`);
    return String(Math.round(scaled));
  };
  return parseSolveForm({...form,pot:units(form.pot,'Starting pot'),oopStack:units(form.oopStack,'OOP stack'),ipStack:units(form.ipStack,'IP stack'),bigBlind:String(BB_ACCOUNTING_UNITS)});
}

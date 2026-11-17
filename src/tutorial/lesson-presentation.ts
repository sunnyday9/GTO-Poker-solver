export const PRESENTATION_KEY='riverlab-lesson-presentation-v1';
export type RouteStep={step:number;choice:number|null;checked:boolean;feedbackId?:string};
export type LessonPresentation={mode:'beginner'|'full';routes:Record<string,RouteStep>};
type Store={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void};
const empty=():LessonPresentation=>({mode:'beginner',routes:{}});
function valid(value:unknown):value is LessonPresentation {
 if(!value||typeof value!=='object')return false;
 const v=value as LessonPresentation;
 return ['beginner','full'].includes(v.mode)&&!!v.routes&&typeof v.routes==='object'&&!Array.isArray(v.routes)&&Object.keys(v.routes).length<=16&&Object.entries(v.routes).every(([id,r])=>/^foundations-(0[1-9]|1[0-6])$/.test(id)&&r&&Number.isInteger(r.step)&&r.step>=0&&r.step<=4&&(r.choice===null||[1,2,3].includes(r.choice))&&typeof r.checked==='boolean'&&(r.feedbackId===undefined||typeof r.feedbackId==='string'&&r.feedbackId.length<=200));
}
/** Presentation state never reads or writes academy evidence. Unreadable bytes remain intact. */
export function readPresentation(store:Pick<Store,'getItem'>):LessonPresentation {
 try{const raw=store.getItem(PRESENTATION_KEY);if(!raw||raw.length>20000)return empty();const value:unknown=JSON.parse(raw);return valid(value)?value:empty();}catch{return empty();}
}
export function savePresentation(store:Pick<Store,'setItem'>,value:LessonPresentation):boolean {
 if(!valid(value))return false;
 try{store.setItem(PRESENTATION_KEY,JSON.stringify(value));return true;}catch{return false;}
}

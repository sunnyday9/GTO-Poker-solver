import type { LearningRecords, Attempt } from './learning-records';
import { exposureKey } from './learning-records';
import type { Exercise } from './exercises';
export const REVIEW_KEY='riverlab-review-settings-v1';
export type ReviewSettings={schema:1;paused:boolean;clearedAt:number;lastClock:number;zone:string;days:[number,number,number,number]};
export const defaultReview=(zone='UTC'):ReviewSettings=>({schema:1,paused:false,clearedAt:0,lastClock:0,zone,days:[1,3,7,14]});
export function validReview(v:unknown):v is ReviewSettings{try{const s=v as ReviewSettings;if(s.schema!==1||typeof s.paused!=='boolean'||![s.clearedAt,s.lastClock].every(x=>Number.isFinite(x)&&x>=0)||!Array.isArray(s.days)||s.days.length!==4||s.days.some(d=>!Number.isInteger(d)||d<1||d>90)||s.days.some((d,i)=>i>0&&d<s.days[i-1])||typeof s.zone!=='string'||s.zone.length>80)return false;new Intl.DateTimeFormat('en',{timeZone:s.zone}).format(0);return true;}catch{return false;}}
/** Calendar-day index in a saved IANA zone: DST and travel do not turn this into elapsed 24-hour timers. */
export function localDay(time:number,zone:string){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(time),get=(type:string)=>Number(parts.find(p=>p.type===type)!.value);return Date.UTC(get('year'),get('month')-1,get('day'))/86400000;}
export function readReview(store:Pick<Storage,'getItem'>,zone='UTC'):{settings:ReviewSettings;writable:boolean}{try{const raw=store.getItem(REVIEW_KEY);if(raw===null)return {settings:defaultReview(zone),writable:true};const parsed=JSON.parse(raw);return validReview(parsed)?{settings:parsed,writable:true}:{settings:defaultReview(zone),writable:false};}catch{return {settings:defaultReview(zone),writable:false};}}
export function saveReview(store:Pick<Storage,'getItem'|'setItem'>,settings:ReviewSettings){try{if(!validReview(settings)||!readReview(store,settings.zone).writable)return false;store.setItem(REVIEW_KEY,JSON.stringify(settings));return true;}catch{return false;}}
export function reviewQueue(records:LearningRecords,bank:Exercise[],settings:ReviewSettings,rawNow:number){
 const attempts=records.attempts.filter(a=>a.source.kind==='local'&&a.context!=='diagnostic'&&a.submittedAt>settings.clearedAt),now=Math.max(rawNow,settings.lastClock,...attempts.map(a=>a.submittedAt)),today=localDay(now,settings.zone),groups=new Map<string,Attempt[]>();
 for(const a of attempts){const key=a.conceptId+'@'+a.version;groups.set(key,[...(groups.get(key)??[]),a]);}
 const items=[...groups].map(([key,history])=>{history.sort((a,b)=>a.submittedAt-b.submittedAt);const last=history.at(-1)!;let streak=0;for(const a of [...history].reverse()){if(!a.grade.correct||a.hints||a.revealed||a.exposedBefore)break;streak++;}
  const assisted=last.hints>0||last.revealed,delay=!last.grade.correct||assisted?0:settings.days[Math.min(Math.max(streak-1,0),3)],dueDay=localDay(last.submittedAt,settings.zone)+delay,pool=bank.filter(e=>e.conceptId===last.conceptId&&e.version===last.version),fresh=pool.filter(e=>!records.exposures[exposureKey(e)]),order=last.grade.correct?['transfer','assessment','practice','guided']:['practice','guided','assessment','transfer'],choose=(values:Exercise[])=>[...values].sort((a,b)=>order.indexOf(a.role)-order.indexOf(b.role)||a.id.localeCompare(b.id))[0];
  return {key,conceptId:last.conceptId,version:last.version,unitId:last.unitId,dueDay,due:dueDay<=today,reason:!last.grade.correct?'incorrect':assisted?'assisted':'spaced',misconception:last.grade.code,delay,exercise:choose(fresh.length?fresh:pool),fresh:fresh.length>0,daysOverdue:Math.max(0,today-dueDay)};
 }).sort((a,b)=>Number(b.due)-Number(a.due)||a.dueDay-b.dueDay||a.key.localeCompare(b.key));
 return {items,now,clockAdjusted:now>rawNow,today,paused:settings.paused};
}

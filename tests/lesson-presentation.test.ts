import { expect,it } from 'vitest';
import { readPresentation,savePresentation,PRESENTATION_KEY } from '../src/tutorial/lesson-presentation';
it('persists the beginner step and full-view preference separately from learning evidence',()=>{
 const data=new Map<string,string>(),store={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
 expect(readPresentation(store)).toEqual({mode:'beginner',routes:{}});
 expect(savePresentation(store,{mode:'full',routes:{'foundations-01':{step:2,choice:1,checked:true}}})).toBe(true);
 expect(readPresentation(store)).toMatchObject({mode:'full',routes:{'foundations-01':{step:2}}});
 expect([...data.keys()]).toEqual([PRESENTATION_KEY]);
});
it('recovers safely from unreadable preferences without changing original bytes or learning state',()=>{
 const raw='{"mode":"beginner","routes":{"foundations-01":{"step":999}}}';
 const store={getItem:()=>raw,setItem:()=>{throw Error('quota');}};
 expect(readPresentation(store)).toEqual({mode:'beginner',routes:{}});
 expect(savePresentation(store,{mode:'full',routes:{}})).toBe(false);
 expect(store.getItem()).toBe(raw);
});

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { glossary, glossarySegments, relevantTerms, termById } from '../tutorial/glossary';
import type { Text } from '../tutorial/course';
import { useLocale } from './i18n';
import './learning-clarity.css';

type GlossaryAccess={show:(id?:string,trigger?:HTMLElement)=>void;subscribe:(handler:()=>void)=>()=>void};
const GlossaryContext=createContext<GlossaryAccess>({show:()=>{},subscribe:()=>()=>{}});
export function GlossaryProvider({children}:{children:ReactNode}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh;
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLElement|undefined>(undefined),heading=useRef<HTMLHeadingElement>(null),search=useRef<HTMLInputElement>(null);
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<string|undefined>(),[query,setQuery]=useState('');
 const subscribers=useRef(new Set<()=>void>());
 const term=selected?termById(selected):undefined;
 useEffect(()=>{if(!open)return;const el=dialog.current;if(!el)return;if(!el.open)el.showModal();if(selected)heading.current?.focus();else search.current?.focus();},[open,selected]);
 const show=(id?:string,element?:HTMLElement)=>{if(!open){trigger.current=element;subscribers.current.forEach(handler=>handler());}setSelected(id);setQuery('');setOpen(true);};
 const matches=glossary.filter(term=>[term.label.en,term.label['zh-CN'],...term.aliases,term.plain[locale]].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <GlossaryContext.Provider value={{show,subscribe:handler=>{subscribers.current.add(handler);return()=>{subscribers.current.delete(handler);};}}}>{children}<dialog id="learning-glossary-dialog" ref={dialog} className="learning-glossary-dialog" aria-labelledby="learning-glossary-heading" onKeyDown={event=>{if(event.key!=='Tab')return;const focusable=[...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length>0);const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===heading.current)){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}} onClose={()=>{setOpen(false);if(trigger.current?.isConnected)trigger.current.focus();}} onClick={event=>{if(event.target!==event.currentTarget)return;const box=event.currentTarget.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)event.currentTarget.close();}}>
  <div className="glossary-dialog-top"><h2 id="learning-glossary-heading" ref={heading} tabIndex={-1}>{term?term.label[locale]:t('Poker learning glossary','扑克术语速查')}</h2><button className="secondary" onClick={()=>dialog.current?.close()}>{t('Close definition','关闭释义')}</button></div>
  {term?<><p className="glossary-definition">{term.plain[locale]}</p><div className="glossary-example"><strong>{t('A concrete example','举个例子')}</strong><p>{term.example[locale]}</p></div><button className="secondary" onClick={()=>setSelected(undefined)}>{t('Search all definitions','搜索全部词条')}</button></>:<><label className="glossary-search">{t('Search English or Chinese terms','搜索中文或英文词条')}<input ref={search} type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label><ul className="glossary-results">{matches.map(term=><li key={term.id}><button onClick={()=>setSelected(term.id)}><strong>{term.label[locale]}</strong><span>{term.plain[locale]}</span></button></li>)}</ul>{!matches.length&&<p role="status">{t('No matching definition. Try BB, equity or a Chinese term.','没有找到相关词条。可以试试BB、权益，或其他中文名称。')}</p>}</>}
 </dialog></GlossaryContext.Provider>;
}
export function TermButton({id,children}:{id:string;children?:ReactNode}){
 const {show}=useContext(GlossaryContext),{locale}=useLocale(),term=termById(id);if(!term)return <>{children}</>;
 return <button type="button" className="glossary-term" aria-haspopup="dialog" aria-controls="learning-glossary-dialog" aria-label={(locale==='en'?'Define: ':'查看释义：')+(typeof children==='string'?children:term.label[locale])} onClick={event=>show(id,event.currentTarget)}>{children??term.label[locale]}</button>;
}
export function GlossaryReferenceButton(){const {show}=useContext(GlossaryContext),{locale}=useLocale();return <button className="secondary" aria-haspopup="dialog" aria-controls="learning-glossary-dialog" onClick={event=>show(undefined,event.currentTarget)}>{locale==='en'?'Learning glossary':'术语速查'}</button>;}
export function useGlossaryAssistance(handler:()=>void){const {subscribe}=useContext(GlossaryContext);useEffect(()=>subscribe(handler),[subscribe,handler]);}
export function GlossaryText({value}:{value:Text|string}){const {locale}=useLocale(),plain=typeof value==='string'?value:value[locale];return <>{glossarySegments(plain).map((part,i)=>part.termId?<TermButton key={i} id={part.termId}>{part.text}</TermButton>:part.text)}</>;}
export function LessonTerms({values}:{values:Text[]}){const {locale}=useLocale(),terms=relevantTerms(values.map(v=>v[locale])).slice(0,6);if(!terms.length)return null;return <div className="lesson-key-terms"><span>{locale==='en'?'Words for this lesson':'本课术语'}</span>{terms.map(id=><TermButton key={id} id={id}/>)}</div>;}

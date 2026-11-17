import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { PRACTICE_KEY } from '../src/practice/session';
import { PracticeWorkspace } from '../src/ui/PracticeWorkspace';

afterEach(()=>vi.unstubAllGlobals());

it('renders completed legacy practice stacks and pots from their saved settlement rule',()=>{
 const save=JSON.parse(readFileSync('tests/fixtures/legacy-pot-tier-session.json','utf8'));
 save.hands=save.hands.slice(0,1);
 vi.stubGlobal('localStorage',{getItem:(key:string)=>key===PRACTICE_KEY?JSON.stringify(save):null,setItem:()=>{}});
 const html=renderToStaticMarkup(<PracticeWorkspace active={false}/>);
 const stackFor=(seat:number)=>{
  const start=html.indexOf(`data-seat-index="${seat}"`),end=html.indexOf('</article>',start);
  return html.slice(start,end).match(/<strong>([\d/.,]+ BB)<\/strong>/)?.[1];
 };
 expect(stackFor(3)).toBe('4 BB');
 expect(stackFor(4)).toBe('3.5 BB');
 expect(stackFor(5)).toBe('3 BB');
 expect(html).toContain('Main pot 2.5 BB');
 expect(html).toContain('Side pot 2 BB');
 expect(html).toContain('Side pot 6 BB');
 expect(html).not.toContain('Main pot 10.5 BB');
});

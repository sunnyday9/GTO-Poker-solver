import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { courseMotion } from '../src/tutorial/course-motion';
import { CourseModelAnimation } from '../src/ui/CourseModelAnimation';
import { setLocale } from '../src/ui/i18n';
import type { CourseMotion } from '../src/tutorial/course-motion-types';
const initial = (lesson:CourseMotion) => lesson.build(lesson.parameters.map(p=>p.initial));
const result = (track:keyof typeof courseMotion,week:number,values?:number[]) => values?courseMotion[track][week-1].build(values):initial(courseMotion[track][week-1]);
afterEach(()=>setLocale('en'));
describe('All advanced course teaching models',()=>{
 it('provides 48 distinct bilingual models and controllable diagrams',()=>{
  const titles=new Set<string>();
  for(const [course,lessons] of Object.entries(courseMotion)) {
   expect(lessons).toHaveLength(16);
   for(const [index,lesson] of lessons.entries()) {
    titles.add(lesson.title.en);expect(lesson.parameters.length).toBeGreaterThan(0);
    for(const locale of ['en','zh-CN'] as const) {
     setLocale(locale);const model=initial(lesson);
     for(const text of [lesson.title,lesson.assumptions,...model.phases,model.explanation,model.result.label]) expect(text[locale].length).toBeGreaterThan(0);
     const html=renderToStaticMarkup(<CourseModelAnimation course={course as keyof typeof courseMotion} week={index+1}/>);
     expect(html).toContain(`data-week="${index+1}"`);expect(html).toContain(locale==='en'?'Play animation':'播放动画');expect(html).toContain(model.table?'model-evidence-table':model.tree?'model-action-tree':'model-flow-path');
    }
    // Exercise authored defaults plus every endpoint and choice, including zero-mass cases.
    for(let i=0;i<lesson.parameters.length;i++) {
     const p=lesson.parameters[i];
     for(const v of [p.initial,p.min,p.max,...(p.options?.map(o=>o.value)??[])]) {
      const values=lesson.parameters.map(x=>x.initial);values[i]=v;const model=lesson.build(values);
      for(const node of [...model.nodes,model.result]) if(typeof node.value==='number') expect(Number.isFinite(node.value)).toBe(true);
      if(model.interval) expect(model.interval.low).toBeLessThanOrEqual(model.interval.high);
     }
    }
   }
  }
  expect(titles.size).toBe(48);
 });
 it('uses conditional probabilities, final-pot costs and distinct polarized ratios',()=>{
  expect(result('mathematics',1).result.value).toBeCloseTo(.4);
  expect(result('mathematics',2,[8]).result.value).toBe(25);
  expect(result('mathematics',3).result.value).toBe(2);
  expect(result('mathematics',4).result.value).toBeCloseTo((1-38/47*37/46)*100);
  expect(result('mathematics',5).result.value).toBeCloseTo(35);
  expect(result('mathematics',6).result.value).toBe(25);
  expect(result('mathematics',7).result.value).toBe(50);
  expect(result('mathematics',8).result.value).toBe(0);
  expect(result('mathematics',9).result.value).toBeCloseTo(1.2);
  expect(result('mathematics',10).nodes[0].value).toBeCloseTo(100/3);expect(result('mathematics',10).nodes.slice(1).map(n=>n.value)).toEqual([.5,50]);
  expect(result('mathematics',11,[24]).result.value).toBe(0);
  expect(result('mathematics',12).result.value).toBe(-.4);
  expect(result('mathematics',13).result.value).toBe(.75);
  expect(result('mathematics',14).nodes[2].value).toBeCloseTo(.7**10*100);
  expect(result('mathematics',15).interval?.low).toBeCloseTo(-.6);expect(result('mathematics',15).interval?.high).toBeCloseTo(1.2);
  expect(result('mathematics',16).warning).toBe(true);expect(result('mathematics',16,[9]).warning).toBe(false);
 });
 it('keeps tournament prize equity, cash, carry and joint events distinct',()=>{
  expect(result('tournament',2).result.value).toBe(30);
  expect(result('tournament',3,[400]).result.value).toBe(10);expect(result('tournament',3,[400]).nodes[2].value).toBe(3);
  expect(result('tournament',5).result.value).toBe(1.1);
  expect(result('tournament',6).result.value).toBe(.5);
  expect(result('tournament',7).result.value).toBe(84);
  expect(result('tournament',8).result.value).toBeCloseTo(95/3);
  expect(result('tournament',8).nodes[0].value).toBeCloseTo(100/3);
  expect(result('tournament',9).result.value).toBe(4);
  expect(result('tournament',10).nodes[1].value).toBe(20);expect(result('tournament',10).nodes[2].value).toBe(20);
  expect(result('tournament',11,[2]).warning).toBe(true);
  expect(result('tournament',12,[1,0]).result.value).toBe(10);expect(result('tournament',12,[1,20]).result.value).toBe(5);expect(result('tournament',12,[0,0]).result.value).toBe(0);
  expect(result('tournament',13,[20]).result.value).toBe(100);expect(result('tournament',13,[80]).result.value).toBe(100);
  expect(result('tournament',14).result.value).toBe(36);
  expect(result('tournament',15).result.value).toBe(.4);
  expect(result('tournament',16,[5,20]).result.value).toBe(2);
 });
 it('distinguishes regret, averaged policy, metric conventions and missing evidence',()=>{
  expect(result('solver-study',3).result.value).toBeNull();
  expect(result('solver-study',4,[50]).nodes.slice(0,2).map(n=>n.value)).toEqual([0,0]);
  expect(result('solver-study',4,[80]).nodes[0].value).toBeCloseTo(.6);
  expect(result('solver-study',5).nodes.map(n=>n.value)).toEqual([75,25,0]);
  expect(result('solver-study',5,[0,0]).nodes.map(n=>n.value)).toEqual([100/3,100/3,100/3]);
  expect(result('solver-study',6).result.value).toBe(25);
  expect(result('solver-study',9).result.value).toBe(.4);
  expect(result('solver-study',10).interval?.low).toBeCloseTo(.004);expect(result('solver-study',10).interval?.high).toBeCloseTo(.396);
  expect(result('solver-study',11).result.value).toBe(.3);
  expect(result('solver-study',12).result.value).toBe(.07);
  for(const state of [2,3,4]) expect(result('solver-study',13,[state]).result.value).toBeNull();
 });
});

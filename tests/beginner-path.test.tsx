import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { handCategory, card, rankHand } from '../src/solver/cards';
import { allUnits } from '../src/tutorial/academy';
import { handLadder, beginnerPrerequisites, partialSteps } from '../src/tutorial/beginner-path';
import { foundationExercises, bestFiveDeals, categoryPairs, drawDeals } from '../src/tutorial/foundation-exercises';
import { answerKey, exercisesForUnit, learningExercises } from '../src/tutorial/pilot-exercises';
import { gradeExercise } from '../src/tutorial/exercises';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { beginExercise, recordAttempt, conceptEvidence } from '../src/tutorial/learning-records';
import { setLocale } from '../src/ui/i18n';
import { BeginnerPath, BeginnerFullHand, HandRankingLadder } from '../src/ui/BeginnerPath';
import { GlossaryProvider } from '../src/ui/LearningGlossary';
afterEach(()=>setLocale('en'));
describe('graduated complete beginner route',()=>{
 it('gives every foundation unit prerequisites, partial working and two guided/independent/transfer cases',()=>{
  expect(foundationExercises).toHaveLength(84);expect(learningExercises).toHaveLength(392);
  expect(beginnerPrerequisites).toHaveLength(16);expect(partialSteps).toHaveLength(16);
  expect(new Set(learningExercises.map(e=>e.id)).size).toBe(392);
  for(const unit of allUnits.filter(u=>u.courseId==='foundations')){
   const cases=learningExercises.filter(e=>e.unitId===unit.id);for(const role of ['guided','assessment','transfer'])expect(cases.filter(e=>e.role===role).length).toBe(2);
   for(const locale of ['en','zh-CN'] as const){setLocale(locale);expect(beginnerPrerequisites[unit.week-1][locale]).toBeTruthy();const html=renderToStaticMarkup(<GlossaryProvider><BeginnerPath unit={unit} onPractice={()=>{}} onDemonstration={()=>{}}/></GlossaryProvider>);expect(html).toContain('data-beginner-unit="'+unit.id+'"');expect(html).toContain(locale==='en'?'5. Change the context':'5. 改变情境');}
  }
 });
 it('orders all nine illustrated categories correctly with physically distinct examples',()=>{
  const ranks=handLadder.map(r=>{const physical=r.cards.map(card);expect(new Set(physical).size).toBe(5);return rankHand(physical);});
  expect(new Set(ranks.map(handCategory)).size).toBe(9);
  expect([...ranks].sort((a,b)=>b-a)).toEqual(ranks);
  for(const locale of ['en','zh-CN'] as const){setLocale(locale);const html=renderToStaticMarkup(<HandRankingLadder/>);expect(html.match(/class="photo-card"/g)).toHaveLength(45);}
 });
 it('validates flush/straight, wheel/broadway, same-pair kicker, two-pair and full-house comparisons',()=>{
  expect(categoryPairs.map(([a,b])=>Math.sign(rankHand(a.map(card))-rankHand(b.map(card))))).toEqual([1,-1,1,1,1,1]);
  for(const [a,b]of categoryPairs)expect(new Set([...a,...b]).size).toBe(10);
  const wrapped=['Qs','Kh','Ac','2d','3s'];expect(handCategory(rankHand(wrapped.map(card)))).toBe(0);
 });
 it('checks each exact card-selection key has a unique maximum and uses zero, one and two hole cards',()=>{
  const used:number[]=[];
  for(const cards of bestFiveDeals){
   expect(new Set(cards.map(card)).size).toBe(7);const candidates:{set:string[];rank:number}[]=[];
   for(let a=0;a<7;a++)for(let b=a+1;b<7;b++){const set=cards.filter((_,i)=>i!==a&&i!==b);candidates.push({set,rank:rankHand(set.map(card))});}
   const max=Math.max(...candidates.map(c=>c.rank)),best=candidates.filter(c=>c.rank===max);expect(best).toHaveLength(1);used.push(best[0].set.filter(c=>cards.slice(0,2).includes(c)).length);
  }
  expect(new Set(used)).toEqual(new Set([0,1,2]));
 });
 it('accepts every authored key while preserving assistance/exposure boundaries across all foundation concepts',()=>{
  for(const e of foundationExercises)expect(gradeExercise(e,answerKey(e)).correct).toBe(true);
  for(const unit of allUnits.filter(u=>u.courseId==='foundations')){
   let state=emptyAcademy();const assessments=exercisesForUnit(unit.id).filter(e=>e.role==='assessment');
   for(const [i,e]of assessments.entries()){const start=beginExercise(state,e,unit.id+'-'+i,10+i,i);state=recordAttempt(start.state,e,start.session,answerKey(e),20+i).state;}
   expect(conceptEvidence(state,assessments[0].conceptId,1).passed).toBe(true);
   expect(conceptEvidence({...state,attempts:state.attempts.map(a=>({...a,hints:1}))},assessments[0].conceptId,1).passed).toBe(false);
  }
 });
 it('uses actual known cards for changed-context draw denominators and blocks duplicates',()=>{
  for(const known of drawDeals)expect(new Set(known.map(card)).size).toBe(known.length);
  const draws=exercisesForUnit('foundations-10');expect(draws[2].kind==='table'&&draws[2].fields[0].expected).toBe(46);expect(draws[3].kind==='table'&&draws[3].fields[0].expected).toBe(45);
  expect(draws[5].kind==='table'&&draws[5].fields[1].expected).toBe(7);
 });
 it('begins the guided full hand with future streets and opponent hole cards covered',()=>{
  const html=renderToStaticMarkup(<BeginnerFullHand/>);expect(html).toContain('data-hand-step="0"');expect(html).toContain('150');expect(html.match(/aria-label="Not dealt yet"/g)).toHaveLength(7);
  const hero=rankHand(['As','Kd','Ah','7c','2d','9s','3h'].map(card)),opp=rankHand(['Qs','Qd','Ah','7c','2d','9s','3h'].map(card));expect(hero).toBeGreaterThan(opp);expect(300+50+300).toBe(650);
 });
});

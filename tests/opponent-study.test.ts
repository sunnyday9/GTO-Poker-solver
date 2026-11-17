import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { opponentWorkshop, deviationValues } from '../src/tutorial/opponent-cases';
import { studyWorkshop, frozenAnalysis } from '../src/tutorial/study-cases';
import { frozenStudy, frozenSha256 } from '../src/tutorial/frozen-polarized';
import { answerKey } from '../src/tutorial/pilot-exercises';
import { gradeExercise } from '../src/tutorial/exercises';
import { card, rankHand } from '../src/solver/cards';
describe('opponent-model falsification and frozen source audit',()=>{
 it('provides four paired opponent families whose plausible alternative reverses or weakens the deviation',()=>{
  expect(opponentWorkshop.families).toHaveLength(4);for(const family of opponentWorkshop.families){const values=family.cases.map(c=>(c.exercise.kind==='table'?c.exercise.fields:[]).find(f=>f.id==='gap')!.expected);expect(values[0]*values[1]).toBeLessThan(0);for(const c of family.cases){expect(gradeExercise(c.exercise,answerKey(c.exercise)).correct).toBe(true);expect(c.intro.en).toContain('Invented');expect(c.reasoning.en).toContain('not statistical confidence');}}
  expect(deviationValues('overfold',.7).ev).toBeCloseTo(6.6);expect(deviationValues('overfold',.3).ev).toBeCloseTo(-.6);expect(deviationValues('calling',.2)).toEqual({ev:11.6,baseline:14});
 });
 it('physically validates river bluff-catcher/value contracts',()=>{
  const cases=[{board:['As','Kh','7d','4s','2h'],hero:['Ac','9c'],value:['Ah','Kd'],bluff:['Qs','Jd']},{board:['Ah','9c','4d','2s','7h'],hero:['As','Qd'],value:['9d','9h'],bluff:['Kc','Jd']}];
  for(const c of cases){const h=rankHand([...c.board,...c.hero].map(card));for(const other of [c.value,c.bluff])expect(new Set([...c.board,...c.hero,...other].map(card)).size).toBe(9);expect(rankHand([...c.board,...c.value].map(card))).toBeGreaterThan(h);expect(rankHand([...c.board,...c.bluff].map(card))).toBeLessThan(h);}
 });
 it('ships byte-identical source with a verified immutable SHA and no fictional external verification',()=>{
  const bytes=readFileSync('public/tutorial/frozen/polarized-river-v1.json');expect(createHash('sha256').update(bytes).digest('hex')).toBe(frozenSha256);expect(JSON.parse(bytes.toString())).toEqual(frozenStudy);expect(frozenStudy.externalReferenceStatus).toBe('not-captured');expect(studyWorkshop.artifact!.provenance.en).toContain('not GTO Nexus output');
 });
 it('derives supplied best-response gains/half-sum, root mixture and aligned policy distance arithmetically',()=>{
  expect((frozenAnalysis.gains[0]+frozenAnalysis.gains[1])/2).toBeCloseTo(frozenAnalysis.half,12);expect(frozenAnalysis.rootBet+frozenStudy.nodes[1].reachProbability).toBeCloseTo(1,12);expect(frozenAnalysis.tv).toBeGreaterThan(0);expect(frozenAnalysis.tv).toBeLessThan(.01);
  for(const family of studyWorkshop.families)for(const c of family.cases)expect(gradeExercise(c.exercise,answerKey(c.exercise)).correct).toBe(true);
 });
});

import { describe, expect, it } from 'vitest';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { answerKey } from '../src/tutorial/pilot-exercises';
import { beginExercise, recordAttempt, revealExerciseReferences, updateExerciseDraft } from '../src/tutorial/learning-records';
import { learningMeasures } from '../src/tutorial/learning-measures';
import { postflopWorkshop } from '../src/tutorial/postflop-cases';

const exercises=postflopWorkshop.families.flatMap(family=>family.cases.map(item=>item.exercise));

describe('worked-reference export exposure',()=>{
 it('records every disclosed variant once without opening drafts or adding fresh transfer credit',()=>{
  let id=0;
  const state=revealExerciseReferences(emptyAcademy(),exercises,100,()=>`reference-${++id}`);
  expect(Object.keys(state.exposures)).toHaveLength(exercises.length);
  for(const exercise of exercises)expect(state.exposures[`${exercise.id}@${exercise.version}`]).toMatchObject({seen:1,submitted:0,revealed:true,imported:false});
  expect(state.sessions).toEqual({});

  const repeated=revealExerciseReferences(state,exercises,200,()=>`unused-${++id}`);
  expect(repeated).toBe(state);
  expect(Object.values(repeated.exposures).every(exposure=>exposure.seen===1)).toBe(true);

  const transfer=exercises.find(exercise=>exercise.role==='transfer')!;
  const opened=beginExercise(state,transfer,'after-reference-export',300,42,'applied:postflop');
  const submitted=recordAttempt(opened.state,transfer,opened.session,answerKey(transfer),301);
  expect(submitted.attempt).toMatchObject({grade:{correct:true},revealed:true,exposedBefore:true});
  expect(learningMeasures(submitted.state).transfer).toEqual({correct:0,total:0});
 });

 it('preserves earlier eligible attempts and a durable active draft while recording the reveal',()=>{
  const exercise=exercises.find(item=>item.role==='transfer')!;
  const first=beginExercise(emptyAcademy(),exercise,'prior-attempt',100,1);
  const prior=recordAttempt(first.state,exercise,first.session,answerKey(exercise),101);
  const active=beginExercise(prior.state,exercise,'active-draft',102,2,'applied:postflop');
  const draft=updateExerciseDraft(active.state,active.session,answerKey(exercise),75);
  const previousAttempts=structuredClone(draft.attempts),previousSessionCount=Object.keys(draft.sessions??{}).length;
  const revealed=revealExerciseReferences(draft,[exercise],200,()=> 'unused');

  expect(revealed.attempts).toEqual(previousAttempts);
  expect(revealed.sessions).toMatchObject({'active-draft':{activityId:'applied:postflop',response:answerKey(exercise),confidence:75,revealed:true}});
  expect(Object.keys(revealed.sessions??{})).toHaveLength(previousSessionCount);
  expect(revealed.exposures[`${exercise.id}@${exercise.version}`]).toMatchObject({seen:2,submitted:1,revealed:true,sessionId:'active-draft'});

  const later=recordAttempt(revealed,exercise,active.session,answerKey(exercise),201);
  expect(later.attempt).toMatchObject({grade:{correct:true},revealed:true,exposedBefore:true});
  expect(later.state.attempts[0]).toEqual(prior.attempt);
  expect(learningMeasures(later.state).transfer).toEqual({correct:1,total:1});
 });
});

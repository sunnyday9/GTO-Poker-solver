import { mkdirSync, writeFileSync } from 'node:fs';
import { allExercises, learningExercises, answerKey } from '../src/tutorial/pilot-exercises';
import { coverageManifest } from '../src/tutorial/coverage-manifest';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { beginExercise, recordAttempt } from '../src/tutorial/learning-records';
import { learningMeasures } from '../src/tutorial/learning-measures';
mkdirSync('output/playwright',{recursive:true});
writeFileSync('output/playwright/learning-case-fixtures.json',JSON.stringify(allExercises.map(e=>({...e,answer:answerKey(e)})),null,2));
writeFileSync('output/playwright/curriculum-coverage.json',JSON.stringify({units:coverageManifest,coreCount:learningExercises.length,registeredCount:allExercises.length},null,2));
let state=emptyAcademy();const time=Date.UTC(2026,9,20,12),cases=allExercises.filter(e=>e.conceptId==='pot-odds'&&['assessment','transfer'].includes(e.role));
for(const [i,e] of cases.entries()){const start=beginExercise(state,e,'support-fixture-'+i,time+i*86400000,i);if(i===3)start.state.exposures[start.session.key].hints=1;state=recordAttempt(start.state,e,start.session,i===1?{value:'999',unit:'BB'}:answerKey(e),time+i*86400000+1,i===0?75:undefined,i===2?'review':undefined).state;}
state.notes['foundations-11']='Preserved support fixture note, not a human learner observation.';
writeFileSync('output/playwright/support-fixture.json',JSON.stringify({state,expected:learningMeasures(state)},null,2));
console.log(JSON.stringify({units:coverageManifest.length,core:learningExercises.length,registered:allExercises.length}));

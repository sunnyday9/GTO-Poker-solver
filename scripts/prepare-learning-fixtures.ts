import { mkdirSync, writeFileSync } from 'node:fs';
import { learningExercises, answerKey } from '../src/tutorial/pilot-exercises';
mkdirSync('output/playwright',{recursive:true});
writeFileSync('output/playwright/learning-case-fixtures.json',JSON.stringify(learningExercises.map(e=>({...e,answer:answerKey(e)})),null,2));

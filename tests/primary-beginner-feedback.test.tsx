import { expect,it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { beginExercise,recordAttempt } from '../src/tutorial/learning-records';
import { exercisesForUnit } from '../src/tutorial/pilot-exercises';
import { allUnits } from '../src/tutorial/academy';
import { PrimaryBeginnerRoute } from '../src/ui/PrimaryBeginnerRoute';
import { GlossaryProvider } from '../src/ui/LearningGlossary';
import { setLocale } from '../src/ui/i18n';

it('does not pair a historical grade with a different version or variant of the worked answer',()=>{
 setLocale('en');
 const current=exercisesForUnit('foundations-01').find(e=>e.role==='guided')!;
 if(current.kind!=='choice')throw Error('Expected a public recognition exercise.');
 for(const changed of [{...current,version:current.version+1},{...current,variantId:'retired-variant'}]){
  const opened=beginExercise(emptyAcademy(),changed,'historical-feedback',10,1);
  const result=recordAttempt(opened.state,changed,opened.session,changed.correct,11);
  const html=renderToStaticMarkup(<GlossaryProvider><PrimaryBeginnerRoute unit={allUnits.find(u=>u.id==='foundations-01')!} progress={result.state} onChange={()=>{}} route={{step:3,choice:1,checked:true,feedbackId:result.attempt.id}} onRoute={()=>{}} active/></GlossaryProvider>);
  expect(html).toContain('Your earlier response is unavailable.');
  expect(html).not.toContain('Correct for this guided case.');
 }
});

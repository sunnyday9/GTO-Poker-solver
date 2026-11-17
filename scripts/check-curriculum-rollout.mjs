// Owned isolated pkr-final profile. Scripted task evidence is not human learning evidence.
async page=>{
 const errors=[],mutations=[],covered=[],seen=new Set();let checks=0;
 const assert=(ok,label)=>{if(!ok)throw Error(label);checks++;};
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
 const base='http://127.0.0.1:5173/',fixtures=await(await page.request.get(base+'output/playwright/learning-case-fixtures.json')).json(),manifest=await(await page.request.get(base+'output/playwright/curriculum-coverage.json')).json();
 await page.evaluate(()=>{for(const k of ['riverlab-academy-progress-v1','riverlab-academy-progress-v2','riverlab-academy-progress-v2-previous'])localStorage.removeItem(k);localStorage.setItem('riverlab-locale','en');localStorage.setItem('riverlab-tutorial-progress-v1','primer-sentinel');});await page.reload();await page.setViewportSize({width:1100,height:900});
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-academy-progress-v2'))),practice=()=>page.locator('#academy-concept-practice .exercise-practice');
 const fill=async(e,locale)=>{if(e.kind==='table'||e.kind==='numeric'){for(const f of e.kind==='table'?e.fields:[e.field])await practice().getByRole('textbox',{name:f.label[locale],exact:true}).fill((e.kind==='numeric'?e.answer:e.answer[f.id]).value);}else if(e.kind==='choice')await practice().locator('input[value="'+e.correct+'"]').check();else for(const c of e.expected)await practice().locator('.exercise-card-choices input').nth(e.cards.indexOf(c)).check();};
 for(const locale of ['en','zh-CN']){
  const zh=locale!=='en';if(zh){await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});}
  for(let course=0;course<4;course++){
   await page.getByRole('button',{name:zh?'课程目录':'Course catalog',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:zh?/进入课程/:/Enter course/}).click();
   const courseUnits=manifest.units.slice(course*16,course*16+16);
   for(const unit of courseUnits){
    await page.locator('.academy-mobile-week select').selectOption(unit.unitId);await page.locator('.lesson-clarity[data-unit="'+unit.unitId+'"]').waitFor();assert(await page.locator('#academy-demonstration').count()===1,locale+' animation '+unit.unitId);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),locale+' page reflow '+unit.unitId);
    await page.getByRole('tab',{name:zh?'3. 练习与自评':'3. Submit & review',exact:true}).click();assert(await practice().count()===1,locale+' independent route '+unit.unitId);assert(await page.locator('.supplied-workbook').count()===1,locale+' workbook '+unit.unitId);
    if(!zh){for(const role of ['guided','practice','assessment','transfer']){const count=unit.variants.filter(e=>e.role===role).length;if(!count)continue;await practice().locator('[data-role="'+role+'"]').click();for(let n=0;n<count;n++){await practice().getByRole('button',{name:'Choose unseen case',exact:true}).click();const id=await practice().locator('.exercise-case').getAttribute('data-exercise'),e=fixtures.find(e=>e.id===id);assert(!seen.has(id),'unique first opening '+id);seen.add(id);await fill(e,locale);await practice().getByRole('button',{name:'Submit prediction',exact:true}).click();assert((await practice().locator('.tutorial-feedback').innerText()).includes('Correct for this case.'),'actual answer accepted '+id);}}assert(await practice().locator('.exercise-evidence').getAttribute('data-independent')==='2','two independent cases '+unit.unitId);}
    else {await practice().locator('[data-role="transfer"]').click();await practice().getByRole('button',{name:'开始一道新题',exact:true}).click();await practice().getByRole('button',{name:'重新练习',exact:true}).click();const id=await practice().locator('.exercise-case').getAttribute('data-exercise'),e=fixtures.find(e=>e.id===id);await fill(e,locale);await practice().getByRole('button',{name:'提交答案',exact:true}).click();assert((await practice().locator('.tutorial-feedback').innerText()).includes('答对了'),'translated repeat graded '+id);}
    covered.push(locale+':'+unit.unitId);
   }
  }
 }
 const record=await state();assert(seen.size===392,'all392 actual core answers');assert(record.attempts.filter(a=>a.grade.correct).length===456,'392 first plus64 translated repeats');assert(record.attempts.filter(a=>a.exposedBefore).length===64,'translated repeat provenance');assert(await page.evaluate(()=>localStorage.getItem('riverlab-tutorial-progress-v1'))==='primer-sentinel','primer storage unchanged');await page.reload();await page.getByRole('navigation',{name:'功能导航',exact:true}).getByRole('button',{name:'学习',exact:true}).click();assert((await state()).attempts.length===456,'all attempts survive reload');
 assert(errors.length===0,'no page errors '+errors.join(';'));assert(mutations.length===0,'no solver mutations');return {checks,coreAnswers:seen.size,translatedRepeats:64,unitLanguageRoutes:covered.length,covered,errors,mutations};
}

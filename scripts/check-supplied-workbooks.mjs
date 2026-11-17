// Use only an isolated pkr-workbooks-06 profile. Objective UI checks are not learning-outcome evidence.
async page=>{
 const passed=[],errors=[],mutations=[],key='riverlab-academy-progress-v2';
 const assert=(ok,label)=>{if(!ok)throw Error(label);passed.push(label);};
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
 const fixtures=await(await page.request.get('http://127.0.0.1:5173/output/playwright/workbook-case-fixtures.json')).json();
 await page.evaluate(()=>{for(const key of ['riverlab-academy-progress-v1','riverlab-academy-progress-v2','riverlab-academy-progress-v2-previous'])localStorage.removeItem(key);localStorage.setItem('riverlab-locale','en');});
 await page.reload();await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 const tracks=['foundations','mathematics','tournament','solver-study'];
 for(let course=0;course<4;course++){
  await page.getByRole('button',{name:'Course catalog',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/Enter course/}).click();
  for(let week=1;week<=16;week++){
   const id=tracks[course]+'-'+String(week).padStart(2,'0'),fixture=fixtures.find(e=>e.unitId===id);
   await page.locator('.academy-week-nav').getByRole('button').nth(week-1).click();await page.getByRole('tab',{name:'3. Submit & review',exact:true}).click();
   const pack=page.getByRole('region',{name:'Supplied case pack',exact:true}),activity=pack.getByRole('region',{name:'Supplied workbook activity',exact:true});
   assert(await pack.getAttribute('data-workbook')===id,id+': local inputs available');
   await activity.getByRole('button',{name:'Open supplied worksheet',exact:true}).click();
   if(fixture.kind==='choice')await activity.locator('input[value="'+fixture.answer+'"]').check();
   else for(const field of fixture.fields)await activity.getByRole('textbox',{name:field.label.en,exact:true}).fill(fixture.answer[field.id].value);
   await activity.getByRole('button',{name:'Submit prediction',exact:true}).click();
   assert(await activity.getByRole('status').innerText().then(s=>s.includes('Correct for this case.')),id+': objective answer accepted');
   await pack.getByText('Reference answer and writing examples',{exact:true}).click();
   assert(await pack.getByRole('heading',{name:'Satisfactory worked response',exact:true}).isVisible()&&await pack.getByRole('heading',{name:'Revision notes',exact:true}).isVisible(),id+': answer and revision available');
   await pack.getByText('Notebook table template',{exact:true}).click();await pack.getByRole('button',{name:'Append template to my notebook',exact:true}).click();
   assert(await page.locator('.academy-notebook-label textarea').inputValue().then(s=>s.includes(' | ')),id+': task-specific template appends to notebook');
  }
 }
 let record=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 assert(record.attempts.length===64&&record.attempts.every(a=>a.role==='guided'&&a.grade.correct),'all 64 correct attempts remain guided');
 assert(record.checkpoints.length===0&&record.reviewed.length===0,'objective guided checks and templates do not award checkpoint or self-review');
 await page.reload();await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 record=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(record.attempts.length===64,'all worksheet attempts survive reload');
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 for(let course=0;course<4;course++){
  await page.getByRole('button',{name:'课程目录',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/进入课程/}).click();
  for(let week=1;week<=16;week++){
   const id=tracks[course]+'-'+String(week).padStart(2,'0');await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption(id);await page.getByRole('tab',{name:'3. 练习与自评',exact:true}).click();
   const pack=page.getByRole('region',{name:'题目提供的案例资料包',exact:true});
   assert(await pack.getAttribute('data-workbook')===id&&await pack.getByRole('heading',{name:'本地题目条件',exact:true}).isVisible(),id+': Chinese supplied pack');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+': Chinese 375px reflow');
  }
 }
 await page.getByRole('region',{name:'题目提供的案例资料包',exact:true}).getByText('参考答案与写作示例',{exact:true}).click();await page.screenshot({path:'output/playwright/workbook-capstone-mobile-zh.png'});
 assert(errors.length===0,'no runtime errors');assert(mutations.length===0,'no solver/backend mutations');
 return {checks:passed.length,passed,errors,backendMutations:mutations};
}

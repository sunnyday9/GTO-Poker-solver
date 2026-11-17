// Isolated pkr-clarity-05 profile only.
async page=>{
 const passed=[],errors=[],mutations=[],key='riverlab-academy-progress-v2';
 const focused=locator=>locator.evaluate(el=>el===el.ownerDocument.activeElement);
 const assert=(ok,label)=>{if(!ok)throw Error(label);passed.push(label);};
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
 await page.evaluate(()=>{for(const key of ['riverlab-academy-progress-v1','riverlab-academy-progress-v2','riverlab-academy-progress-v2-previous'])localStorage.removeItem(key);localStorage.setItem('riverlab-locale','en');});await page.reload();await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 const reference=()=>page.getByRole('button',{name:'Learning glossary',exact:true}),dialog=()=>page.getByRole('dialog');
 await reference().focus();await reference().press('Enter');await dialog().waitFor();
 assert(await focused(page.getByRole('searchbox',{name:'Search English or Chinese terms',exact:true})),'keyboard reference opens with search focus');
 await page.getByRole('searchbox').fill('权益');assert(await dialog().locator('.glossary-results li').count()>=2,'Chinese search works in English interface');
 await page.getByRole('searchbox').fill('regret');await dialog().locator('.glossary-results button').first().click();
 assert(await focused(page.getByRole('heading',{name:'Regret',exact:true})),'definition heading receives predictable focus');
 assert(await dialog().innerText().then(s=>s.includes('75%')),'definition includes a concrete numerical example');
 await page.getByRole('button',{name:'Search all definitions',exact:true}).focus();await page.keyboard.press('Tab');
 assert(await page.evaluate(()=>!!document.activeElement.closest('dialog')),'native modal traps Tab inside definition');
 await page.keyboard.press('Escape');await dialog().waitFor({state:'hidden'});await page.waitForFunction(()=>document.activeElement?.textContent==='Learning glossary');
 assert(await focused(reference()),'Escape restores the original reference trigger');
 const catalog=async()=>page.getByRole('button',{name:'Course catalog',exact:true}).click();
 const enter=async c=>{await catalog();await page.locator('.academy-course-card').nth(c).getByRole('button').click();await page.getByRole('button',{name:/Enter course/}).click();};
 await enter(0);await page.locator('.academy-week-nav').getByRole('button').nth(10).click();
 const inline=page.locator('.lesson-clarity').getByRole('button',{name:'Define: BB',exact:true}).first();await inline.click();await dialog().waitFor();assert(await dialog().innerText().then(s=>s.includes('600 chips = 3 BB')),'inline term opens its matching unit definition');await page.getByRole('button',{name:'Close definition',exact:true}).click();await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Define: BB');assert(await focused(inline),'close button restores exact inline trigger');
 // Dictionary assistance is recorded by the same persistence model as hints.
 await page.getByRole('tab',{name:'3. Submit & review',exact:true}).click();const practice=()=>page.getByRole('region',{name:'Varied concept practice',exact:true});
 await practice().getByRole('button',{name:/^Independent check/}).click();await practice().getByRole('button',{name:'Choose unseen case',exact:true}).click();
 await reference().click();await dialog().waitFor();await page.keyboard.press('Escape');await dialog().waitFor({state:'hidden'});
 const id=await practice().locator('.exercise-case').getAttribute('data-exercise'),fixtures=await(await page.request.get('http://127.0.0.1:5173/output/playwright/learning-case-fixtures.json')).json(),e=fixtures.find(e=>e.id===id);
 await practice().getByRole('textbox',{name:'Your result',exact:true}).fill(e.answer.value);await practice().getByRole('button',{name:'Submit prediction',exact:true}).click();
 const record=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(record.attempts.at(-1).hints===1&&record.attempts.at(-1).grade.correct,'dictionary-assisted correct response retains assistance');assert(await practice().locator('.exercise-evidence').getAttribute('data-independent')==='0','dictionary lookup cannot create independent credit');
 const tracks=['foundations','mathematics','tournament','solver-study'];
 for(let course=0;course<4;course++){
  await enter(course);
  for(let week=1;week<=16;week++){await page.locator('.academy-week-nav').getByRole('button').nth(week-1).click();const region=page.getByRole('region',{name:'Case-first explanation',exact:true});assert(await region.getAttribute('data-unit')===tracks[course]+'-'+String(week).padStart(2,'0'),tracks[course]+'-'+week+': English case-first route');assert(await region.getByRole('heading',{name:'Your question',exact:true}).isVisible(),tracks[course]+'-'+week+': concrete learner question');}
 }
 await enter(1);await page.locator('.academy-week-nav').getByRole('button').nth(9).click();const quantities=page.getByRole('region',{name:'River quantities one at a time',exact:true});
 for(let i=0;i<4;i++){assert(await quantities.getAttribute('data-quantity')===String(i),'river quantity '+i+' separated');await quantities.locator('summary').click();if(i<3)await quantities.getByRole('button',{name:'Next quantity',exact:true}).click();}
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 for(let course=0;course<4;course++){
  await page.getByRole('button',{name:'课程目录',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/进入课程/}).click();
  for(let week=1;week<=16;week++){await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption(tracks[course]+'-'+String(week).padStart(2,'0'));assert(await page.getByRole('region',{name:'从案例出发的讲解',exact:true}).getByRole('heading',{name:'这道题要解决什么？',exact:true}).isVisible(),tracks[course]+'-'+week+': Chinese question');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tracks[course]+'-'+week+': Chinese 375px fits');}
 }
 await page.getByRole('button',{name:'术语速查',exact:true}).click();await dialog().waitFor();await page.getByRole('searchbox',{name:'搜索中文或英文词条',exact:true}).fill('SPR');await dialog().locator('.glossary-results button').first().click();assert(await dialog().innerText().then(s=>s.includes('筹码底池比')),'Chinese touch lookup opens English acronym');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Chinese dialog fits mobile');await page.screenshot({path:'output/playwright/clarity-glossary-mobile-zh.png'});await page.keyboard.press('Escape');
 assert(errors.length===0,'no runtime errors');assert(mutations.length===0,'no backend mutations');return {checks:passed.length,passed,errors,backendMutations:mutations};
}

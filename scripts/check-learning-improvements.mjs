// Use the isolated pkr-improvements-02 profile only. No user's browser data or solver jobs.
async page => {
 for(const context of page.context().browser().contexts())if(context!==page.context())await context.close();
 const fixtures=await(await page.request.get('http://127.0.0.1:5173/output/playwright/learning-case-fixtures.json')).json();
 const downloadText=async download=>{let text='';for await(const chunk of await download.createReadStream())text+=chunk.toString();return text;};
 const passed=[],errors=[],mutations=[],key='riverlab-academy-progress-v2',legacyKey='riverlab-academy-progress-v1';
 const assert=(ok,label)=>{if(!ok)throw Error(label);passed.push(label);};
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});
 const fixture={schema:1,curriculumVersion:1,activeCourse:'foundations',positions:{foundations:'foundations-01',mathematics:'mathematics-01',tournament:'tournament-01','solver-study':'solver-study-01'},checkpoints:['foundations-11'],reviewed:['foundations-11'],notes:{'foundations-11':'旧中文记录 ♠ — legacy self-review, not a fresh independent pass.'}};
 const raw=JSON.stringify(fixture);
 await page.evaluate(({raw,key,legacyKey})=>{localStorage.removeItem(key);localStorage.removeItem(key+'-previous');localStorage.setItem(legacyKey,raw);localStorage.setItem('riverlab-locale','en');localStorage.setItem('riverlab-tutorial-progress-v1','primer-sentinel');},{raw,key,legacyKey});
 await page.reload();await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({reducedMotion:'no-preference'});
 const learn=async()=>page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();
 await learn();
 await page.getByRole('heading',{name:'Choose your starting point',exact:true}).waitFor();
 assert(await page.locator('.academy-course-time').allTextContents().then(text=>text.length===4&&text.every(t=>t.includes('Self-paced')&&!t.includes('hours'))),'all four catalogs present self-paced modules without total-hour promises');
 const store=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const open=async(course,week)=>{await page.getByRole('button',{name:'Course catalog',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/Enter course/}).click();await page.locator('.academy-week-nav').getByRole('button').nth(week-1).click();await page.getByRole('tab',{name:'3. Submit & review',exact:true}).click();};
 const region=()=>page.getByRole('region',{name:'Varied concept practice',exact:true});
 const mode=async name=>region().getByRole('button',{name:new RegExp('^'+name)}).click();
 const choose=async()=>region().getByRole('button',{name:'Choose unseen case',exact:true}).click();
 const fill=async(targetPage=page,targetRegion=region(),locale='en')=>{
  const id=await targetRegion.locator('.exercise-case').getAttribute('data-exercise'),e=fixtures.find(e=>e.id===id);
  const field=async(f,answer)=>targetRegion.getByRole('textbox',{name:f.label[locale],exact:true}).fill(answer.value);
  if(e.kind==='numeric')await field(e.field,e.answer);else if(e.kind==='table')for(const f of e.fields)await field(f,e.answer[f.id]);
  else if(e.kind==='choice')await targetRegion.getByRole('radio',{name:e.options.find(o=>o.id===e.answer).label[locale],exact:true}).check();
  await targetRegion.getByRole('button',{name:locale==='en'?'Submit prediction':'提交答案',exact:true}).click();
  return e;
 };
 await open(0,6);
 assert(await page.evaluate(({raw,legacyKey})=>localStorage.getItem(legacyKey)===raw,{raw,legacyKey}),'v1 bytes survive first v2 write');
 assert((await store()).legacy.checkpoints[0]==='foundations-11'&&(await store()).attempts.length===0,'legacy completions create no new attempts');
 await choose();
 assert(await region().getByRole('button',{name:'Reveal worked answer',exact:true}).isDisabled(),'worked answer locked before a response and hints');
 await region().getByRole('button',{name:'Not sure yet',exact:true}).click();
 await region().getByRole('button',{name:'Conceptual hint',exact:true}).click();await region().getByRole('button',{name:'Procedural hint',exact:true}).click();await region().getByRole('button',{name:'Reveal worked answer',exact:true}).click();
 await fill();
 assert(await region().locator('.exercise-evidence').getAttribute('data-independent')==='0','assisted/revealed correction earns no independent credit');
 const assisted=(await store()).attempts.at(-1);assert(assisted.hints===2&&assisted.revealed&&assisted.exposedBefore,'assistance and repeated response persist');
 // Local writing remains explicitly self-reviewed and cannot manufacture independent evidence.
 await page.getByRole('textbox',{name:'Your calculation, explanation and corrections',exact:true}).fill('I have not independently solved this. This text is only a self-reviewed notebook example.');
 for(const input of await page.locator('.academy-review-checks input').all())await input.check();
 await page.getByRole('button',{name:'Record self-review',exact:true}).click();
 assert(await page.getByRole('button',{name:'Continue to next module',exact:true}).isDisabled(),'self-review alone cannot bypass independent pilot checks');
 for(const [course,week,concept]of [[0,6,'side-pots'],[0,11,'pot-odds'],[1,6,'conditioning'],[2,8,'icm-gamble']]){
  await open(course,week);await mode('Independent check');
  for(let n=1;n<=2;n++){await choose();await fill();assert(await region().locator('.exercise-evidence').getAttribute('data-independent')===String(n),concept+': '+n+' distinct fresh unassisted response');}
  assert((await store()).attempts.filter(a=>a.conceptId===concept&&a.role==='assessment'&&a.grade.correct).length===2,concept+': exact two-attempt evidence persisted');
  await choose();assert(await region().getByRole('button',{name:'Repeat as practice',exact:true}).isVisible(),concept+': exhausted assessment pool disclosed');
 }
 await open(0,11);await mode('Changed-context transfer');
 for(let n=1;n<=2;n++){await choose();await fill();assert(await region().locator('.exercise-evidence').getAttribute('data-transfer')===String(n),'transfer '+n+': new contexts tracked separately');}
 await choose();assert(await region().getByRole('button',{name:'Repeat as practice',exact:true}).isVisible(),'held-out transfer exhaustion is visible');
 await region().getByRole('button',{name:'Repeat as practice',exact:true}).click();await fill();assert(await region().locator('.exercise-evidence').getAttribute('data-transfer')==='2','seen transfer repetition adds no fresh credit');
 // A wrong first independent response diagnoses a real denominator misconception.
 await mode('Targeted remediation');await choose();const remediationId=await region().locator('.exercise-case').getAttribute('data-exercise'),remediation=fixtures.find(e=>e.id===remediationId);
 await region().getByRole('textbox',{name:'Your result',exact:true}).fill(remediation.field.errors[0].value.toString());await region().getByRole('button',{name:'Submit prediction',exact:true}).click();assert(await region().locator('.tutorial-feedback[role=status]').innerText().then(s=>s.includes('final pot')),'misconception-specific feedback names the denominator');
 // Download actual outputs, then restore that real JSON in a separate fresh browser context.
 const downloadEvent=page.waitForEvent('download');await page.getByRole('button',{name:'Export workbook',exact:true}).click();const download=await downloadEvent;await download.saveAs('output/playwright/improved-workbook.json');const exported=JSON.parse(await downloadText(download));
 assert(exported.format==='riverlab-academy-workbook'&&exported.progress.schema===2,'actual export uses versioned academy-only envelope');
 await page.locator('.academy-portability summary').click();const readableEvent=page.waitForEvent('download');await page.getByRole('button',{name:'Download readable workbook',exact:true}).click();const readable=await readableEvent;await readable.saveAs('output/playwright/improved-workbook.md');
 assert((await downloadText(readable)).includes('Learner note'),'human-readable report contains task, answers and provenance');
 const freshContext=await page.context().browser().newContext(),fresh=await freshContext.newPage();fresh.on('pageerror',e=>errors.push(e.message));fresh.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD'].includes(r.method()))mutations.push(r.url());});await fresh.goto('http://127.0.0.1:5173/');await fresh.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Learn',exact:true}).click();await fresh.locator('.academy-portability summary').click();await fresh.getByLabel('Choose academy workbook JSON',{exact:true}).setInputFiles('output/playwright/improved-workbook.json');
 await fresh.getByRole('region',{name:'Workbook restore preview',exact:true}).waitFor();assert(await fresh.getByRole('region',{name:'Workbook restore preview',exact:true}).isVisible(),'fresh browser previews the real exported file');await fresh.getByRole('button',{name:'Confirm workbook restore',exact:true}).click();const restored=await fresh.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 assert(restored.notes['foundations-11']===fixture.notes['foundations-11'],'restored Unicode notebook survives browser round trip');
 assert(restored.attempts.every(a=>a.source.kind==='imported'),'restored attempts remain supplied history');
 await fresh.locator('.academy-course-card').nth(0).getByRole('button').click();await fresh.getByRole('button',{name:/Enter course/}).click();await fresh.locator('.academy-week-nav').getByRole('button').nth(10).click();await fresh.getByRole('tab',{name:'3. Submit & review',exact:true}).click();
 assert(await fresh.locator('.exercise-evidence').getAttribute('data-independent')==='0','restore does not create fresh independent pass');await freshContext.close();
 // Conflict preview defaults to preserving the active note. Cancel must be non-mutating.
 const conflict=structuredClone(exported);conflict.progress.notes['foundations-11']='Incoming draft 中文 <script>not executable</script>';
 const input=page.getByLabel('Choose academy workbook JSON',{exact:true});const payload={name:'conflict.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(conflict))};const before=await page.evaluate(key=>localStorage.getItem(key),key);
 await input.setInputFiles(payload);await page.getByRole('region',{name:'Workbook restore preview',exact:true}).waitFor();assert(await page.getByRole('region',{name:'Workbook restore preview',exact:true}).innerText().then(s=>s.includes('1 conflicting notes')),'conflicting note preview counts collision');
 await page.getByRole('button',{name:'Cancel restore',exact:true}).click();assert(await page.evaluate(key=>localStorage.getItem(key),key)===before,'cancel restore changes no stored bytes');
 await input.setInputFiles(payload);await page.getByRole('button',{name:'Confirm workbook restore',exact:true}).click();
 assert((await store()).notes['foundations-11']===fixture.notes['foundations-11']&&(await store()).noteConflicts['foundations-11'][0]===conflict.progress.notes['foundations-11'],'default merge preserves both note versions');
 await page.locator('.academy-portability summary').click();const beforeBad=await page.evaluate(key=>localStorage.getItem(key),key);await input.setInputFiles({name:'future.json',mimeType:'application/json',buffer:Buffer.from('{"format":"riverlab-academy-workbook","version":99}')});
 await page.getByRole('alert').waitFor();assert(await page.getByRole('alert').isVisible(),'unsupported import gives visible recovery feedback');assert(await page.evaluate(key=>localStorage.getItem(key),key)===beforeBad,'invalid/future import leaves stored workbook intact');
 // Bilingual, mobile and keyboard/manual checks across the pilot concepts.
 await page.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});
 for(const [course,week,unit]of [[0,6,'foundations-06'],[0,11,'foundations-11'],[1,6,'mathematics-06'],[2,8,'tournament-08']]){
  await page.getByRole('button',{name:'课程目录',exact:true}).click();await page.locator('.academy-course-card').nth(course).getByRole('button').click();await page.getByRole('button',{name:/进入课程/}).click();await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption(unit);await page.getByRole('tab',{name:'3. 练习与自评',exact:true}).click();
  const zh=page.getByRole('region',{name:'概念练习',exact:true}),button=zh.getByRole('button',{name:/^引导练习/});await button.focus();await button.press('Enter');await zh.getByRole('button',{name:'开始一道新题',exact:true}).click();
  assert(await page.locator('.academy-unit>header').innerText().then(s=>s.includes('自主学习')&&!s.includes('小时')),unit+': classroom keeps self-paced framing');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),unit+': Chinese 375px fits');
  assert(await page.getByRole('region',{name:'本课交互动画',exact:true}).getByRole('button',{name:'播放动画',exact:true}).isDisabled(),unit+': reduced motion retained');
  if(unit==='mathematics-06'){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'output/playwright/improved-conditioning-mobile-zh.png',fullPage:true});}
 }
 // The repaired bounty lesson and its animation agree in both languages.
 await page.getByRole('button',{name:'课程目录',exact:true}).click();await page.locator('.academy-course-card').nth(2).getByRole('button').click();await page.getByRole('button',{name:/进入课程/}).click();await page.getByRole('combobox',{name:'选择单元',exact:true}).selectOption('tournament-11');await page.getByRole('region',{name:'本课交互动画',exact:true}).getByRole('slider',{name:'动画进度',exact:true}).fill('3');assert(await page.locator('.model-formula').innerText().then(s=>s.includes('total=37 BB')),'repaired animation shows conserved 37 BB and legal tiers');await page.getByRole('tab',{name:'2. 跟着示例做',exact:true}).click();assert(await page.locator('#stage-panel-workshop').innerText().then(s=>s.includes('B 共得 29 BB')&&s.includes('C 得 8 BB')),'Chinese repaired worked case agrees with animation');await page.getByRole('button',{name:'切换为英语',exact:true}).click();assert(await page.locator('#stage-panel-workshop').innerText().then(s=>s.includes('B receives 29 BB, C 8 BB')),'English repaired worked case agrees');
 // Unknown stored formats remain exportable, and routine navigation cannot overwrite them.
 const future='{"schema":99,"curriculumVersion":99,"ownerNotes":"preserve me"}';await page.evaluate(({key,future})=>localStorage.setItem(key,future),{key,future});await page.reload();await learn();await page.getByRole('button',{name:'Download stored bytes',exact:true}).waitFor();assert(await page.getByRole('button',{name:'Download stored bytes',exact:true}).isVisible(),'future stored schema exposes raw-byte recovery');
 await page.locator('.academy-course-card').nth(0).getByRole('button').click();assert(await page.evaluate(key=>localStorage.getItem(key),key)===future,'routine navigation does not overwrite future stored schema');
 await page.getByLabel('Choose academy workbook JSON',{exact:true}).setInputFiles('output/playwright/improved-workbook.json');await page.getByRole('button',{name:'Replace unreadable record with this preview',exact:true}).click();assert(await page.evaluate(({key,future})=>localStorage.getItem(key+'-unreadable')===future,{key,future}),'explicit recovery keeps unreadable original bytes');
 const committed=await page.evaluate(key=>localStorage.getItem(key),key);
 await page.evaluate(()=>{window.__originalAcademySetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('riverlab-academy-progress-'))throw new DOMException('Quota exceeded','QuotaExceededError');return window.__originalAcademySetItem.call(this,k,v);};});
 await page.locator('.academy-course-card').nth(1).getByRole('button').click();
 assert(await page.getByRole('status').filter({hasText:'Course progress could not be restored or saved'}).isVisible(),'quota failure produces visible persistence warning');
 assert(await page.evaluate(key=>localStorage.getItem(key),key)===committed,'quota failure leaves the last committed bytes intact');
 const quotaExport=page.waitForEvent('download');await page.getByRole('button',{name:'Export workbook',exact:true}).click();assert((await downloadText(await quotaExport)).includes('riverlab-academy-workbook'),'in-memory work remains exportable after storage failure');
 await page.evaluate(()=>{Storage.prototype.setItem=window.__originalAcademySetItem;delete window.__originalAcademySetItem;});
 assert(await page.evaluate(()=>localStorage.getItem('riverlab-tutorial-progress-v1'))==='primer-sentinel','primer storage remains untouched');
 assert(errors.length===0,'no browser runtime errors');assert(mutations.length===0,'no tutorial solver/backend mutations');
 return {checks:passed.length,passed,errors,backendMutations:mutations};
}

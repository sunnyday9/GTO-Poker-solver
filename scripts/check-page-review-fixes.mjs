// Functional regressions for the six 2026-11-17 page-review findings.
// Always uses fresh headless contexts, fictional fixtures and intercepted APIs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { restore, current, resultOf } from '../src/practice/session.ts';
import { postflopWorkshop } from '../src/tutorial/postflop-cases.ts';
import { learningMeasures } from '../src/tutorial/learning-measures.ts';
import { handIdentity } from '../src/analysis/hand-analysis.ts';
import { browserJobId } from '../src/analysis/session-identity.ts';
import { compileDecisions } from '../src/analysis/session-model.ts';

let playwright;
try { playwright=createRequire(import.meta.url)('playwright'); } catch {
  for (const dir of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))) {
    try { playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',dir,'package.json'))('playwright');break; } catch {}
  }
}
assert(playwright,'An installed Playwright runtime is required.');
const out=resolve(process.argv[2]);await mkdir(out,{recursive:true});
const dist=resolve(process.argv.find(v=>v.startsWith('--dist='))?.slice(7)??'dist');
const server=await preview({build:{outDir:dist},preview:{host:'127.0.0.1',port:0,open:false}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
const report={dist,headless:true,ownerDataUsed:false,checks:[],smoke:[]},url=server.resolvedUrls.local[0];
const contexts=new Set();
async function contextOf({locale='en',width=1366,save,workerFault=false}={}) {
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});contexts.add(context);
  await context.addInitScript(({locale,save,workerFault})=>{
    localStorage.setItem('riverlab-locale',locale);
    if(save)localStorage.setItem('riverlab-final-table-v1',save);
    if(window.speechSynthesis)window.speechSynthesis.speak=()=>{};
    if(workerFault){
      window.__reviewWorkerMode='constructor';window.__reviewTerminations=0;
      const NativeWorker=window.Worker;
      window.Worker=new Proxy(NativeWorker,{construct(target,args){
        if(!String(args[0]).includes('/solver-worker-'))return Reflect.construct(target,args);
        if(window.__reviewWorkerMode==='constructor')throw new DOMException('Synthetic constructor failure','SecurityError');
        return {onmessage:null,onerror:null,postMessage(){if(window.__reviewWorkerMode==='post')throw new DOMException('Synthetic postMessage failure','DataCloneError');},terminate(){window.__reviewTerminations++;}};
      }});
    }
  },{locale,save,workerFault});
  return context;
}
async function offlinePage(options={}) {
  const context=await contextOf(options),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/**',r=>r.abort('connectionrefused'));await page.goto(url);
  await page.getByRole('heading',{name:options.locale==='zh-CN'?'牌局复盘':'Session review',exact:true}).waitFor();
  return {context,page,errors};
}
async function close(context){await context.close();contexts.delete(context);}
async function check(id,body){
  try{const details=await body();report.checks.push({id,passed:true,...details});}
  catch(error){report.checks.push({id,passed:false,error:String(error)});}
  finally{for(const context of [...contexts]){for(const page of context.pages())await writeFile(join(out,`${id}-last.txt`),await page.locator('body').ariaSnapshot()).catch(()=>{});await close(context);}}
}
const workspace=(page,name)=>page.getByRole('navigation',{name:'Workspace',exact:true}).getByRole('button',{name,exact:true});
const area=(page,name)=>page.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name,exact:true});
async function annotations(page){return page.evaluate(async()=>{
  const db=await new Promise((res,rej)=>{const r=indexedDB.open('riverlab-study-v1',4);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
  try{return await new Promise((res,rej)=>{const r=db.transaction('annotations').objectStore('annotations').getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}finally{db.close();}
});}
try{
 await check('all-street-navigation',async()=>{
   const {page,errors}=await offlinePage();await page.locator('.sidebar').getByRole('button',{name:'All-street solver',exact:true}).click();
   const form=page.getByRole('region',{name:'All-street solver',exact:true});
   await form.getByRole('combobox',{name:/^Players/}).selectOption('6');await form.getByRole('combobox',{name:/^Street/}).selectOption('river');await form.getByLabel('Seat 1 range',{exact:true}).fill('AA');
   const read=async()=>({players:await form.getByRole('combobox',{name:/^Players/}).inputValue(),street:await form.getByRole('combobox',{name:/^Street/}).inputValue(),range:await form.getByLabel('Seat 1 range',{exact:true}).inputValue()});
   const before=await read();await workspace(page,'Session review').click();await workspace(page,'All-street solver').click();const after=await read();assert.deepEqual(after,before);assert.deepEqual(errors,[]);return {before,after};
 });
 await check('notes-and-bookmark',async()=>{
   const {page,errors}=await offlinePage();await page.getByRole('button',{name:'Explore demo hands',exact:true}).click();await page.locator('.hand-item').first().waitFor();await page.getByRole('button',{name:'My notes',exact:true}).click();
   const note=page.getByRole('textbox',{name:'What would you like to revisit?',exact:true}),text='Synthetic note preserved while bookmarking.';
   await note.fill(text);await note.focus();await page.evaluate(()=>{document.getElementById('hand-note').blur();document.querySelector('.bookmark-button').click();});await page.waitForTimeout(250);
   const first=await annotations(page);assert.equal(first[0]?.note,text);assert.equal(first[0]?.bookmarked,true);
   await note.fill(text+' Second edit.');await note.focus();await page.evaluate(()=>{document.querySelector('.bookmark-button').click();document.getElementById('hand-note').blur();});await page.waitForTimeout(250);
   const second=await annotations(page);assert.equal(second[0]?.note,text+' Second edit.');assert.equal(second[0]?.bookmarked,false);
   await page.reload();await page.locator('.hand-item').filter({hasText:first[0].handId.replace(/^TM/,'')}).click();await page.getByRole('button',{name:'My notes',exact:true}).click();assert.equal(await note.inputValue(),text+' Second edit.');assert.deepEqual(errors,[]);return {first,second,reloadPreserved:true};
 });
 await check('legacy-practice-display',async()=>{
   const fixture=JSON.parse(await readFile('tests/fixtures/legacy-pot-tier-session.json','utf8'));fixture.hands=fixture.hands.slice(0,1);
   const session=restore(JSON.stringify(fixture)),expected=resultOf(current(session));
   const {page,errors}=await offlinePage({save:JSON.stringify(fixture)});await area(page,'Practice').click();await page.getByRole('heading',{name:'At the end of this hand',exact:true}).waitFor();
   const displayed=await page.locator('.practice-seat > strong').allTextContents(),expectedStacks=expected.stacks.map(n=>`${n/session.setup.bigBlind} BB`);
   assert.deepEqual(displayed,expectedStacks);assert.equal(await page.locator('.practice-result > p').count(),expected.pots.length+session.finishes.length);assert.deepEqual(errors,[]);return {displayed,expectedStacks,potCount:expected.pots.length};
 });
 await check('reference-export-exposure',async()=>{
   const {page,errors}=await offlinePage();await area(page,'Learn').click();await page.getByRole('button',{name:'View course & syllabus',exact:true}).nth(1).click();await page.locator('.academy-syllabus li').nth(12).getByRole('button').click();
   const workshop=page.locator(`[data-workshop="${postflopWorkshop.id}"]`);await workshop.locator(':scope > summary').click();
   const exported=page.waitForEvent('download');await workshop.getByRole('button',{name:'Download complete case references',exact:true}).click();await (await exported).saveAs(join(out,'postflop-references.md'));
   const afterExport=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-academy-progress-v2'))),disclosed=postflopWorkshop.families.flatMap(f=>f.cases).map(c=>`${c.exercise.id}@${c.exercise.version}`);
   assert(disclosed.every(key=>afterExport.exposures[key]?.revealed),'All exported answers must be marked disclosed');assert.equal(afterExport.attempts.length,0,'Export must not invent attempts');
   await workshop.getByRole('combobox',{name:/^Case variant/}).selectOption('1');await workshop.getByRole('button',{name:'Choose unseen case',exact:true}).click();
   if(await workshop.getByRole('button',{name:'Repeat as practice',exact:true}).count())await workshop.getByRole('button',{name:'Repeat as practice',exact:true}).click();
   const exercise=postflopWorkshop.families[0].cases[1].exercise;assert.equal(exercise.kind,'table');for(const field of exercise.fields)await workshop.getByRole('textbox',{name:field.label.en,exact:true}).fill(String(field.expected));
   await workshop.getByRole('button',{name:'Submit prediction',exact:true}).click();const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('riverlab-academy-progress-v2'))),attempt=records.attempts.at(-1),measures=learningMeasures(records);
   assert.equal(attempt.grade.correct,true);assert.equal(measures.transfer.total,0);assert(attempt.revealed||attempt.exposedBefore);assert.deepEqual(errors,[]);return {disclosed:disclosed.length,attempt:{correct:attempt.grade.correct,revealed:attempt.revealed,exposedBefore:attempt.exposedBefore},freshTransfer:measures.transfer};
 });
 await check('river-worker-startup-errors',async()=>{
   const {page,errors}=await offlinePage({workerFault:true});await workspace(page,'River solver').click();await page.waitForTimeout(800);
   const alerts=()=>page.getByRole('alert').allTextContents();const constructorAlerts=await alerts();assert(constructorAlerts.some(s=>s.includes('Synthetic constructor failure')),'Constructor failure must be visible');assert.deepEqual(errors,[]);
   await page.evaluate(()=>window.__reviewWorkerMode='post');await page.getByRole('button',{name:'Compute strategy',exact:true}).click();await page.waitForTimeout(700);const postAlerts=await alerts();assert(postAlerts.some(s=>s.includes('Synthetic postMessage failure')),'Startup post failure must be visible');
   await page.evaluate(()=>window.__reviewWorkerMode='idle');await page.getByRole('button',{name:'Compute strategy',exact:true}).click();await page.waitForTimeout(700);assert.equal((await alerts()).length,0);assert(await page.getByRole('button',{name:'Stop',exact:true}).isEnabled());await page.getByRole('button',{name:'Stop',exact:true}).click();assert.deepEqual(errors,[]);return {constructorAlerts,postAlerts,retryAndStop:true,terminations:await page.evaluate(()=>window.__reviewTerminations)};
 });
 await check('queue-resume-sync',async()=>{
   const context=await contextOf(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));let jobs=new Map(),resumeCalls=0,individualGetsAfterResume=0,holdNextGet=false,heldGet;
   await page.route('**/api/**',async route=>{
     const request=route.request(),path=new URL(request.url()).pathname,method=request.method();let value;
     if(path==='/api/health')value={engine:'local-multistreet-v1',protocol:2,capabilities:{objectives:true},recoveryWarnings:[]};
     else if(path==='/api/session-jobs'&&method==='GET')value=[...jobs.values()].map(job=>({...job,completedDecisions:Object.keys(job.results).length,objectiveKind:'chip-ev'}));
     else if(path==='/api/session-jobs'&&method==='POST'){
       const {hand,settings,objective}=request.postDataJSON(),id=await browserJobId(hand,settings,objective),now=new Date().toISOString();value={schema:'riverlab.session-job.v1',id,handId:hand.id,handIdentity:handIdentity(hand),settings,objective,state:'cancelled',createdAt:now,updatedAt:now,results:{},totalDecisions:compileDecisions(hand).decisions.length,currentCursor:null,progress:'Synthetic cancelled fixture',issues:[],attempt:1};jobs.set(id,value);
     }else{const id=path.split('/')[3],job=jobs.get(id);if(job){if(path.endsWith('/resume')){resumeCalls++;job.state='running';job.progress='Synthetic resumed fixture';}else if(method==='DELETE'){job.state='cancelled';job.progress='Synthetic stopped fixture';}else if(resumeCalls)individualGetsAfterResume++;value=structuredClone(job);if(method==='GET'&&holdNextGet){holdNextGet=false;await new Promise(release=>{heldGet={release,state:value.state};});}}}
     return route.fulfill({status:value?200:404,contentType:'application/json',body:JSON.stringify(value??{})});
   });
   await page.goto(url);await page.getByRole('button',{name:'Explore demo hands',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.session-job-status strong')?.textContent?.includes('cancelled'));
   await page.getByRole('button',{name:'Background jobs',exact:true}).click();const item=page.locator('.queue-item').filter({hasText:'TMDEMO001'});await item.getByRole('button',{name:'Resume analysis',exact:true}).click();await page.waitForTimeout(3300);
   const resumed=await page.locator('.session-job-status strong').innerText();assert(resumed.includes('running'));assert(individualGetsAfterResume>0);
   holdNextGet=true;
   try{
     for(let i=0;i<35&&!heldGet;i++)await page.waitForTimeout(100);assert(heldGet,'A running poll should be in flight');assert.equal(heldGet.state,'running');
     await item.getByRole('button',{name:'Stop',exact:true}).click();await page.waitForTimeout(200);const stopped=await page.locator('.session-job-status strong').innerText();assert(stopped.includes('cancelled'));
     heldGet.release();await page.waitForTimeout(300);assert((await page.locator('.session-job-status strong').innerText()).includes('cancelled'),'A delayed pre-stop poll must not restore running');
     const other=page.locator('.queue-item').filter({hasText:'TMDEMO002'});await other.getByRole('button',{name:'Resume analysis',exact:true}).click();await page.waitForTimeout(200);await page.locator('.hand-item').filter({hasText:'DEMO002'}).click();await page.waitForTimeout(200);
     const unselectedResumed=await page.locator('.session-job-status strong').innerText();assert(unselectedResumed.includes('running'),'Resume must refresh a tracked hand even while unselected');assert.deepEqual(errors,[]);return {resumed,stopped,unselectedResumed,resumeCalls,individualGetsAfterResume,stalePollIgnored:true};
   }finally{heldGet?.release();}
 });
 if(process.argv.includes('--smoke'))for(const locale of ['en','zh-CN'])for(const width of [1366,375]){
   const {page,context,errors}=await offlinePage({locale,width}),copy=(en,zh)=>locale==='en'?en:zh;
   const inspect=async name=>{
     const dimensions=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:innerWidth}));
     assert(dimensions.document<=dimensions.viewport,`${name} ${locale} ${width}: document overflow`);
     report.smoke.push({page:name,locale,width,...dimensions});
     await page.screenshot({path:join(out,`${name}-${locale}-${width}.png`),fullPage:true});
   };
   await inspect('review');
   await page.getByRole('navigation',{name:copy('Workspace','工作区'),exact:true}).getByRole('button',{name:copy('All-street solver','全街求解器'),exact:true}).click();
   await page.getByRole('heading',{name:copy('All-street position solver','全街局面求解器'),exact:true}).waitFor();await inspect('general');
   await page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Learn','学习'),exact:true}).click();
   await page.getByRole('heading',{name:copy('A course for your next level.','从适合你的课程开始。'),exact:true}).waitFor();await inspect('catalog');
   await page.getByRole('button',{name:copy('Start with poker rules','从基础规则学起'),exact:true}).click();await page.locator('.primary-beginner-route').waitFor();await inspect('beginner');
   await page.getByRole('combobox',{name:copy('Course view','课程呈现'),exact:true}).selectOption('full');await page.getByRole('tab',{name:copy('3. Submit & review','3. 练习与自评'),exact:true}).click();await inspect('classroom');
   await page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Practice','决赛桌练习'),exact:true}).click();
   await page.getByRole('heading',{name:copy('Set up your final table','设置决赛桌'),exact:true}).waitFor();await inspect('practice');assert.deepEqual(errors,[]);await close(context);
 }
}finally{for(const context of [...contexts])await close(context);await writeFile(join(out,'results.json'),JSON.stringify(report,null,2));await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
console.log(JSON.stringify(report,null,2));
assert(report.checks.length===6&&report.checks.every(c=>c.passed),'One or more page-review regressions failed; see results.json');

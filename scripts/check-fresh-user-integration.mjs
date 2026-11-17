import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { build, preview } from 'vite';
import { DEMO_TEXT } from '../src/demo.ts';
import { parseText } from '../src/domain/parser.ts';
import { parseArchive } from '../src/library/archive.ts';
import { unzipSync, strFromU8 } from 'fflate';
import { defaults, PRACTICE_KEY, start } from '../src/practice/session.ts';
import { Random } from '../src/solver/game.ts';

// node --import tsx scripts/check-fresh-user-integration.mjs [--skip-journeys] [--skip-build]
// The full test suite belongs to the final integration gate, not this runner.
const root=resolve('output/fresh-user-repairs/integration');
const dist=join(root,'dist'),run=join(root,`run-${new Date().toISOString().replace(/[:.]/g,'-')}`);
await mkdir(run,{recursive:true});
process.once('exit',code=>{writeFileSync(join(run,'process-exit.json'),JSON.stringify({code,at:new Date().toISOString()},null,2));});
const report={startedAt:new Date().toISOString(),production:true,run,dist,journeys:[],checks:[],errors:[],limits:{secondsPerDecision:2,passes:1,evaluationSamples:2,maxNodes:250000,totalNativeDeadlineSeconds:150},quality:'workflow-only; no strategy-quality pass or human observations'};
const persist=()=>writeFile(join(run,'report.json'),JSON.stringify(report,null,2));
const record=async text=>{report.checks.push(text);console.log(text);await persist();};
const digest=value=>createHash('sha256').update(value).digest('hex');
async function manifest(directory){
 const files=[];
 async function walk(path){for(const entry of await readdir(path,{withFileTypes:true})){const item=join(path,entry.name);if(entry.isDirectory())await walk(item);else files.push({path:relative(directory,item).replaceAll('\\','/'),sha256:digest(await readFile(item))});}}
 await walk(directory);files.sort((a,b)=>a.path.localeCompare(b.path));return {sha256:digest(JSON.stringify(files)),files};
}
await persist();
async function command(name,args,timeout=180000){
 const started=Date.now(),child=spawn(process.execPath,args,{cwd:process.cwd(),windowsHide:true,stdio:['ignore','pipe','pipe']});let log='';
 child.stdout.on('data',s=>{log+=s;});child.stderr.on('data',s=>{log+=s;});
 const timer=setTimeout(()=>child.kill(),timeout);
 try{const code=await new Promise((accept,reject)=>{child.once('error',reject);child.once('exit',accept);});await writeFile(join(run,`${name}.log`),log);report.journeys.push({name,code,ms:Date.now()-started});await persist();assert.equal(code,0,`${name} failed; see ${join(run,`${name}.log`)}`);console.log(`${name}: passed`);}finally{clearTimeout(timer);}
}
let playwright;
try{playwright=createRequire(import.meta.url)('playwright');}catch{
 for(const dir of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){try{playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',dir,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'Playwright is required.');
let backend,server,browser,backendOrigin,backendLog='';
const settings={seed:672119,passes:1,evaluationSamples:2,secondsPerDecision:2,raiseCap:1,maxNodes:250000};
const fictionalText=DEMO_TEXT.split(/\r?\n\r?\n/).find(text=>text.startsWith('Poker Hand #TMDEMO003:'));
assert(fictionalText,'Authored six-decision fixture is required.');
const hand=parseText(fictionalText,'fictional-six-decision.txt','',false).hands[0];
let deadline=Infinity;
const poll=async(read,predicate,label,timeout=45000)=>{const until=Math.min(deadline,Date.now()+timeout);while(Date.now()<until){const value=await read();if(predicate(value))return value;await new Promise(r=>setTimeout(r,40));}throw Error(`Timed out waiting for ${label}`);};
try{
 const source=await manifest(resolve('src')),buildManifest=join(root,'dist-build-manifest.json');
 if(!process.argv.includes('--skip-build')){
  await build({build:{outDir:dist,emptyOutDir:true}});assert.equal((await manifest(resolve('src'))).sha256,source.sha256,'Source changed during production build; rebuild before verification.');
  report.build={source,assets:await manifest(dist),createdAt:new Date().toISOString()};await writeFile(buildManifest,JSON.stringify(report.build,null,2));await record('production Vite assets built in an isolated output directory');
 }else{report.build=JSON.parse(await readFile(buildManifest,'utf8'));assert.equal(source.sha256,report.build.source.sha256,'Current source differs from the selected integration build.');assert.equal((await manifest(dist)).sha256,report.build.assets.sha256,'Production asset bytes changed.');}
 await writeFile(join(run,'build-manifest.json'),JSON.stringify(report.build,null,2));await persist();
 if(!process.argv.includes('--skip-journeys')){
  for(const name of ['exercise-resume','workbook-drafts','foundation-recovery','mathematics-recovery','tournament-recovery','solver-recovery','academy-evidence-progress','primary-beginner-route','primary-keyboard','river-activation','practice-coaching'])await command(name,['--import','tsx',`scripts/check-${name}.mjs`,`--dist=${dist}`]);
  // Explicitly supplementary component fixtures, not production journeys.
  for(const name of ['river-auto-toggle','practice-wagers'])await command(`supplementary-${name}`,['--import','tsx',`scripts/check-${name}.mjs`]);
 }
 deadline=Date.now()+150000;
 const portServer=createServer();await new Promise(r=>portServer.listen(0,'127.0.0.1',r));const port=portServer.address().port;await new Promise(r=>portServer.close(r));
 const origin=`http://127.0.0.1:${port}`,jobDir=join(run,'session-jobs');backendOrigin=origin;
 backend=spawn(process.execPath,['--import','tsx','src/server/main.ts'],{windowsHide:true,env:{...process.env,RIVERLAB_PORT:String(port),RIVERLAB_JOB_DIR:jobDir},stdio:['ignore','pipe','pipe']});
 backend.stdout.on('data',s=>{backendLog+=s;});backend.stderr.on('data',s=>{backendLog+=s;});
 const api=async(path,method='GET',body)=>{const response=await fetch(origin+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});assert.equal(response.status,200,`${method} ${path}`);return response.json();};
 await poll(()=>fetch(origin+'/api/health').then(r=>r.json()).catch(()=>null),v=>v?.capabilities?.trainingCheckpoints,'isolated backend health');
 assert.deepEqual(await api('/api/session-jobs'),[],'New cache starts empty.');
 const proxy={target:origin,changeOrigin:true,configure(proxy){proxy.on('proxyReq',request=>{request.setHeader('Origin',origin);});}};
 server=await preview({build:{outDir:dist},preview:{host:'127.0.0.1',port:0,proxy:{'/api':proxy}}});
 browser=await playwright.chromium.launch({headless:true,channel:'chrome'});
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1366,height:900},reducedMotion:'reduce'}),page=await context.newPage();
 page.on('pageerror',e=>report.errors.push(e.message));
 await context.addInitScript(settings=>{
  if(!localStorage.getItem('riverlab-session-settings'))localStorage.setItem('riverlab-session-settings',JSON.stringify(settings));localStorage.setItem('riverlab-locale','en');
  window.__customEvents=[];window.__narrations=0;if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.__narrations++;
  const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{constructor(url,...args){super(url,...args);this.custom=String(url).includes('solver-worker');if(this.custom)window.__customEvents.push({type:'construct'});}postMessage(message,...args){if(this.custom)window.__customEvents.push({type:'request',message});return super.postMessage(message,...args);}terminate(){if(this.custom)window.__customEvents.push({type:'terminate'});return super.terminate();}};
 },settings);
 await page.goto(server.resolvedUrls.local[0]);
 await page.getByLabel('Import GGPoker history files',{exact:true}).setInputFiles({name:'fictional-six-decision.txt',mimeType:'text/plain',buffer:Buffer.from(fictionalText)});
 await page.locator('.hand-item').waitFor();await page.locator('.hand-item').click();
 let job=await poll(()=>api('/api/session-jobs'),v=>v.length===1,'one imported study');job=job[0];
 let checkpoint=await poll(()=>api(`/api/session-jobs/${job.id}`),v=>!!v.trainingCheckpoint,'native training checkpoint');
 assert.equal(checkpoint.totalDecisions,6);
 await api(`/api/session-jobs/${job.id}`,'DELETE');
 await poll(()=>api(`/api/session-jobs/${job.id}`),v=>v.state==='cancelled'&&v.trainingCheckpoint,'stopped checkpoint');
 await page.getByRole('button',{name:'Resume analysis',exact:true}).waitFor();await page.getByRole('button',{name:'Resume analysis',exact:true}).click();
 job=await poll(()=>api(`/api/session-jobs/${job.id}`),v=>v.events?.some(e=>e.type==='training-resumed'),'compatible checkpoint resume event');
 job=await poll(()=>api(`/api/session-jobs/${job.id}`),v=>v.state==='completed','six completed native decisions',65000);
 assert.deepEqual(job.issues,[]);assert.equal(Object.keys(job.results).length,6);
 await page.waitForFunction(()=>document.querySelector('.session-job-status')?.textContent.includes('6 / 6'));
 await record('real backend: fictional six-decision import, native checkpoint stop, explicit browser resume and training-resumed event; 6/6 completed');
 const sourceButton=page.getByRole('button',{name:'Original hand text',exact:true});await sourceButton.click();assert.equal((await page.locator('.source-view pre').innerText()).trim(),hand.raw.trim());
 const sourceDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Export source text',exact:true}).click();assert.equal((await readFile(await(await sourceDownload).path(),'utf8')).trim(),fictionalText.trim());await page.getByRole('button',{name:'Strategy matrix',exact:true}).click();
 await record('original source text and source download retain the authored import exactly');
 const alternateSettings={...settings,seed:settings.seed+1};
 let background=await api('/api/session-jobs','POST',{hand,settings:alternateSettings});
 const areas=page.getByRole('navigation',{name:'Application area',exact:true});
 await areas.getByRole('button',{name:'Learn',exact:true}).click();await areas.getByRole('button',{name:'Practice',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.__customEvents),[]);
 await areas.getByRole('button',{name:'Study desk',exact:true}).click();await page.getByRole('navigation',{name:'Workspace',exact:true}).getByRole('button',{name:'River solver',exact:true}).click();
 await page.waitForFunction(()=>/target reached|budget reached/i.test(document.querySelector('.solve-quality-heading strong')?.textContent??''));
 await page.locator('.solve-next').getByRole('button',{name:'Check',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.strategy-heading h2')?.textContent.includes('IP'));
 const matrix=await page.locator('[aria-labelledby=solver-computed-heading]').innerText();const starts=await page.evaluate(()=>window.__customEvents.filter(e=>e.message?.type==='start').length);
 const auto=page.getByRole('checkbox',{name:'Compute automatically after edits',exact:true});await auto.uncheck();assert.equal(await page.locator('[aria-labelledby=solver-computed-heading]').innerText(),matrix);assert(await page.getByRole('button',{name:'Export strategy JSON',exact:true}).isEnabled());
 await areas.getByRole('button',{name:'Learn',exact:true}).click();assert((await page.evaluate(()=>window.__customEvents)).some(e=>e.type==='terminate'));
 background=await poll(()=>api(`/api/session-jobs/${background.id}`),v=>v.state==='completed','unrelated background completion',65000);assert(!background.events.some(e=>e.type==='cancelled'));
 await areas.getByRole('button',{name:'Study desk',exact:true}).click();assert.equal(await page.locator('[aria-labelledby=solver-computed-heading]').innerText(),matrix);assert.equal(await page.evaluate(()=>window.__customEvents.filter(e=>e.message?.type==='start').length),starts);
 await record('real server job remains independent while custom river activation, auto-off preservation, leaving/termination and cached return run');
 // Objective and budget variants use the same immutable source but distinct identities.
 const objective={kind:'icm',version:1,currency:'USD',field:hand.players.map(p=>({player:p.name,stack:p.startingStack,bounty:0})),payouts:[100000,60000,40000],bounty:{kind:'none'},icmSamples:8};
 let icm=await api('/api/session-jobs','POST',{hand,settings,objective});assert.notEqual(icm.id,job.id);assert.notEqual(background.id,job.id);
 icm=await poll(()=>api(`/api/session-jobs/${icm.id}`),v=>v.state==='completed','ICM objective variant',65000);assert.equal(icm.objective.currency,'USD');
 // These two variants were prepared through the public API. Reload to discover
 // externally-created saved studies; a hidden mounted panel need not poll them.
 await page.reload();await page.getByRole('navigation',{name:'Workspace',exact:true}).getByRole('button',{name:'Session review',exact:true}).click();await page.locator('.hand-item').click();
 await page.locator('.saved-studies summary').click();await page.waitForFunction(()=>document.querySelectorAll('.saved-study-list>div').length===3);await page.getByRole('button',{name:'Compare saved studies',exact:true}).click();await page.locator('dialog.study-comparison-dialog .comparison-summary').waitFor();assert.equal(await page.locator('dialog.study-comparison-dialog [role="gridcell"]').count(),338);await page.locator('dialog.study-comparison-dialog').getByRole('button',{name:'Close',exact:true}).click();
 assert.equal((await api('/api/session-jobs')).length,3);
 await page.getByRole('button',{name:'Backup and restore',exact:true}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download backup',exact:true}).click();const backup=join(run,'fictional-library.zip');await(await download).saveAs(backup);await page.getByRole('button',{name:'Close',exact:true}).click();
 const bytes=await readFile(backup),archive=JSON.parse(strFromU8(unzipSync(bytes)['riverlab-library.json']));const parsed=await parseArchive(archive);assert.deepEqual(parsed.warnings,[]);assert.equal(parsed.library.snapshots.length,3);assert.equal(parsed.library.hands.length,1);assert.equal(parsed.library.sources[0].text.trim(),fictionalText.trim());
 await record('objective/budget variants have distinct identities; read-only comparison opens 338 matrix cells; actual ZIP contains original source and all three snapshots');
 // A fresh browser owns its own IndexedDB. API absence is explicit for every request.
 const offline=await browser.newContext({viewport:{width:375,height:812},acceptDownloads:true,reducedMotion:'reduce'}),restored=await offline.newPage();let offlineWrites=0;
 restored.on('pageerror',e=>report.errors.push(e.message));await offline.addInitScript(()=>{localStorage.setItem('riverlab-locale','en');window.__narrations=0;if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.__narrations++;});
 await offline.route('**/api/**',route=>{if(!['GET','HEAD'].includes(route.request().method()))offlineWrites++;return route.abort('connectionrefused');});
 await restored.goto(server.resolvedUrls.local[0]);await restored.getByRole('button',{name:'Backup and restore',exact:true}).click();await restored.getByLabel('Backup file',{exact:true}).setInputFiles(backup);await restored.getByRole('heading',{name:'Restore preview',exact:true}).waitFor();await restored.getByRole('button',{name:'Restore and reopen library',exact:true}).click();
 await restored.locator('.hand-item').click();await restored.waitForFunction(()=>document.querySelector('.session-job-status')?.textContent.includes('Saved results'));
 await restored.locator('.session-streets button').first().click();await restored.locator('.replay-panel .range-cell.has-mix').first().waitFor();assert.equal(await restored.locator('.replay-panel .range-cell.has-mix').count(),169);
 await restored.locator('.saved-studies summary').click();assert.equal(await restored.locator('.saved-study-list>div').count(),3);
 await restored.getByRole('button',{name:'Compare saved studies',exact:true}).click();await restored.locator('.comparison-summary').waitFor();await restored.locator('dialog.study-comparison-dialog').getByRole('button',{name:'Close',exact:true}).click();
 await restored.reload();await restored.locator('.hand-item').click();await restored.waitForFunction(()=>document.querySelector('.session-job-status')?.textContent.includes('Saved results'));assert.equal(offlineWrites,0);
 await restored.getByRole('button',{name:'Original hand text',exact:true}).click();assert.equal((await restored.locator('.source-view pre').innerText()).trim(),hand.raw.trim());assert(await restored.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await restored.screenshot({path:join(run,'offline-source-mobile.png'),fullPage:true});
 report.helpChecks=[];
 for(const locale of ['en','zh-CN']){
  const en=locale==='en';if(!en)await restored.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();
  for(const width of [1366,375]){
   await restored.setViewportSize({width,height:812});await restored.getByRole('button',{name:en?'Import guide':'导入指南',exact:true}).focus();await restored.keyboard.press('Enter');
   const dialog=restored.getByRole('dialog');await dialog.waitFor();await dialog.getByRole('heading',{name:en?'From PokerCraft to Riverlab.':'从 PokerCraft 导入 Riverlab。',exact:true}).waitFor();
   assert(await restored.evaluate(()=>!!document.activeElement?.closest('[role=dialog]')));await restored.keyboard.press('Tab');assert(await restored.evaluate(()=>!!document.activeElement?.closest('[role=dialog]')));
   assert(await restored.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await restored.keyboard.press('Escape');assert.equal(await restored.getByRole('dialog').count(),0);report.helpChecks.push(`${locale}/${width}: keyboard opens help, focus stays in dialog, Escape closes, reduced-motion reflow`);
  }
 }
 assert.equal(await restored.evaluate(()=>window.__narrations),0);
 await record('fresh 375px profile restores real ZIP offline, reopens 169 classes and saved comparison, reloads cached review; zero solve writes; original source preserved');
 const wagerProfile=await browser.newContext({viewport:{width:1366,height:812},reducedMotion:'reduce'}),wager=await wagerProfile.newPage();wager.on('pageerror',e=>report.errors.push(e.message));
 const wagerSession=start({...defaults(),hero:3},new Random(17),41);
 await wagerProfile.addInitScript(({key,session})=>{localStorage.setItem('riverlab-locale','en');localStorage.setItem(key,JSON.stringify(session));},{key:PRACTICE_KEY,session:wagerSession});
 await wager.goto(server.resolvedUrls.local[0]);await wager.getByRole('navigation',{name:'Application area',exact:true}).getByRole('button',{name:'Practice',exact:true}).click();await wager.getByRole('button',{name:'Resume',exact:true}).click();
 const amount=wager.getByRole('textbox',{name:'Raise-to amount',exact:true});await amount.fill('2.51');assert.match(await wager.locator('.practice-wager-error').innerText(),/fraction of a chip/);assert(await wager.getByRole('button',{name:'Bet / raise',exact:true}).isDisabled());
 await wager.getByRole('button',{name:/Use suggested legal amount/}).click();assert.equal(await amount.inputValue(),'2.52');assert.match(await wager.locator('.practice-wager-preview').innerText(),/126 chips/);
 await wager.getByRole('button',{name:/^Minimum/}).click();assert.match(await wager.locator('.practice-wager-preview').innerText(),/Additional payment/);await wager.getByRole('button',{name:'Pause',exact:true}).click();
 await wager.getByRole('button',{name:'Switch to Simplified Chinese',exact:true}).click();await wager.setViewportSize({width:375,height:812});assert(await wager.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await wager.screenshot({path:join(run,'wager-zh-mobile.png'),fullPage:true});
 await record('production practice BB field rejects fractional chips, explicit suggestion shows exact 126 chips, legal minimum shows additional payment; paused Chinese 375px reflow');
 await wagerProfile.close();
 assert.equal(await page.evaluate(()=>window.__narrations),0);assert.deepEqual(report.errors,[]);
 report.backend={port,jobDir,jobIds:[job.id,background.id,icm.id],checkpointEngine:checkpoint.trainingCheckpoint.engine,offlineWrites,ownerCacheUsed:false};report.nativeAdapter={windowsHide:true,realChildCheckpointObserved:true};
 await offline.close();await context.close();
}catch(error){report.failure=String(error);throw error;}finally{
 report.exitCodeBeforeCleanup=process.exitCode??0;
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));
 if(backend){
  // Cancel only jobs belonging to this run before terminating its server, even on failure.
  try{const jobs=await(await fetch(backendOrigin+'/api/session-jobs')).json();for(const job of jobs)if(['queued','running'].includes(job.state))await fetch(`${backendOrigin}/api/session-jobs/${job.id}`,{method:'DELETE'});}catch(error){report.cleanupWarning=String(error);}
  backend.kill('SIGTERM');await Promise.race([new Promise(r=>backend.once('exit',r)),new Promise(r=>setTimeout(r,3000))]);
 }
 await writeFile(join(run,'backend.log'),backendLog);
 report.exitCodeAfterCleanup=process.exitCode??0;
 report.sourceMatchesBuildAtEnd=report.build?.source.sha256===(await manifest(resolve('src'))).sha256;if(!report.failure&&!report.sourceMatchesBuildAtEnd){report.failure='Source changed after the selected production build; rebuild before closing acceptance.';process.exitCode=1;}report.finishedAt=new Date().toISOString();await persist();await writeFile(join(root,'latest.json'),JSON.stringify({run,report:join(run,'report.json'),passed:!report.failure},null,2));console.log(`Evidence: ${run}`);
}



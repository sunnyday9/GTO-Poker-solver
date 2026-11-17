import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readdir,writeFile,readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { act,current,defaults,PRACTICE_KEY,start,stateOf } from '../src/practice/session.ts';
import { Random } from '../src/solver/game.ts';
let playwright;
try{playwright=createRequire(import.meta.url)('playwright');}catch{
 for(const dir of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){try{playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',dir,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'Playwright is required.');
let session=start({...defaults(),hero:3},new Random(17),41);
while(stateOf(current(session)).player>=0){const at=stateOf(current(session));session=act(session,at.callCost?'call':'check');}
const output='output/fresh-user-repairs/ticket19';await mkdir(output,{recursive:true});
const server=await preview({build:{outDir:process.argv.find(a=>a.startsWith('--dist='))?.slice(7)??'dist'},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'}),errors=[],mutations=[],checks=[];
try{
 for(const locale of ['en','zh-CN']){
  const en=locale==='en',copy=(a,b)=>en?a:b,context=await browser.newContext({viewport:{width:en?1366:375,height:812},reducedMotion:'reduce'});
  await context.addInitScript(({key,value,locale})=>{if(location.protocol!=='http:')return;localStorage.setItem(key,value);localStorage.setItem('riverlab-locale',locale);window.__workerStarts=[];const Native=window.Worker;window.Worker=class extends Native{constructor(url,options){super(url,options);window.__workerStarts.push(String(url));}};},{key:PRACTICE_KEY,value:JSON.stringify(session),locale});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',route=>{if(route.request().method()!=='GET')mutations.push(route.request().url());return route.abort('connectionrefused');});
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Practice','决赛桌练习'),exact:true}).click();
  assert.equal(await page.locator('.practice-page').getAttribute('data-training-mode'),'experimental-rules');
  const scope=page.getByRole('region',{name:copy('Supported training scope','训练支持范围'),exact:true});
  assert.equal(await scope.getByRole('combobox',{name:copy('Practice purpose','练习目标'),exact:true}).inputValue(),'rules');
  assert.equal(await scope.locator('option:disabled').count(),1);
  await scope.locator('summary').click();
  const [download]=await Promise.all([page.waitForEvent('download'),scope.getByRole('button').click()]);
  const file=`${output}/support-${locale}.json`;await download.saveAs(file);
  const matrix=JSON.parse(await readFile(file,'utf8'));assert.equal(matrix.ordinaryPractice.length,64);assert(matrix.ordinaryPractice.every(row=>!row.canGrade&&!row.canCompare));
  assert.equal(matrix.scope.candidate,'experimental-shared-general-v1');
  await page.getByRole('combobox',{name:copy('Review a decision','回看决策'),exact:true}).selectOption({value:'0'});
  const compare=page.getByRole('region',{name:copy('Post-hand action comparison','牌局结束后的行动对比'),exact:true});
  await compare.getByRole('button').click();
  assert.match(await compare.getByRole('status').innerText(),en?/No solver job was started/:/没有启动求解任务/);
  assert.match(await compare.innerText(),en?/Gaps are never added across streets/:/不会跨街累加差距/);
  assert.deepEqual(await page.evaluate(()=>window.__workerStarts),[]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  checks.push(`${locale}: rules-only scope enforced;64-row versioned matrix downloads; explicit comparison availability stays unavailable with no worker/job; desktop/mobile reflow`);
  await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await writeFile(`${output}/headless.json`,JSON.stringify({production:true,checks,errors,mutations,limitations:'No ordinary decision is eligible. Positive/noisy/cancelled result handling is tested using explicit toy executor fixtures, not certified production play.'},null,2));console.log(JSON.stringify({checks,errors,mutations}));
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}

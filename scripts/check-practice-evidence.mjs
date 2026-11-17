import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir,readdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { preview } from 'vite';
import { act,current,defaults,PRACTICE_KEY,start,stateOf } from '../src/practice/session.ts';
import { Random } from '../src/solver/game.ts';

let playwright;
try{playwright=createRequire(import.meta.url)('playwright');}catch{
 for(const dir of await readdir(join(process.env.LOCALAPPDATA,'npm-cache','_npx'))){try{playwright=createRequire(join(process.env.LOCALAPPDATA,'npm-cache','_npx',dir,'package.json'))('playwright');break;}catch{}}
}
assert(playwright,'Playwright is required.');
function fixture(fallback,modern){
 // Authored diagnostic records to exercise display/provenance; not strategic references.
 let session=start({...defaults(),hero:3},new Random(17),41);
 while(stateOf(current(session)).player>=0){const at=stateOf(current(session)),actions=at.actions();
  session=act(session,at.callCost?'call':'check',at.player===3?undefined:{engine:'outcome-cfr-abstract-v1',...(modern?{revision:'public-belief-response-v2',rangeCoverage:1}:{}),objective:'icm',episodes:1000,passes:32,elapsedMs:400,fallback,rootVisits:500,quality:'unmeasured',distribution:actions.map(id=>({id,frequency:1/actions.length}))});
 }
 return JSON.stringify(session);
}
const server=await preview({build:{outDir:process.argv.find(a=>a.startsWith('--dist='))?.slice(7)??'dist'},preview:{host:'127.0.0.1',port:0}});
const browser=await playwright.chromium.launch({headless:true,channel:'chrome'}),errors=[],mutations=[],checks=[];
try{
 for(const locale of ['en','zh-CN']){
  const en=locale==='en',copy=(a,b)=>en?a:b;
  for(const scenario of ['fresh','uncertain','imported']){
   const context=await browser.newContext({viewport:{width:en?1366:375,height:812},reducedMotion:'reduce'});
   await context.addInitScript(({key,save,locale})=>{localStorage.setItem('riverlab-locale',locale);if(save)localStorage.setItem(key,save);},{key:PRACTICE_KEY,save:scenario==='fresh'?null:fixture(scenario==='imported'?.95:.1,scenario==='uncertain'),locale});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/api/**',route=>{if(route.request().method()!=='GET')mutations.push(route.request().url());return route.abort('connectionrefused');});
   await page.goto(server.resolvedUrls.local[0]);
   await page.getByRole('navigation',{name:copy('Application area','功能导航'),exact:true}).getByRole('button',{name:copy('Practice','决赛桌练习'),exact:true}).click();
   if(scenario!=='fresh')await page.getByRole('combobox',{name:copy('Review a decision','回看决策'),exact:true}).selectOption({value:'1'});
   const evidence=page.getByRole('region',{name:copy('Decision evidence','决策证据'),exact:true});
   assert.match(await evidence.innerText(),en?/Insufficient evidence.*grade unavailable/:/证据不足.*评分暂不可用/);
   await evidence.locator('summary').click();
   assert.match(await evidence.innerText(),en?/uncertainty.*unavailable/s:/没有行动价值不确定性/);
   if(scenario==='uncertain'){
    assert.match(await evidence.innerText(),en?/coverage: 100\.0%/:/覆盖率: 100\.0%/);
    assert.doesNotMatch(await evidence.innerText(),en?/At least 90%/:/至少 90%/);
   }
   if(scenario==='imported'){
    assert.match(await evidence.innerText(),/outcome-cfr-abstract-v1/);
    assert.match(await evidence.innerText(),en?/At least 90%/:/至少 90%/);
    assert.match(await evidence.innerText(),en?/supplied evidence, not re-evaluated/:/本次未重新验证/);
   }
   if(scenario==='fresh'){
    // Stall an actual native worker at its public messaging boundary to trigger the real timer.
    await page.evaluate(()=>{const Native=window.Worker;window.Worker=class extends Native{constructor(url,options){if(String(url).includes('policy-worker'))super(URL.createObjectURL(new Blob(['self.onmessage=()=>{}'],{type:'application/javascript'})),{type:'module'});else super(url,options);}};});
    await page.getByRole('button',{name:copy('Take my seat','入座发牌'),exact:true}).click();
    await page.getByRole('alert').filter({hasText:copy('timed out','超时')}).waitFor({timeout:15000});
    assert.match(await evidence.innerText(),en?/Insufficient evidence/:/证据不足/);
    assert.match(await page.getByRole('alert').innerText(),en?/no substitute bot/:/没有改用其他策略/);
    checks.push(`${locale}: fresh and native-worker timeout remain ungraded; no replacement policy`);
   }else checks.push(`${locale}: ${scenario} restored diagnostics keep ungraded state and original method/provenance`);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await context.close();
  }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 await mkdir('output/fresh-user-repairs/ticket18',{recursive:true});await writeFile('output/fresh-user-repairs/ticket18/headless.json',JSON.stringify({production:true,authoredDiagnosticFixtures:true,checks,errors,mutations},null,2));
 console.log(JSON.stringify({checks,errors,mutations}));
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}

import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {preview} from 'vite';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {initialPriors} from '../../src/solver/session-solver';
import {card} from '../../src/solver/cards';
import {evaluateRiver,type Fixture} from './reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite compiled external evidence');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const cases:Fixture[]=JSON.parse(readFileSync('output/solver-accuracy-next/broader-v2/cases.json','utf8')).filter((c:any)=>['river-6way-chip-ev','river-6way-icm','river-9way-chip-ev'].includes(c.fixture?.id)).map((c:any)=>c.fixture).concat(JSON.parse(readFileSync('output/solver-accuracy-rules-replay/acceptance-v6-v1/cases.json','utf8')).filter((f:any)=>['fresh-folded-tie-5configured-3active-chip-ev','fresh-folded-tie-9configured-3active-icm'].includes(f.id))),assets=readdirSync('dist/assets').filter(f=>/^policy-worker-.*\.js$/.test(f));if(assets.length!==1)throw Error('Ambiguous worker');
writeFileSync(join(out,'frozen-inputs.json'),JSON.stringify({frozenAt:new Date().toISOString(),cases,sourceSha256:sha('scripts/solver-accuracy-rules-replay/compiled-external.ts'),workerSha256:sha(join('dist/assets',assets[0])),worker:assets[0],milliseconds:5000,seed:31019,boundary:'Authored public narrow-range controls. Fixed-pass Node replay matches actual compiled worker root; independent full-profile grade applies to the matching Node replay.'},null,2));
let playwright:any;for(const dir of readdirSync(join(process.env.LOCALAPPDATA!,'npm-cache/_npx'))){try{const p=createRequire(join(process.env.LOCALAPPDATA!,'npm-cache/_npx',dir,'package.json'))('playwright');if(p.chromium){playwright=p;break;}}catch{}}if(!playwright)throw Error('Playwright unavailable');
const server=await preview({preview:{host:'127.0.0.1',port:0}}),origin=server.resolvedUrls!.local[0],results:any[]=[],errors:string[]=[];let context:any;
try{context=await playwright.chromium.launchPersistentContext(join(out,'isolated-profile'),{headless:true,channel:'chrome',acceptDownloads:false,args:['--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--mute-audio','--disable-features=Translate,MediaRouter']});
 await context.route('**/*',(r:any)=>{const u=new URL(r.request().url());return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&!u.pathname.startsWith('/api/')?r.continue():r.abort();});const page=await context.newPage();page.on('pageerror',(e:any)=>errors.push(e.message));await page.goto(origin);
 for(const f of cases){let result:any;try{
  const c=compileGeneralPosition({street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts}),weights=initialPriors(f.stacks.length).map((r,p)=>r.map(h=>{const key=[...h.cards].sort((a,b)=>a-b).join(',');return c.priors[p].find(o=>[...o.cards].sort((a,b)=>a-b).join(',')===key)?.weight??0;}));
  for(const r of weights){const sum=r.reduce((a,b)=>a+b,0);for(let i=0;i<r.length;i++)r[i]/=sum;}
  const own=c.priors[c.model.actor][0].cards,query={identity:f.id,model:c.model,own,payouts:f.payouts,objective:f.objective,seed:31019,pending:[],belief:{schema:'riverlab.practice-belief.v1',cursor:c.model.cursor,history:c.model.data.history,objective:f.objective,weights}};
  const reply=await page.evaluate(async({url,query}:any)=>new Promise<any>((resolve,reject)=>{const w=new Worker(url,{type:'module'}),timeout=setTimeout(()=>{w.terminate();reject(Error('Worker timeout'));},15000);w.onmessage=e=>{clearTimeout(timeout);w.terminate();resolve(e.data);};w.onerror=e=>{clearTimeout(timeout);w.terminate();reject(Error(e.message));};w.postMessage({...query,solverMilliseconds:5000});}),{url:new URL('assets/'+assets[0],origin).href,query});
  if(!reply.ok)throw Error(reply.error);if(reply.record.engine!=='general-range-dcfr-v6'||reply.record.revision!=='shared-general-profile-v6'||!['external-action-sampling','full-action-chance-sampling'].includes(reply.record.solver.traversal)||reply.record.solver.budgetMs!==5000)throw Error('Wrong actual engine/method/default');
  const solver=new GeneralSolver(c.model,c.priors,{seed:31019,maxMs:120000,maxUpdates:reply.record.episodes,maxInformationSets:250000},c.valuation);while(solver.step()){}
  const row=solver.rootPolicy(own),distribution=row.actions.map((id,i)=>({id,frequency:row.frequencies[i]}));if(JSON.stringify(distribution)!==JSON.stringify(reply.record.distribution))throw Error('Compiled root differs at equal completed updates');
  const evaluation=evaluateRiver(f,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,25000),gateScale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a,b)=>a+b,0);
  result={id:f.id,status:'passed',reply,matchingNodeDiagnostics:solver.diagnostics(),rootBitwiseEqual:true,evaluation,gateScale,grade:evaluation.gains.every(v=>v<=.01*gateScale)};
 }catch(error){result={id:f.id,status:'failed',grade:null,error:String(error),stack:(error as Error).stack};}results.push(result);writeFileSync(join(out,f.id+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({id:f.id,status:result.status,grade:result.grade,error:result.error}));}
}finally{if(context)await context.close();await server.httpServer.close();writeFileSync(join(out,'report.json'),JSON.stringify({results,errors,boundary:'Exact root equality of actual compiled shared worker and fixed-completed-update Node replay; profile gain evaluated independently on Node replay. Restricted exposed controls.'},null,2));}
if(errors.length||results.some(r=>r.status!=='passed'))process.exitCode=1;

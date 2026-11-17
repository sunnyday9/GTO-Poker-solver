import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {preview} from 'vite';
import {start,defaults,current,stateOf,actorQuery,act,restore,resultOf,type Session} from '../../src/practice/session';
import {Random} from '../../src/solver/game';
import {TRAINING_SCOPE} from '../../src/practice/training-support';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite practice evidence');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
let playwright:any;for(const dir of readdirSync(join(process.env.LOCALAPPDATA!,'npm-cache/_npx'))){try{const r=createRequire(join(process.env.LOCALAPPDATA!,'npm-cache/_npx',dir,'package.json'));const p=r('playwright');if(p.chromium){playwright=p;break;}}catch{}}
if(!playwright)throw Error('Installed Playwright runtime unavailable');
const assets=readdirSync('dist/assets').filter(f=>/^(general-worker|policy-worker)-.*\.js$/.test(f));
const worker=assets.find(f=>f.startsWith('policy-worker-'));if(!worker)throw Error('Compiled practice worker unavailable');
const cases=[{seats:6,objective:'chip-ev',seed:51217,offMenu:false,entryStreet:1},{seats:6,objective:'icm',seed:51229,offMenu:false,entryStreet:2},{seats:9,objective:'chip-ev',seed:51241,offMenu:false,entryStreet:3}] as const;
writeFileSync(join(out,'frozen-inputs.json'),JSON.stringify({frozenAt:new Date().toISOString(),cases,assets:Object.fromEntries(assets.map(a=>[a,sha(join('dist/assets',a))])),sourceSha256:sha('scripts/solver-accuracy-texas/practice-streets.ts'),scope:TRAINING_SCOPE,ownerDataUsed:false,headless:true,solverMilliseconds:5000,grade:null},null,2));
const server=await preview({preview:{host:'127.0.0.1',port:0}}),origin=server.resolvedUrls!.local[0],errors:string[]=[],results:any[]=[];let context:any;
try{
 context=await playwright.chromium.launchPersistentContext(join(out,'isolated-profile'),{headless:true,channel:'chrome',acceptDownloads:false,args:['--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--mute-audio','--disable-features=Translate,MediaRouter']});
 await context.route('**/*',(route:any)=>{const u=new URL(route.request().url());return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&!u.pathname.startsWith('/api/')?route.continue():route.abort();});
 const page=await context.newPage();page.on('pageerror',(e:any)=>errors.push(e.message));page.on('dialog',async(d:any)=>{errors.push('Unexpected dialog');await d.dismiss();});await page.goto(origin);
 for(const c of cases){let session:Session=start({...defaults(c.seats),stacks:Array.from({length:c.seats},(_,p)=>40+(p%3)*8),smallBlind:1,bigBlind:2,ante:1,objective:c.objective},new Random(c.seed),c.seed+101),decisions:any[]=[];const started=performance.now();
  try{
   // Author a public prefix leaving two active players; no worker sees any
   // other holes or future cards. Preserve every prefix action for replay.
   while(stateOf(current(session)).data.folded.filter(v=>!v).length>2){const a='fold';session=act(session,a);decisions.push({authoredPrefixAction:a});}
   while(stateOf(current(session)).data.street<c.entryStreet){const before=stateOf(current(session)),a=before.callCost?'call':'check';session=act(session,a);decisions.push({authoredPrefixAction:a});}
   if(stateOf(current(session)).data.street!==c.entryStreet)throw Error('Authored street prefix mismatch');
   
   while(stateOf(current(session)).player>=0){if(decisions.length>=128)throw Error('Whole-hand decision bound');
    const query=actorQuery(session),keys=Object.keys(query);if(keys.some(k=>['holes','board','deal','runout','policySeed'].includes(k)))throw Error('Hidden information in query');
    const response=await page.evaluate(async({url,query}:any)=>new Promise<any>((resolve,reject)=>{const w=new Worker(url,{type:'module'}),timeout=setTimeout(()=>{w.terminate();reject(Error('Worker decision timeout'));},20000);w.onmessage=e=>{clearTimeout(timeout);w.terminate();resolve(e.data);};w.onerror=e=>{clearTimeout(timeout);w.terminate();reject(Error(e.message));};w.postMessage({...query,solverMilliseconds:5000});}),{url:new URL('assets/'+worker,origin).href,query});
    if(!response.ok)throw Error(response.error);if(response.record.solver.budgetMs!==5000||response.record.engine!=='general-range-dcfr-v4')throw Error('Wrong worker engine/default');
    const before=stateOf(current(session)),legal=before.actions();if(!legal.includes(response.action))throw Error('Worker action illegal');
    decisions.push({query,reply:response,rootLegalActions:legal});session=act(session,response.action,response.record,response.identity,response.belief);
    if(current(session).belief?.cursor!==current(session).moves.length)throw Error('Posterior did not advance');
    const restored=restore(JSON.stringify(session));if(JSON.stringify(restored.stacks)!==JSON.stringify(session.stacks))throw Error('Save replay differs');
   }
   const settlement=resultOf(current(session));if(!settlement||settlement.stacks.reduce((a,b)=>a+b,0)!==session.setup.stacks.reduce((a,b)=>a+b,0))throw Error('Whole-hand conservation');
   results.push({case:c,status:'passed',decisions,settlement,elapsedMs:performance.now()-started,grade:null,quality:'unverified'});
  }catch(error){results.push({case:c,status:'failed',decisions,error:String(error),elapsedMs:performance.now()-started,grade:null});}
  writeFileSync(join(out,`hand-${c.seats}-${c.objective}-${c.seed}.json`),JSON.stringify(results.at(-1),null,2));console.log(JSON.stringify({case:c,status:results.at(-1).status,decisions:decisions.length,error:results.at(-1).error}));
 }
}finally{if(context)await context.close();await server.httpServer.close();writeFileSync(join(out,'report.json'),JSON.stringify({results,errors,grade:null,boundary:'Actual five-second compiled shared worker across complete authored hands and Bayesian public range updates. Legal replay/settlement/restore checks, not repeated-resolution equilibrium accuracy.'},null,2));}
if(errors.length||results.some(r=>r.status!=='passed'))process.exitCode=1;

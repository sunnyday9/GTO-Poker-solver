// Exact conditional preflop EV controls for the ACTUAL compiled practice worker.
// Reuses two independently exhaustive equity experiments, not new equity data.
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {initialPriors} from '../../src/solver/session-solver';
import {card} from '../../src/solver/cards';
import {settleMultiway,subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
import {TRAINING_SCOPE} from '../../src/practice/training-support';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite preflop evidence');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const referencePath='output/texas-repair/preflop-holdout/results.json',reference=JSON.parse(readFileSync(referencePath,'utf8')),cases:any[]=[];
const add=(pair:string,bb:number,button:number,ante:number,objective:'chip-ev'|'icm',seed:number)=>{
 const ref=reference.cases.find((r:any)=>r.caseId===pair),actor=1-button,stacks=[2*bb,2*bb];stacks[actor]+=4;
 const holes=stacks.map((_,p)=>ref.holes[p===actor?0:1]),allIn=stacks[button]-ante;
 const position={street:'preflop' as const,stacks,button,smallBlind:1,bigBlind:2,ante,board:[],actions:['r:'+allIn],ranges:holes.map(h=>h.join('')),objective,payouts:[100,40]},compiled=compileGeneralPosition(position),d=compiled.model.data;
 if(d.actor!==actor||d.remaining[button]!==0)throw Error('Preflop fixture orientation');
 const utility=(left:number[],paid:number[],folded:boolean[],strength:number[])=>{const final=settleMultiway(left,paid,folded,strength,button).stacks;return objective==='chip-ev'?final[actor]-stacks[actor]:subsetPrizeEquity(final,position.payouts,stacks)[actor]-subsetPrizeEquity(stacks,position.payouts)[actor];};
 const foldFlags=[false,false];foldFlags[actor]=true;const fold=utility(d.remaining,d.committed,foldFlags,[1,1]);
 const left=[...d.remaining],paid=[...d.committed],cost=Math.min(left[actor],d.currentBet-d.roundBets[actor]);left[actor]-=cost;paid[actor]+=cost;
 const winStrength=[1,1],lossStrength=[1,1];winStrength[actor]=2;lossStrength[button]=2;
 const win=utility(left,paid,[false,false],winStrength),loss=utility(left,paid,[false,false],lossStrength),tie=utility(left,paid,[false,false],[1,1]);
 if(Math.abs(tie-(win+loss)/2)>1e-10)throw Error('Equity insufficient for nonlinear tie utility');
 const ev={fold,call:ref.equity0*win+(1-ref.equity0)*loss},id=`${pair}-${bb}bb-button${button}-ante${ante}-${objective}-seed${seed}`;
 const weights=initialPriors(2).map((r,p)=>{const wanted=holes[p].map(card).sort((a:number,b:number)=>a-b).join(',');return r.map(h=>[...h.cards].sort((a,b)=>a-b).join(',')===wanted?1:0);});
 const query={identity:id,model:compiled.model,own:holes[actor].map(card),payouts:position.payouts,objective,seed,pending:[],belief:{schema:'riverlab.practice-belief.v1',cursor:compiled.model.cursor,history:compiled.model.data.history,objective,weights}};
 cases.push({id,position,query,independentActionEv:ev,gateScale:objective==='chip-ev'?compiled.pot:140,unit:objective==='chip-ev'?'chips':'prize-units',equityExperiment:pair,boards:ref.boards,seed});
};
for(const bb of [5,10,20,40,100])for(const button of [0,1])for(const ante of [0,3])for(const objective of ['chip-ev','icm'] as const)add('aq-kk',bb,button,ante,objective,47111);
for(const bb of [5,10,20,40,100])for(const objective of ['chip-ev','icm'] as const)add('kk-jj',bb,0,1,objective,47111);
for(const button of [0,1])for(const objective of ['chip-ev','icm'] as const)add('aq-kk',5,button,3,objective,47221);
const assets=readdirSync('dist/assets').filter(f=>/^policy-worker-.*\.js$/.test(f));if(assets.length!==1)throw Error('Ambiguous compiled practice worker');
writeFileSync(join(out,'frozen-inputs.json'),JSON.stringify({frozenAt:new Date().toISOString(),cases,referencePath,referenceSha256:sha(referencePath),sourceSha256:sha('scripts/solver-accuracy-texas/practice-preflop.ts'),workerAssets:Object.fromEntries(assets.map(a=>[a,sha(join('dist/assets',a))])),scope:TRAINING_SCOPE,gate:'gain <=1% declared chip-pot or total-prize scale',ownerDataUsed:false,headless:true,boundary:'54 conditional all-in responses from two reused exhaustive equity experiments. No opening/3-bet/full-preflop equilibrium certificate.'},null,2));
let playwright:any;for(const dir of readdirSync(join(process.env.LOCALAPPDATA!,'npm-cache/_npx'))){try{const p=createRequire(join(process.env.LOCALAPPDATA!,'npm-cache/_npx',dir,'package.json'))('playwright');if(p.chromium){playwright=p;break;}}catch{}}
if(!playwright)throw Error('Installed Playwright unavailable');
const server=await preview({preview:{host:'127.0.0.1',port:0}}),origin=server.resolvedUrls!.local[0],results:any[]=[],errors:string[]=[];let context:any;
try{
 context=await playwright.chromium.launchPersistentContext(join(out,'isolated-profile'),{headless:true,channel:'chrome',acceptDownloads:false,args:['--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--mute-audio','--disable-features=Translate,MediaRouter']});
 await context.route('**/*',(r:any)=>{const u=new URL(r.request().url());return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&!u.pathname.startsWith('/api/')?r.continue():r.abort();});
 const page=await context.newPage();page.on('pageerror',(e:any)=>errors.push(e.message));await page.goto(origin);
 for(const c of cases){const started=performance.now();let result:any;try{
  const reply=await page.evaluate(async({url,query}:any)=>new Promise<any>((resolve,reject)=>{const w=new Worker(url,{type:'module'}),timeout=setTimeout(()=>{w.terminate();reject(Error('Worker timeout'));},15000);w.onmessage=e=>{clearTimeout(timeout);w.terminate();resolve(e.data);};w.onerror=e=>{clearTimeout(timeout);w.terminate();reject(Error(e.message));};w.postMessage({...query,solverMilliseconds:5000});}),{url:new URL('assets/'+assets[0],origin).href,query:c.query});
  if(!reply.ok)throw Error(reply.error);if(reply.record.solver.budgetMs!==5000||reply.record.engine!=='general-range-dcfr-v4')throw Error('Wrong worker/default');
  const actions=reply.record.distribution;if(JSON.stringify(actions.map((a:any)=>a.id))!==JSON.stringify(['fold','call']))throw Error('Reference action mismatch');
  if(Math.abs(actions.reduce((s:number,a:any)=>s+a.frequency,0)-1)>1e-10)throw Error('Distribution normalization');
  const value=actions.reduce((s:number,a:any)=>s+a.frequency*c.independentActionEv[a.id],0),best=Math.max(...Object.values(c.independentActionEv) as number[]),gain=best-value;
  result={id:c.id,status:'evaluated',reply,actionEv:c.independentActionEv,value,bestResponse:best,gain,gateScale:c.gateScale,unit:c.unit,grade:gain<=.01*c.gateScale};
 }catch(error){result={id:c.id,status:'execution-failure',error:String(error),grade:null};}
 result.elapsedMs=performance.now()-started;results.push(result);writeFileSync(join(out,c.id+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({id:c.id,status:result.status,grade:result.grade,gain:result.gain,error:result.error}));}
}finally{if(context)await context.close();await server.httpServer.close();writeFileSync(join(out,'report.json'),JSON.stringify({results,errors,expected:cases.length,boundary:'Actual five-second shared practice worker, restricted conditional all-in decisions. Two reused exhaustive equity experiments; all other preflop strategy remains unverified.'},null,2));}
if(errors.length||results.some(r=>r.status==='execution-failure'))process.exitCode=1;

import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import { existsSync,statSync,createReadStream } from 'node:fs';
import { resolve,join,extname,sep } from 'node:path';
import type { Hand } from '../domain/types';
import { JobManager } from './job-manager';
import { childExecutor } from './child-executor';
import { readJsonBody as body } from './json-body';

const port=Number(process.env.RIVERLAB_PORT||4173),root=resolve('.'),assets=join(root,'dist');
const manager=new JobManager(resolve(process.env.RIVERLAB_JOB_DIR||join(root,'.local','session-jobs')),childExecutor);
const json=(res:ServerResponse,status:number,value:unknown)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
const server=createServer(async(req,res)=>{
  try{
    const host=req.headers.host??'';if(!new RegExp(`^(127\\.0\\.0\\.1|localhost):${port}$`).test(host)){json(res,403,{error:'Local host required.'});return;}
    const url=new URL(req.url??'/',`http://${host}`);
    if(url.pathname.startsWith('/api/')){
      if(req.headers.origin&&![`http://127.0.0.1:${port}`,`http://localhost:${port}`].includes(req.headers.origin)){json(res,403,{error:'Local origin required.'});return;}
      if(req.method==='GET'&&url.pathname==='/api/health'){json(res,200,{engine:'local-multistreet-v1',protocol:4,capabilities:{objectives:true,jobQueue:true,snapshotRestore:true,trainingCheckpoints:true},active:manager.activeId,recoveryWarnings:manager.recoveryWarnings});return;}
      if(req.method==='POST'&&url.pathname==='/api/session-jobs/restore'){
        if(!req.headers['content-type']?.startsWith('application/json')){json(res,415,{error:'JSON required.'});return;}
        const request=await body(req);json(res,200,manager.restore(request.hand,request.snapshot));return;
      }
      if(req.method==='POST'&&url.pathname==='/api/session-jobs/purge'){
        if(!req.headers['content-type']?.startsWith('application/json')){json(res,415,{error:'JSON required.'});return;}
        const request=await body(req);if(typeof request.handIdentity!=='string')throw new Error('Hand identity required.');
        const removed=manager.purge(request.handIdentity);
        json(res,200,{removed});return;
      }
      if(req.method==='POST'&&url.pathname==='/api/session-jobs'){
        if(!req.headers['content-type']?.startsWith('application/json')){json(res,415,{error:'JSON required.'});return;}
        const request=await body(req),hand=request.hand as Hand,options=request.settings??{};
        if(!hand||typeof hand.raw!=='string'||!Array.isArray(hand.players)||hand.players.length<2||hand.players.length>9||!Array.isArray(hand.events)||hand.events.length>2000)throw new Error('Invalid hand for local analysis.');
        const job=manager.submit(hand,options,request.objective,!!request.retry);
        json(res,200,job);return;

      }
      if(req.method==='GET'&&url.pathname==='/api/session-jobs'){json(res,200,manager.list());return;}
      const resume=url.pathname.match(/^\/api\/session-jobs\/([a-f0-9]{64})\/resume$/);
      if(req.method==='POST'&&resume){const job=manager.resume(resume[1]);json(res,job?200:404,job??{error:'Job not found.'});return;}
      const priority=url.pathname.match(/^\/api\/session-jobs\/([a-f0-9]{64})\/priority$/);
      if(req.method==='POST'&&priority){const job=manager.prioritize(priority[1]);json(res,job?200:404,job??{error:'Job not found.'});return;}
      const match=url.pathname.match(/^\/api\/session-jobs\/([a-f0-9]{64})$/);
      if(match){const job=manager.get(match[1]);if(!job){json(res,404,{error:'Job not found.'});return;}
        if(req.method==='GET'){json(res,200,job);return;}
        if(req.method==='DELETE'){json(res,200,manager.cancel(job.id));return;}}
      json(res,404,{error:'Unknown local endpoint.'});return;
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
    const relative=decodeURIComponent(url.pathname),path=resolve(assets,'.'+relative);
    if(path!==assets&&!path.startsWith(assets+sep)){res.writeHead(403);res.end();return;}
    const file=existsSync(path)&&statSync(path).isFile()?path:join(assets,'index.html');
    if(!existsSync(file)){res.writeHead(503);res.end('Build Riverlab with npm run build first.');return;}
    const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.map':'application/json'};
    res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':extname(file)==='.html'?'no-store':'public, max-age=3600'});if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
  }catch(error){json(res,400,{error:error instanceof Error?error.message:String(error)});}
});
server.listen(port,'127.0.0.1',()=>{console.log(`Riverlab local solver: http://127.0.0.1:${port}/`);manager.start();});

for(const signal of ['SIGINT','SIGTERM']as const)process.on(signal,()=>{manager.close();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),2000).unref();});

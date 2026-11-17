import { expect,it,vi } from 'vitest';
import { runBoundedComparison,reviewComparison,comparisonAvailability,comparisonWorkerExecutor,type ComparisonRequest,type ComparisonResult,type ComparisonWorkerPort } from '../src/practice/comparison';
const request:ComparisonRequest={key:'toy-public-decision-1',recordedAction:'call',objective:'chip-ev',unit:'BB',engine:'test-independent-toy-v1',policySourceDigest:'fixture-only',gameHash:'toy-game',rangesHash:'toy-ranges',baseline:'net-new-payment',actionAbstraction:['fold','call'],maximumGapHalfWidth:.01,assumptions:['Independent terminal toy fixture; not production training support.']};
const result:ComparisonResult={...request,origin:'local',referenceComplete:true,actions:[{id:'fold',ev:0},{id:'call',ev:.25}],differences:[{higher:'call',lower:'fold',ev:.25,interval95:[.245,.255]}]};
it('reports a literal matched-study gap without equating it to realized loss',()=>{
 expect(reviewComparison({...request,recordedAction:'fold'},result)).toMatchObject({status:'compared',estimatedGap:.25,gapInterval95:[.245,.255],bestAction:'call',unit:'BB'});
});
it('withholds noisy, supplied, missing-action and mismatched-study comparisons',()=>{
 expect(reviewComparison(request,{...result,differences:[{higher:'call',lower:'fold',ev:.25,interval95:[-.25,.75]}]})).toMatchObject({status:'unavailable',reason:'uncertain-action-gap'});
 expect(reviewComparison(request,{...result,origin:'supplied'})).toMatchObject({status:'unavailable',reason:'supplied-evidence'});
 expect(reviewComparison({...request,recordedAction:'r:5'},result)).toMatchObject({status:'unavailable',reason:'missing-recorded-action'});
 expect(reviewComparison(request,{...result,gameHash:'different'})).toMatchObject({status:'unavailable',reason:'study-mismatch'});
 expect(reviewComparison(request,{...result,actionAbstraction:['fold','fold']})).toMatchObject({status:'unavailable',reason:'study-mismatch'});
});
it('does not name a unique best action when a narrow interval crosses zero',()=>{
 expect(reviewComparison(request,{...result,actions:[{id:'fold',ev:0},{id:'call',ev:.002}],differences:[{higher:'call',lower:'fold',ev:.002,interval95:[-.003,.007]}]})).toMatchObject({status:'compared',bestAction:null,resolved:false});
 expect(comparisonAvailability({players:6,street:'river',objective:'icm',revision:'shared-general-profile-v9'})).toMatchObject({available:false,reason:'missing-ordinary-reference'});
 expect(comparisonAvailability({players:6,street:'river',objective:'icm',revision:'public-belief-response-v2'})).toMatchObject({available:false,reason:'method-mismatch'});
});
it('cancels and times out a bounded local executor without accepting a late result',async()=>{
 vi.useFakeTimers();
 try{
  const controller=new AbortController();let observed:AbortSignal|undefined;
  const pending=runBoundedComparison(request,async(_request,signal)=>{observed=signal;return new Promise(()=>{});},{signal:controller.signal,timeoutMs:2000});
  controller.abort();expect(await pending).toMatchObject({status:'cancelled'});expect(observed?.aborted).toBe(true);
  const timed=runBoundedComparison(request,async()=>new Promise(()=>{}),{timeoutMs:2000});
  await vi.advanceTimersByTimeAsync(2000);expect(await timed).toMatchObject({status:'unavailable',reason:'timeout'});
 }finally{vi.useRealTimers();}
});
it('terminates the public worker endpoint on success or cancellation',async()=>{
 let terminations=0,posted:ComparisonRequest|undefined;
 const port:ComparisonWorkerPort={postMessage:value=>{posted=value;},terminate:()=>{terminations++;},onmessage:null,onerror:null};
 const task=runBoundedComparison(request,comparisonWorkerExecutor(()=>port));
 expect(posted?.key).toBe(request.key);
 port.onmessage?.(new MessageEvent('message',{data:result}));
 expect(await task).toMatchObject({status:'compared'});expect(terminations).toBe(1);
 const controller=new AbortController();const cancelled=runBoundedComparison(request,comparisonWorkerExecutor(()=>port),{signal:controller.signal});
 controller.abort();expect(await cancelled).toMatchObject({status:'cancelled'});expect(terminations).toBe(2);
});
it('keeps the submitted study and uncertainty limits immutable while the worker runs',async()=>{
 const mutable=structuredClone(request);
 let deliver:((value:ComparisonResult)=>void)|undefined;
 const task=runBoundedComparison(mutable,async()=>new Promise(resolve=>{deliver=resolve;}));
 mutable.maximumGapHalfWidth=1;
 deliver?.({...result,differences:[{higher:'call',lower:'fold',ev:.25,interval95:[0,.5]}]});
 expect(await task).toMatchObject({status:'unavailable',reason:'uncertain-action-gap'});
});

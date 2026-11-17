import { computeSharedPolicy } from './shared-policy';
import type { ActorQuery } from './session';
self.onmessage=(event:MessageEvent<ActorQuery&{solverMilliseconds?:number}>)=>{
  try{self.postMessage({ok:true,...computeSharedPolicy(event.data,event.data.solverMilliseconds??5000)});}
  catch(error){self.postMessage({ok:false,identity:event.data.identity,error:error instanceof Error?error.message:String(error)});}
};

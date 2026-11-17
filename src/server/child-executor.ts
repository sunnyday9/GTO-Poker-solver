import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { JobExecutor } from './job-manager';
import type { SessionWorkerMessage } from '../analysis/session-contract';
export const childExecutor:JobExecutor=(input,cached,reply,exit,checkpoint)=>{
  const child=fork(fileURLToPath(new URL('./session-child.ts',import.meta.url)),[],{execArgv:process.execArgv,serialization:'advanced',stdio:['ignore','inherit','inherit','ipc'],windowsHide:true});
  child.on('message',message=>{const value=message as SessionWorkerMessage;reply(value);if(value.type==='training-checkpoint'&&child.connected)child.send({type:'checkpoint-ack',sequence:value.sequence});});
  child.once('error',error=>exit(error.message));child.once('exit',code=>exit(`Local solver stopped (${code}).`));
  child.send({...input,cached,checkpoint});return {cancel:()=>{child.kill();}};
};

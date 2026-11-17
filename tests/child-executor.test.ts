import { EventEmitter } from 'node:events';
import { beforeEach,expect,it,vi } from 'vitest';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';

const {fork}=vi.hoisted(()=>({fork:vi.fn()}));
vi.mock('node:child_process',()=>({fork}));
import { childExecutor } from '../src/server/child-executor';

beforeEach(()=>fork.mockReset());
it('keeps background solver processes hidden while preserving IPC checkpoints and cancellation',()=>{
  const child=Object.assign(new EventEmitter(),{connected:true,send:vi.fn(),kill:vi.fn()});fork.mockReturnValue(child);
  const input={hand:parseText(DEMO_TEXT,'fictional.txt','',true).hands[2],settings:DEFAULT_SESSION_SETTINGS};
  const reply=vi.fn(),exit=vi.fn(),handle=childExecutor(input,{},reply,exit);
  expect(fork.mock.calls[0][2]).toMatchObject({windowsHide:true,serialization:'advanced',stdio:['ignore','inherit','inherit','ipc'],execArgv:process.execArgv});
  expect(child.send).toHaveBeenCalledWith({...input,cached:{},checkpoint:undefined});
  const message={type:'training-checkpoint',sequence:7,checkpoint:{}};
  child.emit('message',message);expect(reply).toHaveBeenCalledWith(message);
  expect(child.send).toHaveBeenLastCalledWith({type:'checkpoint-ack',sequence:7});
  child.connected=false;child.emit('message',{...message,sequence:8});expect(child.send).toHaveBeenCalledTimes(2);
  handle.cancel();expect(child.kill).toHaveBeenCalledOnce();
  child.emit('exit',0);expect(exit).toHaveBeenCalledWith('Local solver stopped (0).');
});

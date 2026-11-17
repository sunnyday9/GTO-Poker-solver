import {expect,it} from 'vitest';
import {readJsonBody} from '../src/server/json-body';

async function* stream(parts:Uint8Array[]){yield* parts;}

it('preserves source text and identity inputs across every UTF-8 HTTP split boundary',async()=>{
  const value={raw:'虚构牌例：测试玩家 🂡',players:[{name:'测试玩家'}]},bytes=new TextEncoder().encode(JSON.stringify(value));
  for(let split=1;split<bytes.length;split++)expect(await readJsonBody(stream([bytes.subarray(0,split),bytes.subarray(split)]))).toEqual(value);
  expect(await readJsonBody(stream([...bytes].map(byte=>Uint8Array.of(byte))))).toEqual(value);
});

it('bounds actual bytes before decoding, including multibyte text and exact-limit bodies',async()=>{
  const bytes=new TextEncoder().encode(JSON.stringify('中文'));
  expect(await readJsonBody(stream([bytes]),bytes.length)).toBe('中文');
  await expect(readJsonBody(stream([bytes.subarray(0,3),bytes.subarray(3)]),bytes.length-1)).rejects.toThrow('Request exceeds 20 MB.');
});

it('rejects malformed and incomplete UTF-8 instead of replacing original source characters',async()=>{
  await expect(readJsonBody(stream([Uint8Array.of(34,0xff,34)]))).rejects.toThrow();
  await expect(readJsonBody(stream([Uint8Array.of(34,0xe4,0xb8)]))).rejects.toThrow();
  await expect(readJsonBody(stream([new TextEncoder().encode('{')]))).rejects.toThrow();
});

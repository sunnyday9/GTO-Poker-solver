import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {acceptedIndex,RootIndexStream} from './selector';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});let partitions=0,words=0;
for(let bits=1;bits<=10;bits++)for(let size=1;size<=Math.min(2**bits,73);size++){
 const counts=Array(size).fill(0);let rejected=0;
 for(let word=0;word<2**bits;word++){const i=acceptedIndex(word,size,bits);if(i===null)rejected++;else counts[i]++;words++;}
 assert.ok(counts.every(n=>n===Math.floor(2**bits/size)));assert.equal(rejected,2**bits%size);partitions++;
}
for(const size of [1,2,3,65,73,1176,1326,2**32]){const limit=Math.floor(2**32/size)*size;assert.equal(acceptedIndex(limit-1,size),(limit-1)%size);if(limit<2**32)assert.equal(acceptedIndex(limit,size),null);assert.equal(acceptedIndex(0,size),0);}
for(const args of [[-1,2],[.5,2],[2**32,2],[0,0],[0,1.5],[0,2**32+1]])assert.throws(()=>acceptedIndex(args[0],args[1]));
const stream=new RootIndexStream('uniform',194201),initial=stream.snapshot();let at=0;stream.rng.next=()=>[0xffffffff,0xfffffffe,5][at++]/2**32;assert.equal(stream.next(0,3),2);assert.equal(stream.words,2);assert.equal(stream.rejections,1);assert.equal(stream.calls,1);
const impossible=new RootIndexStream('uniform',194203),before=impossible.snapshot();impossible.rng.next=()=>0xffffffff/2**32;assert.throws(()=>impossible.next(0,3),/rejection limit/);assert.deepEqual(impossible.snapshot(),before);assert.equal(impossible.failedCalls,1);
const expired=new RootIndexStream('uniform',194205),expiredBefore=expired.snapshot();assert.throws(()=>expired.next(0,3,performance.now()-1));assert.deepEqual(expired.snapshot(),expiredBefore);
const cycle=new RootIndexStream('cycle',194207);for(let i=0;i<100;i++)assert.equal(cycle.next(i%73,73),i%73);assert.equal(cycle.rng.state,cycle.initialState);assert.equal(cycle.words,0);
const a=new RootIndexStream('uniform',194209),b=new RootIndexStream('uniform',194209),c=new RootIndexStream('uniform',194211),sequence=Array.from({length:256},()=>a.next(0,1176)),again=Array.from({length:256},()=>b.next(0,1176)),other=Array.from({length:256},()=>c.next(0,1176));assert.deepEqual(sequence,again);assert.notDeepEqual(sequence,other);assert.ok(new Set(sequence).size<sequence.length,'With-replacement duplicates expected in reproducible test sequence');
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',partitions,exhaustiveWords:words,productionWidthBoundarySizes:[1,2,3,65,73,1176,1326,2**32],checks:{invalidInputs:true,rejectionThenAcceptance:true,rejectionLimitRollback:true,deadlineRollback:true,cycleConsumesNoWords:true,seedReproduction:true,withReplacement:true},initial,boundary:'Exact finite-bin counts and deterministic implementation controls. An accepted ideal independent uniform word yields a uniform index. This does not prove PRNG independence or poker accuracy.'},null,2));console.log(JSON.stringify({status:'passed',partitions,words}));

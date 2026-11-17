import {Random} from '../../src/solver/game';
import {ResourceLimitError} from '../../src/solver/cfr';
import {OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
export type IndexMode='cycle'|'uniform';
const WORDS=2**32;
/** Equal-cardinality accepted bins for an ideal uniform integer word. */
export function acceptedIndex(word:number,size:number,bits=32):number|null{
 const count=2**bits;
 if(!Number.isSafeInteger(bits)||bits<1||bits>32||!Number.isSafeInteger(size)||size<1||size>count||!Number.isSafeInteger(word)||word<0||word>=count)throw Error('Invalid root-index word/support');
 return word<Math.floor(count/size)*size?word%size:null;
}
export class RootIndexStream{
 readonly rng:Random;readonly initialState:number;calls=0;words=0;rejections=0;failedCalls=0;
 constructor(readonly mode:IndexMode,seed:number){if(!['cycle','uniform'].includes(mode))throw Error('Unknown root-index mode');this.rng=new Random(seed^0xbb67ae85);this.initialState=this.rng.state;}
 snapshot(){return{state:this.rng.state,calls:this.calls,words:this.words,rejections:this.rejections};}
 restore(s:ReturnType<RootIndexStream['snapshot']>){if(!Number.isSafeInteger(s.state)||s.state<0||s.state>=WORDS||![s.calls,s.words,s.rejections].every(v=>Number.isSafeInteger(v)&&v>=0)||s.rejections>s.words||this.mode==='cycle'&&(s.words!==0||s.rejections!==0)||this.mode==='uniform'&&s.words<s.calls+s.rejections)throw Error('Invalid root-index state');this.rng.state=s.state;this.calls=s.calls;this.words=s.words;this.rejections=s.rejections;}
 next(cycleIndex:number,size:number,deadline=Infinity):number{
  if(!Number.isSafeInteger(size)||size<1||size>WORDS||!Number.isSafeInteger(cycleIndex)||cycleIndex<0||cycleIndex>=size)throw Error('Invalid root-index support/cycle');
  const before=this.snapshot();
  try{
   if(!Number.isSafeInteger(this.calls+1))throw new ResourceLimitError('Root-index call counter overflow');
   if(this.mode==='cycle'){this.calls++;return cycleIndex;}
   for(let i=0;i<64;i++){
    if(performance.now()>=deadline)throw new OutcomeDeadline();
    const word=this.rng.next()*WORDS;if(!Number.isSafeInteger(this.words+1))throw new ResourceLimitError('Root-index word counter overflow');this.words++;
    const index=acceptedIndex(word,size);
    if(index!==null){this.calls++;return index;}
    if(!Number.isSafeInteger(this.rejections+1))throw new ResourceLimitError('Root-index rejection counter overflow');this.rejections++;
   }
   throw new ResourceLimitError('Root-index 64-word rejection limit');
  }catch(e){this.restore(before);this.failedCalls++;throw e;}
 }
 diagnostics(){return{mode:this.mode,initialState:this.initialState,...this.snapshot(),failedCalls:this.failedCalls,maximumWordsPerCall:64,law:'With replacement, equal accepted 32-bit bin cardinality under ideal independent uniform words. Fixed seed uses deterministic Random; no IID theorem. Dedicated stream does not consume world/action draws.'};}
}

export class PopulationLimit extends Error{constructor(message:string){super(message);this.name='PopulationLimit';}}
export interface MetaEvaluation{values:number[];pureValues:number[][];restrictedGaps:number[];maximumRestrictedGap:number;sumRestrictedGaps:number}
export interface MetaLimits{maximumTensorProfiles:number;maximumGridCandidates:number;maximumScalarTerms:number;deadline:number}
const defaults:MetaLimits={maximumTensorProfiles:20000,maximumGridCandidates:300000,maximumScalarTerms:100000000,deadline:Infinity};
function product(values:readonly number[],maximum:number,label:string){let n=1;for(const v of values){if(!Number.isSafeInteger(v)||v<1)throw Error('Invalid '+label);n*=v;if(!Number.isSafeInteger(n)||n>maximum)throw new PopulationLimit(label+' capacity exceeded');}return n;}
function combination(n:number,k:number,maximum:number){k=Math.min(k,n-k);let count=1;for(let j=1;j<=k;j++){count=count*(n-k+j)/j;const rounded=Math.round(count);if(!Number.isSafeInteger(rounded)||Math.abs(count-rounded)>1e-6||rounded>maximum)throw new PopulationLimit('Simplex-point capacity exceeded');count=rounded;}return count;}
function simplex(size:number,denominator:number){const points:number[][]=[],row=Array(size).fill(0);const visit=(at:number,left:number)=>{if(at===size-1){row[at]=left;points.push(row.map(v=>v/denominator));return;}for(let n=0;n<=left;n++){row[at]=n;visit(at+1,left-n);}};visit(0,denominator);return points;}
/** Explicit N-player tensor of complete-policy payoffs. Last player varies
 * fastest. No shared joint draw, hidden state or poker action restriction. */
export class IndependentMetaGame{
 readonly players:number;readonly profiles:number;readonly sizes:readonly number[];private readonly payoffs:Float64Array;private readonly choices:Uint32Array;readonly limits:Readonly<MetaLimits>;
 constructor(sizes:readonly number[],payoffs:ArrayLike<number>,limits:Partial<MetaLimits>={}){
  this.limits=Object.freeze({...defaults,...limits});const l=this.limits;if(![l.maximumTensorProfiles,l.maximumGridCandidates,l.maximumScalarTerms].every(v=>Number.isSafeInteger(v)&&v>0)||typeof l.deadline!=='number'||Number.isNaN(l.deadline))throw Error('Invalid population limits');
  this.players=sizes.length;if(this.players<2||this.players>9||sizes.some(v=>!Number.isSafeInteger(v)||v<1||v>32))throw Error('Invalid population dimensions');this.sizes=Object.freeze([...sizes]);this.profiles=product(sizes,l.maximumTensorProfiles,'Tensor profile');
  if(payoffs.length!==this.profiles*this.players)throw Error('Population payoff shape mismatch');this.payoffs=Float64Array.from(payoffs);if(!this.payoffs.every(Number.isFinite))throw Error('Nonfinite population payoff');this.choices=new Uint32Array(this.profiles*this.players);
  for(let row=0;row<this.profiles;row++){let code=row;for(let p=this.players-1;p>=0;p--){this.choices[row*this.players+p]=code%sizes[p];code=Math.floor(code/sizes[p]);}}
 }
 evaluate(mixtures:readonly(readonly number[])[]):MetaEvaluation{
  if(mixtures.length!==this.players||mixtures.some((x,p)=>x.length!==this.sizes[p]||x.some(v=>!Number.isFinite(v)||v<0)||Math.abs(x.reduce((s,v)=>s+v,0)-1)>1e-12))throw Error('Invalid independent population mixture');
  const n=this.players,values=Array(n).fill(0),pureValues=this.sizes.map(k=>Array(k).fill(0)),prefix=Array(n+1).fill(1),suffix=Array(n+1).fill(1);
  for(let row=0;row<this.profiles;row++){
   const offset=row*n;for(let p=0;p<n;p++)prefix[p+1]=prefix[p]*mixtures[p][this.choices[offset+p]];for(let p=n-1;p>=0;p--)suffix[p]=suffix[p+1]*mixtures[p][this.choices[offset+p]];
   for(let p=0;p<n;p++){const u=this.payoffs[offset+p];values[p]+=prefix[n]*u;pureValues[p][this.choices[offset+p]]+=prefix[p]*suffix[p+1]*u;}
  }
  if(!values.every(Number.isFinite)||pureValues.some(v=>!v.every(Number.isFinite)))throw new PopulationLimit('Population value overflow');
  const restrictedGaps=values.map((v,p)=>{const gap=Math.max(...pureValues[p])-v;if(!Number.isFinite(gap))throw new PopulationLimit('Restricted gap overflow');if(gap< -1e-9)throw Error('Inconsistent restricted payoff');return Math.max(0,gap);}),sumRestrictedGaps=restrictedGaps.reduce((s,v)=>s+v,0);
  if(!Number.isFinite(sumRestrictedGaps))throw new PopulationLimit('Restricted gap sum overflow');
  return{values,pureValues,restrictedGaps,maximumRestrictedGap:Math.max(...restrictedGaps),sumRestrictedGaps};
 }
 searchGrid(denominator:number){
  if(!Number.isSafeInteger(denominator)||denominator<1||denominator>1000)throw Error('Invalid simplex denominator');const l=this.limits,counts=this.sizes.map(k=>combination(denominator+k-1,k-1,l.maximumGridCandidates)),plannedCandidates=product(counts,l.maximumGridCandidates,'Joint grid');
  const scalarTerms=plannedCandidates*this.profiles*this.players;if(!Number.isSafeInteger(scalarTerms)||scalarTerms>l.maximumScalarTerms)throw new PopulationLimit('Grid scalar-work capacity exceeded');if(performance.now()>=l.deadline)throw new PopulationLimit('Grid deadline');
  const grids=this.sizes.map(k=>simplex(k,denominator)),mixtures:number[][]=Array(this.players);let visited=0,best:MetaEvaluation|undefined,bestMixtures:number[][]|undefined;
  const visit=(p:number)=>{if(p===this.players){if((visited&255)===0&&performance.now()>=l.deadline)throw new PopulationLimit('Grid deadline');const result=this.evaluate(mixtures);visited++;if(!best||result.maximumRestrictedGap<best.maximumRestrictedGap||result.maximumRestrictedGap===best.maximumRestrictedGap&&result.sumRestrictedGaps<best.sumRestrictedGaps){best=result;bestMixtures=mixtures.map(x=>[...x]);}return;}for(const x of grids[p]){mixtures[p]=x;visit(p+1);}};visit(0);if(performance.now()>=l.deadline)throw new PopulationLimit('Grid deadline');if(visited!==plannedCandidates||!best||!bestMixtures)throw Error('Incomplete grid traversal');
  return{kind:'restricted-grid-search' as const,denominator,plannedCandidates,visitedCandidates:visited,declaredScalarTerms:scalarTerms,mixtures:bestMixtures,evaluation:best,broadGrade:null,requiresOriginalGameResponses:true};
 }
}
/** Caller must supply independently qualified original-game best-response
 * values. This is arithmetic, not an oracle or an original-game certificate. */
export function responseGapDecomposition(meta:MetaEvaluation,bestResponse:readonly number[]){
 if(bestResponse.length!==meta.values.length||!bestResponse.every(Number.isFinite))throw Error('Invalid original response values');
  return bestResponse.map((br,p)=>{const populationBest=Math.max(...meta.pureValues[p]),restrictedGap=populationBest-meta.values[p],outsideGap=br-populationBest,fullGain=br-meta.values[p];if(![restrictedGap,outsideGap,fullGain].every(Number.isFinite))throw new PopulationLimit('Original response gap overflow');if(outsideGap< -1e-9||restrictedGap< -1e-9)throw Error('Original response is below available population response');return{player:p,restrictedGap,outsideGap,fullGain};});
}

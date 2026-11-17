export interface SessionSettings { seed:number;passes:number;evaluationSamples:number;secondsPerDecision:number;raiseCap:number;maxNodes:number }
export const DEFAULT_SESSION_SETTINGS:SessionSettings={seed:41,passes:16,evaluationSamples:8,secondsPerDecision:30,raiseCap:2,maxNodes:250000};
export const SESSION_PROFILES:Record<string,SessionSettings>={quick:{...DEFAULT_SESSION_SETTINGS,passes:4,evaluationSamples:4,secondsPerDecision:8},study:{...DEFAULT_SESSION_SETTINGS},deep:{...DEFAULT_SESSION_SETTINGS,passes:64,evaluationSamples:32,secondsPerDecision:120,maxNodes:500000}};
export function normalizeSessionSettings(input:Partial<SessionSettings>={}):SessionSettings{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid session settings.');
  const value={...DEFAULT_SESSION_SETTINGS,...input};
  for(const [key,min,max]of[['seed',1,1e9],['passes',1,10000],['evaluationSamples',2,10000],['secondsPerDecision',1,3600],['raiseCap',1,3],['maxNodes',1000,1000000]]as const)if(!Number.isInteger(value[key])||value[key]<min||value[key]>max)throw new Error(`Invalid session setting: ${key}`);
  if(Object.keys(input).some(k=>!(k in DEFAULT_SESSION_SETTINGS)))throw new Error('Unknown session setting.');return value;
}

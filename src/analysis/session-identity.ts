import type { Hand } from '../domain/types';
import { handIdentity } from './hand-analysis';
import { validateObjective } from './objective';
import { normalizeSessionSettings } from './session-settings';
import type { AnalysisObjective } from './objective';
import type { SessionSettings } from './session-settings';
export function sessionRequestKey(hand:Hand,settings:Partial<SessionSettings>,requested?:AnalysisObjective):string{
  const objective=validateObjective(hand,requested),identity:unknown[]=['outcome-cfr-abstract-v1',handIdentity(hand),normalizeSessionSettings(settings)];
  if(objective.kind!=='chip-ev')identity.push(objective);return JSON.stringify(identity);
}
export async function browserJobId(hand:Hand,settings:Partial<SessionSettings>,objective?:AnalysisObjective):Promise<string>{
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sessionRequestKey(hand,settings,objective)));
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}

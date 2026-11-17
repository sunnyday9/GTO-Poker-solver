import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {MultiStreetDecisionSolver,type RangePriors,type SampledTrainingCheckpoint} from '../src/solver/session-solver';
import type {DecisionModel} from '../src/analysis/session-model';
import type {SessionSettings} from '../src/analysis/session-settings';

it('prevents an actual v5 trainer from mixing old tier-rounded regrets with corrected payoffs',()=>{
 const old=JSON.parse(readFileSync('tests/fixtures/legacy-pot-tier-checkpoint.json','utf8')) as {model:DecisionModel;priors:RangePriors;settings:SessionSettings;checkpoint:SampledTrainingCheckpoint};
 const current=new MultiStreetDecisionSolver(old.model,old.priors,old.settings),before=current.checkpoint();
 expect(JSON.parse(old.checkpoint.context)).toHaveLength(5);expect(JSON.parse(before.context).at(-1)).toBe('eligible-pots-v2');
 expect(()=>current.restore(old.checkpoint)).toThrow('Incompatible');expect(current.trainer.checkpoint()).toEqual(before.trainer);
 current.step();const resumed=new MultiStreetDecisionSolver(old.model,old.priors,old.settings);resumed.restore(current.checkpoint());current.step();resumed.step();
 expect(resumed.trainer.checkpoint()).toEqual(current.trainer.checkpoint());expect(resumed.result('sample-budget').settlementRules).toBe('eligible-pots-v2');
});

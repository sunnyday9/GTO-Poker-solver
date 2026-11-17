import { postflopWorkshop } from './postflop-cases';
import { mttWorkshop } from './mtt-cases';
import { opponentWorkshop } from './opponent-cases';
import { studyWorkshop } from './study-cases';
export const appliedWorkshops=[postflopWorkshop,mttWorkshop,opponentWorkshop,studyWorkshop];
export const appliedCases=appliedWorkshops.flatMap(w=>w.families.flatMap(f=>f.cases));
export const appliedExerciseById=(id:string)=>appliedCases.find(c=>c.id===id)?.exercise;

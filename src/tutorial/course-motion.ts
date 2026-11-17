import type { CourseId } from './academy';
import { mathematicsMotion } from './mathematics-motion';
import { tournamentMotion } from './tournament-motion';
import { solverMotion } from './solver-motion';
export const courseMotion = { mathematics: mathematicsMotion, tournament: tournamentMotion, 'solver-study': solverMotion };
export function modelLesson(course: Exclude<CourseId, 'foundations'>, week: number) { return courseMotion[course][week - 1]; }

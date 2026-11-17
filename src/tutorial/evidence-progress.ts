import { courses, type CourseId } from './academy';
import type { AcademyProgress } from './academy-progress';
import { conceptEvidence } from './learning-records';
import { exercisesForUnit } from './pilot-exercises';

/** Current evidence is separate from historical fixed checkpoints and self-reviewed writing. */
export function learningModuleProgress(progress: AcademyProgress, unitId: string) {
  const first = exercisesForUnit(unitId)[0];
  const evidence = first ? conceptEvidence(progress, first.conceptId, first.version) : undefined;
  return {
    evidence,
    independentPassed: evidence?.passed ?? false,
    reviewed: progress.reviewed.includes(unitId),
    historicalFixed: progress.checkpoints.includes(unitId),
    transferCases: evidence?.transferCases ?? 0,
    importedAttempts: evidence?.suppliedAttempts ?? 0,
  };
}

export function learningCourseProgress(progress: AcademyProgress, courseId: CourseId) {
  const modules = courses.find(course => course.id === courseId)!.units.map(unit => learningModuleProgress(progress, unit.id));
  return {
    independentChecks: modules.filter(unit => unit.independentPassed).length,
    reviewed: modules.filter(unit => unit.reviewed).length,
    historicalFixed: modules.filter(unit => unit.historicalFixed).length,
    transferCases: modules.reduce((sum, unit) => sum + unit.transferCases, 0),
    importedAttempts: modules.reduce((sum, unit) => sum + unit.importedAttempts, 0),
  };
}

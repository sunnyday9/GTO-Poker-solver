import { COURSE_VERSION, lessons, type LessonId } from './course';

export const PROGRESS_KEY = 'riverlab-tutorial-progress-v1';
export type Progress = { schema: 1; courseVersion: number; activeLesson: LessonId; completed: LessonId[] };
type ProgressStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const freshProgress = (): Progress => ({ schema: 1, courseVersion: COURSE_VERSION, activeLesson: 'cards', completed: [] });
const isLessonId = (value: unknown): value is LessonId => lessons.some(lesson => lesson.id === value);

/** A separate key: library IndexedDB, archives, locale and job caches are never touched. */
export function readProgress(storage: ProgressStorage): { progress: Progress; available: boolean } {
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return { progress: freshProgress(), available: true };
    const value = JSON.parse(raw);
    if (value?.schema !== 1 || value.courseVersion !== COURSE_VERSION || !isLessonId(value.activeLesson)
      || !Array.isArray(value.completed) || !value.completed.every(isLessonId)) {
      return { progress: freshProgress(), available: false };
    }
    return { progress: { ...freshProgress(), activeLesson: value.activeLesson, completed: [...new Set<LessonId>(value.completed)] }, available: true };
  } catch { return { progress: freshProgress(), available: false }; }
}

export function writeProgress(storage: ProgressStorage, progress: Progress): boolean {
  try { storage.setItem(PROGRESS_KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}

export function clearProgress(storage: ProgressStorage): boolean {
  try { storage.removeItem(PROGRESS_KEY); return true; }
  catch { return false; }
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { allUnits, courses, sources } from '../src/tutorial/academy';
import { ACADEMY_KEY, courseCounts, emptyAcademy, readAcademy, resetAcademy, saveAcademy } from '../src/tutorial/academy-progress';
import { AcademyWorkspace } from '../src/ui/AcademyWorkspace';
import { setLocale } from '../src/ui/i18n';
import { PROGRESS_KEY } from '../src/tutorial/progress';

function storage() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
}
afterEach(() => { setLocale('en'); vi.unstubAllGlobals(); });

describe('semester curriculum coverage', () => {
  it('contains four complete, distinct 16-week courses and bilingual teaching artifacts', () => {
    expect(courses).toHaveLength(4); expect(allUnits).toHaveLength(64);
    expect(new Set(allUnits.map(unit => unit.id)).size).toBe(64);
    for (const course of courses) {
      expect(course.units).toHaveLength(16);
      expect(course.units.filter(unit => unit.kind === 'midterm').map(unit => unit.week)).toEqual([8]);
      expect(course.units.filter(unit => unit.kind === 'capstone').map(unit => unit.week)).toEqual([16]);
      expect(course.hours).toBeGreaterThanOrEqual(3);
      expect(new Set(course.units.map(unit => unit.goal.en)).size).toBe(16);
      for (const source of course.sources) expect(sources[source].url).toMatch(/^https:\/\//);
      for (const unit of course.units) {
        for (const value of [unit.title, unit.goal, ...unit.teach, unit.example, unit.solution, unit.task, unit.rubric, ...unit.quiz]) {
          expect(value.en.trim().length).toBeGreaterThan(0); expect(value['zh-CN'].trim().length).toBeGreaterThan(0);
          expect(value.en).not.toMatch(/coming soon|to be written|placeholder/i);
        }
        expect(unit.teach.every(paragraph => paragraph.en.length > 100)).toBe(true);
        expect(unit.task.en.length).toBeGreaterThan(80);
        expect(unit.rubric.en.length).toBeGreaterThan(60);
        expect(new Set(unit.quiz.slice(1).map(value => value.en)).size).toBe(3);
      }
    }
  });
});

describe('semester progress persistence', () => {
  it('restores independent course positions, notes, checkpoints and self-reviews', () => {
    const store = storage(), state = emptyAcademy();
    state.positions.mathematics = 'mathematics-08'; state.activeCourse = 'mathematics';
    state.notes['mathematics-01'] = 'A fully written submission with assumptions, calculations, a correction and an evidence limitation.';
    state.checkpoints = ['mathematics-01', 'mathematics-01', 'foundations-02']; state.reviewed = ['mathematics-01'];
    expect(saveAcademy(store, state)).toBe(true);
    const restored = readAcademy(store);
    expect(restored.available).toBe(true); expect(restored.progress.positions.mathematics).toBe('mathematics-08');
    expect(restored.progress.checkpoints).toEqual(['mathematics-01', 'foundations-02']);
    expect(courseCounts(restored.progress, 'mathematics')).toEqual({ checkpoints: 1, reviewed: 1 });
    expect(courseCounts(restored.progress, 'foundations')).toEqual({ checkpoints: 1, reviewed: 0 });
  });
  it('keeps self-review a supplied judgment without turning it into independent evidence', () => {
    const store = storage(); saveAcademy(store, { ...emptyAcademy(), reviewed: ['foundations-01'], notes: { 'foundations-01': 'short' } });
    expect(readAcademy(store).progress.reviewed).toEqual(['foundations-01']);expect(readAcademy(store).progress.attempts).toEqual([]);
  });
  it('rejects malformed, incompatible, mixed-course positions and unknown unit records without modifying bytes', () => {
    const store = storage();
    for (const raw of ['{', 'null', JSON.stringify({ ...emptyAcademy(), curriculumVersion: 2 }), JSON.stringify({ ...emptyAcademy(), checkpoints: ['bogus'] }), JSON.stringify({ ...emptyAcademy(), positions: { ...emptyAcademy().positions, foundations: 'mathematics-01' } }), JSON.stringify({ ...emptyAcademy(), notes: { bogus: 'test' } }), JSON.stringify({ ...emptyAcademy(), notes: { 'foundations-01': 'x'.repeat(10001) } })]) {
      store.setItem(ACADEMY_KEY, raw); expect(readAcademy(store).available).toBe(false); expect(store.getItem(ACADEMY_KEY)).toBe(raw);
    }
  });
  it('keeps the original primer, locale and unrelated keys untouched when saving/resetting semesters', () => {
    const store = storage(); store.setItem(PROGRESS_KEY, 'retained primer'); store.setItem('riverlab-locale', 'zh-CN'); store.setItem('library-sentinel', 'retain');
    saveAcademy(store, emptyAcademy()); expect(resetAcademy(store)).toBe(true);
    expect([...store.values]).toEqual([[PROGRESS_KEY, 'retained primer'], ['riverlab-locale', 'zh-CN'], ['library-sentinel', 'retain']]);
  });
  it('handles storage failures without making learning unavailable', () => {
    const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('quota'); }, removeItem() { throw Error('blocked'); } };
    expect(readAcademy(blocked)).toMatchObject({ progress: emptyAcademy(), available: false, recovery: {reason:'unavailable'} });
    expect(saveAcademy(blocked, emptyAcademy())).toBe(false); expect(resetAcademy(blocked)).toBe(false);
    vi.stubGlobal('localStorage', blocked);
    expect(renderToStaticMarkup(<AcademyWorkspace onReview={() => {}}/>)).toContain('Course progress could not be restored or saved');
  });
});

describe('bilingual semester catalog', () => {
  it('shows differentiated audiences, workload and preserved primer in both languages', () => {
    vi.stubGlobal('localStorage', storage());
    for (const locale of ['en', 'zh-CN'] as const) {
      setLocale(locale); const html = renderToStaticMarkup(<AcademyWorkspace onReview={() => {}}/>);
      for (const course of courses) { expect(html).toContain(course.title[locale].replaceAll('&', '&amp;')); expect(html).toContain(course.code); }
      expect(html).toContain(locale === 'en' ? 'Open quick primer' : '打开入门导读');
      expect(html).toContain(locale === 'en' ? 'Export workbook' : '导出学习记录');
    }
  });
});

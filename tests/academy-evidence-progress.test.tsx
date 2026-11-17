import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { emptyAcademy, ACADEMY_KEY } from '../src/tutorial/academy-progress';
import { beginExercise, recordAttempt } from '../src/tutorial/learning-records';
import { exercisesForUnit } from '../src/tutorial/pilot-exercises';
import { learningCourseProgress, learningModuleProgress } from '../src/tutorial/evidence-progress';
import { AcademyWorkspace } from '../src/ui/AcademyWorkspace';
import { setLocale } from '../src/ui/i18n';

function passedModule() {
  let state = emptyAcademy();
  for (const [i, exercise] of exercisesForUnit('foundations-01').filter(e => e.role === 'assessment').slice(0, 2).entries()) {
    const opened = beginExercise(state, exercise, `progress-${i}`, 100 + i * 2, i);
    state = recordAttempt(opened.state, exercise, opened.session, 'supported', 101 + i * 2).state;
  }
  return state;
}

describe('current academy evidence progress', () => {
  it('shows an independent pass consistently without completing written work', () => {
    const state = passedModule();
    expect(learningModuleProgress(state, 'foundations-01')).toMatchObject({ independentPassed: true, reviewed: false });
    expect(learningCourseProgress(state, 'foundations')).toMatchObject({ independentChecks: 1, reviewed: 0, transferCases: 0 });
    vi.stubGlobal('localStorage', { getItem: (key: string) => key === ACADEMY_KEY ? JSON.stringify(state) : null });
    setLocale('en');
    expect(renderToStaticMarkup(<AcademyWorkspace onReview={() => {}}/>)).toContain('1/16 independent concept checks');
    vi.unstubAllGlobals();
  });
  it('keeps imported answers and historical checkpoints separate from current local concept checks', () => {
    const state = passedModule();
    state.attempts = state.attempts.map(attempt => ({ ...attempt, source: { kind: 'imported', origin: 'workbook', importedAt: 300, originalKind: 'local' } }));
    state.checkpoints = ['foundations-01'];
    state.reviewed = ['foundations-01'];
    expect(learningCourseProgress(state, 'foundations')).toMatchObject({ independentChecks: 0, reviewed: 1, historicalFixed: 1, importedAttempts: 2 });
  });
  it('counts fresh transfer separately and ignores evidence from a different content version', () => {
    let state = passedModule();
    const transfer = exercisesForUnit('foundations-01').find(e => e.role === 'transfer')!;
    const opened = beginExercise(state, transfer, 'progress-transfer', 300, 4);
    state = recordAttempt(opened.state, transfer, opened.session, 'supported', 301).state;
    expect(learningCourseProgress(state, 'foundations')).toMatchObject({ independentChecks: 1, reviewed: 0, transferCases: 1 });
    state.attempts = state.attempts.map(attempt => ({ ...attempt, version: 2 }));
    expect(learningCourseProgress(state, 'foundations')).toMatchObject({ independentChecks: 0, transferCases: 0 });
  });
});

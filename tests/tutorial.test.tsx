import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { callPrice, COURSE_VERSION, exampleCombos, lessons } from '../src/tutorial/course';
import { clearProgress, freshProgress, PROGRESS_KEY, readProgress, writeProgress } from '../src/tutorial/progress';
import { TutorialWorkspace } from '../src/ui/TutorialWorkspace';
import { setLocale } from '../src/ui/i18n';
import { card, handCategory, rankHand } from '../src/solver/cards';

function memoryStorage() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
}
beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => { setLocale('en'); vi.unstubAllGlobals(); });

describe('tutorial teaching examples', () => {
  it('prices the final call using the completed pot, including ties via equity', () => {
    expect(callPrice(10, 5, .25)).toEqual({ finalPot: 20, breakEven: .25, ev: 0 });
    expect(callPrice(10, 5, 0).ev).toBe(-5);
    expect(callPrice(10, 5, 1).ev).toBe(15);
    expect(callPrice(10, 10, .5).breakEven).toBeCloseTo(1 / 3);
    expect(callPrice(100, 50, .25).ev).toBe(0);
  });
  it('rejects invalid teaching inputs rather than displaying nonsense', () => {
    for (const args of [[0, 5, .5], [10, 0, .5], [10, 5, -1], [10, 5, 2], [NaN, 5, .5], [10, Infinity, .5]]) {
      expect(() => callPrice(args[0], args[1], args[2])).toThrow();
    }
  });
  it('enumerates unique pair, suited and offsuit combos, removing all blocked cards', () => {
    for (const [hand, count, blockedCount] of [['AA', 6, 3], ['AKs', 4, 3], ['AKo', 12, 9]] as const) {
      const full = exampleCombos(hand), blocked = exampleCombos(hand, true);
      expect(full).toHaveLength(count); expect(new Set(full).size).toBe(count);
      expect(blocked).toHaveLength(blockedCount);
      expect(blocked.every(combo => !combo.includes('A♠') && full.includes(combo))).toBe(true);
    }
  });
  it('checks the authored best-five example against existing card rules without training', () => {
    const cards = (value: string) => value.split(' ').map(card);
    const seven = rankHand(cards('As Kd Ah Ac 7s 7d 2c'));
    expect(handCategory(seven)).toBe(6);
    expect(seven).toBe(rankHand(cards('As Ah Ac 7s 7d')));
    expect(seven).toBeGreaterThan(rankHand(cards('As Ah Ac Kd 7s')));
  });
});

describe('isolated tutorial progress', () => {
  it('restores lesson and completions while ignoring extra persisted fields', () => {
    const storage = memoryStorage();
    storage.setItem(PROGRESS_KEY, JSON.stringify({ ...freshProgress(), activeLesson: 'odds', completed: ['cards', 'cards'], unexpected: true }));
    expect(readProgress(storage)).toEqual({ available: true, progress: { ...freshProgress(), activeLesson: 'odds', completed: ['cards'] } });
  });
  it('handles malformed, incompatible and unavailable storage without deleting it', () => {
    const storage = memoryStorage();
    for (const raw of ['{', 'null', JSON.stringify({ ...freshProgress(), courseVersion: COURSE_VERSION + 1 }), JSON.stringify({ ...freshProgress(), completed: ['unknown'] }), JSON.stringify({ ...freshProgress(), activeLesson: 'unknown' })]) {
      storage.setItem(PROGRESS_KEY, raw);
      expect(readProgress(storage)).toEqual({ available: false, progress: freshProgress() });
      expect(storage.getItem(PROGRESS_KEY)).toBe(raw);
    }
    const failing = { getItem() { throw Error('disabled'); }, setItem() { throw Error('quota'); }, removeItem() { throw Error('disabled'); } };
    expect(readProgress(failing).available).toBe(false);
    expect(writeProgress(failing, freshProgress())).toBe(false);
    expect(clearProgress(failing)).toBe(false);
  });
  it('writes and resets only the tutorial key', () => {
    const storage = memoryStorage();
    storage.setItem('riverlab-locale', 'zh-CN'); storage.setItem('unrelated', 'retain');
    expect(writeProgress(storage, { ...freshProgress(), completed: ['cards'] })).toBe(true);
    expect(readProgress(storage).progress.completed).toEqual(['cards']);
    expect(clearProgress(storage)).toBe(true);
    expect([...storage.values]).toEqual([['riverlab-locale', 'zh-CN'], ['unrelated', 'retain']]);
    expect(readProgress(storage)).toEqual({ progress: freshProgress(), available: true });
  });
});

describe('bilingual tutorial UI', () => {
  it('renders all lessons with translated questions, controls and honest provenance', () => {
    for (const locale of ['en', 'zh-CN'] as const) for (const lesson of lessons) {
      setLocale(locale);
      writeProgress(localStorage, { ...freshProgress(), activeLesson: lesson.id });
      const html = renderToStaticMarkup(<TutorialWorkspace onReview={() => {}}/>);
      expect(html).toContain(lesson.question[locale]);
      expect(html).toContain('type="radio"'); expect(html).toContain('aria-current="step"');
      expect(html).toContain(locale === 'en' ? 'Authored educational examples' : '教学示例');
      expect(html).toContain(locale === 'en' ? 'Check answer' : '检查答案');
      expect(html).not.toContain('Correct — lesson complete');
    }
  });
  it('restores passed answers and displays completion without implying mastery', () => {
    writeProgress(localStorage, { ...freshProgress(), activeLesson: 'frequencies', completed: lessons.map(lesson => lesson.id) });
    const html = renderToStaticMarkup(<TutorialWorkspace onReview={() => {}}/>);
    expect(html).toContain('Foundations complete'); expect(html).toContain('Open session review');
    expect(html).toContain('not a strategy certification'); expect(html).toContain('Practice again');
  });
  it('shows storage failure as a recoverable learning state', () => {
    vi.stubGlobal('localStorage', { getItem() { throw Error('blocked'); } });
    const html = renderToStaticMarkup(<TutorialWorkspace onReview={() => {}}/>);
    expect(html).toContain('Progress could not be restored or saved');
    expect(html).toContain('Make your best five');
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { actionOrder, bbDemo, finalCallDemo, foundationsMotion, raiseDemo, replayFrame, sidePotFrame, weightedEV } from '../src/tutorial/foundations-motion';
import { FoundationsAnimation } from '../src/ui/FoundationsAnimation';
import { setLocale } from '../src/ui/i18n';

afterEach(() => setLocale('en'));
describe('PKR 101 teaching animations', () => {
  it('gives all sixteen lessons a bilingual, controllable concept demonstration', () => {
    expect(foundationsMotion).toHaveLength(16);
    expect(new Set(foundationsMotion.map(lesson => lesson.title.en)).size).toBe(16);
    for (const locale of ['en', 'zh-CN'] as const) for (let week = 1; week <= 16; week++) {
      setLocale(locale);
      const lesson = foundationsMotion[week - 1], html = renderToStaticMarkup(<FoundationsAnimation week={week}/>);
      expect(lesson.stages.length).toBeGreaterThanOrEqual(4);
      expect(lesson.stages.every(stage => stage.en.length > 0 && stage['zh-CN'].length > 0)).toBe(true);
      expect(html).toContain(`data-week="${week}"`);
      expect(html).toContain(locale === 'en' ? 'Play animation' : '播放动画');
      expect(html).toContain(locale === 'en' ? 'Next step' : '下一步');
      expect(html).toContain(locale === 'en' ? 'Animation progress' : '动画进度');
      expect(html).toContain(locale === 'en' ? 'Reset animation' : '重置动画');
    }
  });
  it('follows three-player and heads-up action order before and after the flop', () => {
    expect(actionOrder(3, false)).toEqual(['A', 'B', 'C']);
    expect(actionOrder(3, true)).toEqual(['B', 'C', 'A']);
    expect(actionOrder(2, false)).toEqual(['A', 'B']);
    expect(actionOrder(2, true)).toEqual(['B', 'A']);
  });
  it('uses the last full increment and distinguishes calls from invalid small raises', () => {
    expect(raiseDemo(10)).toEqual({ increment: 4, minimum: 10, call: 6, kind: 'full-raise' });
    expect(raiseDemo(8).kind).toBe('invalid'); expect(raiseDemo(6).kind).toBe('call');
    expect(raiseDemo(12).kind).toBe('full-raise'); expect(raiseDemo(13).kind).toBe('invalid');
  });
  it('keeps blinds and six antes separate and converts at the nominal level', () => {
    expect(bbDemo(200, 25)).toEqual({ chips: 450, bb: 2.25, anteBB: .75 });
    expect(bbDemo(400, 25)).toEqual({ chips: 750, bb: 1.875, anteBB: .375 });
    expect(bbDemo(200, 0).bb).toBe(1.5);
  });
  it('conserves 29 BB at every main/side-pot transition and never awards A a side pot', () => {
    for (let step = 0; step <= 4; step++) {
      const frame = sidePotFrame(step);
      expect(frame.remaining.reduce((a,b) => a+b,0) + frame.main + frame.side + frame.awards.reduce((a,b) => a+b,0)).toBe(29);
      expect(frame.awards[0]).toBeLessThanOrEqual(15);
    }
    expect(sidePotFrame(4).awards).toEqual([15, 0, 14]);
  });
  it('retains folded blind money and charges C only the additional 2 BB', () => {
    expect([0,1,2,3,4].map(step => replayFrame(step).pot)).toEqual([1.5,4.5,4.5,6.5,6.5]);
    expect(replayFrame(3).additionalCall).toBe(2);
    expect(replayFrame(2).contributions[1]).toBe(.5);
  });
  it('matches the lesson payoff and terminal-call arithmetic without strategy training', () => {
    expect(weightedEV(.25,6,-2)).toBe(0);
    expect(weightedEV(.4,8,-4)).toBeCloseTo(.8);
    expect(finalCallDemo(30)).toMatchObject({ finalPot: 24, breakEven: .25 });
    expect(finalCallDemo(30).ev).toBeCloseTo(1.2);
    expect(finalCallDemo(25).ev).toBe(0);
  });
});

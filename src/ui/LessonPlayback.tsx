import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { useLocale } from './i18n';

export function useLessonPlayback(length: number, active: boolean) {
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1100), [reduced, setReduced] = useState(false);
  useEffect(() => { const media = window.matchMedia('(prefers-reduced-motion: reduce)'); const sync = () => { setReduced(media.matches); if (media.matches) setPlaying(false); }; sync(); media.addEventListener('change', sync); return () => media.removeEventListener('change', sync); }, []);
  useEffect(() => { if (!active) setPlaying(false); }, [active]);
  useEffect(() => { const pause = () => { if (document.hidden) setPlaying(false); }; document.addEventListener('visibilitychange', pause); return () => document.removeEventListener('visibilitychange', pause); }, []);
  useEffect(() => { if (!playing || !active || reduced) return; if (step >= length - 1) { setPlaying(false); return; } const timer = setTimeout(() => setStep(previous => previous + 1), speed); return () => clearTimeout(timer); }, [playing, active, reduced, step, speed, length]);
  const seek = (value: number) => { setPlaying(false); setStep(value); };
  return { length, active, step, setStep, playing, setPlaying, speed, setSpeed, reduced, seek };
}
export function LessonPlayback({ control, onReset }: { control: ReturnType<typeof useLessonPlayback>; onReset?: () => void }) {
  const { locale } = useLocale(), t = (en: string, zh: string) => locale === 'en' ? en : zh;
  const { step, length, playing, reduced, active, speed, setSpeed, setStep, setPlaying, seek } = control;
  return <><div className="motion-playback"><button className="primary" disabled={reduced || !active} onClick={() => { if (!playing && step === length - 1) setStep(0); setPlaying(value => !value); }}>{playing ? <Pause size={16} aria-hidden="true"/> : <Play size={16} aria-hidden="true"/>}{playing ? t('Pause animation', '暂停动画') : t('Play animation', '播放动画')}</button><button className="secondary" disabled={step === 0} onClick={() => seek(step - 1)}><ChevronLeft size={15} aria-hidden="true"/>{t('Previous step', '上一步')}</button><button className="secondary" disabled={step === length - 1} onClick={() => seek(step + 1)}>{t('Next step', '下一步')}<ChevronRight size={15} aria-hidden="true"/></button><button className="secondary" onClick={() => { seek(0); onReset?.(); }}><RotateCcw size={15} aria-hidden="true"/>{t('Reset animation', '重置动画')}</button></div>
    <button className="secondary" onClick={()=>seek(length-1)}>{t('Show final state','查看最终状态')}</button>
    <div className="motion-timeline"><label>{t('Animation progress', '动画进度')}<input type="range" min="0" max={length - 1} step="1" value={step} onChange={e => seek(Number(e.target.value))}/></label><label>{t('Playback speed', '播放速度')}<select value={speed} onChange={e => setSpeed(Number(e.target.value))}><option value="1600">{t('Slow', '慢速')}</option><option value="1100">{t('Normal', '正常')}</option><option value="650">{t('Fast', '快速')}</option></select></label></div>
    <small>{reduced ? t('Reduced motion: use the step buttons to inspect every state without movement.', '已启用减少动态效果，请用步进按钮查看各状态，无需运动效果。') : t('Authored teaching simulation. Playing it does not run a solve or complete coursework.', '设计的教学模拟，播放不会启动求解，也不会自动完成课程作业。')}</small></>;
}

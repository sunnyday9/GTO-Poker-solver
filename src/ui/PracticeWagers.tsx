import { useState } from 'react';
import type { HoldemState } from '../solver/holdem';
import { formatPracticeWager, parsePracticeWager, practiceWagerPresets } from '../practice/wagers';
import type { WagerUnit } from '../practice/wagers';
import { useLocale } from './i18n';

export function PracticeWagers({ state, unit, disabled, onAction }: {
  state: HoldemState; unit: WagerUnit; disabled: boolean; onAction: (action: string) => void;
}) {
  const { locale } = useLocale(), t = (en: string, zh: string) => locale === 'en' ? en : zh;
  const [input, setInput] = useState('');
  const parsed = parsePracticeWager(state, input, unit);
  const amount = (chips: number) => `${formatPracticeWager(chips, unit, state.config.bigBlind)} ${unit === 'BB' ? 'BB' : t('chips', '筹码')}`;
  const presetName = (kind: string) => kind === 'minimum' ? t('Minimum', '最小加注') : kind === 'half-pot' ? t('Half pot', '半池') : kind === 'pot' ? t('Pot', '满池') : t('All-in', '全下');
  const presets = practiceWagerPresets(state);
  if (!state.canRaise) return null;
  const error = !parsed.ok && input !== '' ? parsed.code === 'fractional-chip'
    ? t('This amount is a fraction of a chip. Choose an exact legal amount; it has not been rounded.', '该金额对应非整数筹码。请选择精确合法金额，系统没有自动取整。')
    : parsed.code === 'range' ? t('Enter a legal raise-to total within the displayed limits.', '请输入下方范围内的合法加注总额。')
    : t('Enter a positive amount, for example 2.5 or 10/3.', '请输入正数金额，例如 2.5 或 10/3。') : '';
  return <section className="practice-wagers" aria-label={t('Wager sizing', '下注尺度')}>
    <div className="practice-toolbar" aria-label={t('Legal sizing presets', '合法尺度快捷选项')}>{presets.map(preset => <button type="button" disabled={disabled} key={preset.to}
      onClick={() => setInput(formatPracticeWager(preset.to, unit, state.config.bigBlind))}>
      {presetName(preset.kind)}{preset.kind === 'all-in' && preset.to < state.minimumRaiseTo ? t(' (short)', '（短额）') : ''} · {amount(preset.to)}
    </button>)}</div>
    <form onSubmit={event => { event.preventDefault(); if (parsed.ok && !disabled) onAction(`r:${parsed.to}`); }}>
      <label>{t('Bet / raise to — total this street', '下注／加注到：本轮总额')} ({unit === 'BB' ? 'BB' : t('chips', '筹码')})
        <input aria-label={t('Raise-to amount', '加注总额')} type="text" inputMode="decimal" maxLength={64} required value={input} disabled={disabled}
          aria-invalid={!!error} aria-describedby="practice-wager-help" onChange={event => setInput(event.target.value)}/>
      </label>
      <button type="submit" disabled={disabled || !parsed.ok}>{t('Bet / raise', '下注／加注')}</button>
      <small id="practice-wager-help">{t('Allowed total', '合法总额')}: {amount(Math.min(state.minimumRaiseTo, state.data.roundBets[state.player] + state.data.remaining[state.player]))} – {amount(state.data.roundBets[state.player] + state.data.remaining[state.player])}</small>
      {input && parsed.ok && <p className="practice-wager-preview" role="status">{t('Raise-to total', '加注总额')}: {amount(parsed.to)} ({parsed.to} {t('chips', '筹码')}) · {t('Additional payment', '本次新增投入')}: {amount(parsed.paid)} ({parsed.paid} {t('chips', '筹码')})</p>}
      {error && <div className="practice-wager-error" role="alert"><p>{error}</p>{!parsed.ok && parsed.suggestion !== undefined && <button type="button" disabled={disabled}
        onClick={() => { if (!parsed.ok && parsed.suggestion !== undefined) setInput(formatPracticeWager(parsed.suggestion, unit, state.config.bigBlind)); }}>
        {t('Use suggested legal amount', '使用建议合法金额')} · {amount(parsed.suggestion)}
      </button>}</div>}
    </form>
    <details><summary>{t('How pot-fraction sizes work', '底池比例尺度的计算方式')}</summary><p>{t('Facing a wager: first add the call to the pot, then raise by the selected fraction of that pot. The total includes your earlier contribution this street. Presets round to whole chips and respect legal minimums and your stack. You can enter an exact fraction such as 10/3 BB.', '面对下注时，先把本次跟注计入底池，再按所选比例计算加注增量；总额包括你本轮已投入的筹码。快捷尺度按整数筹码取整，并遵守最小合法加注及后手上限。可输入 10/3 BB 等精确分数。')}</p></details>
  </section>;
}

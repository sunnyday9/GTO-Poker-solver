import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { allUnits } from '../src/tutorial/academy';
import { clarityByCourse, clarityFor } from '../src/tutorial/clarity';
import { glossary, glossarySegments } from '../src/tutorial/glossary';
import { LessonExplanation } from '../src/ui/LessonExplanation';
import { GlossaryProvider, GlossaryText } from '../src/ui/LearningGlossary';
import { setLocale } from '../src/ui/i18n';
afterEach(()=>setLocale('en'));
describe('contextual learning definitions and explanation sequencing',()=>{
 it('covers all 64 existing units with bilingual explanations and progressive reasoning',()=>{
  for(const notes of Object.values(clarityByCourse))expect(notes).toHaveLength(16);
  for(const unit of allUnits){const note=clarityFor(unit.id)!;expect(note).toBeDefined();for(const locale of ['en','zh-CN'] as const){setLocale(locale);for(const value of Object.values(note))expect(value[locale].length).toBeGreaterThan(0);const html=renderToStaticMarkup(<GlossaryProvider><LessonExplanation unit={unit}/></GlossaryProvider>);expect(html).toContain('data-unit="'+unit.id+'"');expect(html).toContain('<details>');expect(html.indexOf(locale==='en'?'Start with a concrete case':'先看一道例题')).toBeLessThan(html.indexOf(locale==='en'?'Your question':'这道题要解决什么？'));}}
 });
 it('matches complete English words, distinguishes equity meanings and avoids non-poker Chinese scope/support',()=>{
  expect(glossarySegments('never reveal an evil plan').filter(p=>p.termId)).toEqual([]);
  expect(glossarySegments('EV then ev').filter(p=>p.termId).map(p=>p.termId)).toEqual(['ev']);
  expect(glossarySegments('prize equity and fold equity and equity').filter(p=>p.termId).map(p=>p.termId)).toEqual(['prize-equity','fold-equity','equity']);
  expect(glossarySegments('奖金权益、弃牌权益与摊牌权益').filter(p=>p.termId).map(p=>p.termId)).toEqual(['prize-equity','fold-equity','equity']);
  expect(glossarySegments('适用范围及支持证据').filter(p=>p.termId)).toEqual([]);
 });
 it('preserves original characters while making the first occurrence of a concept operable',()=>{
  const value='BB at 200: equity is 25%; BB units stay fixed. 奖金权益 ≠ 摊牌权益。',parts=glossarySegments(value);expect(parts.map(p=>p.text).join('')).toBe(value);const html=renderToStaticMarkup(<GlossaryProvider><GlossaryText value={value}/></GlossaryProvider>);expect(html).toContain('aria-haspopup="dialog"');expect(html).toContain('aria-controls="learning-glossary-dialog"');
 });
 it('has distinct bilingual entries and examples for all required concepts',()=>{
  expect(new Set(glossary.map(t=>t.id)).size).toBe(glossary.length);
  for(const id of ['bb','equity','ev','range','combo','conditioning','blocker','spr','icm','information-set','reach','abstraction','regret','support','action-gap','exploitability'])expect(glossary.some(t=>t.id===id)).toBe(true);
  for(const term of glossary)for(const locale of ['en','zh-CN'] as const)for(const value of [term.label,term.plain,term.example])expect(value[locale].length).toBeGreaterThan(0);
 });
});

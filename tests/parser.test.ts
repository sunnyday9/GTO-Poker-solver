import { describe, expect, it } from 'vitest';
import { DEMO_TEXT } from '../src/demo';
import { chips, parseHand, parseText } from '../src/domain/parser';
import { heroNet, positionLabel, replay } from '../src/domain/replay';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const parsed = parseText(DEMO_TEXT, 'demo.txt');
const [six, nine, unopened, headsup, split] = parsed.hands;

describe('NLH MTT parsing and replay', () => {
  it('parses six-max, nine-max, short-handed, bounty-title, and split-pot histories', () => {
    expect(parsed.problems).toEqual([]);
    expect(parsed.hands).toHaveLength(5);
    expect([six.capacity, nine.capacity, headsup.players.length]).toEqual([6, 9, 2]);
    expect(nine.bounty).toBe(true);
  });
  it('preserves chip conservation at every recorded replay event', () => {
    for (const hand of parsed.hands) {
      const total = hand.players.reduce((n, p) => n + p.startingStack, 0);
      for (let cursor = 0; cursor <= hand.events.length; cursor++) {
        const state = replay(hand, cursor);
        expect(state.players.reduce((n, p) => n + p.stack, state.pot)).toBe(total);
        expect(state.players.every(p => p.stack >= 0)).toBe(true);
      }
      expect(replay(hand, hand.events.length).pot).toBe(0);
    }
  });
  it('treats raise-to as a street total and excludes antes from that total', () => {
    const i = six.events.findIndex(e => e.kind === 'raise');
    const hero = replay(six, i + 1).players.find(p => p.name === 'Hero')!;
    expect(hero.invested).toBe(475);
    expect(hero.streetInvested).toBe(450);
    expect(hero.stack).toBe(4525);
  });
  it('returns uncalled bets and partitions multiway side pots', () => {
    const i = nine.events.findIndex(e => e.kind === 'return');
    const state = replay(nine, i + 1);
    expect(state.pot).toBe(6300);
    expect(state.layers.map(p => p.amount)).toEqual([400, 3300, 2600]);
    expect(state.layers.at(-1)?.eligible.sort()).toEqual(['Birch', 'Hero']);
    expect(heroNet(nine)).toBe(3800);
    expect(heroNet(unopened)).toBe(300);
    expect(heroNet(split)).toBe(0);
  });
  it('does not expose future cards or opponents before the corresponding event', () => {
    const flop = six.events.findIndex(e => e.kind === 'street');
    expect(replay(six, flop).board).toEqual([]);
    expect(replay(six, flop + 1).board).toEqual(['Qs', '8d', '2s']);
    const show = six.events.findIndex(e => e.kind === 'show');
    expect(replay(six, show).players.find(p => p.name === 'West')?.cards).toEqual([]);
    expect(replay(six, show + 1).players.find(p => p.name === 'West')?.cards).toEqual(['Qh', '8h']);
  });
  it('labels the heads-up button as the small blind despite empty seats', () => {
    expect(positionLabel(headsup, 1)).toBe('BTN / SB');
    expect(positionLabel(headsup, 4)).toBe('BB');
    expect(positionLabel(six, 3)).toBe('BTN');
  });
  it('isolates an unsupported hand without discarding valid neighbors', () => {
    const result = parseText(`${six.raw}\nPoker Hand #TMFAIL: not supported\n${nine.raw}`, 'mixed.txt');
    expect(result.hands).toHaveLength(2);
    expect(result.problems).toHaveLength(1);
  });
  it('rejects incomplete, inconsistent, duplicate-card, and unknown-action records', () => {
    expect(() => parseHand(six.raw.split('*** SUMMARY ***')[0])).toThrow('Incomplete');
    expect(() => parseHand(six.raw.replace('Total pot 5,550', 'Total pot 5,551'))).toThrow('reconciliation');
    expect(() => parseHand(six.raw.replace('Dealt to Hero [As Ks]', 'Dealt to Hero [Qs Ks]'))).toThrow('duplicated');
    expect(() => parseHand(six.raw.replace('Hero: bets 400', 'Hero: straddles 400'))).toThrow('Unsupported event');
    expect(() => parseHand(six.raw.replace('Hero: bets 400', 'Hero: bets 99,999'))).toThrow('Invalid chip');
    expect(() => parseHand(six.raw.replace('[Jh]', '[Qs]'))).toThrow('Board');
  });
  it('handles UTF-8 BOM, CRLF, and comma amounts without interpreting local time as UTC', () => {
    expect(parseText(`\uFEFF${DEMO_TEXT.replaceAll('\n', '\r\n')}`, 'windows.txt').problems).toEqual([]);
    expect(six.timestampLocal).toBe('2026/10/30 20:01:00');
    expect(chips('123,456')).toBe(123456);
    expect(() => chips('1,23')).toThrow();
    expect(() => chips('1.50')).toThrow();
  });
  it('rejects malformed wagering increments and calls instead of accepting balanced but impossible logs', () => {
    expect(() => parseHand(six.raw.replace('raises 250 to 450', 'raises 200 to 450'))).toThrow('Raise increment');
    expect(() => parseHand(six.raw.replace('West: calls 250', 'West: checks'))).toThrow('Check faces');
    expect(() => parseHand(six.raw.replace('West: calls 250', 'West: calls 200'))).toThrow('Call amount');
  });
});

const reference = 'output/reference/gg-fixtures';
describe.skipIf(!existsSync(reference))('public historical GGPoker regression data (not redistributed)', () => {
  for (const file of existsSync(reference) ? readdirSync(reference).filter(f => f.endsWith('.txt')) : []) {
    it(`reconciles the supported records in ${file}`, () => {
      const result = parseText(readFileSync(`${reference}/${file}`, 'utf8'), file);
      expect(result.hands.length).toBeGreaterThan(0);
      expect(result.problems).toEqual([]);
    });
  }
});

import { PARSER_VERSION, type Hand, type HandEvent, type ImportProblem, type Street } from './types';
import { replay } from './replay';

export function chips(text: string): number {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) throw new Error(`Expected integer tournament chips, received “${text}”.`);
  const result = Number(text.replaceAll(',', ''));
  if (!Number.isSafeInteger(result)) throw new Error('Chip amount exceeds safe integer precision.');
  return result;
}

function cards(text: string): string[] {
  const result = text.trim().split(/\s+/).filter(Boolean);
  if (result.some(c => !/^[2-9TJQKA][cdhs]$/.test(c)) || new Set(result).size !== result.length) throw new Error(`Invalid cards: ${text}`);
  return result;
}

/** Explicitly supported grammar: English PokerCraft NLH MTT text, one board, integer chips. */
export function parseHand(raw: string, sourceName = 'history.txt', sourceHash = '', demo = false): Hand {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const lines = normalized.split('\n').map(l => l.trim()).filter(Boolean);
  const header = lines[0]?.match(/^(?:Poker|GGPoker) Hand #(TM\w+): Tournament #(\d+), (.+?) Hold'em No Limit\s+- Level\s*\w+\s*\(([\d,]+)\/([\d,]+)\) - (\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})$/);
  if (!header) throw new Error('Unsupported header. Expected an English GGPoker NLH tournament hand (TM id). Cash, Omaha, short-deck, and summary files are not supported.');
  const tableLine = lines[1]?.match(/^Table '(.+)' (\d+)-max Seat #(\d+) is the button$/);
  if (!tableLine) throw new Error('Missing table capacity or button seat.');
  const hand: Hand = { id: header[1], tournamentId: header[2], title: header[3], timestampLocal: header[6],
    table: tableLine[1], capacity: Number(tableLine[2]), button: Number(tableLine[3]), smallBlind: chips(header[4]), bigBlind: chips(header[5]),
    hero: null, players: [], events: [], totalPot: -1, bounty: /bounty|knockout|\bPKO\b/i.test(header[3]),
    warnings: ['The export timestamp has no time-zone offset; it is displayed as recorded.'], raw: normalized,
    parserVersion: PARSER_VERSION, sourceName, sourceHash, demo };
  if (hand.capacity < 2 || hand.capacity > 9 || hand.smallBlind <= 0 || hand.bigBlind < hand.smallBlind) throw new Error('Unsupported table size or blind structure.');
  let street: Street = 'preflop', summary = false, holeSection = false, sawSummary = false;
  let summaryBoard: string[] | null = null;
  const knownCards = new Map<string, string>();
  const playerCards = new Map<string, string[]>();
  const remember = (name: string, next: string[]) => {
    if (next.length !== 2) throw new Error('NLH requires two private cards.');
    const previous = playerCards.get(name);
    if (previous && [...previous].sort().join('') !== [...next].sort().join('')) throw new Error(`Conflicting cards for ${name}.`);
    for (const card of next) {
      const owner = knownCards.get(card);
      if (owner && owner !== name) throw new Error(`Card ${card} appears for multiple players or on the board.`);
      knownCards.set(card, name);
    }
    playerCards.set(name, next);
  };
  const push = (event: Omit<HandEvent, 'street'>) => hand.events.push({ ...event, street });
  for (const line of lines.slice(2)) {
    if (line === '*** SUMMARY ***') { summary = true; sawSummary = true; continue; }
    if (summary) {
      const total = line.match(/^Total pot ([\d,]+)(.*)$/);
      if (total) {
        hand.totalPot = chips(total[1]);
        if (total[2] && !/^(?: \| (?:Rake|Jackpot|Bingo) 0)+$/.test(total[2])) throw new Error('Nonzero fees or an unrecognized pot summary are unsupported.');
      } else if (line.startsWith('Board [')) summaryBoard = cards(line.slice(7, -1));
      else if (!/^Seat \d+: /.test(line)) throw new Error(`Unrecognized summary line: ${line}`);
      continue;
    }
    const seat = line.match(/^Seat (\d+): (.+) \(([\d,]+) in chips\)(.*)$/);
    if (seat) {
      if (holeSection) throw new Error('Seat definition appears after cards were dealt.');
      if (seat[4]) throw new Error(`Unsupported seat metadata: ${seat[4]}`);
      hand.players.push({ seat: Number(seat[1]), name: seat[2], startingStack: chips(seat[3]) });
      continue;
    }
    if (line === '*** HOLE CARDS ***') { holeSection = true; continue; }
    if (line === '*** SHOWDOWN ***' || line === '*** SHOW DOWN ***') continue;
    const streetLine = line.match(/^\*\*\* (FLOP|TURN|RIVER) \*\*\* (.+)$/);
    if (streetLine) {
      const nextStreet = streetLine[1].toLowerCase() as Street;
      const expected: string = { preflop: 'flop', flop: 'turn', turn: 'river', river: '' }[street];
      if (nextStreet !== expected) throw new Error('Missing, repeated, or out-of-order board street.');
      const groups = [...streetLine[2].matchAll(/\[([^\]]+)\]/g)].map(m => cards(m[1]));
      const next = groups.flat();
      const last = hand.events.filter(e => e.kind === 'street').at(-1)?.cards ?? [];
      const expectedLength = { flop: 3, turn: 4, river: 5, preflop: 0 }[nextStreet];
      if (next.length !== expectedLength || (last.length > 0 && (last.slice(0, 3).sort().join('') !== next.slice(0, 3).sort().join('') || last.slice(3).some((c, i) => next[i + 3] !== c))) || new Set(next).size !== next.length) throw new Error('Board length or prior cards disagree with the recorded street.');
      // Some historical exports reorder the already-dealt flop in later board lines.
      if (last.length > 0) next.splice(0, 3, ...last.slice(0, 3));
      for (const card of next) {
        if (knownCards.has(card) && knownCards.get(card) !== 'board') throw new Error(`Card ${card} is duplicated on the board.`);
        knownCards.set(card, 'board');
      }
      street = nextStreet;
      push({ kind: 'street', text: line, cards: next });
      continue;
    }
    const dealt = line.match(/^Dealt to (.+?)(?: \[([^\]]+)\])?$/);
    if (dealt) {
      if (!hand.players.some(p => p.name === dealt[1])) throw new Error('Cards dealt to an unknown player.');
      if (dealt[2]) {
        if (hand.hero && hand.hero !== dealt[1]) throw new Error('Multiple private hands were dealt in this export.');
        hand.hero = dealt[1];
        const privateCards = cards(dealt[2]); remember(dealt[1], privateCards);
        push({ kind: 'deal', player: dealt[1], cards: privateCards, text: line });
      }
      continue;
    }
    const returned = line.match(/^Uncalled bet \(([\d,]+)\) returned to (.+)$/);
    if (returned) { push({ kind: 'return', amount: chips(returned[1]), player: returned[2], text: line }); continue; }
    const collected = line.match(/^(.+) collected ([\d,]+) from (?:pot|main pot|side pot(?:-\d+)?)$/);
    if (collected) { push({ kind: 'collect', amount: chips(collected[2]), player: collected[1], text: line }); continue; }
    const name = hand.players.map(p => p.name).sort((a, b) => b.length - a.length).find(n => line.startsWith(`${n}: `));
    if (name) {
      const action = line.slice(name.length + 2);
      const allIn = / and is all-in$/.test(action);
      const clean = action.replace(/ and is all-in$/, '');
      const post = clean.match(/^posts (the ante|ante|big blind ante|small blind|big blind) ([\d,]+)$/);
      if (post) {
        const kind = post[1].includes('ante') ? 'ante' : post[1] === 'small blind' ? 'small-blind' : 'big-blind';
        push({ kind, player: name, amount: chips(post[2]), allIn, text: line }); continue;
      }
      if (clean === 'folds' || clean === 'checks') { push({ kind: clean === 'folds' ? 'fold' : 'check', player: name, text: line }); continue; }
      const wager = clean.match(/^(calls|bets) ([\d,]+)$/);
      if (wager) { push({ kind: wager[1] === 'calls' ? 'call' : 'bet', player: name, amount: chips(wager[2]), allIn, text: line }); continue; }
      const raised = clean.match(/^raises ([\d,]+) to ([\d,]+)$/);
      if (raised) { push({ kind: 'raise', player: name, to: chips(raised[2]), amount: chips(raised[1]), allIn, text: line }); continue; }
      const show = clean.match(/^shows \[([^\]]+)\](?: \(.+\))?$/);
      if (show) { const shown = cards(show[1]); remember(name, shown); push({ kind: 'show', player: name, cards: shown, text: line }); continue; }
      if (clean === 'mucks hand' || clean === 'does not show hand') continue;
    }
    if (/^.+: (?:sits out|is sitting out|has timed out|is disconnected|is connected)$/.test(line)) {
      hand.warnings.push(`Non-betting table event: ${line}`); continue;
    }
    throw new Error(`Unsupported event; hand was not imported: ${line}`);
  }
  if (!sawSummary || hand.totalPot < 0 || !holeSection) throw new Error('Incomplete hand: hole-card section, summary, or total pot is missing.');
  if (hand.players.length < 2 || hand.players.length > hand.capacity || hand.players.some(p => p.seat < 1 || p.seat > hand.capacity || p.startingStack <= 0)
    || new Set(hand.players.map(p => p.seat)).size !== hand.players.length || new Set(hand.players.map(p => p.name)).size !== hand.players.length) throw new Error('Invalid or duplicate seats, names, or starting stacks.');
  if (!Number.isSafeInteger(hand.players.reduce((sum, p) => sum + p.startingStack, 0))) throw new Error('Total table chips exceed safe integer precision.');
  if (!hand.players.some(p => p.seat === hand.button)) hand.warnings.push('Button is on an empty seat; positional labels need manual review.');
  const final = replay(hand, hand.events.length);
  const contributed = final.players.reduce((s, p) => s + p.invested, 0);
  const awarded = final.players.reduce((s, p) => s + p.collected, 0);
  if (contributed !== hand.totalPot || awarded !== hand.totalPot || final.pot !== 0) throw new Error(`Chip reconciliation failed: contributed ${contributed}, awarded ${awarded}, summary ${hand.totalPot}.`);
  if (summaryBoard && (summaryBoard.slice(0, 3).sort().join('') !== final.board.slice(0, 3).sort().join('') || summaryBoard.slice(3).join('') !== final.board.slice(3).join(''))) throw new Error('Summary board disagrees with replay.');
  if (!hand.hero) hand.warnings.push('No private hand identifies the hero; hero decision analysis is unavailable.');
  if (hand.bounty) hand.warnings.push('Bounty format is indicated by the title; bounty balances, type, and payouts are not established by this hand.');
  return hand;
}

export function parseText(text: string, sourceName: string, sourceHash = '', demo = false): { hands: Hand[]; problems: ImportProblem[] } {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = normalized.split(/(?=^(?:Poker|GGPoker) Hand #)/m).filter(b => b.trim());
  const hands: Hand[] = [], problems: ImportProblem[] = [];
  if (blocks.length > 10_000) throw new Error('Import is limited to 10,000 hands per text file. Split this file before importing.');
  for (const block of blocks) {
    try { hands.push(parseHand(block, sourceName, sourceHash, demo)); }
    catch (error) { problems.push({ source: sourceName, handId: block.match(/Hand #(\w+)/)?.[1], message: error instanceof Error ? error.message : String(error) }); }
  }
  if (!blocks.length) problems.push({ source: sourceName, message: 'The file is empty.' });
  return { hands, problems };
}

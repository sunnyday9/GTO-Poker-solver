import type { Hand, PotLayer, ReplayState } from './types';

export function potLayers(players: ReplayState['players']): PotLayer[] {
  const levels = [...new Set(players.map(p => p.invested).filter(n => n > 0))].sort((a, b) => a - b);
  let previous = 0;
  return levels.map(level => {
    const contributors = players.filter(p => p.invested >= level);
    const layer = { amount: (level - previous) * contributors.length,
      eligible: contributors.filter(p => !p.folded).map(p => p.name), uncalled: contributors.length === 1 };
    previous = level;
    return layer;
  });
}

/** Replay only recorded events. Opponents' shown cards and future streets stay hidden until their event. */
export function replay(hand: Hand, cursor: number): ReplayState {
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > hand.events.length) throw new Error('Invalid replay position.');
  const players = hand.players.map(p => ({ ...p, stack: p.startingStack, invested: 0, streetInvested: 0,
    collected: 0, folded: false, cards: [] as string[], lastAction: '' }));
  let board: string[] = [], street: ReplayState['street'] = 'preflop';
  for (const event of hand.events.slice(0, cursor)) {
    if (event.kind === 'street') {
      street = event.street;
      board = [...(event.cards ?? [])];
      players.forEach(p => { p.streetInvested = 0; p.lastAction = ''; });
      continue;
    }
    const player = players.find(p => p.name === event.player);
    if (!player) throw new Error(`Unknown player in event: ${event.text}`);
    let paid = 0;
    const maximum = Math.max(...players.map(p => p.streetInvested));
    if (event.kind === 'check' && player.streetInvested < maximum) throw new Error(`Check faces an outstanding wager: ${event.text}`);
    if (event.kind === 'call' && event.amount !== Math.min(player.stack, maximum - player.streetInvested)) throw new Error(`Call amount disagrees with the outstanding wager: ${event.text}`);
    if (event.kind === 'bet' && maximum !== 0) throw new Error(`Bet recorded while a wager is outstanding: ${event.text}`);
    if (event.kind === 'raise' && ((event.to ?? 0) <= maximum || (event.to ?? 0) - maximum !== event.amount)) throw new Error(`Raise increment disagrees with the raise-to amount: ${event.text}`);
    if (event.kind === 'collect' && player.folded) throw new Error('A folded player cannot collect a pot.');
    switch (event.kind) {
      case 'ante': case 'small-blind': case 'big-blind': case 'call': case 'bet':
        paid = event.amount ?? 0; break;
      case 'raise': paid = (event.to ?? 0) - player.streetInvested; break;
      case 'return':
        if ((event.amount ?? 0) > player.streetInvested) throw new Error('Uncalled return exceeds the current street contribution.');
        paid = -(event.amount ?? 0); break;
      case 'collect': player.stack += event.amount ?? 0; player.collected += event.amount ?? 0; break;
      case 'fold': player.folded = true; break;
      case 'deal': case 'show': player.cards = [...(event.cards ?? [])]; break;
    }
    if ((paid < 0 && event.kind !== 'return') || paid > player.stack) throw new Error(`Invalid chip contribution: ${event.text}`);
    player.stack -= paid;
    player.invested += paid;
    if (event.kind !== 'ante') player.streetInvested += paid;
    if (!['deal', 'show'].includes(event.kind)) player.lastAction = event.kind === 'raise' ? `raise to ${event.to}` : `${event.kind}${event.amount ? ` ${event.amount}` : ''}`;
    if (event.allIn && player.stack !== 0) throw new Error(`All-in flag disagrees with the remaining stack: ${event.text}`);
  }
  const pot = players.reduce((sum, p) => sum + p.invested - p.collected, 0);
  if (pot < 0) throw new Error('Collected chips exceed the pot.');
  return { players, board, street, pot, layers: potLayers(players), lastEvent: hand.events[cursor - 1] };
}

export function heroNet(hand: Hand): number | null {
  const hero = replay(hand, hand.events.length).players.find(p => p.name === hand.hero);
  return hero ? hero.stack - hero.startingStack : null;
}

export function positionLabel(hand: Hand, seat: number): string {
  const ordered = hand.players.map(p => p.seat).sort((a, b) => a - b);
  const buttonIndex = ordered.indexOf(hand.button);
  if (buttonIndex < 0) return `Seat ${seat}`;
  const offset = (ordered.indexOf(seat) - buttonIndex + ordered.length) % ordered.length;
  if (ordered.length === 2) return offset === 0 ? 'BTN / SB' : 'BB';
  if (offset === 0) return 'BTN';
  if (offset === 1) return 'SB';
  if (offset === 2) return 'BB';
  const remaining = ordered.length - offset;
  if (remaining === 1) return 'CO';
  if (remaining === 2) return 'HJ';
  return offset === 3 ? 'UTG' : `UTG+${offset - 3}`;
}

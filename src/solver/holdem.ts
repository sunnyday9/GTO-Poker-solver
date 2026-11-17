import { canonicalObservation, rankHand, validateCards } from './cards.ts';
import type { GameState, SampledGame } from './game.ts';
import { Random } from './game.ts';

export const LEGACY_BETTING_RULES='permissive-increment-v1' as const;
export const CURRENT_BETTING_RULES='contestable-increment-v2' as const;
export type BettingRules=typeof LEGACY_BETTING_RULES|typeof CURRENT_BETTING_RULES;
export interface HoldemConfig {
  stacks: readonly number[];
  button: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  betSizes: readonly number[];
  /** Action abstraction only, not a poker-rule cap. null leaves the configured sizing tree uncapped. */
  maxAggressions: number | null;
  /** Missing on historical configurations: retain their original action tree. */
  bettingRules?:BettingRules;
}
export function effectiveBettingRules(config:Pick<HoldemConfig,'bettingRules'>):BettingRules {
  const rules=config.bettingRules===undefined?LEGACY_BETTING_RULES:config.bettingRules;
  if(rules!==LEGACY_BETTING_RULES&&rules!==CURRENT_BETTING_RULES)throw new Error('Invalid betting rules.');return rules;
}
export const defaultConfig: HoldemConfig = { stacks: [40, 40], button: 0, smallBlind: 1, bigBlind: 2, ante: 0, betSizes: [.5, 1], maxAggressions: 2,bettingRules:CURRENT_BETTING_RULES };
export function validateConfig(config: HoldemConfig): HoldemConfig {
  effectiveBettingRules(config);
  if (config.stacks.length < 2 || config.stacks.length > 9 || config.stacks.some(s => !Number.isSafeInteger(s) || s <= 0)
    || !Number.isSafeInteger(config.stacks.reduce((a, b) => a + b, 0))) throw new Error('Provide two through nine positive integer stacks with a safe total.');
  if (!Number.isInteger(config.button) || config.button < 0 || config.button >= config.stacks.length) throw new Error('Invalid button index.');
  if (![config.smallBlind, config.bigBlind, config.ante].every(Number.isSafeInteger) || config.smallBlind <= 0 || config.bigBlind < config.smallBlind || config.ante < 0) throw new Error('Invalid blinds or ante.');
  if (!config.betSizes.length || config.betSizes.some(v => !Number.isFinite(v) || v <= 0 || v > 100)) throw new Error('Provide positive pot-fraction bet sizes, at most 100 pots.');
  if (config.maxAggressions !== null && (!Number.isInteger(config.maxAggressions) || config.maxAggressions < 0 || config.maxAggressions > 20)) throw new Error('Invalid action-abstraction aggression cap.');
  return Object.freeze({ ...config, stacks: Object.freeze([...config.stacks]), betSizes: Object.freeze([...new Set(config.betSizes)].sort((a, b) => a - b)) });
}

export class Deal {
  readonly holes: readonly (readonly number[])[];
  readonly board: readonly number[];
  private observations = new Map<string, string>();
  private ranks = new Map<number, number>();
  constructor(holes: readonly (readonly number[])[], board: readonly number[], readonly suitIsomorphism = true) {
    if (holes.some(h => h.length !== 2) || board.length !== 5) throw new Error('A deal requires two private cards per player and a five-card runout.');
    validateCards([...holes.flat(), ...board]);
    this.holes = Object.freeze(holes.map(h => Object.freeze([...h]))); this.board = Object.freeze([...board]);
  }
  observation(player: number, street: number): string {
    const key = `${player}:${street}`;
    let value = this.observations.get(key);
    if (!value) {
      value = this.suitIsomorphism ? canonicalObservation(this.holes[player], this.visibleBoard(street))
        : [...this.holes[player]].sort((a, b) => a - b).concat([...this.visibleBoard(street).slice(0, 3)].sort((a, b) => a - b), [...this.visibleBoard(street).slice(3)]).map(c => c.toString(36).padStart(2, '0')).join('');
      this.observations.set(key, value);
    }
    return value;
  }
  visibleBoard(street: number): readonly number[] { return this.board.slice(0, [0, 3, 4, 5][street]); }
  rank(player: number): number {
    let value = this.ranks.get(player);
    if (value === undefined) { value = rankHand([...this.holes[player], ...this.board]); this.ranks.set(player, value); }
    return value;
  }
}

export interface BettingState {
  street: number;
  actor: number;
  remaining: number[];
  committed: number[];
  roundBets: number[];
  folded: boolean[];
  pending: boolean[];
  lastActedAt: (number | null)[];
  currentBet: number;
  lastFullRaise: number;
  aggressions: number;
  history: string[];
}
export interface SettledPot { amount: number; contributors: number[]; eligible: number[]; winners: number[]; refund: boolean }
export interface Settlement { stacks: number[]; awards: number[]; pots: SettledPot[]; knockouts: { victim: number; winners: number[] }[] }

export class HoldemState implements GameState {
  readonly player: number;
  private settlementCache?: Settlement;
  private children = new Map<string, HoldemState>();
  private keyCache?: string;
  private actionsCache?: readonly string[];
  constructor(readonly config: HoldemConfig, readonly deal: Deal, readonly data: BettingState, readonly initialPot = 0) {
    this.player = data.actor;
    for (const array of [data.remaining, data.committed, data.roundBets, data.folded, data.pending, data.lastActedAt, data.history]) Object.freeze(array);
    Object.freeze(data);
  }
  private alive(): number[] { return this.data.folded.flatMap((folded, i) => folded ? [] : [i]); }
  private active(): number[] { return this.alive().filter(i => this.data.remaining[i] > 0); }
  get pot(): number { return this.initialPot + this.data.committed.reduce((a, b) => a + b, 0); }
  get callCost(): number { return this.player < 0 ? 0 : Math.min(this.data.remaining[this.player], Math.max(0, this.data.currentBet - this.data.roundBets[this.player])); }
  get minimumRaiseTo(): number { return Math.max(this.config.bigBlind, this.data.currentBet + this.data.lastFullRaise); }
  get canRaise(): boolean {
    if (this.player < 0 || this.active().length < 2) return false;
    // No distinct aggressive action if every opponent's whole round capacity
    // stops at the current wager. One additional contestable chip suffices;
    // the actor's legal raise amount is NOT capped to an opponent's stack.
    if(effectiveBettingRules(this.config)===CURRENT_BETTING_RULES&&!this.data.remaining.some((left,p)=>p!==this.player&&!this.data.folded[p]&&left+this.data.roundBets[p]>this.data.currentBet))return false;
    const at = this.data.lastActedAt[this.player];
    return (at === null || this.data.currentBet - at >= this.data.lastFullRaise)
      && this.data.remaining[this.player] + this.data.roundBets[this.player] > this.data.currentBet;
  }
  actions(): readonly string[] {
    if (this.actionsCache) return this.actionsCache;
    if (this.player < 0) return [];
    const actions = this.callCost > 0 ? ['fold', 'call'] : ['check'];
    if (!this.canRaise || (this.config.maxAggressions !== null && this.data.aggressions >= this.config.maxAggressions)) return this.actionsCache = Object.freeze(actions);
    const maximum = this.data.remaining[this.player] + this.data.roundBets[this.player];
    const amounts = new Set<number>([Math.min(this.minimumRaiseTo, maximum), maximum]);
    for (const fraction of this.config.betSizes) amounts.add(Math.min(maximum, Math.max(this.minimumRaiseTo, this.data.currentBet + Math.round((this.pot + this.callCost) * fraction))));
    return this.actionsCache = Object.freeze([...actions, ...[...amounts].sort((a, b) => a - b).filter(n => n > this.data.currentBet).map(n => `r:${n}`)]);
  }
  /** Accepts any legal integer raise, independently of the solver's configured action abstraction. */
  child(action: string): HoldemState {
    const cached = this.children.get(action);
    if (cached) return cached;
    if (this.player < 0) throw new Error('Cannot act on a terminal hand.');
    const p = this.player, d = this.data;
    const next: BettingState = { ...d, remaining: [...d.remaining], committed: [...d.committed], roundBets: [...d.roundBets], folded: [...d.folded], pending: [...d.pending], lastActedAt: [...d.lastActedAt], history: [...d.history, `${p}:${action}`] };
    next.pending[p] = false;
    let paid = 0;
    if (action === 'fold') { if (this.callCost === 0) throw new Error('Open folding is excluded from this game model.'); next.folded[p] = true; }
    else if (action === 'check') { if (this.callCost > 0) throw new Error('Cannot check while facing a wager.'); }
    else if (action === 'call') { if (this.callCost === 0) throw new Error('Use check when no wager is outstanding.'); paid = this.callCost; }
    else if (/^r:\d+$/.test(action)) {
      const target = Number(action.slice(2)), maximum = d.remaining[p] + d.roundBets[p];
      if (!this.canRaise || !Number.isSafeInteger(target) || target <= d.currentBet || target > maximum || (target < this.minimumRaiseTo && target !== maximum)) throw new Error(`Illegal raise-to amount: ${action}`);
      const increment = target - d.currentBet;
      paid = target - d.roundBets[p];
      next.currentBet = target; next.aggressions++;
      if (increment >= d.lastFullRaise) next.lastFullRaise = increment;
      next.pending = next.pending.map((_, i) => i !== p && !next.folded[i] && next.remaining[i] > 0);
    } else throw new Error(`Unknown action: ${action}`);
    next.remaining[p] -= paid; next.committed[p] += paid; next.roundBets[p] += paid;
    next.lastActedAt[p] = next.currentBet;
    const result = new HoldemState(this.config, this.deal, next, this.initialPot).advance(p);
    // Reuse finite river trees across exact CFR iterations. Full-street sampled worlds remain transient.
    if (this.initialPot > 0) this.children.set(action, result);
    return result;
  }
  private advance(after: number): HoldemState {
    const d = this.data, alive = this.alive(), active = this.active();
    if (alive.length <= 1 || active.length === 0) return new HoldemState(this.config, this.deal, { ...d, actor: -1 }, this.initialPot);
    let currentBet = d.currentBet;
    const pending = d.pending.map((v, i) => v && !d.folded[i] && d.remaining[i] > 0);
    if (active.length === 1) {
      const p = active[0], otherBet = Math.max(...alive.filter(i => i !== p).map(i => d.roundBets[i]));
      currentBet = otherBet;
      pending[p] = d.roundBets[p] < otherBet;
      if (!pending[p]) return new HoldemState(this.config, this.deal, { ...d, actor: -1 }, this.initialPot);
    }
    if (!pending.some(Boolean)) {
      if (d.street === 3) return new HoldemState(this.config, this.deal, { ...d, actor: -1 }, this.initialPot);
      const next: BettingState = { ...d, street: d.street + 1, roundBets: d.roundBets.map(() => 0), pending: d.pending.map((_, i) => !d.folded[i] && d.remaining[i] > 0), lastActedAt: d.lastActedAt.map(() => null), currentBet: 0, lastFullRaise: this.config.bigBlind, aggressions: 0, history: [...d.history, '/'] };
      return new HoldemState(this.config, this.deal, next, this.initialPot).advance(this.config.button);
    }
    for (let offset = 1; offset <= d.remaining.length; offset++) {
      const actor = (after + offset) % d.remaining.length;
      if (pending[actor]) return new HoldemState(this.config, this.deal, { ...d, pending, actor, currentBet }, this.initialPot);
    }
    throw new Error('No actor found for a pending betting round.');
  }
  informationKey(): string {
    if (this.player < 0) throw new Error('Terminal states have no decision information set.');
    return this.keyCache ??= `nlh:${this.player}:${this.deal.observation(this.player, this.data.street)}:${this.data.history.join(';')}`;
  }
  observation(player: number) {
    if (!Number.isInteger(player) || player < 0 || player >= this.config.stacks.length) throw new Error('Invalid observing player.');
    return { holeCards: [...this.deal.holes[player]], board: [...this.deal.visibleBoard(this.data.street)], actor: this.player, street: this.data.street,
      remaining: [...this.data.remaining], committed: [...this.data.committed], roundBets: [...this.data.roundBets], folded: [...this.data.folded], history: [...this.data.history] };
  }
  settle(): Settlement {
    if (this.player >= 0) throw new Error('Settlement requires a terminal hand.');
    if (this.settlementCache) return this.settlementCache;
    const alive = this.alive(), awards = this.config.stacks.map(() => 0), pots: SettledPot[] = [];
    const order = (players: number[]) => [...players].sort((a, b) => ((a - this.config.button - 1 + this.config.stacks.length) % this.config.stacks.length) - ((b - this.config.button - 1 + this.config.stacks.length) % this.config.stacks.length));
    const award = (amount: number, contributors: number[], eligible: number[], refund = false) => {
      if (!amount) return;
      if (!eligible.length) throw new Error('A pot has no eligible winner.');
      const high = eligible.length > 1 ? Math.max(...eligible.map(i => this.deal.rank(i))) : 0;
      const winners = order(eligible.filter(i => eligible.length === 1 || this.deal.rank(i) === high));
      winners.forEach((p, i) => { awards[p] += Math.floor(amount / winners.length) + (i < amount % winners.length ? 1 : 0); });
      pots.push({ amount, contributors, eligible, winners, refund });
    };
    if (alive.length === 1) {
      const winner = alive[0], others = this.data.committed.filter((_, i) => i !== winner);
      const refund = Math.max(0, this.data.committed[winner] - Math.max(0, ...others));
      award(this.pot - refund, this.data.committed.flatMap((v, i) => v ? [i] : []), alive);
      award(refund, [winner], [winner], true);
    }
    else {
      let previous = 0, dead = this.initialPot;
      let contested: { amount: number; contributors: number[]; eligible: number[] } | undefined;
      const flush = () => { if (contested) { award(contested.amount, contested.contributors, contested.eligible); contested = undefined; } };
      const levels = [...new Set(this.data.committed.filter(v => v > 0))].sort((a, b) => a - b);
      for (const level of levels) {
        const contributors = this.data.committed.flatMap((v, i) => v >= level ? [i] : []);
        const amount = (level - previous) * contributors.length;
        const eligible = contributors.filter(i => !this.data.folded[i]);
        if (contributors.length === 1) { flush(); award(amount, contributors, contributors, true); }
        else {
          // Folded contribution boundaries do not create a new side pot.
          // Combine equal ENTITLEMENT before integer splitting; comparing
          // winners instead would incorrectly merge genuine all-in pots.
          if (contested && contested.eligible.length === eligible.length && contested.eligible.every((p, i) => p === eligible[i])) {
            contested.amount += amount + dead;
            contested.contributors = [...new Set([...contested.contributors, ...contributors])];
          } else { flush(); contested = { amount: amount + dead, contributors, eligible }; }
          dead = 0;
        }
        previous = level;
      }
      flush();
      if (dead > 0) award(dead, [], alive);
    }
    const stacks = this.data.remaining.map((v, i) => v + awards[i]);
    if (stacks.reduce((a, b) => a + b, 0) !== this.config.stacks.reduce((a, b) => a + b, this.initialPot)) throw new Error('Settlement failed chip conservation.');
    const knockouts = stacks.flatMap((stack, victim) => stack === 0 ? [{ victim, winners: pots.filter(p => !p.refund && p.eligible.includes(victim)).at(-1)?.winners.filter(i => i !== victim) ?? [] }] : []);
    return this.settlementCache = { stacks, awards, pots, knockouts };
  }
  returns(): readonly number[] { return this.settle().stacks.map((v, i) => v - this.config.stacks[i] - this.initialPot / this.config.stacks.length); }

  static initial(configInput: HoldemConfig, deal: Deal): HoldemState {
    const config = validateConfig(configInput), n = config.stacks.length;
    if (deal.holes.length !== n) throw new Error('Deal/player-count mismatch.');
    const d: BettingState = { actor: -1, street: 0, remaining: [...config.stacks], committed: config.stacks.map(() => 0), roundBets: config.stacks.map(() => 0), folded: config.stacks.map(() => false), pending: config.stacks.map(() => true), lastActedAt: config.stacks.map(() => null), currentBet: config.bigBlind, lastFullRaise: config.bigBlind, aggressions: 0, history: [] };
    const post = (p: number, amount: number, live: boolean) => { const paid = Math.min(d.remaining[p], amount); d.remaining[p] -= paid; d.committed[p] += paid; if (live) d.roundBets[p] += paid; };
    config.stacks.forEach((_, p) => post(p, config.ante, false));
    const sb = n === 2 ? config.button : (config.button + 1) % n, bb = (sb + 1) % n;
    post(sb, config.smallBlind, true); post(bb, config.bigBlind, true);
    return new HoldemState(config, deal, d).advance(bb);
  }

  /** Replay's actual forced posts, including non-uniform/BB antes. No inferred ante profile. */
  static posted(configInput: HoldemConfig, deal: Deal, posts: readonly { player: number; amount: number; live: boolean }[], bigBlindPlayer?:number): HoldemState {
    const config = validateConfig(configInput), n = config.stacks.length;
    if (deal.holes.length !== n) throw new Error('Deal/player-count mismatch.');
    if(bigBlindPlayer!==undefined&&(!Number.isInteger(bigBlindPlayer)||bigBlindPlayer<0||bigBlindPlayer>=n))throw new Error('Invalid big-blind player.');
    const d: BettingState = { actor: -1, street: 0, remaining: [...config.stacks], committed: config.stacks.map(() => 0), roundBets: config.stacks.map(() => 0), folded: config.stacks.map(() => false), pending: config.stacks.map(() => true), lastActedAt: config.stacks.map(() => null), currentBet: config.bigBlind, lastFullRaise: config.bigBlind, aggressions: 0, history: [] };
    for (const post of posts) {
      if (!Number.isInteger(post.player) || post.player < 0 || post.player >= n || !Number.isSafeInteger(post.amount) || post.amount < 0 || post.amount > d.remaining[post.player]) throw new Error('Invalid recorded forced post.');
      d.remaining[post.player] -= post.amount; d.committed[post.player] += post.amount;
      if (post.live) d.roundBets[post.player] += post.amount;
    }
    const sb = n === 2 ? config.button : (config.button + 1) % n, bb = (sb + 1) % n;
    return new HoldemState(config, deal, d).advance(bigBlindPlayer??bb);
  }
  static river(configInput: HoldemConfig, deal: Deal, pot: number): HoldemState {
    const config = validateConfig(configInput), n = config.stacks.length;
    if (!Number.isSafeInteger(pot) || pot <= 0 || !Number.isSafeInteger(config.stacks.reduce((a, b) => a + b, pot))) throw new Error('River pot must be a positive safe integer.');
    if (deal.holes.length !== n) throw new Error('Deal/player-count mismatch.');
    const d: BettingState = { actor: -1, street: 3, remaining: [...config.stacks], committed: config.stacks.map(() => 0), roundBets: config.stacks.map(() => 0), folded: config.stacks.map(() => false), pending: config.stacks.map(() => true), lastActedAt: config.stacks.map(() => null), currentBet: 0, lastFullRaise: config.bigBlind, aggressions: 0, history: [] };
    // User-supplied weighted ranges need not be suit-symmetric. Preserve exact suits in river information sets.
    return new HoldemState(config, new Deal(deal.holes, deal.board, false), d, pot).advance(config.button);
  }
}

export function holdemGame(configInput: HoldemConfig): SampledGame {
  const config = validateConfig(configInput), n = config.stacks.length;
  return { players: n, sample(rng: Random) {
    const cards = rng.deal(2 * n + 5), holes = Array.from({ length: n }, (_, p) => cards.slice(p * 2, p * 2 + 2));
    return HoldemState.initial(config, new Deal(holes, cards.slice(2 * n)));
  } };
}

// The turn machine: energy, hands, playing a card against a target, the beasts resolving the
// intents they showed, statuses (Mark, Kindle, Chill, Strength), damage events, and the fight's
// win and lose endings. The fight object is the only mutable combat state; render modules read
// it and drain its events each frame. No drawing here.

import { createBeast, nextIntentOf } from './beasts.js';
import { createPiles, discardAt, discardHand, drawCards, exhaustAt, pileSizes, shuffle } from './deck.js';
import { RELIC_HOOKS } from './relics.js';

export const PHASE = { player: 'player', beasts: 'beasts', win: 'win', lose: 'lose' };

/** A shuffle RNG of its own state, deterministic from a run seed; the deck's draws depend on it. */
function shuffleRng(parentRng) {
  let state = (Math.imul(parentRng.stateOf(), 0x85ebca6b) ^ 0xc2b2ae35) >>> 0;
  const int = (n) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return n > 0 ? Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n) : 0;
  };
  return { int };
}

/** Build a fight: the run's keeper values, the beast definitions the room chose, the run RNG. */
export function createFight(run, beastDefs, rng) {
  const shuf = shuffleRng(rng);
  const pileSource = (run.deck.cards || []).slice();
  const drawn = createPiles(pileSource, shuf);
  return {
    keeper: {
      hp: run.hp,
      maxHp: run.maxHp,
      energy: 0,
      block: 0,
      handSize: combatHandSize(run),
      strength: 0,
      kindle: 0,
      count: 0,
    },
    beasts: (beastDefs || []).map((def) => createBeast(def.id, rng)),
    piles: drawn,
    turn: 0,
    cardsPlayedThisTurn: 0,
    playedThisTurn: [],
    phase: PHASE.player,
    over: false,
    runRelics: run.relics ? run.relics.slice() : [],
    events: [],
    _shuf: shuf,
    _rng: rng,
  };
}

/** The hand size a run's fights draw to, Inkwell raising it to 6. */
export function combatHandSize(run) {
  return 5 + (run.relics.includes('inkwell') ? 1 : 0);
}

/** Start the fight: relic fight-start hooks, then the player's turn. */
export function startFight(fight, run) {
  for (const relicId of fight.runRelics) {
    const hook = RELIC_HOOKS[relicId];
    if (hook && hook.onFightStart) hook.onFightStart(fight);
  }
  beginPlayerTurn(fight, run);
}

/** Begin the player's turn: block refill, energy 3, draw, Kindle burn, Mark decay, relic hooks. */
function beginPlayerTurn(fight, run) {
  fight.turn += 1;
  fight.phase = PHASE.player;
  fight.keeper.block = 0;
  fight.keeper.energy = 3;
  fight.cardsPlayedThisTurn = 0;
  fight.playedThisTurn = [];
  // Kindle N on the Keeper loses N HP at the start of each of the next N turns, then drops.
  if (fight.keeper.kindle > 0) {
    const burn = fight.keeper.kindle;
    hurtKeeper(fight, burn, 'kindle');
    fight.keeper.kindle = Math.max(0, burn - 1);
    announce(fight, `Kindle burns you for ${burn}.`);
    if (fight.over) return;
  }
  drawCards(fight.piles, fight.keeper.handSize, fight._shuf);
  // Mark N drops by 1 at the end of the player's turn (i.e. once they act, before the beasts do).
  for (const beast of fight.beasts) beast.mark = Math.max(0, beast.mark - 1);
  for (const relicId of fight.runRelics) {
    const hook = RELIC_HOOKS[relicId];
    if (hook && hook.onTurnStart) hook.onTurnStart(fight);
  }
  announce(fight, `Your turn. Energy ${fight.keeper.energy}.`);
}

/** Whether hand card `index` may be played now. */
export function canPlay(fight, index) {
  if (fight.phase !== PHASE.player || fight.over) return false;
  const card = fight.piles.hand[index];
  return card !== undefined && effectiveCost(fight, card) <= fight.keeper.energy;
}

/** The energy a card costs: Field Lens takes 1 off the first card played each turn, never below 0. */
export function effectiveCost(fight, card) {
  let cost = card.cost;
  if (fight.runRelics.includes('field-lens') && fight.cardsPlayedThisTurn === 0 && cost > 0) cost -= 1;
  return Math.max(0, cost);
}

/**
 * Play hand card `index`, aiming at a target beast when given. The card's cost is paid, its
 * program resolves against the target, it leaves the hand (to the discard, or the exhaust when
 * it added one), and the turn ends if energy hits 0 or the fight ends. Returns whether the
 * card was played.
 */
export function playCard(fight, run, index, targetIndex) {
  if (!canPlay(fight, index)) return false;
  const card = fight.piles.hand[index];
  const cost = effectiveCost(fight, card);
  fight.keeper.energy -= cost;
  fight.cardsPlayedThisTurn += 1;
  fight.playedThisTurn.push(card.id);
  fight.keeper.count += 1;
  const target = targetBeast(fight, targetIndex);
  resolveProgram(fight, run, card, target);
  if (card.exhaust) exhaustAt(fight.piles, index);
  else discardAt(fight.piles, index);
  if (fight.over) return true;
  if (fight.keeper.energy <= 0) endPlayerTurn(fight, run);
  return true;
}

/** The beast a play aims at: the given index if alive, else the first beast still alive. */
function targetBeast(fight, targetIndex) {
  if (targetIndex !== undefined && targetIndex !== null) {
    const beast = fight.beasts[targetIndex];
    if (beast && !beast.dead) return beast;
  }
  return fight.beasts.find((b) => !b.dead) ?? null;
}

function hasRelic(fight, id) {
  return fight.runRelics.includes(id);
}

/** Resolve a card's program op by op against the target. */
function resolveProgram(fight, run, card, target) {
  if (!card || !card.resolve) return;
  for (const op of card.resolve) {
    if (fight.over) return;
    const [kind, a, b] = op;
    switch (kind) {
      case 'dmg': {
        let amount = a;
        if (card.type === 'Blade' && hasRelic(fight, 'antler-charm')) amount += 1;
        if (target) amount += target.mark;
        hit(fight, target, amount, 'card');
        break;
      }
      case 'dmgMarked': {
        hit(fight, target, a + (target && target.mark > 0 ? b : 0), 'card');
        break;
      }
      case 'block': {
        gainBlock(fight, a);
        break;
      }
      case 'blockPerBeast': {
        const alive = fight.beasts.filter((beast) => !beast.dead).length;
        gainBlock(fight, a + b * Math.max(0, alive - 1));
        break;
      }
      case 'draw': {
        drawCards(fight.piles, a, fight._shuf);
        break;
      }
      case 'mark': {
        if (target) target.mark += a;
        break;
      }
      case 'chill': {
        if (target) target.chill += a;
        break;
      }
      case 'kindle': {
        if (target) target.kindle += a;
        break;
      }
      case 'kindleAll': {
        for (const beast of fight.beasts) if (!beast.dead) beast.kindle += a;
        break;
      }
      case 'loseHp': {
        hurtKeeper(fight, a, 'self');
        break;
      }
      case 'gainEnergy': {
        fight.keeper.energy += a;
        break;
      }
      case 'heal': {
        const gain = Math.min(fight.keeper.maxHp - fight.keeper.hp, a);
        fight.keeper.hp += gain;
        if (gain > 0) announce(fight, `Heal ${gain}.`);
        break;
      }
      case 'strengthSelf': {
        fight.keeper.strength += a;
        break;
      }
      case 'volley': {
        const amount = Math.max(3, fight.playedThisTurn.length * 3);
        if (target) hit(fight, target, amount, 'card');
        break;
      }
      case 'exhaust': {
        card.exhaust = true;
        break;
      }
      default:
        break;
    }
  }
}

/** Gain block on the keeper (a Ward's reward). */
function gainBlock(fight, amount) {
  fight.keeper.block += amount;
  if (amount > 0) announce(fight, `Gain ${amount} block.`);
}

/** Hit a being (beast or keeper): block absorbs first, the rest takes from HP. */
function hit(fight, being, amount, source) {
  if (!being || amount <= 0) return;
  const absorbed = Math.min(being.block, amount);
  being.block -= absorbed;
  const dealt = amount - absorbed;
  being.hp -= dealt;
  pushEvent(fight, { kind: 'hit', target: being, amount: dealt, blocked: absorbed });
  if (dealt > 0) announce(fight, `${being === fight.keeper ? 'You' : being.name} takes ${dealt} damage.`);
  if (being === fight.keeper) {
    if (being.hp <= 0) { being.hp = 0; loseRun(fight); }
  } else if (being.hp <= 0) {
    being.hp = 0;
    being.dead = true;
    pushEvent(fight, { kind: 'death', target: being });
    if (fight.beasts.every((b) => b.dead)) winFight(fight);
  }
}

/** Damage the Keeper directly (Kindle burn, Blood Ink), checking the run's end. */
function hurtKeeper(fight, amount, source) {
  fight.keeper.hp -= amount;
  pushEvent(fight, { kind: 'hit', target: fight.keeper, amount, blocked: 0 });
  if (fight.keeper.hp <= 0) { fight.keeper.hp = 0; loseRun(fight); }
}

function loseRun(fight) {
  fight.over = true;
  fight.phase = PHASE.lose;
  pushEvent(fight, { kind: 'over', result: 'lose' });
}

function winFight(fight) {
  fight.over = true;
  fight.phase = PHASE.win;
  pushEvent(fight, { kind: 'over', result: 'win' });
}

/** End the player's turn: discard the hand, then the beasts act left to right. */
export function endPlayerTurn(fight, run) {
  if (fight.phase !== PHASE.player || fight.over) return;
  discardHand(fight.piles);
  fight.phase = PHASE.beasts;
  if (fight.over) return;
  for (const beast of fight.beasts) {
    if (fight.over) return;
    if (!beast.dead) resolveBeastTurn(fight, run, beast);
  }
  if (fight.over) return;
  // All beasts acted: roll their next intents, then the player's turn begins.
  for (const beast of fight.beasts) {
    if (!beast.dead) {
      beast.intent = nextIntentOf(beast.def, beast.intent, fight._rng, beast.def.tier === 'boss');
      beast.charging = null;
    }
  }
  beginPlayerTurn(fight, run);
}

/** One beast resolves the intent it showed during the player's turn. */
function resolveBeastTurn(fight, run, beast) {
  // Kindle N on the beast: at the start of its turn it loses N, then N-1.
  if (beast.kindle > 0) {
    const burn = beast.kindle;
    beast.kindle = Math.max(0, burn - 1);
    hit(fight, beast, burn, 'kindle');
    if (beast.dead) return;
  }
  const intent = beast.intent;
  beast.turn += 1;
  switch (intent.kind) {
    case 'attack': {
      strike(fight, beast, intent.n);
      break;
    }
    case 'attackX2': {
      strike(fight, beast, intent.n);
      if (!fight.over) strike(fight, beast, intent.n);
      break;
    }
    case 'defend': {
      beast.block += intent.n;
      pushEvent(fight, { kind: 'block', target: beast, amount: intent.n });
      break;
    }
    case 'buff': {
      beast.strength += intent.n;
      pushEvent(fight, { kind: 'buff', target: beast, amount: intent.n });
      announce(fight, `${beast.name} gains ${intent.n} Strength.`);
      break;
    }
    case 'charge': {
      beast.charging = [intent.n];
      pushEvent(fight, { kind: 'charge', target: beast, n: intent.n });
      announce(fight, `${beast.name} charges ${intent.n}.`);
      break;
    }
    case 'kindle': {
      beast.kindle += intent.n;
      pushEvent(fight, { kind: 'kindle', target: beast, n: intent.n });
      announce(fight, `${beast.name} sets you alight: Kindle ${intent.n}.`);
      break;
    }
    case 'heal': {
      const gain = Math.min(beast.maxHp - beast.hp, intent.n);
      beast.hp += gain;
      pushEvent(fight, { kind: 'heal', target: beast, amount: gain });
      break;
    }
    default:
      break;
  }
}

/** The beast strikes the Keeper: chill lowers the hit (never below 1), strength raises it. */
function strike(fight, beast, amount) {
  const atk = Math.max(1, amount + (beast.strength || 0) - (beast.chill || 0));
  hit(fight, fight.keeper, atk, 'beast');
  pushEvent(fight, { kind: 'strike', target: fight.keeper, amount: atk });
}

function announce(fight, text) {
  fight.ribbon = text;
}

function pushEvent(fight, event) {
  fight.events.push(event);
}

/** The events since the last drain, and the announced ribbon line. */
export function drainEvents(fight) {
  const events = fight.events;
  fight.events = [];
  return { events, ribbon: fight.ribbon };
}

/** The draw / discard / exhaust counts, for the HUD. */
export function pileCounts(fight) {
  return pileSizes(fight.piles);
}

/** The beasts alive, in order. */
export function alive(fight) {
  return fight.beasts.filter((b) => !b.dead);
}
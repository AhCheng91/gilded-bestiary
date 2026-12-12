// The turn machine: energy, hands, playing a card against a target, the beasts resolving the
// intents they showed, statuses (Mark, Kindle, Chill, Strength), damage events, and the fight's
// win and lose endings. The fight object is the only mutable combat state; render modules read
// it and drain its events each frame. No drawing here.
//
// Status tick order each cycle (DESIGN §3): the player's turn begins with Kindle burning the
// Keeper and Mark unspent; the player acts (Mark adds to attacks against its target and only
// then, at the end of the player's turn, does Mark decay by 1); the beasts then act, each
// burning its own Kindle at the start of its turn before it resolves the intent it showed.

import { createBeast, nextIntentOf } from './beasts.js';
import { createPiles, discardAt, discardHand, drawCards, exhaustAt, pileSizes, shuffle } from './deck.js';
import { RELIC_HOOKS } from './relics.js';
import { COMBAT } from './config.js';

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

/** Begin the player's turn: Kindle burns, block refill, energy 3, draw, relic hooks. */
function beginPlayerTurn(fight, run) {
  fight.turn += 1;
  fight.phase = PHASE.player;
  // A fight that outruns its pages is lost — nothing can stall forever.
  if (fight.turn > COMBAT.maxTurns) {
    fight.over = true;
    fight.phase = PHASE.lose;
    pushEvent(fight, { kind: 'over', result: 'lose', timedOut: true });
    announce(fight, `The pages wear thin — the fight burns past ${COMBAT.maxTurns} turns.`);
    return;
  }
  // Kindle N on the Keeper loses N HP at the start of each of the next N turns, then drops.
  if (fight.keeper.kindle > 0) {
    const burn = fight.keeper.kindle;
    hurtKeeper(fight, burn, 'kindle');
    fight.keeper.kindle = Math.max(0, burn - 1);
    announce(fight, `Kindle burns you for ${burn}.`);
    if (fight.over) return;
  }
  fight.keeper.block = 0;
  fight.keeper.energy = 3;
  fight.cardsPlayedThisTurn = 0;
  fight.playedThisTurn = [];
  drawCards(fight.piles, fight.keeper.handSize, fight._shuf);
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
  if (run) run.log.cardsPlayed = (run.log.cardsPlayed || 0) + 1;
  const target = targetBeast(fight, targetIndex);
  resolveProgram(fight, run, card, target);
  if (card.exhaust) exhaustAt(fight.piles, index);
  else discardAt(fight.piles, index);
  if (fight.over) return true;
  // Out of energy, a card snapped it shut: the beasts' turn starts (its snapshot is queued).
  if (fight.keeper.energy <= 0) {
    fight._queued = fight._queued || [];
    const fresh = endPlayerTurn(fight, run);
    if (fresh.length) fight._queued = fight._queued.concat(fresh);
  }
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
        let amount = a + (fight.keeper.strength || 0);
        if (card.type === 'Blade' && hasRelic(fight, 'antler-charm')) amount += 1;
        if (target) amount += target.mark;
        hit(fight, target, amount, 'card');
        break;
      }
      case 'dmgMarked': {
        // Perforate: its own number, plus a bonus only when the target is marked — the plan.
        const amount = a + (target && target.mark > 0 ? b : 0) + (fight.keeper.strength || 0) + (target ? target.mark : 0);
        hit(fight, target, amount, 'card');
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
        if (target) {
          target.mark += a;
          pushEvent(fight, { kind: 'mark', target, amount: a });
          // The Chained Wyrm eats every mark: it grows stronger when you feed it a Hunter's Mark.
          if (target.def.eatsMark) {
            target.strength += a;
            pushEvent(fight, { kind: 'buff', target, amount: a, fromMark: true });
          }
        }
        break;
      }
      case 'chill': {
        if (target) { target.chill += a; pushEvent(fight, { kind: 'chill', target, amount: a }); }
        break;
      }
      case 'kindle': {
        if (target) { target.kindle += a; pushEvent(fight, { kind: 'kindle', target, amount: a }); }
        break;
      }
      case 'kindleAll': {
        for (const beast of fight.beasts) if (!beast.dead) beast.kindle += a;
        if (a > 0) pushEvent(fight, { kind: 'kindleAll', amount: a });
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
        if (gain > 0) { announce(fight, `Heal ${gain}.`); pushEvent(fight, { kind: 'heal', target: fight.keeper, amount: gain }); }
        break;
      }
      case 'strengthSelf': {
        fight.keeper.strength += a;
        pushEvent(fight, { kind: 'buff', target: fight.keeper, amount: a, keeperStrength: true });
        break;
      }
      case 'volley': {
        const amount = Math.max(3, fight.playedThisTurn.length * 3) + (fight.keeper.strength || 0) + (target ? target.mark : 0);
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
  if (amount > 0) { announce(fight, `Gain ${amount} block.`); pushEvent(fight, { kind: 'block', target: fight.keeper, amount }); }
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
  } else {
    triggerPhase(fight, being);
    if (being.hp <= 0) {
      being.hp = 0;
      being.dead = true;
      pushEvent(fight, { kind: 'death', target: being });
      if (fight.beasts.every((b) => b.dead)) winFight(fight);
    }
  }
}

/**
 * A great beast's second phase: the first time it drops to or below half HP it acts once right
 * then — the Gilded Wyrm gains Strength 2 and calls a Mothling Swarm — before taking its turn.
 */
function triggerPhase(fight, being) {
  if (being.dead || being.phaseTriggered || !being.def.phaseAt) return;
  if (being.hp > Math.ceil(being.maxHp / 2)) return;
  being.phaseTriggered = true;
  pushEvent(fight, { kind: 'phase', target: being });
  if (being.def.id === 'the-gilded-wyrm') {
    being.strength += 2;
    announce(fight, `${being.name} wakes — Strength 2, and the Mothlings come.`);
    const swarmDef = beastById('mothling-swarm');
    if (swarmDef && fight.beasts.filter((b) => !b.dead).length < 3) {
      const swarm = createBeast('mothling-swarm', fight._rng);
      swarm.intent = { kind: 'attackX2', n: 3 };
      fight.beasts.push(swarm);
      pushEvent(fight, { kind: 'swarm', target: swarm });
    }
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

/**
 * End the player's turn: Mark decays, the hand is discarded, the phase becomes beasts, and the
 * order of beasts to act is returned as a snapshot (so a swarm called mid-round is picked up
 * after the round's own beasts have gone). The live loop resolves one beast a beat; callers
 * that want it all (the simulations) call `advanceTurn` instead.
 */
export function endPlayerTurn(fight, run) {
  if (fight.phase !== PHASE.player || fight.over) return [];
  // Mark N drops by 1 at the end of the player's turn — after the player's attacks, before the beasts.
  for (const beast of fight.beasts) {
    if (beast.mark > 0) {
      beast.mark = Math.max(0, beast.mark - 1);
      if (beast.mark > 0) pushEvent(fight, { kind: 'markDecay', target: beast, remaining: beast.mark });
    }
  }
  discardHand(fight.piles);
  fight.phase = PHASE.beasts;
  return fight.beasts.slice();
}

/** Resolve the beast at snapshot index `k`, when it is still alive. */
export function resolveQueued(fight, run, snapshot, k) {
  const beast = snapshot[k];
  if (!beast || beast.dead || fight.over) return;
  resolveBeastTurn(fight, run, beast);
}

/**
 * All beasts have acted: roll their next intents (a charge resolves into the attack it
 * announced), then the player's turn begins. Callers drive it after the last beast resolves.
 */
export function nextRound(fight, run) {
  if (fight.over) return;
  for (const beast of fight.beasts) {
    if (!beast.dead) {
      const prev = beast.intent;
      beast.intent = nextIntentOf(beast, fight._rng);
      // The intent after a charge is the telegraphed hit itself: keep it flagged as a charge
      // so the HUD paints its banner rust-red and the beast leans in.
      beast.charging = prev.kind === 'charge' ? prev.n : null;
    }
  }
  beginPlayerTurn(fight, run);
}

/** The whole beasts' turn at once, for the headless simulations. */
export function stepTurn(fight, run) {
  if (fight.over) return;
  let snapshot = fight._queued || [];
  fight._queued = [];
  if (snapshot.length === 0 && fight.phase === PHASE.player) {
    snapshot = endPlayerTurn(fight, run);
  }
  for (let k = 0; k < snapshot.length && !fight.over; k += 1) {
    resolveQueued(fight, run, snapshot, k);
  }
  if (fight.over) return;
  nextRound(fight, run);
}

/** The whole beasts' turn at once, for the headless simulations. */
export function advanceTurn(fight, run) {
  stepTurn(fight, run);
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
      if (beast.charging !== null) beast.charging = null;
      break;
    }
    case 'attackX2': {
      strike(fight, beast, intent.n);
      if (beast.charging !== null) beast.charging = null;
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
      beast.charging = intent.n;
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
  actualStrike(fight, beast, atk);
}

/** Apply one strike's damage and push the strike event the HUD leans on. */
function actualStrike(fight, beast, amount) {
  hit(fight, fight.keeper, amount, 'beast');
  pushEvent(fight, { kind: 'strike', target: fight.keeper, amount, beast });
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
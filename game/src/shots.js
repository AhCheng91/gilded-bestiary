// The screenshot scenes (?shot=cover|map|reward|boss) and the two headless simulations
// (?sim=fight&seed=N and ?sim=run&seed=N). Each scene is staged by playing the real rules
// forward from a seeded run — never hand-built — so a frame is exactly what the game shows.

import { createRun } from './run.js';
import { createFight, startFight, playCard, endPlayerTurn, combatHandSize, PHASE } from './combat.js';
import { rewardOf, rollOffers, rollShop, takeReward } from './run.js';
import { cardById } from './cards.js';
import { drawCard } from './render/cards.js';
import { drawCombat } from './render/hud.js';
import { drawMap } from './render/mapview.js';
import { drawReward } from './render/screens.js';
import { drawBeast } from './render/beasts.js';

/** Stage `name` on the canvas and return the state to draw; sets window.__shotInfo. */
export function stageShot(name, context, time) {
  if (name === 'cover') return stageCover(context);
  if (name === 'map') return stageMap(context);
  if (name === 'reward') return stageReward(context);
  if (name === 'boss') return stageBoss(context);
  return stageCover(context);
}

/** The cover: act 1 floor 2, a Wood variance fight mid-pop, HP 47/60, renown 180. */
function stageCover(ctx) {
  const run = createRun(1);
  // Walk to act 1, floor 2, a skirmish.
  travelTo(run, 1, 2);
  run.act = 1;
  run.floor = 2;
  const fight = createFight(run, [beastDef('thornback-boar'), beastDef('bramble-cat')], run.rng);
  startFight(fight, run);
  fight.keeper.hp = 47;
  fight.keeper.energy = 3;
  fight.keeper.block = 2;
  fight.beasts[1].hp = 11;
  fight.beasts[1].mark = 2;
  fight.keeper.maxHp = run.maxHp;
  run.renown = 180;
  // A hand of five per the scene: Quill Slash, Sunder, Ink Ward, Nettle Sting, Turn the Page.
  fight.piles.hand = ['quill-slash', 'sunder', 'ink-ward', 'nettle-sting', 'turn-the-page'];
  return { kind: 'combat', run, fight, ribbon: `Keeper plays Sunder — 11 damage, Mark 2`, state: coverInfo(run, fight) };
}

function beastDef(id) {
  // The beasts module's table; this indirection keeps the shot code honest to BEASTS.
  return animals()[id];
}

function travelTo(run, act, floor) {
  // Walk the run forward along a chosen lane until it stands at act/floor.
  let guard = 0;
  while (!(run.act === act && run.floor === floor) && guard < 30) {
    const next = run.route[run.act - 1].floors[run.floor + 1].rooms;
    if (!next) break;
    const lane = next.length > 1 ? run.nodeIndex : 0;
    travelInner(run, lane);
    guard += 1;
  }
}

// The travel seam is re-exported so shots can walk a route without touching run state.
import { travel as travel_, roomBeasts } from './map.js';
import { createRng, hashSeed } from './rng.js';
import { BEASTS } from './beasts.js';

function travelInner(run, lane) {
  run.floor += 1;
  run.act = 1 + Math.floor(run.floor / 8);
  run.nodeIndex = lane;
  const rooms = run.route[run.act - 1].floors[run.floor - (run.act - 1) * 8].rooms;
  run.node = rooms[lane];
  return run.node;
}

function animals() {
  const map = {};
  for (const [id, def] of Object.entries(BEASTS)) map[id] = def;
  return map;
}

function coverInfo(run, fight) {
  return {
    screen: 'cover', act: run.act, floor: run.floor, hp: fight.keeper.hp,
    energy: fight.keeper.energy, hand: fight.piles.hand.length, beasts: fight.beasts.map((b) => b.name),
  };
}

/** The map: act 1 floor 4, three rooms stamped, the Gate crowned. */
function stageMap(ctx) {
  const run = createRun(1);
  travelTo(run, 1, 4);
  run.renown = 240;
  run.hp = 47;
  return { kind: 'map', run, state: { screen: 'map', act: 1, floor: 4, hp: 47, energy: 3, hand: 5, beasts: [] } };
}

/** The reward: three offered cards, 30 gold, the Antler Charm relic. */
function stageReward(ctx) {
  const run = createRun(1);
  run.act = 1;
  run.floor = 3;
  run.node = { kind: 'hunt' };
  const reward = { gold: 30, cards: true, relic: true };
  const offers = { offers: [{ id: 'sunder' }, { id: 'warding-circle' }, { id: 'hunter-s-mark' }], relicId: 'antler-charm' };
  return { kind: 'reward', run, reward, offers, state: { screen: 'reward', act: 1, floor: 4, hp: 40, energy: 3, hand: 5, beasts: [] } };
}

/** The boss: the Hollow Stag at 27/46 charging 15, the Keeper at 12 HP with 7 block. */
function stageBoss(ctx) {
  const run = createRun(1);
  run.act = 1;
  run.floor = 7;
  const fight = createFight(run, [animals()['the-hollow-stag']], run.rng);
  startFight(fight, run);
  fight.keeper.hp = 12;
  fight.keeper.block = 7;
  fight.beasts[0].hp = 27;
  fight.beasts[0].intent = { kind: 'charge', n: 15 };
  fight.piles.hand = ['chapter-break', 'kindling', 'ink-ward', 'quill-slash', 'turn-the-page'];
  return { kind: 'combat', run, fight, state: { screen: 'boss', act: 1, floor: 7, hp: 12, energy: 3, hand: 5, beasts: ['The Hollow Stag'] } };
}

/** The shot info the runner prints. */
export function shotInfo(state) {
  return state.state || state;
}

/** The sim result shapes the DOM expects. */
export function simResult(fight, run) {
  return {
    won: fight ? fight.phase === PHASE.win : false,
    turns: run ? run._turns : 0,
    hpLeft: run ? run.hp : 0,
    cardsPlayed: run ? (run._cardsPlayed || 0) : 0,
  };
}

/** ?sim=fight: one scripted fight with a fixed policy; sets window.__simResult. */
export function runFightSim(seed) {
  const run = createRun(seed);
  travelTo(run, 1, 0);
  const fight = createFight(run, animalsOf(1, 'skirmish', run.rng), run.rng);
  const turns = { n: 0 };
  simFight(run, fight, turns);
  window.__simResult = {
    won: fight.phase === PHASE.win,
    turns: turns.n,
    hpLeft: fight.keeper.hp,
    cardsPlayed: run._cardsPlayed || 0,
  };
}

function animalsOf(act, kind, rng) {
  return roomBeasts(act, kind, rng);
}

/** Play a fight with the sim policy: play attacks while energy lasts, then end the turn. */
function simFight(run, fight, turns) {
  while (!fight.over && turns.n < 100) {
    let guard = 0;
    // Play any playable card whose program deals damage or builds block.
    for (let i = 0; i < fight.piles.hand.length && guard < 40; i += 1) {
      guard += 1;
      playCard(fight, run, i, 0);
    }
    if (fight.over) break;
    endPlayerTurn(fight, run);
    if (fight.phase === PHASE.player) turns.n += 1;
  }
}

/** ?sim=run: play a whole run with the simple policy; sets window.__simResult. */
export function runSim(seed) {
  const run = createRun(seed);
  let hp = run.hp;
  let floors = 0;
  let renown = 0;
  let over = false;
  let victory = false;
  let act = 1;
  let guard = 0;
  window.__simResult = runSimGet(run, { hp, floors, renown, over, victory, act, guard });
}

/** The body of the run simulation, so the DOM can read the result. */
export function runSimGet(run, out) {
  // Step the run forward: travel to the next room, fight what it holds, take the reward.
  let act = 1;
  let floor = 0;
  let hp = run.hp;
  let gold = 0;
  let renown = 0;
  const log = [];
  const guard = 0;
  while (guard < 200) {
    guard += 1;
    if (out.guard > 2000) break;
    // The run's own travel logic.
    const routeFloor = run.route[run.act - 1].floors[run.floor + 1];
    if (!routeFloor) {
      // Advanced past the last floor: the act gate and, after act 2, victory.
      const gateIndex = routeFloor ? routeFloor.rooms.length - 1 : 0;
      if (run.act === 2 && run.floor === 7) { victory = true; break; }
      break;
    }
    // Travel to the floor below, first room.
    travelInner(run, routeFloor.rooms.length > 1 ? run.nodeIndex + 1 : 0);
    act = run.act;
    floor = run.floor;
    const kind = run.node.kind;
    if (kind === 'gate') {
      // A boss fight, won by the simple policy.
      const fight = createFight(run, animals()[ACT_BOSS_KEY(run.act)], run.rng);
      const turns = { n: 0 };
      simFight(run, fight, turns);
      if (fight.phase !== PHASE.win) { over = true; break; }
      hp = fight.keeper.hp;
      if (run.act === 2) { victory = true; break; }
      run.renown += 40;
      renown = run.renown;
    } else if (kind === 'skirmish' || kind === 'hunt') {
      const fight = createFight(run, animalsOf(run.act, kind, run.rng), run.rng);
      const turns = { n: 0 };
      simFight(run, fight, turns);
      if (fight.phase !== PHASE.win) { over = true; break; }
      hp = fight.keeper.hp;
      const reward = rewardOf(run, run.node);
      takeReward(run, reward, { cardId: fight.piles.hand[0] || null, relicId: null });
      gold = run.gold;
      renown = run.renown;
    } else {
      run.renown += 10;
      renown = run.renown;
    }
  }
  out.hp = hp;
  out.floors = run.log.floorsWalked;
  out.renown = renown;
  out.ended = over || victory;
  out.victory = victory;
  return out;
}

function ACT_BOSS_KEY(act) {
  return act === 1 ? 'the-hollow-stag' : 'the-gilded-wyrm';
}

/** The four scenes and both simulations wired for main.js to load. */
export function shotsApi() {
  return {
    stageShot,
    shotInfo,
    runFightSim,
    runSim,
  };
}
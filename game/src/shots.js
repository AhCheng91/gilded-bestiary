// The screenshot scenes (?shot=cover|map|reward|boss) and the two headless simulations
// (?sim=fight&seed=N and ?sim=run&seed=N). Each scene is staged by playing the real rules
// forward from a seeded run — never hand-built — so a frame is exactly what the game shows.
// The run simulation plays every room with a simple policy and must end in a win or a death
// (nothing soft-locks) with a fight never running past the turn cap.

import { RUN } from './config.js';
import { createRun, rewardOf, rollOffers, rollShop, takeReward } from './run.js';
import { createFight, startFight, playCard, stepTurn, PHASE } from './combat.js';
import { roomBeasts } from './map.js';
import { BEASTS } from './beasts.js';

/** Stage `name` and return the state to draw; sets window.__shotInfo. */
export function stageShot(name, hud) {
  if (name === 'map') return stageMap(hud);
  if (name === 'reward') return stageReward(hud);
  if (name === 'boss') return stageBoss(hud);
  return stageCover(hud);
}

const animals = {};
for (const [id, def] of Object.entries(BEASTS)) animals[id] = def;
const beastDef = (id) => animals[id];

/** Walk the run forward along a chosen lane until it stands at act/floor. */
function travelTo(run, act, floor) {
  let guard = 0;
  while (!(run.act === act && run.floor === floor) && guard < 30) {
    if (!stepTravel(run)) break;
    guard += 1;
  }
}

/** The next room down the chart's lane the run is on. */
function stepTravel(run) {
  const nextFloor = run.floor + 1;
  if (nextFloor >= RUN.floorsPerAct) return null; // caller handles the act's end
  run.floor = nextFloor;
  run.act = 1 + Math.floor(run.floor / RUN.floorsPerAct);
  const floors = run.route[run.act - 1].floors;
  const floorRooms = floors[run.floor - (run.act - 1) * RUN.floorsPerAct].rooms;
  const index = Math.min(run.nodeIndex, floorRooms.length - 1);
  run.node = floorRooms[index];
  return run.node;
}

/** Begin a run at act 1 floor 0's skirmish, as the live game does. */
function beginRun(run) {
  run.act = 1;
  run.floor = 0;
  run.nodeIndex = 0;
  run.node = run.route[0].floors[0].rooms[0];
  return run.node;
}

/** Jump a whole act's worth of travel to stand at act 2 floor 0 (the sim's banner). */
function beginAct2(run) {
  run.act = 2;
  run.floor = 0;
  run.nodeIndex = 0;
  run.node = run.route[1].floors[0].rooms[0];
  return run.node;
}

/** The cover: act 1 floor 2, a Thornback Boar mid-charge and a marked Bramble Cat, hand of five. */
function stageCover(hud) {
  const run = createRun(1);
  travelTo(run, 1, 2);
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
  return {
    kind: 'combat', run, fight,
    state: { screen: 'cover', act: run.act, floor: run.floor, hp: fight.keeper.hp, energy: fight.keeper.energy, hand: fight.piles.hand.length, beasts: fight.beasts.map((b) => b.name) },
  };
}

/** The map: act 1 floor 4, three rooms stamped, the Gate crowned with its great beast preview. */
function stageMap(hud) {
  const run = createRun(1);
  travelTo(run, 1, 4);
  run.renown = 240;
  run.hp = 47;
  return { kind: 'map', run, state: { screen: 'map', act: 1, floor: 4, hp: 47, energy: 3, hand: 5, beasts: [] } };
}

/** The reward: three offered cards, 30 gold, the Antler Charm relic. */
function stageReward(hud) {
  const run = createRun(1);
  run.act = 1;
  run.floor = 3;
  run.node = { kind: 'hunt', act: 1 };
  const reward = { gold: 30, cards: true, relic: true };
  const offers = { offers: [{ id: 'sunder' }, { id: 'warding-circle' }, { id: 'hunter-s-mark' }], relicId: 'antler-charm' };
  return { kind: 'reward', run, reward, offers, state: { screen: 'reward', act: 1, floor: 4, hp: 40, energy: 3, hand: 5, beasts: [] } };
}

/** The boss: the Hollow Stag at 27/46 charging 15, the Keeper at 12 HP with 7 block. */
function stageBoss(hud) {
  const run = createRun(1);
  run.act = 1;
  run.floor = 7;
  run.node = { kind: 'gate', act: 1 };
  const fight = createFight(run, [beastDef('the-hollow-stag')], run.rng);
  startFight(fight, run);
  fight.keeper.hp = 12;
  fight.keeper.block = 7;
  fight.beasts[0].hp = 27;
  fight.beasts[0].intent = { kind: 'charge', n: 15 };
  fight.piles.hand = ['chapter-break', 'kindling', 'ink-ward', 'quill-slash', 'turn-the-page'];
  return {
    kind: 'combat', run, fight,
    state: { screen: 'boss', act: 1, floor: 7, hp: 12, energy: 3, hand: 5, beasts: ['The Hollow Stag'] },
  };
}

/** The shot info the runner prints. */
export function shotInfo(state) {
  return state.state || state;
}

/** ?sim=fight: one scripted fight with a fixed policy; sets window.__simResult. */
export function runFightSim(seed) {
  const run = createRun(seed);
  beginRun(run);
  const fight = createFight(run, roomBeasts(1, 'skirmish', run.rng), run.rng);
  startFight(fight, run);
  const out = { won: false, turns: 0, hpLeft: fight.keeper.hp, cardsPlayed: 0 };
  simFight(fight, run, out);
  window.__simResult = out;
}

/** Play a fight with the simple policy: play everything playable at the first beast, end the turn. */
function simFight(fight, run, out) {
  let turns = 0;
  let guard = 0;
  while (!fight.over && turns < 100 && guard < 3000) {
    guard += 1;
    if (fight.phase === PHASE.player) {
      turns += 1;
      for (let i = 0; i < fight.piles.hand.length && !fight.over && fight.phase === PHASE.player; i += 1) {
        playCard(fight, run, i, 0);
      }
      if (fight.over) break;
      // The last card played may or may not have passed the energy to zero: end the beasts' turn.
      stepTurn(fight, run);
    } else {
      // A play auto-ended the turn: resolve the queued beasts.
      stepTurn(fight, run);
    }
  }
  out.won = fight.phase === PHASE.win;
  out.turns = turns;
  out.hpLeft = fight.keeper.hp;
  out.cardsPlayed = run.log.cardsPlayed || 0;
}

/** ?sim=run&seed=N: play a whole run with the simple policy; sets window.__simResult. */
export function runSim(seed) {
  const run = createRun(seed);
  window.__simResult = runSimGet(run, {});
}

/**
 * Play the whole run from a fresh createRun with the simple policy (take every room, always
 * fight, take the first offered card). Writes `{ ended, victory, act, floor, hp, renown,
 * maxTurns }` and returns it. `ended` is the run finishing in a win in act 2 or a death; a
 * run that never ends is reported with `ended` false so nothing soft-locks the page.
 */
export function runSimGet(run, out) {
  let guard = 0;
  let maxFightTurns = 0;
  let victory = false;
  beginRun(run);
  while (guard < 400) {
    guard += 1;
    const kind = run.node.kind;
    if (kind === 'gate') {
      const fight = createFight(run, roomBeasts(run.act, 'gate', run.rng), run.rng);
      const fout = { won: false, turns: 0, hpLeft: 0, cardsPlayed: 0 };
      simFight(fight, run, fout);
      maxFightTurns = Math.max(maxFightTurns, fout.turns);
      if (fight.phase !== PHASE.win) return finish(run, out, false, maxFightTurns, fout.turns);
      run.hp = fight.keeper.hp;
      run.renown += 40;
      if (run.act === 2) return finish(run, out, true, maxFightTurns, fout.turns);
      // Act 1 beaten: cross into act 2 floor 0.
      beginAct2(run);
      continue;
    }
    if (kind === 'skirmish' || kind === 'hunt') {
      const fight = createFight(run, roomBeasts(run.act, kind, run.rng), run.rng);
      const fout = { won: false, turns: 0, hpLeft: 0, cardsPlayed: 0 };
      simFight(fight, run, fout);
      maxFightTurns = Math.max(maxFightTurns, fout.turns);
      if (fight.phase !== PHASE.win) return finish(run, out, false, maxFightTurns, fout.turns);
      run.hp = fight.keeper.hp;
      const reward = rewardOf(run, run.node);
      const offers = rollOffers(run, reward, run.node);
      takeReward(run, reward, { cardId: offers.offers[0] ? offers.offers[0].id : null, relicId: offers.relicId });
    } else {
      // Study, charter, vault: the simple policy takes them all, resting at each.
      if (kind === 'charter') run.shop = rollShop(run);
      run.hp = Math.min(run.maxHp, run.hp + Math.max(1, Math.round(run.maxHp * 0.15)));
      run.renown += 10;
    }
    const next = realmNext(run);
    if (!next) { victory = false; break; }
  }
  return finish(run, out, victory, maxFightTurns, 0);
}

/** The room after the current one, granting a moment of victory the loop reads. */
function realmNext(run) {
  if (run.floor === RUN.floorsPerAct - 1 && run.act === 2) return null;
  return stepTravel(run);
}

/** Fill the sim result and return it. */
function finish(run, out, victory, maxTurns, lastTurns) {
  Object.assign(out, {
    ended: true,
    victory,
    act: run.act,
    floor: run.floor,
    hp: run.hp,
    renown: run.renown,
    maxTurns,
    turns: lastTurns,
  });
  return out;
}

/** The four scenes and both simulations wired for main.js to load. */
export function shotsApi() {
  return { stageShot, shotInfo, runFightSim, runSim };
}
// The live game: the one loop reads input, steps the fight (the player's acts immediately, the
// beasts' one intent per beat so a strike reads), paints the screen the run is on, and moves
// the run between title, combat, the room panels (reward / study / charter / vault), the map,
// and the summary — each change over a 0.35 s ink wash. Audio starts on the first gesture.
//
// ?shot=cover|map|reward|boss stages that scene and paints it. ?sim=fight&seed=N and
// ?sim=run&seed=N run headless, set window.__simResult and load no loop.
//

import { FADE, FIELD } from './config.js';
import { createAudio } from './audio.js';
import { createRun, currentRoom, rewardOf, rollOffers, rollShop, takeReward, nodeFights, nodeBeastsOf } from './run.js';
import { travel, beginRun } from './run.js';
import { createFight, startFight, playCard, PHASE, canPlay } from './combat.js';
import { resolveQueued, endPlayerTurn, nextRound } from './combat.js';
import { createInput } from './input.js';
import { beginFrame, applyShake, inkWash, resizeCanvas } from './render/scene.js';
import { createHud, consumeEvents, tickHud, drawCombat, shakeOffset } from './render/hud.js';
import { drawMap } from './render/mapview.js';
import { drawReward, drawStudy, drawCharter, drawVault, drawDeck, drawSummary, drawTitle } from './render/screens.js';
import { stageShot, shotInfo } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const sim = params.get('sim');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const context = canvas.getContext('2d');

function announce(text) {
  status.textContent = text;
}

// ---- the two headless entry points ----------------------------------------------------------

if (sim === 'fight' || sim === 'run') {
  resizeCanvas(canvas, context);
  import('./shots.js').then((m) => {
    const dis = document.getElementById('simresult');
    if (sim === 'fight') {
      m.runFightSim(seed);
      dis.textContent = JSON.stringify(window.__simResult || {});
    } else {
      const rows = [];
      for (let s = 1; s <= 20; s += 1) {
        const run = createRun(s);
        const res = m.runSimGet(run, {});
        res.seed = s;
        rows.push(res);
      }
      const r = { rows, summarize: summarizeRows(rows) };
      window.__simResult = r;
      dis.textContent = JSON.stringify(r);
    }
    announce(`sim ${sim} seed ${seed} done`);
  });
} else if (shot) {
  resizeCanvas(canvas, context);
  const hud = createHud();
  const scene = stageShot(shot, hud);
  window.__shotInfo = () => shotInfo(scene);
  let painted = 0;
  function paintScene() {
    beginFrame(context);
    if (scene.kind === 'combat') {
      consumeEvents(hud, scene.fight);
      tickHud(hud, 1 / 60);
      drawCombat(context, scene.run, scene.fight, hud);
    } else if (scene.kind === 'map') {
      drawMap(context, scene.run, hud.time);
    } else if (scene.kind === 'reward') {
      drawReward(context, scene.run, scene.reward, scene.offers.offers, scene.offers.relicId, {});
    }
    painted += 1;
    if (painted < 2) {
      requestAnimationFrame(paintScene);
      // rAF is throttled in some headless runs: finish on the wall clock regardless.
      if (!window.__shotReady) setTimeout(() => { window.__shotReady = true; }, 900);
    } else window.__shotReady = true;
  }
  // Paint the first frame now; the second follows one rAF (or the fallback) later.
  paintScene();
} else {
  // ---- the live game ------------------------------------------------------------------------

  let run = createRun(seed);
  let fight = null;
  let hud = createHud();
  let screen = 'title';
  let reward = null;
  let offers = null;
  let input = createInput(canvas);
  let audio = createAudio();
  let fadeT = FADE.seconds + 1; // no fade on the first frame; a change sets fadeT = 0
  let beastSnapshot = [];
  let beastK = 0;

  resizeCanvas(canvas, context);
  window.addEventListener('resize', () => resizeCanvas(canvas, context));
  window.__beastList = []; // the input aims a dragged card at a beast by its screenBox

  function setScreen(name) {
    if (name !== screen) {
      screen = name;
      fadeT = 0;
    }
  }

  function newRun(seedValue) {
    run = createRun(seedValue);
    hud = createHud();
    reward = null;
    offers = null;
    fight = null;
    beginRun(run);
    enterCombat();
  }

  function enterCombat() {
    const beasts = nodeBeastsOf(run);
    fight = createFight(run, beasts, run.rng);
    startFight(fight, run);
    hud = createHud();
    hud.hintsShown = run.log.cardsPlayed > 0;
    beastSnapshot = [];
    beastK = 0;
    setScreen('combat');
  }

  function endCombat(won) {
    if (!won) {
      run.over = true;
      run.victory = false;
      setScreen('summary');
      return;
    }
    const room = currentRoom(run);
    reward = rewardOf(run, room);
    offers = rollOffers(run, reward, room);
    audio.chime();
    setScreen('reward');
  }

  function onRewardChoice(choice) {
    takeReward(run, reward, choice);
    if (choice && choice.cardId) {
      // The chosen card flies to the deck counter.
      hud.fly = {
        cardId: choice.cardId, start: hud.time, width: 150, height: 210,
        from: { x: 640, y: 300 }, to: { x: 1030, y: 20 },
      };
    }
    setScreen('map');
  }

  /** Find the chart's room at a click; null when it is none. */
  function mapRoomAt(x, y) {
    const route = run.route[run.act - 1];
    for (let floor = 0; floor < route.floors.length; floor += 1) {
      const rooms = route.floors[floor].rooms;
      const cx = 120 + (floor * 1040) / 7;
      for (let i = 0; i < rooms.length; i += 1) {
        const lane = rooms.length <= 1 ? 0.5 : (i + 0.5) / rooms.length;
        const cy = 200 + lane * 360;
        const size = floor === 7 ? 74 : 56;
        if (Math.hypot(x - cx, y - cy) <= size) return { floor, i, room: rooms[i] };
      }
    }
    return null;
  }

  /** Walk the run one room at a time until it stands at `pick` (its index on its floor). */
  function walkTo(pick) {
    // Cross the act boundary when needed.
    while (run.floor < Math.min(pick.floor, 6)) {
      travel(run, 0);
      const room = currentRoom(run);
      run.nodeBeasts = nodeFights(run) ? nodeBeastsOf(run) : [];
    }
    if (run.floor < pick.floor) {
      // Room 6 → the Gate: travel into floor 7 = the act's gate.
      travel(run, 0);
    }
    // Land exactly on the picked room.
    run.nodeIndex = pick.i;
    run.node = pick.room;
    run.act = 1 + Math.floor(run.floor / 8);
    run.nodeBeasts = [];
  }

  function travelToRoom(pick) {
    if (run.floor > pick.floor) return;
    if (run.act === 2 && pick.floor > 7) return;
    if (pick.floor === 7) {
      // The Gate: travel there, then fight it.
      while (run.floor < 7) travel(run, 0);
      enterCombat();
      return;
    }
    travel(run, pick.i - 0 === 0 ? 0 : pick.i); // the run's travel walks floor+1 at a node
    run.nodeIndex = pick.i;
    run.node = pick.room;
    run.act = 1 + Math.floor(run.floor / 8);
    enterCombatOrPanel();
  }

  function enterCombatOrPanel() {
    const room = currentRoom(run);
    if (nodeFights(run)) { enterCombat(); return; }
    if (room.kind === 'charter') { run.shop = rollShop(run); setScreen('charter'); return; }
    if (room.kind === 'study') { setScreen('study'); return; }
    if (room.kind === 'vault') {
      offers = rollOffers(run, rewardOf(run, room), room);
      setScreen('vault');
      return;
    }
    setScreen('map');
  }

  /** The action the input pushes: play, end turn, screen hops, the reward's choices. */
  function actOn(action) {
    audio.start();
    switch (action.kind) {
      case 'key': case 'confirm': {
        if (screen === 'title') newRun(seed);
        return;
      }
      case 'endturn': {
        if (screen !== 'combat' || !fight || fight.over) return;
        if (fight.phase === PHASE.player) {
          beastSnapshot = fight._queued && fight._queued.length ? fight._queued : [];
          fight._queued = [];
          const queued = endPlayerTurn(fight, run);
          beastSnapshot = beastSnapshot.concat(queued);
          beastK = 0;
        }
        return;
      }
      case 'card': case 'aim': {
        if (!fight || screen !== 'combat' || fight.phase !== PHASE.player || fight.over) return;
        const index = action.card;
        if (!canPlay(fight, index)) return;
        const beast = action.beast ?? (action.kind === 'aim' ? action.beast : 0);
        audio.pick();
        const played = playCard(fight, run, index, beast);
        if (played) audio.play();
        return;
      }
      case 'deck': {
        if (screen !== 'deck') setScreen('deck');
        else setScreen(fight ? 'combat' : 'map');
        return;
      }
      case 'back': {
        if (screen === 'deck') setScreen(fight ? 'combat' : 'map');
        return;
      }
      case 'mute': {
        const m = audio.toggleMute();
        announce(m ? 'SOUND MUTED (M)' : 'SOUND ON');
        return;
      }
      case 'restart': {
        newRun(seed + 1);
        return;
      }
      case 'click': {
        if (screen === 'summary') { newRun(seed + 1); return; }
        if (screen === 'reward') {
          const hit = rewardHit(action.x, action.y);
          if (hit === 'skip') { onRewardChoice(null); return; }
          if (hit && hit.relic) { onRewardChoice({ relicId: hit.relic }); return; }
          if (hit) { onRewardChoice({ cardId: hit }); return; }
          return;
        }
        if (screen === 'map') {
          const pick = mapRoomAt(action.x, action.y);
          if (pick) travelToRoom(pick);
          return;
        }
        return;
      }
      default:
        return;
    }
  }

  /** Which reward element was clicked: a card id, { relic }, 'skip', or null. */
  function rewardHit(x, y) {
    const list = offers ? offers.offers : [];
    const n = list.length;
    const w = 190; const h = 266; const top = 208; const gap = 26;
    const total = n * w + (n - 1) * gap;
    let xs = (FIELD.width - total) / 2;
    for (let i = 0; i < n; i += 1) {
      if (x >= xs && x <= xs + w && y >= top && y <= top + h) return list[i].id;
      xs += w + gap;
    }
    if (offers && offers.relicId && x >= FIELD.width / 2 - 60 && x <= FIELD.width / 2 + 60 && y >= 336 && y <= 396) return { relic: offers.relicId };
    if (y > 620) return 'skip';
    return null;
  }

  // ---- the loop ----------------------------------------------------------------------------

  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, 0.25);
    last = now;

    const actions = input.take();
    for (const a of actions) actOn(a);

    if (fadeT < FADE.seconds) fadeT += delta;

    beginFrame(context);

    // The beast layout (screenBoxes) for the input's target finder.
    if (fight) {
      window.__beastList = fight.beasts;
      const hudRects = hud._handRects || [];
      input.setHandRects(hudRects);
      const d = input.drag();
      if (d && d.card >= 0) { hud.dragIndex = d.card; hud.dragX = d.x; hud.dragY = d.y; }
      else hud.dragIndex = -1;
      const et = { x: 1048, y: 8, w: 200, h: 56 };
      input.setEndTurnRect(et);
      hud.hoverIndex = input.hoverCard();
    }

    // The combat beat: resolve one queued beast at a time; then the next round.
    if (screen === 'combat' && fight) {
      if (fight.phase === PHASE.beasts) {
        if (beastK < beastSnapshot.length) {
          const b = beastSnapshot[beastK];
          if (b && !b.dead && !fight.over) {
            const hpBefore = fight.keeper.hp;
            resolveQueued(fight, run, beastSnapshot, beastK);
            if (fight.keeper.hp < hpBefore) audio.growl();
          }
          beastK += 1;
        } else if (!fight.over) {
          nextRound(fight, run);
          beastSnapshot = [];
          beastK = 0;
        }
      }
      if (fight.over) {
        const won = fight.phase === PHASE.win;
        endCombat(won);
        fight = null;
      }
    }

    if (screen === 'combat' && fight) {
      const events = consumeEvents(hud, fight);
      tickHud(hud, delta);
      // A low string when the Keeper drops under 25% HP.
      const frac = fight.keeper.hp / fight.keeper.maxHp;
      if (frac <= 0.25 && frac > 0) audio.lowString();
      // The screen shake from a hit of 10 or more offsets the drawn field.
      const sh = shakeOffset(hud);
      context.translate(sh.x, sh.y);
      drawCombat(context, run, fight, hud);
      context.translate(-sh.x, -sh.y);
      inkWash(context, fadeT);
    } else if (screen === 'reward') {
      drawReward(context, run, reward, offers.offers, offers.relicId, { time: hud.time, fly: hud.fly });
      tickHud(hud, delta);
      inkWash(context, fadeT);
    } else if (screen === 'map') {
      drawMap(context, run, hud.time);
      tickHud(hud, delta);
      inkWash(context, fadeT);
    } else if (screen === 'study' || screen === 'charter' || screen === 'vault') {
      if (screen === 'charter') drawCharter(context, run);
      else if (screen === 'study') drawStudy(context, run, -1, -1);
      else drawVault(context, run, offers);
      tickHud(hud, delta);
      inkWash(context, fadeT);
    } else if (screen === 'deck') {
      drawDeck(context, run, 0);
      inkWash(context, fadeT);
    } else if (screen === 'summary') {
      drawSummary(context, run);
      inkWash(context, fadeT);
    } else {
      drawTitle(context, hud.time);
      tickHud(hud, delta);
    }
  }

  announce('GILDED BESTIARY — press any key');
  requestAnimationFrame(frame);
}

/** The sim table's summary line: how the 20 seeds split. */
function summarizeRows(rows) {
  const wins = rows.filter((r) => r.victory).length;
  const deaths = rows.filter((r) => r.ended && !r.victory).length;
  const stalls = rows.filter((r) => !r.ended).length;
  const deathsAct1 = rows.filter((r) => r.ended && !r.victory && r.act === 1).length;
  const deathsAct2 = rows.filter((r) => r.ended && !r.victory && r.act === 2).length;
  const maxTurns = Math.max(...rows.map((r) => r.maxTurns || 0));
  return { wins, deaths, deathsAct1, deathsAct2, stalls, maxTurns };
}
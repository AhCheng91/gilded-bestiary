// The seeded route: two acts, each 8 floors. Floor 0 is a Skirmish, floor 7 the act's Gate
// (the boss); floors 1–6 hold 2–3 rooms, joined by dotted ink paths that go only to the next
// floor, and every node on a floor is reachable from the floor above. No drawing here; the
// chart renderer (render/mapview.js) paints the columns, lanes and paths.

import { RUN } from './config.js';
import { beastById } from './beasts.js';

export const ROOM_KINDS = {
  skirmish: { id: 'skirmish', icon: 'quills', label: 'SKIRMISH', reward: 'fight' },
  hunt: { id: 'hunt', icon: 'antler', label: 'HUNT', reward: 'elite' },
  study: { id: 'study', icon: 'candle', label: 'STUDY', reward: 'study' },
  charter: { id: 'charter', icon: 'scales', label: 'CHARTER', reward: 'shop' },
  vault: { id: 'vault', icon: 'chest', label: 'VAULT', reward: 'vault' },
  gate: { id: 'gate', icon: 'crown', label: 'GATE', reward: 'boss' },
};

/** The room kinds floors 1–6 draw from, with their weights. */
const FLOOR_KIND_POOL = [
  ['skirmish', 3],
  ['hunt', 1],
  ['study', 2],
  ['charter', 2],
  ['vault', 2],
];

/**
 * Build the full route for a seed. Route is `[ { act, floors } ]`, each floor `{ act, floor,
 * rooms }`, each room `{ id, kind, lane }` with `lane` a fraction in [0,1] that picks its y.
 * Floors 0 and 7 hold a single central room.
 */
export function createRoute(seed, rng) {
  const route = [];
  for (let act = 1; act <= RUN.acts; act += 1) {
    const floors = [];
    for (let floor = 0; floor < RUN.floorsPerAct; floor += 1) {
      floors.push(buildFloor(act, floor, rng));
    }
    route.push({ act, floors });
  }
  return route;
}

/** The number of non-fixed rooms on a floor: 2 or 3, decided by the clock's rng. */
function floorCount(rng) {
  return rng.rand() < 0.5 ? 2 : 3;
}

/** A floor's rooms: its kinds (weighted) laid out across lanes. */
function buildFloor(act, floor, rng) {
  const rooms = [];
  if (floor === 0 || floor === RUN.floorsPerAct - 1) {
    rooms.push({ id: roomIdOf(rng), kind: floor === 0 ? 'skirmish' : 'gate', lane: 0.5 });
    return { act, floor, rooms };
  }
  const count = floorCount(rng);
  const kinds = pickKinds(count, rng);
  for (let i = 0; i < count; i += 1) {
    rooms.push({ id: roomIdOf(rng), kind: kinds[i], lane: (i + 0.5) / count });
  }
  return { act, floor, rooms };
}

/** The kinds a floor's rooms hold, drawn by weight, at most one Hunt a floor. */
function pickKinds(count, rng) {
  const total = FLOOR_KIND_POOL.reduce((s, [_, w]) => s + w, 0);
  const kinds = [];
  for (let i = 0; i < count; i += 1) {
    let roll = rng.rand() * total;
    let picked = 'skirmish';
    for (const [kind, w] of FLOOR_KIND_POOL) {
      roll -= w;
      if (roll < 0) { picked = kind; break; }
    }
    kinds.push(picked);
  }
  if (kinds.filter((k) => k === 'hunt').length > 1) {
    const second = kinds.indexOf('hunt', kinds.indexOf('hunt') + 1);
    if (second !== -1) kinds[second] = 'skirmish';
  }
  return kinds;
}

/** A short unique room id for the chart and the log. */
function roomIdOf(rng) {
  return `r${rng.int(1000000)}`;
}

/** The rooms of floor `floor` (0-based) of `act` (1-based). */
export function floorOf(route, act, floor) {
  return route[act - 1].floors[floor];
}

/** The rooms a node may travel to: the whole floor below, from the floor above (no branching below). */
export function reachableFrom(route, current) {
  const nextFloor = current.floor + 1;
  if (nextFloor >= RUN.floorsPerAct) return [];
  return floorOf(route, current.act, nextFloor).rooms;
}

/** Whether a room kind fights. */
export function isAfight(kind) {
  return kind === 'skirmish' || kind === 'hunt' || kind === 'gate';
}

/** The boss of an act, by room kind 'gate'. */
export function bossRoomOf(act) {
  return { kind: 'gate', act };
}

/** The beasts a fight room holds. A skirmish: 1–3 act normals; a hunt: the act's elite;
 *  a gate: the act's great beast. Deterministic from the room's rng. */
export function roomBeasts(act, kind, rng) {
  if (kind === 'gate') {
    const id = act === 1 ? 'the-hollow-stag' : 'the-gilded-wyrm';
    return id ? [beastById(id)] : [];
  }
  if (kind === 'hunt') {
    const id = act === 1 ? 'antlered-warden' : 'chained-wyrm';
    return id ? [beastById(id)] : [];
  }
  const pool = act === 1
    ? ['bramble-cat', 'mothling-swarm', 'cairn-hound', 'thornback-boar']
    : ['fen-wisp', 'mire-toad', 'iron-moth'];
  const count = 1 + rng.int(3); // 1–3 beasts
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push(beastById(pool[rng.int(pool.length)]));
  }
  return out;
}

/** The great beast's name and full HP, for the Gate preview drawn on the chart. */
export function gatePreview(act) {
  const id = act === 1 ? 'the-hollow-stag' : 'the-gilded-wyrm';
  const def = beastById(id);
  return def ? { id: def.id, name: def.name, hp: def.hp, hint: def.hint || '' } : { id, name: '???', hp: 0, hint: '' };
}
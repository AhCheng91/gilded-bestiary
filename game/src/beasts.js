// The beasts of the two acts: their HP, intent patterns and drawing recipes. A beast's model
// (combat.js) carries nothing about the screen. A drawing recipe is normalized polygon data the
// woodcut renderer (render/beasts.js) paints: layered parts with ink outlines and pale eyes.
// Nothing here draws; render/beasts.js turns a recipe into polygons.

/** How an intent kind reads above a beast, and which icon the HUD paints. */
export const INTENT_META = {
  attack: { label: 'ATTACK', icon: 'sword' },
  attackX2: { label: 'ATTACK ×2', icon: 'sword2' },
  defend: { label: 'DEFEND', icon: 'shield' },
  buff: { label: 'STRENGTH', icon: 'up' },
  charge: { label: 'CHARGE', icon: 'hourglass' },
  kindle: { label: 'KINDLE', icon: 'flame' },
  heal: { label: 'HEAL', icon: 'cross' },
};

/** "attack 5" → { kind: 'attack', n: 5 }; the verb is one of INTENT_META's kinds. */
export function parseIntent(text) {
  const [verb, nStr] = text.split(' ');
  const n = Number.parseInt(nStr ?? '0', 10) || 0;
  return { kind: verb === 'attackX2' ? 'attackX2' : verb, n };
}

/** The base beasts of each act and their kinds, for `roomBeasts` in map.js. */
export const ACT1_NORMALS = ['bramble-cat', 'mothling-swarm', 'cairn-hound', 'thornback-boar'];
export const ACT2_NORMALS = ['fen-wisp', 'mire-toad', 'iron-moth'];

/** The text of an intent, used to step a beast's pattern. */
export function intentToText(intent) {
  return `${intent.kind} ${intent.n}`;
}

/**
 * A drawing recipe: `aspect` (width ÷ height), `parts` in back-to-front order (each a closed
 * polygon `{ fill, pts, hatch }` in normalized u/v: v from bottom 0 to top 1), and `eyes`
 * as [u, v, radius] on that normalized field. The renderer pans each part's points to the
 * beast's screen box.
 */
export function recipe(aspect, parts, eyes) {
  return { aspect, parts, eyes };
}

/** A polygon part: filled with `fill`, hatched when `hatch` is truthy. */
function P(fill, pts, hatch) {
  return { fill, pts, hatch };
}

export const BEASTS = {
  // ---- act 1 ----
  'bramble-cat': {
    id: 'bramble-cat', name: 'Bramble Cat', act: 1, hp: 18, tier: 'normal',
    pattern: ['attack 5', 'attack 5', 'defend 4', 'attack 5', 'attack 5', 'attack 8'],
    hint: 'reads: never two defends in a row; the eighth claws as it tires',
    recipe: recipe(1.15, [
      P('#b9854e', [[0.7, 0.18], [0.86, 0.12], [0.98, 0.2], [0.9, 0.3], [0.74, 0.3]]),
      P('#caa15f', [[0.06, 0.86], [0.3, 0.98], [0.52, 0.98], [0.68, 0.9], [0.74, 0.7], [0.68, 0.5], [0.6, 0.34], [0.5, 0.48], [0.4, 0.6], [0.2, 0.72], [0.06, 0.8]], true),
      P('#caa15f', [[0.42, 0.96], [0.44, 0.78], [0.42, 0.64], [0.3, 0.58], [0.16, 0.6], [0.07, 0.7], [0.09, 0.86], [0.2, 0.95]]),
      P('#6d5436', [[0.44, 0.86], [0.52, 0.6], [0.58, 0.72], [0.52, 0.9]]),
      P('#6d5436', [[0.32, 0.88], [0.22, 0.6], [0.14, 0.72], [0.22, 0.92]]),
      P('#8a6a3f', [[0.1, 0.92], [0.2, 0.92], [0.24, 0.76], [0.14, 0.76]]),
    ], [[0.26, 0.78, 0.055]]),
  },

  'mothling-swarm': {
    id: 'mothling-swarm', name: 'Mothling Swarm', act: 1, hp: 12, tier: 'normal',
    pattern: ['attack 2', 'attackX2 2', 'attack 2', 'attackX2 3', 'attack 3'],
    hint: 'two-attack beast: the ×2 intent hits twice, each hit blocked and chilled alone',
    recipe: recipe(1.2, [
      P('#a4b198', [[0.22, 0.34], [0.5, 0.26], [0.42, 0.46], [0.24, 0.46]]),
      P('#cdd8b4', [[0.5, 0.3], [0.64, 0.18], [0.78, 0.3], [0.6, 0.44]]),
      P('#8a9177', [[0.28, 0.62], [0.44, 0.5], [0.4, 0.66]]),
      P('#5c6253', [[0.48, 0.64], [0.55, 0.76], [0.6, 0.64]]),
      P('#5c6253', [[0.3, 0.4], [0.36, 0.5], [0.4, 0.38]]),
      P('#5c6253', [[0.62, 0.2], [0.68, 0.3], [0.72, 0.2]]),
    ], [
      [0.34, 0.62, 0.045], [0.56, 0.5, 0.04], [0.7, 0.3, 0.035],
    ]),
  },

  'cairn-hound': {
    id: 'cairn-hound', name: 'Cairn Hound', act: 1, hp: 22, tier: 'normal',
    pattern: ['defend 6', 'attack 4', 'attack 4', 'charge 12'],
    recipe: recipe(1.3, [
      P('#97a3a0', [[0.14, 0.1], [0.26, 0.66], [0.3, 0.62], [0.22, 0.1]]),
      P('#97a3a0', [[0.78, 0.1], [0.86, 0.6], [0.9, 0.58], [0.84, 0.1]]),
      P('#7c8788', [[0.06, 0.5], [0.24, 0.56], [0.5, 0.6], [0.8, 0.52], [0.94, 0.4], [0.88, 0.26], [0.66, 0.3], [0.4, 0.4], [0.14, 0.42]], true),
      P('#7c8788', [[0.1, 0.7], [0.3, 0.8], [0.42, 0.7], [0.4, 0.54], [0.26, 0.46], [0.1, 0.54]], true),
      P('#6a7278', [[0.14, 0.76], [0.2, 0.92], [0.28, 0.88], [0.28, 0.72]]),
      P('#56504a', [[0.1, 0.66], [0.18, 0.66], [0.12, 0.74]]),
      P('#97a3a0', [[0.92, 0.18], [0.98, 0.38], [0.9, 0.36]]),
    ], [[0.26, 0.62, 0.05]]),
  },

  'thornback-boar': {
    id: 'thornback-boar', name: 'Thornback Boar', act: 1, hp: 26, tier: 'normal',
    pattern: ['defend 6', 'attack 8', 'defend 6', 'buff 2', 'charge 16'],
    recipe: recipe(1.45, [
      P('#8a6d46', [[0.08, 0.1], [0.2, 0.9], [0.26, 0.88], [0.18, 0.1]]),
      P('#8a6d46', [[0.72, 0.1], [0.82, 0.86], [0.88, 0.84], [0.8, 0.1]]),
      P('#a5834f', [[0.02, 0.24], [0.96, 0.18], [0.98, 0.52], [0.9, 0.74], [0.72, 0.94], [0.5, 0.98], [0.28, 0.92], [0.08, 0.66]], true),
      P('#a5834f', [[0.86, 0.34], [1.0, 0.4], [1.0, 0.6], [0.92, 0.68], [0.84, 0.6], [0.85, 0.46]]),
      P('#5c4726', [[0.86, 0.62], [0.94, 0.66], [0.9, 0.7]]),
      P('#5c4726', [[0.5, 0.14], [0.58, 0.34], [0.52, 0.38], [0.46, 0.2]]),
      P('#5c4726', [[0.34, 0.18], [0.4, 0.4], [0.34, 0.44], [0.28, 0.24]]),
      P('#5c4726', [[0.2, 0.24], [0.26, 0.44], [0.2, 0.48], [0.14, 0.3]]),
      P('#5c4726', [[0.68, 0.16], [0.76, 0.34], [0.7, 0.38], [0.64, 0.2]]),
    ], [[0.94, 0.5, 0.05]]),
  },

  'antlered-warden': {
    id: 'antlered-warden', name: 'Antlered Warden', act: 1, hp: 34, tier: 'elite',
    // Two patterns (the elite's second): the antler-pattern opens on a big charge the player
    // must answer, the guard-pattern trades defence for a small warding strike.
    pattern: ['charge 18', 'attackX2 6', 'buff 2', 'attack 8', 'defend 8', 'attack 8'],
    pattern2: ['defend 6', 'attack 8', 'attackX2 4', 'defend 6', 'buff 1', 'attack 9'],
    recipe: recipe(1.1, [
      P('#756a55', [[0.24, 0.06], [0.3, 0.5], [0.36, 0.48], [0.32, 0.06]]),
      P('#756a55', [[0.58, 0.06], [0.64, 0.5], [0.7, 0.48], [0.66, 0.06]]),
      P('#8d8168', [[0.04, 0.32], [0.28, 0.4], [0.5, 0.46], [0.72, 0.4], [0.86, 0.26], [0.8, 0.16], [0.5, 0.24], [0.2, 0.26]], true),
      P('#8d8168', [[0.12, 0.44], [0.3, 0.72], [0.42, 0.9], [0.32, 0.94], [0.16, 0.74], [0.02, 0.5]], true),
      P('#8d8168', [[0.3, 0.86], [0.48, 0.9], [0.54, 0.78], [0.44, 0.68], [0.3, 0.74]]),
      P('#5d5344', [[0.28, 0.84], [0.34, 0.96], [0.4, 0.9], [0.4, 0.8]]),
      P('#5d5344', [[0.4, 0.92], [0.5, 0.98], [0.6, 0.9], [0.54, 0.84]]),
      P('#5d5344', [[0.18, 0.42], [0.1, 0.6], [0.16, 0.7]]),
    ], [[0.32, 0.82, 0.045]]),
  },

  'the-hollow-stag': {
    id: 'the-hollow-stag', name: 'The Hollow Stag', act: 1, hp: 46, tier: 'boss',
    pattern: ['attack 9', 'attack 9', 'charge 15', 'defend 8', 'attack 10'],
    hint: 'boss: a charge every four turns, announced before it lands',
    recipe: recipe(1.3, [
      P('#a8935f', [[0.14, 0.06], [0.2, 0.56], [0.26, 0.54], [0.22, 0.06]]),
      P('#a8935f', [[0.72, 0.06], [0.8, 0.58], [0.86, 0.56], [0.8, 0.06]]),
      P('#c2ad78', [[0.02, 0.34], [0.3, 0.44], [0.55, 0.5], [0.78, 0.42], [0.9, 0.28], [0.84, 0.16], [0.5, 0.26], [0.16, 0.24]], true),
      P('#c2ad78', [[0.2, 0.46], [0.42, 0.76], [0.56, 0.92], [0.44, 0.98], [0.26, 0.78], [0.08, 0.54]], true),
      P('#c2ad78', [[0.4, 0.9], [0.62, 0.94], [0.68, 0.8], [0.56, 0.7], [0.4, 0.76]]),
      P('#7a6a45', [[0.22, 0.98], [0.34, 1.02], [0.5, 0.94], [0.42, 0.86]]),
      P('#7a6a45', [[0.34, 0.96], [0.58, 1.04], [0.78, 0.94], [0.66, 0.84]]),
      P('#7a6a45', [[0.3, 1.04], [0.5, 1.06], [0.56, 1.0], [0.44, 0.9]]),
      P('#7a6a45', [[0.56, 1.0], [0.72, 1.04], [0.72, 0.98], [0.62, 0.92]]),
      P('#8a784f', [[0.62, 0.5], [0.74, 0.66], [0.8, 0.62], [0.7, 0.5]]),
      P('#7a6a45', [[0.68, 0.62], [0.9, 0.62], [0.96, 0.68], [0.86, 0.74]]),
    ], [[0.5, 0.84, 0.055]]),
  },

  // ---- act 2 ----
  'fen-wisp': {
    id: 'fen-wisp', name: 'Fen Wisp', act: 2, hp: 20, tier: 'normal',
    pattern: ['attack 5', 'kindle 3', 'attack 5', 'attack 6'],
    hint: 'the Kindle beast: it sets the Keeper burning, and the burn needs block or endgame',
    recipe: recipe(0.85, [
      P('#3d6a66', [[0.2, 0.62], [0.3, 0.36], [0.5, 0.22], [0.7, 0.36], [0.8, 0.62], [0.98, 0.74], [0.86, 0.9], [0.62, 0.44], [0.74, 0.5], [0.5, 0.62]], true),
      P('#2c6e6a', [[0.44, 0.5], [0.5, 0.72], [0.56, 0.5]]),
      P('#2c6e6a', [[0.28, 0.34], [0.3, 0.52], [0.38, 0.36]]),
    ], [[0.29, 0.7, 0.05], [0.72, 0.74, 0.05]]),
  },

  'mire-toad': {
    id: 'mire-toad', name: 'Mire Toad', act: 2, hp: 28, tier: 'normal',
    pattern: ['attack 7', 'heal 9', 'attack 7', 'defend 6', 'heal 7'],
    hint: 'the healer: put out its mend or the fight never ends',
    recipe: recipe(1.4, [
      P('#6b7d4e', [[0.06, 0.14], [0.2, 0.86], [0.28, 0.84], [0.22, 0.14]]),
      P('#6b7d4e', [[0.72, 0.14], [0.86, 0.82], [0.94, 0.8], [0.84, 0.14]]),
      P('#7d915c', [[0.02, 0.3], [0.32, 0.66], [0.62, 0.92], [0.98, 0.8], [0.99, 0.46], [0.9, 0.3], [0.6, 0.2], [0.2, 0.18]], true),
      P('#7d915c', [[0.8, 0.72], [0.98, 0.86], [0.99, 0.6], [0.86, 0.56], [0.78, 0.62]]),
      P('#5c6d3f', [[0.68, 0.78], [0.74, 0.88], [0.78, 0.76], [0.72, 0.72]]),
      P('#5c6d3f', [[0.5, 0.6], [0.54, 0.7], [0.58, 0.58]]),
      P('#5c6d3f', [[0.24, 0.4], [0.28, 0.5], [0.32, 0.38]]),
    ], [[0.72, 0.74, 0.06], [0.9, 0.7, 0.055]]),
  },

  'iron-moth': {
    id: 'iron-moth', name: 'Iron Moth', act: 2, hp: 24, tier: 'normal',
    pattern: ['attackX2 4', 'defend 5', 'attackX2 4', 'attack 5'],
    hint: 'two-attack beast: each hit of the ×2 eats its own block and chill',
    recipe: recipe(1.25, [
      P('#aebcbf', [[0.26, 0.2], [0.5, 0.04], [0.66, 0.2], [0.5, 0.34]]),
      P('#8fa0a4', [[0.16, 0.34], [0.34, 0.18], [0.4, 0.34], [0.28, 0.48]]),
      P('#8fa0a4', [[0.6, 0.34], [0.78, 0.18], [0.9, 0.4], [0.68, 0.48]]),
      P('#8f9fa4', [[0.42, 0.5], [0.5, 0.86], [0.58, 0.5]]),
      P('#6e7a7e', [[0.44, 0.06], [0.42, 0.36], [0.36, 0.1]]),
      P('#6e7a7e', [[0.58, 0.06], [0.6, 0.36], [0.66, 0.1]]),
    ], [[0.42, 0.42, 0.05], [0.58, 0.42, 0.05]]),
  },

  'chained-wyrm': {
    id: 'chained-wyrm', name: 'Chained Wyrm', act: 2, hp: 44, tier: 'elite',
    pattern: ['charge 20', 'attack 10', 'attackX2 7', 'buff 2', 'attack 10'],
    // The gimmick: it eats every Mark you lay on it — Marking it for damage feeds it Strength.
    // Mark is bait; Chill, Kindle and raw block are the honest answers.
    eatsMark: true,
    hint: 'eats every Mark you lay: mark it and it grows stronger — feed it only to end it',
    recipe: recipe(1.5, [
      P('#7d8a8f', [[0.02, 0.2], [0.3, 0.42], [0.44, 0.36], [0.3, 0.14], [0.08, 0.06]], true),
      P('#8b999e', [[0.24, 0.44], [0.5, 0.6], [0.66, 0.5], [0.48, 0.34], [0.26, 0.3]], true),
      P('#8b999e', [[0.5, 0.62], [0.74, 0.78], [0.88, 0.64], [0.7, 0.5], [0.5, 0.5]], true),
      P('#92a0a5', [[0.7, 0.5], [0.92, 0.56], [1.0, 0.66], [1.0, 0.8], [0.86, 0.84], [0.74, 0.7]]),
      P('#5f6a70', [[0.88, 0.84], [0.96, 0.58], [0.9, 0.86]]),
      P('#5f6a70', [[0.78, 0.82], [0.72, 0.6], [0.8, 0.84]]),
    ], [[0.9, 0.72, 0.05]]),
  },

  'the-gilded-wyrm': {
    id: 'the-gilded-wyrm', name: 'The Gilded Wyrm', act: 2, hp: 64, tier: 'boss',
    pattern: ['attack 10', 'attack 10', 'attackX2 6', 'defend 8'],
    phaseAt: 0.5,
    hint: 'boss: at half HP it gains Strength 2 and calls a Mothling Swarm',
    recipe: recipe(1.55, [
      P('#b89128', [[0.02, 0.18], [0.28, 0.4], [0.42, 0.34], [0.28, 0.16], [0.08, 0.06]], true),
      P('#d8a13a', [[0.24, 0.46], [0.5, 0.58], [0.64, 0.48], [0.48, 0.36], [0.24, 0.32]], true),
      P('#e2b44f', [[0.5, 0.58], [0.76, 0.76], [0.92, 0.64], [0.72, 0.52], [0.5, 0.5]], true),
      P('#e2b44f', [[0.72, 0.5], [0.94, 0.54], [1.02, 0.7], [1.0, 0.84], [0.86, 0.88], [0.74, 0.68]]),
      P('#a87814', [[0.9, 0.88], [1.0, 0.6], [0.94, 0.9], [0.84, 0.9]]),
      P('#f0d070', [[0.5, 0.16], [0.62, 0.2], [0.6, 0.28], [0.48, 0.26]]),
      P('#f0d070', [[0.62, 0.2], [0.72, 0.18], [0.72, 0.26], [0.6, 0.28]]),
      P('#f0d070', [[0.42, 0.26], [0.52, 0.3], [0.5, 0.38], [0.4, 0.34]]),
    ], [[0.9, 0.74, 0.05]]),
  },
};

/** The beast definitions of an act's skirmish/hunt/gate room, drawn by map.js. */
export const ACT1_NORMAL_IDS = ['bramble-cat', 'mothling-swarm', 'cairn-hound', 'thornback-boar'];
export const ACT2_NORMAL_IDS = ['fen-wisp', 'mire-toad', 'iron-moth'];
export const ACT1_ELITE_IDS = ['antlered-warden'];
export const ACT2_ELITE_IDS = ['chained-wyrm'];
export const GATE_IDS = { 1: 'the-hollow-stag', 2: 'the-gilded-wyrm' };

/** A beast's table entry by id, or null. */
export function beastById(id) {
  return BEASTS[id] ?? null;
}

/** The first intent a fresh beast shows: its pattern's first entry. */
export function initialIntentOf(def) {
  return parseIntent(def.pattern[0]);
}

/**
 * The next intent a beast shows after it has acted. A charge is followed by the attack it
 * announced (the charge's value). Otherwise the beast steps one entry along its active pattern
 * (an elite's `pattern2`, when it has one, is chosen once at the fight's start — the elite's
 * "second pattern" is a different script, not a different speed) with a small rng skip for the
 * skirmish beasts, in order for a boss, so its intent stays disclosed.
 */
export function nextIntentOf(beast, rng) {
  const def = beast.def;
  const lastIntent = beast.intent;
  const isBoss = def.tier === 'boss';
  if (lastIntent.kind === 'charge') return { kind: 'attack', n: lastIntent.n };
  const pattern = beast.pattern;
  const prevTxt = intentToText(lastIntent);
  const at = pattern.indexOf(prevTxt);
  const base = at === -1 ? pattern.length - 1 : at;
  const next = base + 1 + (isBoss ? 0 : rng.int(1));
  return parseIntent(pattern[next % pattern.length]);
}

/** A beast model of a definition: full HP, first intent shown, no statuses yet. */
export function createBeast(defId, rng) {
  const def = beastById(defId);
  if (def === null) return null;
  // An elite with a second pattern plays one of the two scripts for the whole fight.
  const pattern = def.pattern2 && rng && rng.rand() < 0.5 ? def.pattern2 : def.pattern;
  return {
    id: def.id,
    name: def.name,
    def,
    maxHp: def.hp,
    hp: def.hp,
    block: 0,
    mark: 0,
    kindle: 0,
    chill: 0,
    strength: 0,
    charging: null,
    chargeValue: 0,
    intent: initialIntentOf(def),
    pattern,
    patternIndex: 0,
    turn: 0,
    phaseTriggered: false,
    dead: false,
  };
}
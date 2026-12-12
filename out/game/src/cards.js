// The card tables and every card effect. Card definitions are data (id, name, cost, type,
// text, and a resolve program); the effects engine here resolves a card against a fight.
// Nothing here draws: combat.js drives the turn machine, the render modules paint the faces.
//
// Card types: Blade (deals damage), Ward (gains block), Rite (utility). An upgrade (+) advances
// a card (upgradedCard): +3 damage on a Blade, +3 block on a Ward, +1 to a status or +1 card on
// a Rite. The starting deck is 5x Quill Slash, 4x Ink Ward, 1x Turn the Page.

export const CARDS = {
  common: {
    'quill-slash': { id: 'quill-slash', name: 'Quill Slash', cost: 1, type: 'Blade', rarity: 'common', text: 'Deal 6 damage.', resolve: [['dmg', 6]] },
    'ink-ward': { id: 'ink-ward', name: 'Ink Ward', cost: 1, type: 'Ward', rarity: 'common', text: 'Gain 5 block.', resolve: [['block', 5]] },
    'turn-the-page': { id: 'turn-the-page', name: 'Turn the Page', cost: 1, type: 'Rite', rarity: 'common', text: 'Draw 2 cards.', resolve: [['draw', 2]] },
    inkblot: { id: 'inkblot', name: 'Inkblot', cost: 0, type: 'Blade', rarity: 'common', text: 'Deal 3 damage.', resolve: [['dmg', 3]] },
    'snap-shut': { id: 'snap-shut', name: 'Snap Shut', cost: 1, type: 'Ward', rarity: 'common', text: 'Gain 7 block.', resolve: [['block', 7]] },
    'nettle-sting': { id: 'nettle-sting', name: 'Nettle Sting', cost: 1, type: 'Blade', rarity: 'common', text: 'Deal 4 damage. Kindle 2 — the burns stack.', resolve: [['dmg', 4], ['kindle', 2]] },
    marginalia: { id: 'marginalia', name: 'Marginalia', cost: 1, type: 'Rite', rarity: 'common', text: 'Gain 4 block. Draw 1 card.', resolve: [['block', 4], ['draw', 1]] },
  },
  uncommon: {
    sunder: { id: 'sunder', name: 'Sunder', cost: 2, type: 'Blade', rarity: 'uncommon', text: 'Deal 11 damage. Mark 2 — opens Perforate.', resolve: [['dmg', 11], ['mark', 2]] },
    'frost-nib': { id: 'frost-nib', name: 'Frost Nib', cost: 1, type: 'Blade', rarity: 'uncommon', text: 'Deal 5 damage. Chill 2.', resolve: [['dmg', 5], ['chill', 2]] },
    'double-page': { id: 'double-page', name: 'Double Page', cost: 1, type: 'Blade', rarity: 'uncommon', text: 'Deal 4 damage twice.', resolve: [['dmg', 4], ['dmg', 4]] },
    perforate: { id: 'perforate', name: 'Perforate', cost: 1, type: 'Blade', rarity: 'uncommon', text: 'Deal 8 damage, +4 if target is marked.', resolve: [['dmg', 8], ['dmgMarked', 4]] },
    'warding-circle': { id: 'warding-circle', name: 'Warding Circle', cost: 2, type: 'Ward', rarity: 'uncommon', text: 'Gain 12 block.', resolve: [['block', 12]] },
    kindling: { id: 'kindling', name: 'Kindling', cost: 1, type: 'Rite', rarity: 'uncommon', text: 'Kindle 4 to every beast — stacks to melt a charge.', resolve: [['kindleAll', 4]] },
    'ward-of-antlers': { id: 'ward-of-antlers', name: 'Ward of Antlers', cost: 1, type: 'Ward', rarity: 'uncommon', text: 'Gain 6 block, +3 per beast beyond the first.', resolve: [['blockPerBeast', 6, 3]] },
    'blood-ink': { id: 'blood-ink', name: 'Blood Ink', cost: 0, type: 'Rite', rarity: 'uncommon', text: 'Lose 3 HP. Gain 2 energy. Draw 1.', resolve: [['loseHp', 3], ['gainEnergy', 2], ['draw', 1]] },
    snare: { id: 'snare', name: 'Snare', cost: 1, type: 'Rite', rarity: 'uncommon', text: 'Chill 3 — a charged beast strikes 3 less.', resolve: [['chill', 3]] },
    'hunter-s-mark': { id: 'hunter-s-mark', name: "Hunter's Mark", cost: 1, type: 'Rite', rarity: 'uncommon', text: 'Mark 3 — attacks on it deal +3.', resolve: [['mark', 3]] },
  },
  rare: {
    'chapter-break': { id: 'chapter-break', name: 'Chapter Break', cost: 2, type: 'Blade', rarity: 'rare', text: 'Deal 16 damage. Exhaust.', resolve: [['dmg', 16], ['exhaust']] },
    'volley-of-quills': { id: 'volley-of-quills', name: 'Volley of Quills', cost: 1, type: 'Blade', rarity: 'rare', text: 'Deal 3 per card played this turn, at least 3.', resolve: [['volley']] },
    'gilded-page': { id: 'gilded-page', name: 'Gilded Page', cost: 2, type: 'Rite', rarity: 'rare', text: 'Gain 2 energy. Draw 2. Exhaust — chains a big turn.', resolve: [['gainEnergy', 2], ['draw', 2], ['exhaust']] },
    "beast-s-own-claw": { id: 'beast-s-own-claw', name: "Beast's Own Claw", cost: 1, type: 'Blade', rarity: 'rare', text: 'Deal 9 damage. Gain 6 block.', resolve: [['dmg', 9], ['block', 6]] },
    rebind: { id: 'rebind', name: 'Rebind', cost: 1, type: 'Rite', rarity: 'rare', text: 'Heal 6 HP. Exhaust.', resolve: [['heal', 6], ['exhaust']] },
    "warden-s-oath": { id: 'warden-s-oath', name: "Warden's Oath", cost: 2, type: 'Rite', rarity: 'rare', text: 'Gain 2 Strength. Your blades hit +2.', resolve: [['strengthSelf', 2]] },
  },
};

export const RARITIES = ['common', 'uncommon', 'rare'];
/** The rarity weights a card reward rolls with. */
export const RARITY_WEIGHTS = { common: 60, uncommon: 34, rare: 16 };
/** The starting book: five Quill Slashes, four Ink Wards, one Turn the Page. */
export const STARTING_DECK = [
  'quill-slash', 'quill-slash', 'quill-slash', 'quill-slash', 'quill-slash',
  'ink-ward', 'ink-ward', 'ink-ward', 'ink-ward',
  'turn-the-page',
];

/** All defined cards keyed by id, frozen so the tables cannot drift at run time. */
export const ALL_CARDS = Object.freeze({ ...CARDS.common, ...CARDS.uncommon, ...CARDS.rare });

/** The card of an id, or null when the id names none. */
export function cardById(id) {
  return ALL_CARDS[id] ?? null;
}

/** The (id, card) pairs of every card a reward or the shop may offer, in a stable order. */
export function offerableCards() {
  return [
    ...Object.keys(CARDS.common).filter((id) => !STARTING_DECK.includes(id)).map((id) => [id, CARDS.common[id]]),
    ...Object.keys(CARDS.uncommon).map((id) => [id, CARDS.uncommon[id]]),
    ...Object.keys(CARDS.rare).map((id) => [id, CARDS.rare[id]]),
  ];
}

/** A rarity drawn by weight from rng. */
export function rollRarity(rng) {
  const total = RARITY_WEIGHTS.common + RARITY_WEIGHTS.uncommon + RARITY_WEIGHTS.rare;
  let roll = rng.rand() * total;
  for (const rarity of RARITIES) {
    roll -= RARITY_WEIGHTS[rarity];
    if (roll < 0) return rarity;
  }
  return 'common';
}

/** The +upgrade of a base card: a fresh object faithful to the table's upgrade rules. */
export function upgradedCard(baseId) {
  const base = cardById(baseId);
  if (base === null) return null;
  const ops = base.resolve.map((op) => upgradeOp(op, base.type));
  const cost = base.cost;
  return {
    ...base,
    id: `${baseId}+`,
    name: `${base.name}+`,
    resolve: ops,
    upgrade: true,
    upgraded: true,
    // The delta the face prints: "+3" on a Blade, "+3" on a Ward, "+1" on a Rite's status/mark.
    upgradedDelta: upgradedDeltaOf(base),
  };
}

/** The "+N" badge an upgraded card shows, from its base's biggest op. */
function upgradedDeltaOf(base) {
  let byType = 3;
  if (base.type === 'Rite') {
    const hasStatus = base.resolve.some((op) => ['mark', 'chill', 'kindle', 'kindleAll', 'heal'].includes(op[0]));
    byType = hasStatus ? 1 : 1;
  }
  return `+${byType}`;
}

/** One resolve step's + upgrade, per the spec: Blades +3 damage, Wards +3 block, Rites +1 status or +1 card. */
function upgradeOp(op, type) {
  const [kind, a, b] = op;
  if (type === 'Blade') {
    if (kind === 'dmg') return ['dmg', a + 3];
    if (kind === 'volley' || kind === 'dmgMarked') return op;
    return op;
  }
  if (type === 'Ward') {
    if (kind === 'block') return ['block', a + 3];
    if (kind === 'blockPerBeast') return ['blockPerBeast', a + 3, b];
    return op;
  }
  if (kind === 'draw') return ['draw', a + 1];
  if (kind === 'mark' || kind === 'chill' || kind === 'kindle' || kind === 'kindleAll') return [kind, a + 1];
  if (kind === 'heal') return ['heal', a + 2];
  return op;
}
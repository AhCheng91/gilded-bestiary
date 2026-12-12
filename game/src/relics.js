// The relics of the bestiary and their hooks. A relic is a table entry with a `condition`/`effect`
// hook that combat.js walks each turn (on fight start, on a turn start, on a card's damage), plus
// hooks the run uses when a relic is taken. Nothing here draws; render/screens.js and shots.js
// name a relic through its table entry.

export const RELIC_HOOKS = {
  // Wax Seal: start every fight with 3 block.
  'wax-seal': {
    id: 'wax-seal', name: 'Wax Seal', text: 'Start every fight with 3 block.',
    onFightStart(fight) { fight.keeper.block += 3; },
  },
  // Candle Stub: +1 energy on your first turn of a fight.
  'candle-stub': {
    id: 'candle-stub', name: 'Candle Stub', text: '+1 energy on your first turn of a fight.',
    onTurnStart(fight) { if (fight.turn === 1) fight.keeper.energy += 1; },
  },
  // Inkwell: hand size 6.
  inkwell: {
    id: 'inkwell', name: 'Inkwell', text: 'Hand size 6.',
    handSize(fight) { return fight.keeper.handSize + 1; },
  },
  // Gilded Clasp: +15 max HP when taken.
  'gilded-clasp': {
    id: 'gilded-clasp', name: 'Gilded Clasp', text: '+15 max HP when taken.',
    onTaken(run) { run.maxHp += 15; run.hp += 15; },
  },
  // Antler Charm: +1 damage on every Blade.
  'antler-charm': {
    id: 'antler-charm', name: 'Antler Charm', text: '+1 damage on every Blade played.',
    onBladeDamage(fight, amount) { return amount + 1; },
  },
  // Field Lens: the first card you play each turn costs 1 less.
  'field-lens': {
    id: 'field-lens', name: 'Field Lens', text: 'The first card you play each turn costs 1 less.',
    onCardCost(fight, cost) { return fight.cardsPlayedThisTurn === 0 && cost > 0 ? cost - 1 : cost; },
  },
};

/** A relic taken into the run. True when it is new; a duplicate pays 25 gold instead. */
export function takeRelic(run, id) {
  if (run.relics.includes(id)) {
    run.gold += 25;
    return false;
  }
  run.relics.push(id);
  const hook = RELIC_HOOKS[id];
  if (hook && hook.onTaken) hook.onTaken(run);
  return true;
}

/** The relic's display view: { id, name, text }. */
export function relicView(id) {
  const hook = RELIC_HOOKS[id];
  return hook ? { id, name: hook.name, text: hook.text } : { id, name: id, text: '' };
}

/** Whether the run holds the relic. */
export function hasRelic(run, id) {
  return run.relics.includes(id);
}

/** The run's hand size, Inkwell raising it to 6. */
export function handSizeOf(run) {
  return run.relics.includes('inkwell') ? 6 : 5;
}

/** Every relic's name and text, for the room panels that list them. */
export const RELICS = Object.fromEntries(
  Object.entries(RELIC_HOOKS).map(([id, hook]) => [id, { id, name: hook.name, text: hook.text }]),
);
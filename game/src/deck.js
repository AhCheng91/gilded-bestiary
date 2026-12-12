// The deck: the run's master list of cards and a fight's working piles (draw/hand/discard/
// exhaust), shuffled by an RNG passed in — a fight's shuffle is deterministic from the run's
// seed, so the same seed always draws the same hand. Offers (rewards, the shop) and upgrades
// live here too. No drawing.

import { CARDS, RARITY_WEIGHTS, STARTING_DECK } from './cards.js';

/** Create the run's master deck from the starting cards. */
export function createDeck() {
  return { cards: STARTING_DECK.slice() };
}

/** A fight's working piles, seeded with a shuffled copy of the master deck. */
export function createPiles(masterCards, rng) {
  const draw = masterCards.slice();
  shuffle(draw, rng);
  return { draw, hand: [], discard: [], exhaust: [] };
}

/** Fisher–Yates over an array, driven by `rng`'s int(). */
export function shuffle(array, rng) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = rng.int(i + 1);
    const swap = array[i];
    array[i] = array[j];
    array[j] = swap;
  }
  return array;
}

/** Refill the draw pile from the discard, shuffled. Call only when the draw pile is empty. */
function refillDraw(piles, rng) {
  piles.draw = piles.discard;
  piles.discard = [];
  shuffle(piles.draw, rng);
}

/** Draw up to `n` cards into the hand, shuffling the discard back as the pile runs out. */
export function drawCards(piles, n, rng) {
  for (let i = 0; i < n; i += 1) {
    if (piles.draw.length === 0) refillDraw(piles, rng);
    if (piles.draw.length === 0) return;
    piles.hand.push(piles.draw.pop());
  }
}

/** Discard every card in the hand. */
export function discardHand(piles) {
  while (piles.hand.length > 0) piles.discard.push(piles.hand.pop());
}

/** Discard the hand card at `index`, returning it. */
export function discardAt(piles, index) {
  const card = piles.hand.splice(index, 1)[0];
  piles.discard.push(card);
  return card;
}

/** Exhaust the hand card at `index`, returning it. */
export function exhaustAt(piles, index) {
  return piles.hand.splice(index, 1)[0];
}

/** The sizes of the draw, discard and exhaust piles, for the HUD. */
export function pileSizes(piles) {
  return { draw: piles.draw.length, discard: piles.discard.length, exhaust: piles.exhaust.length };
}

// ---------------------------------------------------------------- offers and upgrade

const COMMONS = Object.keys(CARDS.common).filter((id) => !STARTING_DECK.includes(id));
const UNCOMMONS = Object.keys(CARDS.uncommon);
const RARES = Object.keys(CARDS.rare);
const BY_RARITY = { common: COMMONS, uncommon: UNCOMMONS, rare: RARES };

/** One card of a rarity drawn by weight. */
function rollRarity(rng) {
  const total = RARITY_WEIGHTS.common + RARITY_WEIGHTS.uncommon + RARITY_WEIGHTS.rare;
  let roll = rng.rand() * total;
  for (const rarity of ['common', 'uncommon', 'rare']) {
    roll -= RARITY_WEIGHTS[rarity];
    if (roll < 0) return rarity;
  }
  return 'common';
}

/** `count` distinct card offers, each a { id } with an id never offered twice in the batch. */
export function offerCards(rng, count) {
  const offers = [];
  const used = new Set();
  while (offers.length < count) {
    const rarity = rollRarity(rng);
    const pool = BY_RARITY[rarity];
    const id = pool[rng.int(pool.length)];
    if (!used.has(id)) {
      used.add(id);
      offers.push({ id });
    }
  }
  return offers;
}

/** Add a card to the deck. */
export function addCard(run, id) {
  run.deck.cards.push(id);
}

/** Upgrade the deck card at `index` to its + version. */
export function upgradeCardAt(run, index) {
  run.deck.cards[index] = `${run.deck.cards[index]}+`;
}
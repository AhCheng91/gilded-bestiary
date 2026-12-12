// The single mutable run state: hp, maxHp, gold, renown, the deck, relics, act, floor, node,
// the room offers and the bestiary log. The run object is the game's one piece of mutable
// state: every module reads it, and run.js (with its room handlers) is the only module that
// changes it. No drawing.

import { REWARDS, RUN } from './config.js';
import { isAfight, roomBeasts, createRoute, gatePreview } from './map.js';
import { createDeck, offerCards } from './deck.js';
import { cardById } from './cards.js';
import { RELIC_HOOKS, takeRelic } from './relics.js';
import { createRng } from './rng.js';

/** A fresh run for a seed: the route generated, the deck dealt, the log empty. */
export function createRun(seed) {
  const seedNum = seed | 0;
  const rng = createRng(seedNum);
  const route = createRoute(seedNum, rng);
  return {
    seed: seedNum,
    seedText: String(seedNum),
    rng,
    route,
    act: 1,
    floor: 0,
    nodeIndex: 0,
    node: null,
    hp: RUN.startHp,
    maxHp: RUN.maxHp,
    gold: RUN.startGold,
    renown: 0,
    deck: createDeck(),
    relics: [],
    offers: [],
    nodeBeasts: [],
    shop: null,
    over: false,
    victory: false,
    log: { beasts: [], cardsPlayed: 0, floorsWalked: 0 },
  };
}

/** The current room, or null before the first travel. */
export function currentRoom(run) {
  return run.node;
}

/**
 * Travel to the room at `nodeIndex` on the floor below. The run opens by travelling to act 1
 * floor 0's skirmish (beginRun); after that each travel descends one floor. The room's fight
 * beasts are rolled when it is a fight. Returns the room travelled to.
 */
export function travel(run, nodeIndex) {
  const nextFloor = run.floor + 1;
  if (nextFloor >= RUN.floorsPerAct) return null;
  const floors = run.route[run.act - 1].floors;
  const room = floors[nextFloor].rooms[nodeIndex];
  run.floor = nextFloor;
  run.act = 1 + Math.floor(nextFloor / RUN.floorsPerAct);
  run.nodeIndex = nodeIndex;
  run.node = room;
  run.log.floorsWalked += 1;
  if (isAfight(room.kind)) run.nodeBeasts = roomBeasts(run.act, room.kind, run.rng);
  return room;
}

/** The run's opening: enter the floor-0 skirmish of act 1. */
export function beginRun(run) {
  return travel(run, 0);
}

/** Whether the run's current room is a fight. */
export function nodeFights(run) {
  return !!run.node && isAfight(run.node.kind);
}

/** The run's current room's beasts, rolled when it was entered. */
export function nodeBeastsOf(run) {
  return run.nodeBeasts || [];
}

/** The map screen's known future gate, shown on the chart. */
export function mapGateOf(run, act) {
  return gatePreview(act || run.act);
}

/** The reward after a won fight or a vault: gold, and whether cards / a relic are offered. */
export function rewardOf(run, room) {
  const kind = room ? room.kind : 'skirmish';
  const act2 = run.act === 2;
  let gold = 0;
  let cards = false;
  let relic = false;
  if (kind === 'skirmish') {
    const min = act2 ? REWARDS.skirmishGoldMinAct2 : REWARDS.skirmishGoldMin;
    const max = act2 ? REWARDS.skirmishGoldMaxAct2 : REWARDS.skirmishGoldMax;
    gold = min + run.rng.int(max - min + 1);
    cards = true;
  } else if (kind === 'hunt') {
    gold = act2 ? REWARDS.huntGoldAct2 : REWARDS.huntGold;
    cards = true;
    relic = true;
  } else if (kind === 'vault') {
    gold = act2 ? REWARDS.vaultGoldAct2 : REWARDS.vaultGold;
    relic = true;
  }
  return { gold, cards, relic };
}

/** Roll the card offers (and a relic) a reward panel shows. */
export function rollOffers(run, reward, room) {
  const offers = reward.cards ? offerCards(run.rng, REWARDS.cardOffer) : [];
  let relicId = null;
  if (reward.relic) relicId = rollRelic(run);
  return { offers, relicId };
}

/** A relic the run does not already hold, or any relic when it holds them all. */
function rollRelic(run) {
  const ids = Object.keys(RELIC_HOOKS);
  const fresh = ids.filter((id) => !run.relics.includes(id));
  const pool = fresh.length > 0 ? fresh : ids;
  return pool[run.rng.int(pool.length)];
}

/** Roll the shop's stock: three cards, a relic and a bandage with their prices. */
export function rollShop(run) {
  const cards = offerCards(run.rng, 3);
  const relicId = rollRelic(run);
  const lift = run.act === 2 ? REWARDS.charterAct2Lift : 0;
  const cardPrices = [
    REWARDS.charterCardPrices[0],
    REWARDS.charterCardPrices[1] + run.rng.int(REWARDS.charterCardPriceMax - REWARDS.charterCardPrices[1] + 1),
    REWARDS.charterCardPrices[2] + run.rng.int(REWARDS.charterCardPriceMax - REWARDS.charterCardPrices[2] + 1),
  ].map((p) => p + lift);
  return {
    cards, relicId, cardPrices,
    relicPrice: REWARDS.charterRelicPrice + (run.act === 2 ? REWARDS.charterRelicPriceAct2 - REWARDS.charterRelicPrice : 0),
    bandagePrice: REWARDS.bandagePrice,
    bandageHeal: run.act === 2 ? REWARDS.bandageAct2Heal : REWARDS.bandageHeal,
  };
}

/** The great beast the run's current act is approaching — name and HP for the chart's preview. */
export function gatePreviewOf(run) {
  return gatePreview(run.act);
}

/** Accept a fight's reward: the gold, the chosen card and the relic when offered. */
export function takeReward(run, reward, choice) {
  run.gold += reward.gold;
  if (choice && choice.cardId && reward.cards) {
    run.deck.cards.push(choice.cardId);
    const def = cardById(choice.cardId);
    if (def) run.renown += def.type === 'Rare' ? 20 : 10;
  }
  if (choice && choice.relicId && reward.relic) {
    const fresh = takeRelic(run, choice.relicId);
    run.renown += fresh ? 25 : 5;
  }
  if (reward.gold > 0) run.renown += Math.floor(reward.gold / 5);
  if (run.node && isAfight(run.node.kind)) {
    run.log.beasts.push(...run.nodeBeasts.slice());
  }
}

/** Study's choices: heal a fifth of max HP, or upgrade one deck card. */
export function studyHeal(run) {
  const amount = Math.max(1, Math.round(run.maxHp * REWARDS.studyHeal));
  run.hp = Math.min(run.maxHp, run.hp + amount);
  run.renown += 10;
  return amount;
}

/** Upgrade the deck card at `index` to its + version. */
export function upgradeCard(run, index) {
  run.deck.cards[index] = `${run.deck.cards[index]}+`;
  run.renown += 15;
}

/** Buy from the shop: a card, the relic or the bandage. Returns whether the purchase happened. */
export function buyShop(run, what) {
  const shop = run.shop;
  if (!shop) return false;
  if (what.kind === 'card') {
    const price = shop.cardPrices[what.index];
    const cardId = shop.cards[what.index] && shop.cards[what.index].id;
    if (!cardId || run.gold < price) return false;
    run.gold -= price;
    run.deck.cards.push(cardId);
    run.renown += 8;
    return true;
  }
  if (what.kind === 'relic') {
    if (run.gold < shop.relicPrice) return false;
    run.gold -= shop.relicPrice;
    const fresh = takeRelic(run, shop.relicId);
    run.renown += fresh ? 25 : 5;
    return true;
  }
  if (what.kind === 'bandage') {
    if (run.gold < shop.bandagePrice) return false;
    run.gold -= shop.bandagePrice;
    run.hp = Math.min(run.maxHp, run.hp + REWARDS.bandageHeal);
    run.renown += 4;
    return true;
  }
  return false;
}

/** The rooms of the current floor, for the map. */
export function currentFloorRooms(run) {
  return run.route[run.act - 1].floors[run.floor].rooms;
}

/** The rooms the run has entered, floor by floor (for the chart's wax stamps). */
export function visitedRoomIds(run) {
  const ids = [];
  for (let act = 1; act <= run.act; act += 1) {
    const maxFloor = act === run.act ? run.floor : RUN.floorsPerAct - 1;
    for (let floor = 0; floor <= maxFloor; floor += 1) {
      const rooms = run.route[act - 1].floors[floor].rooms;
      ids.push(...rooms.slice(0, act === run.act && floor === run.floor ? run.nodeIndex + 1 : rooms.length));
    }
  }
  return new Set(ids);
}
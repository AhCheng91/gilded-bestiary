// The static screens and the room panels: the leather book cover (title), the reward panel, the
// study (heal or upgrade), the charter (shop), the vault, the deck view (D) and the run summary.
// These paint the run state; they never change it.

import { FIELD, FONT_DISPLAY, FONT_SANS, OFFER_CARD, PANEL, PALETTE, RUN } from '../config.js';
import { cardById, upgradedCard } from '../cards.js';
import { RELICS } from '../relics.js';
import { drawCard } from './cards.js';
import { drawWaxSeal } from './cards.js';
import { ACTS } from '../config.js';
import { ROOM_KINDS } from '../map.js';

/** The title: a leather cover with the gold title, a beast embossed, and the press-any-key hint. */
export function drawTitle(context, time) {
  // The cover.
  context.fillStyle = '#2a1f1c';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.strokeStyle = PALETTE.sealGold;
  context.lineWidth = 6;
  context.strokeRect(24, 24, FIELD.width - 48, FIELD.height - 48);
  context.strokeStyle = PALETTE.sealGold;
  context.lineWidth = 2;
  context.strokeRect(40, 40, FIELD.width - 80, FIELD.height - 80);
  // The embossed woodcut beast: the Hollow Stag, centred behind the title.
  drawEmbossedStag(context, FIELD.width / 2, 250, time);
  context.fillStyle = PALETTE.sealGold;
  context.font = `700 68px ${FONT_DISPLAY}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('GILDED BESTIARY', FIELD.width / 2, 470);
  context.fillStyle = PALETTE.parchment;
  context.font = `400 26px ${FONT_DISPLAY}`;
  context.fillText('an inked descent', FIELD.width / 2, 528);
  context.font = `600 20px ${FONT_SANS}`;
  const blink = Math.sin(time * 2) > -0.3;
  if (blink) {
    context.fillStyle = PALETTE.sealGold;
    context.fillText('press any key', FIELD.width / 2, 620);
  }
  context.fillStyle = PALETTE.parchment;
  context.font = `600 14px ${FONT_SANS}`;
  context.fillText('A deckbuilder of the Hollow Wood and the Mirefen', FIELD.width / 2, 660);
}

/** The woodencover's stag: a few inked silhouette polygons. */
function drawEmbossedStag(context, cx, cy, time) {
  context.save();
  context.globalAlpha = 0.16;
  context.strokeStyle = PALETTE.sealGold;
  context.fillStyle = PALETTE.sealGold;
  context.lineWidth = 3;
  const s = 150;
  // Body.
  context.beginPath();
  context.moveTo(cx - s * 0.8, cy);
  context.quadraticCurveTo(cx + s * 0.4, cy - s * 0.3, cx + s * 0.6, cy - s * 0.2);
  context.quadraticCurveTo(cx + s * 0.8, cy, cx + s * 0.55, cy + s * 0.15);
  context.quadraticCurveTo(cx - s * 0.2, cy + s * 0.2, cx - s * 0.8, cy);
  context.fill();
  // Neck and head.
  context.beginPath();
  context.moveTo(cx + s * 0.55, cy - s * 0.2);
  context.lineTo(cx + s * 0.75, cy - s * 0.5);
  context.lineTo(cx + s * 0.8, cy - s * 0.45);
  context.lineTo(cx + s * 0.6, cy - s * 0.25);
  context.stroke();
  // Antlers.
  context.beginPath();
  context.moveTo(cx + s * 0.72, cy - s * 0.48);
  context.lineTo(cx + s * 0.4, cy - s * 1.15);
  context.lineTo(cx + s * 0.75, cy - s * 0.9);
  context.lineTo(cx + s * 0.8, cy - s * 1.2);
  context.stroke();
  context.restore();
}

/** The run summary: THE BOOK CLOSES or THE RUN ENDS, renown, floors, beasts, cards played, R. */
export function drawSummary(context, run) {
  context.fillStyle = PALETTE.plumTable;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = PALETTE.parchment;
  context.font = `700 54px ${FONT_DISPLAY}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const title = run.victory ? 'THE BOOK CLOSES' : 'THE RUN ENDS';
  context.fillText(title, FIELD.width / 2, 160);
  context.strokeStyle = PALETTE.sealGold;
  context.lineWidth = 3;
  const mid = FIELD.width / 2;
  context.beginPath();
  context.moveTo(mid - 220, 210); context.lineTo(mid + 220, 210);
  context.stroke();
  context.font = `700 32px ${FONT_SANS}`;
  const lines = [
    `RENOWN ${run.renown}`,
    `FLOORS ${run.log.floorsWalked}`,
    `BEASTS INKED ${run.log.beasts.length}`,
    `CARDS PLAYED ${run.log.cardsPlayed || 0}`,
  ];
  lines.forEach((line, i) => {
    context.fillText(line, mid, 280 + i * 44);
  });
  const seedLine = `seed ${run.seedText}`;
  context.font = `600 16px ${FONT_SANS}`;
  context.fillStyle = PALETTE.fogLight;
  context.fillText(seedLine, mid, 520);
  context.fillStyle = PALETTE.parchment;
  context.font = `600 20px ${FONT_SANS}`;
  context.fillText('press R to begin again', mid, 600);
}

/** The reward panel: three cards, the gold, a relic, and Skip. `opts.hover` lifts the hovered
 *  offer; `opts.fly` draws the chosen card flying into the deck counter. */
export function drawReward(context, run, reward, offers, relicId, opts) {
  opts = opts || {};
  drawParchmentPanel(context, 'REWARD');
  const hoverIndex = opts.hoverIndex ?? -1;

  // The gold bag.
  context.save();
  const goldLine = reward && reward.gold > 0 ? `GOLD ${reward.gold}` : 'GOLD';
  context.fillStyle = PALETTE.parchment;
  context.font = `700 24px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText(goldLine, FIELD.width / 2, 130);
  context.restore();

  // The three offered cards.
  const cards = offers;
  const n = cards.length;
  const gap = OFFER_CARD.gap;
  const total = n * OFFER_CARD.width + (n - 1) * gap;
  let x = (FIELD.width - total) / 2;
  for (let i = 0; i < n; i += 1) {
    const cardId = cards[i] && cards[i].id;
    if (!cardId) continue;
    const hover = i === hoverIndex;
    drawCard(context, cardId, x, OFFER_CARD.top, OFFER_CARD.width, OFFER_CARD.height, hover, 0, false);
    // The rarity seal.
    const def = cardById(cardId);
    context.fillStyle = PALETTE.ink;
    context.font = `600 15px ${FONT_SANS}`;
    context.textAlign = 'center';
    context.fillText(def ? def.rarity.toUpperCase() : '', x + OFFER_CARD.width / 2, OFFER_CARD.top + OFFER_CARD.height + 6);
    x += OFFER_CARD.width + gap;
  }

  // The relic, when one is offered.
  if (relicId) {
    const relic = RELICS[relicId];
    const rx = FIELD.width / 2 - 60;
    context.save();
    context.fillStyle = PALETTE.parchmentEdge;
    context.fillRect(rx, 92 + 200 + 20 + 24, 120, 60);
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 2;
    context.strokeRect(rx, 92 + 200 + 20 + 24, 120, 60);
    context.fillStyle = PALETTE.oxblood;
    context.beginPath();
    context.arc(rx + 60, 92 + 200 + 20 + 24 + 30, 22, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.white;
    context.font = `700 14px ${FONT_SANS}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(relic.name ? relic.name[0] : '?', rx + 60, 92 + 200 + 20 + 24 + 30);
    context.restore();
    context.fillStyle = PALETTE.parchment;
    context.font = `600 16px ${FONT_SANS}`;
    context.textAlign = 'center';
    context.textBaseline = 'top';
    context.fillText(`OFFERED: ${relic.name}`, FIELD.width / 2, 92 + 200 + 20 + 88);
  }

  // Skip.
  context.fillStyle = PALETTE.parchment;
  context.font = `600 20px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('SKIP', FIELD.width / 2, 660);

  // The flying card, when one was chosen: it arcs into the deck counter.
  if (opts.fly) flyDraw(context, opts.fly, opts.time ?? 0);
}

/** Draw the flying card (a reward choice racing to the deck counter). */
function flyDraw(context, fly, time) {
  if (fly.start > time) return;
  const t = Math.min(1, (time - fly.start) / 0.6);
  const ease = 1 - (1 - t) * (1 - t);
  const x = fly.from.x + (fly.to.x - fly.from.x) * ease;
  const y = fly.from.y + (fly.to.y - fly.from.y) * ease;
  const s = 1 - 0.4 * ease;
  context.save();
  context.globalAlpha = 1 - t * t;
  drawCard(context, fly.cardId, x - (fly.width * s) / 2, y - (fly.height * s) / 2, fly.width * s, fly.height * s, false, time, true);
  context.restore();
}

/** The parchment behind the room screens. */
function drawParchmentPanel(context, title) {
  context.fillStyle = PALETTE.plumTable;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  const x = PANEL.x;
  const y = PANEL.y;
  const w = PANEL.width;
  const h = PANEL.height;
  context.fillStyle = PALETTE.parchmentEdge;
  context.fillRect(x + 6, y + 8, w, h);
  context.fillStyle = PALETTE.parchment;
  context.fillRect(x, y, w, h);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 4;
  context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  context.fillStyle = PALETTE.ink;
  context.font = `700 25px ${FONT_DISPLAY}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText(title, FIELD.width / 2, y + 20);
  // The rule sits clear of the title's descenders.
  context.strokeStyle = PALETTE.oxblood;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x + 40, y + 66); context.lineTo(x + w - 40, y + 66);
  context.stroke();
}

/** The study: heal 20% or upgrade a card. */
export function drawStudy(context, run, upgradeIndex, hoverIndex) {
  drawParchmentPanel(context, 'STUDY');
  context.fillStyle = PALETTE.ink;
  context.font = `600 20px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText('Choose a study: heal, or leaf back and sharpen a page.', PANEL.x + PANEL.width / 2, PANEL.y + 96);
  // The heal choice.
  const bx = PANEL.x + 30;
  const by = PANEL.y + 150;
  context.fillStyle = PALETTE.parchmentEdge;
  context.fillRect(bx, by, PANEL.width - 60, 52);
  context.strokeStyle = hoverIndex === 0 ? PALETTE.sealGold : PALETTE.ink;
  context.lineWidth = hoverIndex === 0 ? 3 : 2;
  context.strokeRect(bx, by, PANEL.width - 60, 52);
  context.fillStyle = PALETTE.ink;
  context.font = `700 18px ${FONT_SANS}`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  const healAmt = Math.max(1, Math.round(run.maxHp * 0.2));
  context.fillText(`REST — heal ${healAmt} HP (${run.hp}/${run.maxHp})`, bx + 16, by + 26);
  // The upgrade grid (the first 8 deck cards).
  context.fillStyle = PALETTE.ink;
  context.font = `600 18px ${FONT_SANS}`;
  context.textAlign = 'left';
  context.fillText('Sharpen a page:', bx, by + 90);
  const cols = 4;
  const cellW = (PANEL.width - 60 - 12) / cols;
  const cellY = by + 110;
  const cardIn = 52;
  const count = Math.min(run.deck.cards.length, cols * 2);
  for (let i = 0; i < count; i += 1) {
    const cx = bx + (i % cols) * cellW;
    const cy = cellY + Math.floor(i / cols) * (cardIn + 10);
    const id = run.deck.cards[i];
    const alreadyUpgraded = id.endsWith('+');
    context.fillStyle = PALETTE.parchmentEdge;
    context.fillRect(cx, cy, cellW - 8, cardIn);
    context.strokeStyle = i === hoverIndex ? PALETTE.sealGold : PALETTE.ink;
    context.lineWidth = i === hoverIndex ? 3 : 1.5;
    context.strokeRect(cx, cy, cellW - 8, cardIn);
    context.fillStyle = PALETTE.ink;
    context.font = `700 14px ${FONT_SANS}`;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    const def = cardById(id);
    // The upgrade shows on the card itself: name+, plus a +3 (or +1) chip on the face.
    if (!alreadyUpgraded) {
      const up = upgradedCard(id);
      if (up) drawCard(context, `${id}+`, cx, cy, cellW - 8, cardIn, false, 0, true);
      else context.fillText(def ? def.name : id, cx + 8, cy + cardIn / 2);
    } else {
      context.fillText(def ? def.name : id, cx + 8, cy + cardIn / 2);
      context.fillStyle = PALETTE.oxblood;
      context.font = `700 11px ${FONT_SANS}`;
      context.fillText('already +', cx + cellW - 8, cy + cardIn / 2);
    }
  }
  context.font = `600 15px ${FONT_SANS}`;
  context.fillStyle = PALETTE.inkSoft;
  context.textAlign = 'center';
  context.fillText('Click a card to upgrade it · click REST to heal.', PANEL.x + PANEL.width / 2, PANEL.y + PANEL.height - 34);
}

/** The charter: the shop with three cards, a relic and a bandage. */
export function drawCharter(context, run) {
  drawParchmentPanel(context, 'CHARTER');
  const shop = run.shop;
  if (!shop) return;
  context.fillStyle = PALETTE.ink;
  context.font = `700 18px ${FONT_SANS}`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.fillText(`GOLD ${run.gold}`, PANEL.x + 30, PANEL.y + 96);
  context.font = `600 16px ${FONT_SANS}`;
  context.fillText('Buy from the charter:', PANEL.x + 30, PANEL.y + 122);
  const bw = (PANEL.width - 90) / 3;
  const by = PANEL.y + 148;
  for (let i = 0; i < 3; i += 1) {
    const bx = PANEL.x + 30 + i * (bw + 8);
    const id = shop.cards[i] && shop.cards[i].id;
    context.fillStyle = PALETTE.parchmentEdge;
    context.fillRect(bx, by, bw, 96);
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 2;
    context.strokeRect(bx, by, bw, 96);
    const def = id ? cardById(id) : null;
    context.fillStyle = PALETTE.ink;
    context.font = `700 14px ${FONT_SANS}`;
    context.textAlign = 'center';
    context.fillText(def ? def.name : '—', bx + bw / 2, by + 12);
    if (id) drawWaxSeal(context, bx + 18, by + 46, 12, shop.cardPrices[i]);
    context.fillStyle = PALETTE.inkSoft;
    context.font = `600 14px ${FONT_SANS}`;
    context.fillText(`${shop.cardPrices[i]} gold`, bx + bw / 2, by + 80);
  }
  // The relic.
  let ry = by + 110;
  const relic = RELICS[shop.relicId];
  context.fillStyle = PALETTE.parchmentEdge;
  context.fillRect(PANEL.x + 30, ry, PANEL.width - 60, 52);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 2;
  context.strokeRect(PANEL.x + 30, ry, PANEL.width - 60, 52);
  context.fillStyle = PALETTE.ink;
  context.font = `700 16px ${FONT_SANS}`;
  context.textAlign = 'left';
  context.fillText(`RELIC: ${relic ? relic.name : ''}`, PANEL.x + 46, ry + 26);
  context.fillText(`90 gold`, PANEL.x + PANEL.width - 90, ry + 26);
  ry += 64;
  // The bandage.
  context.fillStyle = PALETTE.parchmentEdge;
  context.fillRect(PANEL.x + 30, ry, PANEL.width - 60, 52);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 2;
  context.strokeRect(PANEL.x + 30, ry, PANEL.width - 60, 52);
  context.fillStyle = PALETTE.ink;
  context.fillText(`BANDAGE (+${shop.bandageHeal ?? 15} HP)`, PANEL.x + 46, ry + 26);
  context.fillText(`${shop.bandagePrice} gold`, PANEL.x + PANEL.width - 90, ry + 26);
  context.font = `600 15px ${FONT_SANS}`;
  context.fillStyle = PALETTE.inkSoft;
  context.textAlign = 'center';
  context.fillText('Click a row to buy · click the door to leave.', PANEL.x + PANEL.width / 2, PANEL.y + PANEL.height - 20);
}

/** The vault: a relic and 20 gold. */
export function drawVault(context, run, offers) {
  drawParchmentPanel(context, 'VAULT');
  context.fillStyle = PALETTE.ink;
  context.font = `700 26px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('+20 GOLD', FIELD.width / 2, PANEL.y + 120);
  // The relic card.
  const relicId = offers && offers.relicId;
  if (relicId) {
    const relic = RELICS[relicId];
    const cx = FIELD.width / 2;
    context.fillStyle = PALETTE.parchmentEdge;
    context.fillRect(cx - 140, PANEL.y + 170, 280, 120);
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 2;
    context.strokeRect(cx - 140, PANEL.y + 170, 280, 120);
    context.fillStyle = PALETTE.oxblood;
    context.beginPath();
    context.arc(cx, PANEL.y + 230, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.white;
    context.font = `700 16px ${FONT_SANS}`;
    context.fillText(String(relic.name ? relic.name.charCodeAt(0) % 10 : '?'), cx, PANEL.y + 230);
    context.fillStyle = PALETTE.ink;
    context.font = `600 16px ${FONT_SANS}`;
    context.fillText(relic.name, cx, PANEL.y + 230 + 52);
  }
  context.fillStyle = PALETTE.inkSoft;
  context.font = `600 16px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText('Click to take the vault.', FIELD.width / 2, PANEL.y + PANEL.height - 60);
}

/** The deck view (D): every card in a scrolling grid. */
export function drawDeck(context, run, scroll) {
  context.fillStyle = PALETTE.plumTable;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = PALETTE.parchment;
  context.font = `700 40px ${FONT_DISPLAY}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText('THE BESTIARY', FIELD.width / 2, 24);
  const count = run.deck.cards.length;
  context.fillStyle = PALETTE.fogLight;
  context.font = `600 18px ${FONT_SANS}`;
  context.fillText(`${count} pages — press D or ESC to close`, FIELD.width / 2, 78);
  const cols = 5;
  const gap = 18;
  const startX = 76;
  const cardW = OFFER_CARD.width * 0.74;
  const cardH = OFFER_CARD.height * 0.74;
  const top = 120 - (scroll || 0);
  for (let i = 0; i < count; i += 1) {
    const x = startX + (i % cols) * (cardW + gap);
    const y = top + Math.floor(i / cols) * (cardH + gap);
    if (y < -cardH - 40 || y > FIELD.height) continue;
    drawCard(context, run.deck.cards[i], x, y, cardW, cardH, false, 0);
  }
  context.fillStyle = PALETTE.parchment;
  context.font = `600 16px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'bottom';
  context.fillText('scroll to read the whole book', FIELD.width / 2, FIELD.height - 16);
}
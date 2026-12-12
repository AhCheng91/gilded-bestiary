// The combat HUD: the top strip (act/floor, renown, gold and deck, the END TURN button), the
// Keeper's wax-seal medallion with HP bar and block badge, the beasts' HP bars, intent banners
// and status pills, the hand fan, the energy orb, the pile counts and the one-line event ribbon.
// Reads the fight and its drained events; nothing here changes game state.

import { INTENT_META } from '../beasts.js';
import { drawBeast } from './beasts.js';
import { drawCard } from './cards.js';
import { BEASTS, KEEPER, PILES, ENERGY, ENERGY_INK, FIELD, HAND, FONT_DISPLAY, FONT_SANS, PALETTE, TOP } from '../config.js';
import { alive, drainEvents, pileCounts } from '../combat.js';

/** The HUD's own state: running time, damage popups and the ribbon line. */
export function createHud() {
  return { time: 0, popups: [], ribbon: '', shakePending: 0, hoverIndex: -1, hoverEndTurn: false };
}

/** Consume the fight's events into popups and the ribbon; reports the heaviest shake. */
export function consumeEvents(hud, fight) {
  const { events, ribbon } = fight ? drainEvents(fight) : { events: [], ribbon: null };
  if (ribbon) hud.ribbon = ribbon;
  let shake = 0;
  for (const event of events) {
    if (event.kind === 'hit') {
      const isKeeper = event.target === fight.keeper;
      const x = isKeeper ? KEEPER.centreX : (event.target.screenX ?? 500);
      const y = isKeeper ? KEEPER.centreY + 24 : (event.target.screenY ?? 430);
      if (event.amount > 0) pushPopup(hud, x, y, `-${event.amount}`, event.amount > 9 ? '#d8402f' : '#e0653f');
      if (isKeeper && event.amount >= 8) shake = Math.max(shake, Math.min(14, event.amount));
    } else if (event.kind === 'block') {
      if (event.target !== fight.keeper) pushPopup(hud, event.target.screenX ?? 500, (event.target.screenY ?? 430) - 24, `+${event.amount}`, PALETTE.teal);
    } else if (event.kind === 'heal') {
      pushPopup(hud, event.target.screenX ?? 250, (event.target.screenY ?? 430) - 16, `+${event.amount}`, PALETTE.lifeGreen);
    } else if (event.kind === 'buff') {
      pushPopup(hud, event.target.screenX ?? 500, (event.target.screenY ?? 430) - 44, `+${event.amount} STR`, PALETTE.oxblood);
    }
  }
  hud.shakePending = shake;
  return shake;
}

function pushPopup(hud, x, y, text, color) {
  if (hud.popups.length > 12) hud.popups.shift();
  hud.popups.push({ x, y, text, color, t: 0 });
}

/** Age the popups; a popup rises and fades over one second. */
export function tickHud(hud, delta) {
  hud.time += delta;
  const aliveList = [];
  for (const popup of hud.popups) {
    popup.t += delta;
    if (popup.t < 1) aliveList.push(popup);
  }
  hud.popups = aliveList;
  if (hud.shakePending) {
    hud.shakeStart = hud.time;
    hud.shakeAmount = hud.shakePending;
    hud.shakePending = 0;
  }
}

/** The offset of the field for a screen shake that decays over 0.3 s. */
export function shakeOffset(hud) {
  if (!hud.shakeAmount) return { x: 0, y: 0 };
  const t = hud.time - hud.shakeStart;
  if (t > 0.3) { hud.shakeAmount = 0; return { x: 0, y: 0 }; }
  const k = (1 - t / 0.3);
  return { x: (Math.random() * 2 - 1) * hud.shakeAmount * k, y: (Math.random() * 2 - 1) * hud.shakeAmount * k * 0.6 };
}

/** Draw the whole combat frame (already inside the field transform). */
export function drawCombat(context, run, fight, hud) {
  drawTopStrip(context, run, fight);
  drawKeeper(context, run, fight);
  drawBeasts(context, fight, hud);
  drawBeastBodies(context, fight, hud);
  drawHand(context, fight, hud);
  drawEnergy(context, fight);
  drawPiles(context, fight);
  drawRibbon(context, hud);
  drawPopups(context, hud);
  drawEndTurn(context, fight, hud);
}

/** The top strip: act/floor left, renown centre-left, gold + deck centre-right, END TURN right. */
function drawTopStrip(context, run, fight) {
  context.save();
  context.fillStyle = PALETTE.fog;
  context.fillRect(0, 0, FIELD.width, TOP.height);
  context.fillStyle = PALETTE.plum;
  context.fillRect(0, TOP.height - 2, FIELD.width, 2);
  context.fillStyle = PALETTE.parchment;
  context.font = `700 21px ${FONT_DISPLAY}`;
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  const actName = run.act === 1 ? 'HOLLOW WOOD' : 'MIREFEN';
  context.fillText(`ACT ${run.act} · FLOOR ${run.floor + 1}`, 24, 32);
  context.textAlign = 'center';
  context.fillText(`RENOWN ${run.renown}`, 320, 32);
  context.textAlign = 'right';
  context.font = `600 17px ${FONT_SANS}`;
  context.fillText(`GOLD ${run.gold}`, 920, 32);
  context.fillText(`DECK ${run.deck.cards.length}`, 1000, 32);
  context.restore();
}

/** The Keeper: HP bar, wax-seal medallion, block badge. */
function drawKeeper(context, run, fight) {
  const k = fight.keeper;
  context.save();
  // HP number above the bar.
  context.fillStyle = PALETTE.parchment;
  context.font = `700 19px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'bottom';
  context.fillText(`HP ${k.hp}/${k.maxHp}`, KEEPER.centreX, KEEPER.hpBar.y - 4);
  // The HP bar.
  context.fillStyle = 'rgba(0,0,0,0.5)';
  context.fillRect(KEEPER.hpBar.x - 2, KEEPER.hpBar.y - 2, KEEPER.hpBar.width + 4, KEEPER.hpBar.height + 4);
  const frac = Math.max(0, k.hp / k.maxHp);
  context.fillStyle = frac > 0.3 ? PALETTE.lifeGreen : PALETTE.oxblood;
  context.fillRect(KEEPER.hpBar.x, KEEPER.hpBar.y, KEEPER.hpBar.width * frac, KEEPER.hpBar.height);
  context.strokeStyle = 'rgba(243,230,201,0.5)';
  context.lineWidth = 1.5;
  context.strokeRect(KEEPER.hpBar.x, KEEPER.hpBar.y, KEEPER.hpBar.width, KEEPER.hpBar.height);
  context.restore();

  // The wax-seal medallion.
  const cx = KEEPER.centreX;
  const cy = KEEPER.centreY;
  const r = KEEPER.radius;
  context.save();
  context.beginPath();
  context.arc(cx, cy, r + 6, 0, Math.PI * 2);
  context.fillStyle = PALETTE.plum;
  context.fill();
  context.beginPath();
  context.arc(cx, cy, r, 0, Math.PI * 2);
  context.fillStyle = PALETTE.oxblood;
  context.fill();
  context.strokeStyle = PALETTE.oxbloodDark;
  context.lineWidth = 4;
  context.stroke();
  context.beginPath();
  context.arc(cx, cy, r - 8, 0, Math.PI * 2);
  context.strokeStyle = 'rgba(243,230,201,0.7)';
  context.lineWidth = 2;
  context.stroke();
  // The sigil: a quill-cross.
  context.strokeStyle = PALETTE.sealGold;
  context.lineWidth = 5;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(cx - r * 0.45, cy - r * 0.4);
  context.lineTo(cx + r * 0.45, cy + r * 0.4);
  context.moveTo(cx + r * 0.45, cy - r * 0.4);
  context.lineTo(cx - r * 0.45, cy + r * 0.4);
  context.stroke();
  context.restore();

  // The block badge to the left when block > 0.
  if (k.block > 0) {
    const bx = KEEPER.badgeX;
    const by = KEEPER.badgeY;
    context.save();
    context.translate(bx, by);
    context.beginPath();
    context.moveTo(0, -KEEPER.blockBadge / 2);
    context.lineTo(KEEPER.blockBadge * 0.46, -KEEPER.blockBadge * 0.3);
    context.lineTo(KEEPER.blockBadge * 0.46, KEEPER.blockBadge * 0.18);
    context.lineTo(0, KEEPER.blockBadge / 2);
    context.lineTo(-KEEPER.blockBadge * 0.46, KEEPER.blockBadge * 0.18);
    context.lineTo(-KEEPER.blockBadge * 0.46, -KEEPER.blockBadge * 0.3);
    context.closePath();
    // Block flashes on the shield: a gold rim when it was just hit.
    context.fillStyle = PALETTE.teal;
    context.fill();
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = PALETTE.parchment;
    context.font = `700 19px ${FONT_SANS}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(k.block), 0, 1);
    context.restore();
  }
}

/** A health bar's colour at its fraction (green to gold to crimson). */
function hpColor(frac) {
  return frac > 0.5 ? PALETTE.lifeGreen : frac > 0.25 ? PALETTE.goldCoin : PALETTE.oxblood;
}

/** Draw the beast meta (bars, names, intents, statuses) — separate from the bodies. */
function drawBeasts(context, fight, hud) {
  const beasts = alive(fight);
  const n = beasts.length;
  if (n === 0) return;
  const span = BEASTS.laneMax - BEASTS.laneMin;
  for (let i = 0; i < n; i += 1) {
    const beast = beasts[i];
    const cx = n === 1 ? (BEASTS.laneMin + BEASTS.laneMax) / 2 : BEASTS.laneMin + (span * i) / (n - 1);
    const height = BEASTS.minH + (beast.def.tier === 'boss' ? 1 : 0.6) * (BEASTS.maxH - BEASTS.minH);
    const aspect = beast.def.recipe ? beast.def.recipe.aspect : 1.1;
    const width = height * aspect;
    beast.screenX = cx;
    beast.screenBox = { y: BEASTS.top + 26, width, height };
    beast.screenY = BEASTS.top + 26 + height * 0.55;
    const hpW = BEASTS.hpBar.width;
    const hpX = cx - hpW / 2;
    const hpY = beast.screenBox.y - BEASTS.hpBar.height - 30;
    // HP bar.
    context.save();
    context.fillStyle = 'rgba(0,0,0,0.5)';
    context.fillRect(hpX - 2, hpY - 2, hpW + 4, BEASTS.hpBar.height + 4);
    const frac = Math.max(0, beast.hp / beast.maxHp);
    context.fillStyle = hpColor(frac);
    context.fillRect(hpX, hpY, hpW * frac, BEASTS.hpBar.height);
    context.strokeStyle = 'rgba(243,230,201,0.5)';
    context.lineWidth = 1.5;
    context.strokeRect(hpX, hpY, hpW, BEASTS.hpBar.height);
    context.fillStyle = PALETTE.parchment;
    context.font = `700 15px ${FONT_SANS}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(`${beast.hp}/${beast.maxHp}`, cx, hpY + BEASTS.hpBar.height / 2 + 0.5);
    context.restore();
    // Name.
    context.fillStyle = PALETTE.parchment;
    context.font = `600 17px ${FONT_DISPLAY}`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.fillText(beast.name, cx, hpY - 6);
    // Intent banner + statuses above the bar.
    drawIntentBanner(context, beast, cx, hpY - 46);
    drawStatuses(context, beast, cx, hpY - 74);
  }
}

/** The woodcut bodies, drawn last so a beast overlaps its own meta. */
function drawBeastBodies(context, fight, hud) {
  const beasts = alive(fight);
  for (const beast of beasts) {
    if (beast.screenBox) {
      const box = {
        x: beast.screenX - beast.screenBox.width / 2,
        y: beast.screenBox.y,
        width: beast.screenBox.width,
        height: beast.screenBox.height,
      };
      drawBeast(context, beast, box, hud.time);
    }
  }
}

/** The intent banner: a parchment ribbon, readable at 250 px wide. */
function drawIntentBanner(context, beast, cx, y) {
  const meta = INTENT_META[beast.intent.kind] || INTENT_META.attack;
  const text = beast.intent.kind === 'charge' ? `CHARGE ${beast.intent.n}` : `${meta.label} ${beast.intent.n}`;
  context.save();
  context.font = `700 15px ${FONT_SANS}`;
  const w = Math.max(96, context.measureText(text).width + 84);
  context.lineWidth = 2;
  context.strokeStyle = PALETTE.ink;
  context.fillStyle = PALETTE.parchment;
  context.fillRect(cx - w / 2, y - 17, w, 30);
  context.strokeRect(cx - w / 2, y - 17, w, 30);
  context.fillStyle = PALETTE.oxblood;
  context.fillRect(cx - w / 2 + 6, y - 11, 24, 18);
  drawIntentIcon(context, meta.icon, cx - w / 2 + 18, y + 1, 9);
  context.fillStyle = PALETTE.ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, cx + 14, y + 1);
  context.restore();
}

/** One intent icon on the banner. */
function drawIntentIcon(context, icon, x, y, s) {
  context.save();
  context.translate(x, y);
  context.strokeStyle = PALETTE.parchment;
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.beginPath();
  switch (icon) {
    case 'sword': case 'sword2': {
      context.moveTo(0, -s); context.lineTo(0, s);
      context.moveTo(-s * 0.7, s * 0.1); context.lineTo(s * 0.7, s * 0.1);
      context.moveTo(0, s); context.lineTo(-s * 0.45, s * 1.5);
      context.moveTo(0, s); context.lineTo(s * 0.45, s * 1.5);
      break;
    }
    case 'shield': {
      context.moveTo(0, -s); context.lineTo(s, -s * 0.7); context.lineTo(s, s * 0.2);
      context.lineTo(0, s); context.lineTo(-s, s * 0.2); context.lineTo(-s, -s * 0.7);
      context.closePath();
      break;
    }
    case 'up': {
      context.moveTo(0, s); context.lineTo(0, -s * 0.4);
      context.moveTo(-s * 0.8, s * 0.3); context.lineTo(0, -s * 0.9);
      context.moveTo(0, -s * 0.9); context.lineTo(s * 0.8, s * 0.3);
      break;
    }
    case 'hourglass': {
      context.moveTo(-s * 0.7, -s * 0.9); context.lineTo(s * 0.7, -s * 0.9);
      context.lineTo(-s * 0.7, s * 0.9); context.lineTo(s * 0.7, s * 0.9);
      context.closePath();
      context.moveTo(-s * 0.55, -s * 0.35); context.lineTo(s * 0.55, -s * 0.35);
      break;
    }
    case 'flame': {
      context.moveTo(0, s); context.quadraticCurveTo(s * 0.85, 0, 0, -s); context.quadraticCurveTo(-s * 0.85, 0, 0, s);
      break;
    }
    case 'cross': {
      context.moveTo(0, -s); context.lineTo(0, s); context.moveTo(-s, 0); context.lineTo(s, 0);
      break;
    }
    default:
      break;
  }
  context.stroke();
  context.restore();
}

/** The status pills: MARK / KINDLE / CHILL / STR, each with its number. */
function drawStatuses(context, beast, cx, y) {
  const rows = [];
  if (beast.mark > 0) rows.push(['MARK', beast.mark, '#a34b3a']);
  if (beast.kindle > 0) rows.push(['KINDLE', beast.kindle, '#c96a45']);
  if (beast.chill > 0) rows.push(['CHILL', beast.chill, '#44818a']);
  if (beast.strength > 0) rows.push(['STR', beast.strength, '#b0352e']);
  if (rows.length === 0) return;
  context.save();
  context.font = `700 12px ${FONT_SANS}`;
  const widths = rows.map(([label]) => context.measureText(label).width + 22);
  const total = widths.reduce((s, w) => s + w, 0) + (rows.length - 1) * 6;
  let x = cx - total / 2;
  for (let i = 0; i < rows.length; i += 1) {
    const [label, n, color] = rows[i];
    context.fillStyle = 'rgba(27,22,32,0.78)';
    context.fillRect(x, y - 8, widths[i], 16);
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.strokeRect(x, y - 8, widths[i], 16);
    context.fillStyle = PALETTE.parchment;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(`${label} ${n}`, x + widths[i] / 2, y);
    x += widths[i] + 6;
  }
  context.restore();
}

/** The hand fan at the bottom centre; the hovered card lifts and draws last. */
function drawHand(context, fight, hud) {
  const hand = fight.piles.hand;
  const n = hand.length;
  if (n === 0) return;
  const step = n > 1 ? Math.min(HAND.xStep, (FIELD.width - 40 - HAND.width) / (n - 1)) : HAND.width * 0.34;
  const start = (FIELD.width - (n - 1) * step) / 2 - HAND.width / 2;
  hud._handRects = [];
  for (let i = 0; i < n; i += 1) {
    hud._handRects.push({ x: start + i * step, y: HAND.y, w: HAND.width, h: HAND.height });
  }
  // Draw the non-hovered cards first, then the hovered last.
  for (let i = 0; i < n; i += 1) {
    if (i === hud.hoverIndex) continue;
    drawCard(context, hand[i], start + i * step, HAND.y, HAND.width, HAND.height, false, hud.time);
  }
  if (hud.hoverIndex >= 0 && hud.hoverIndex < n) {
    drawCard(context, hand[hud.hoverIndex], start + hud.hoverIndex * step, HAND.y, HAND.width, HAND.height, true, hud.time);
  }
}

/** The energy orb: an ink well whose ink level falls as energy is spent. */
function drawEnergy(context, fight) {
  const e = fight.keeper.energy;
  const max = 3;
  const x = ENERGY.x;
  const y = ENERGY.y;
  const r = ENERGY.size;
  context.save();
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fillStyle = PALETTE.fogLight;
  context.fill();
  context.strokeStyle = PALETTE.parchment;
  context.lineWidth = 3;
  context.stroke();
  // The ink level.
  const rim = r - 10;
  const stillY = y + rim - rim * 1.1 * ENERGY_INK.still;
  const emptyY = y + rim - rim * 1.1 * ENERGY_INK.min;
  const level = emptyY + (stillY - emptyY) * (e / max);
  context.beginPath();
  context.arc(x, y, rim, 0, Math.PI * 2);
  context.fillStyle = PALETTE.ink;
  context.fill();
  context.fillStyle = PALETTE.teal;
  context.fillRect(x - rim, level, rim * 2, y + rim - level);
  context.beginPath();
  context.arc(x, y, rim, 0, Math.PI * 2);
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = PALETTE.teal;
  context.fill();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = PALETTE.parchment;
  context.font = `700 26px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${e}/${max}`, x, y + 2);
  context.restore();
}

/** The pile counts under the hand area. */
function drawPiles(context, fight) {
  const count = pileCounts(fight);
  context.save();
  context.fillStyle = PALETTE.parchment;
  context.font = `700 16px ${FONT_SANS}`;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.fillText(`DRAW ${count.draw}`, PILES.x, PILES.y);
  context.textAlign = 'right';
  context.fillText(`DISCARD ${count.discard}`, PILES.discardX, PILES.y);
  context.restore();
}

/** The one-line event ribbon at the top of the field. */
function drawRibbon(context, hud) {
  if (!hud.ribbon) return;
  context.save();
  context.fillStyle = 'rgba(27,22,32,0.68)';
  context.fillRect(0, TOP.ribbonY - 25, FIELD.width, 32);
  context.fillStyle = PALETTE.parchment;
  context.font = `600 16px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(hud.ribbon, FIELD.width / 2, TOP.ribbonY - 9);
  context.restore();
}

/** The floating damage numbers that pop up and rise. */
function drawPopups(context, hud) {
  context.save();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `700 26px ${FONT_SANS}`;
  context.lineWidth = 4;
  for (const popup of hud.popups) {
    const t = popup.t / 1;
    context.globalAlpha = Math.max(0, 1 - t * t * t);
    context.strokeStyle = 'rgba(27,22,32,0.85)';
    context.strokeText(popup.text, popup.x, popup.y - t * 40);
    context.fillStyle = popup.color;
    context.fillText(popup.text, popup.x, popup.y - t * 40);
  }
  context.globalAlpha = 1;
  context.restore();
}

/** The END TURN button; hover lifts it. */
function drawEndTurn(context, fight, hud) {
  const { x, y, width: w, height: h } = TOP.endTurn;
  const lift = fight.phase === 'player' && hud.hoverEndTurn ? -4 : 0;
  context.save();
  context.fillStyle = PALETTE.ink;
  context.fillRect(x - 3, y + lift - 3, w + 6, h + 6);
  context.fillStyle = PALETTE.sealGold;
  context.fillRect(x, y + lift, w, h);
  context.strokeStyle = PALETTE.parchment;
  context.lineWidth = 2;
  context.strokeRect(x, y + lift, w, h);
  context.fillStyle = PALETTE.ink;
  context.font = `700 21px ${FONT_DISPLAY}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('END TURN', x + w / 2, y + h / 2 + lift);
  context.restore();
}
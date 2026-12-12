// Card faces, the hand fan, hover lift, the drag ghost and the fly-to-deck animation. A card
// face is painted from its table entry (cards.js) plus a per-card ink motif; all geometry comes
// from config.

import { FONT_DISPLAY, FONT_SANS, HAND, PALETTE } from '../config.js';
import { cardById } from '../cards.js';

const RARITY_SEAL = { common: PALETTE.teal, uncommon: PALETTE.sealGold, rare: PALETTE.oxblood };

/** The heart of a card face: a drawn glyph for the card's id kind. */
const MOTIF = {
  slash: 'sword', ward: 'shield', page: 'book', inkblot: 'blot', snap: 'book',
  sting: 'thorn', margina: 'eye', sunder: 'cross', frost: 'snow', double: 'twoswords',
  perfor: 'hole', circle: 'ring', kindling: 'flame', antlers: 'antler', blood: 'drop',
  snare: 'net', hunter: 'eye', chapter: 'bookx', volley: 'arrows', gild: 'crown',
  claw: 'claw', rebind: 'knot', oath: 'oath',
};

function motifOf(id) {
  for (const key of Object.keys(MOTIF)) if (id.includes(key)) return MOTIF[key];
  return 'book';
}

/**
 * Paint one card face at (x, y) of width/height, optional lift. `hover` lifts it and casts the
 * paper play-shadow the snap leaves behind. `delta` prints the study upgrade's +N on the face.
 */
export function drawCard(context, cardId, x, y, w, h, hover, time, delta) {
  const card = cardById(cardId);
  if (!card) {
    context.fillStyle = PALETTE.ink;
    context.fillRect(x, y, w, h);
    return;
  }
  const lift = hover ? -HAND.hoverLift : 0;
  const yy = y + lift;
  context.save();
  context.translate(x, yy);
  // Parchment's paper shadow: a soft offset tile behind the card, darkest when lifted.
  context.save();
  context.globalAlpha = hover ? 0.5 : 0.28;
  context.fillStyle = PALETTE.ink;
  context.fillRect(5, 6, w, h);
  context.restore();
  // Aged parchment edge, then the face.
  context.fillStyle = PALETTE.parchmentEdge;
  context.fillRect(-2, -2, w + 4, h + 4);
  context.fillStyle = PALETTE.parchment;
  context.fillRect(0, 0, w, h);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 2;
  context.strokeRect(0, 0, w, h);
  // A deckled inner border.
  context.strokeStyle = 'rgba(27,22,32,0.35)';
  context.lineWidth = 1;
  context.strokeRect(6, 6, w - 12, h - 12);
  // The cost in a red wax seal at the top-left.
  drawWaxSeal(context, 18, 20, 13, card.cost);
  // Name across the top, in the space right of the wax seal, shrinking to stay inside the card.
  context.fillStyle = PALETTE.ink;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  const nameLeft = 34;
  const nameRoom = w - nameLeft - 10;
  let nameSize = 16;
  let name = clipName(card.name);
  context.font = `700 ${nameSize}px ${FONT_DISPLAY}`;
  while (nameSize > 11 && context.measureText(name).width > nameRoom) {
    nameSize -= 1;
    context.font = `700 ${nameSize}px ${FONT_DISPLAY}`;
  }
  if (context.measureText(name).width > nameRoom) {
    name = `${name.slice(0, 13)}…`;
    context.font = `700 ${nameSize}px ${FONT_DISPLAY}`;
  }
  context.fillText(name, nameLeft + (w - nameLeft) / 2, 12);
  // The study's upgrade, on the card itself: a gold +N chip under the name.
  if (delta || card.upgraded) {
    const chip = delta || card.upgradedDelta || '+1';
    context.save();
    context.fillStyle = PALETTE.sealGold;
    context.font = `700 13px ${FONT_SANS}`;
    const cw = context.measureText(chip).width + 12;
    context.fillRect(w - cw - 12, 8, cw, 18);
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 1;
    context.strokeRect(w - cw - 12, 8, cw, 18);
    context.fillStyle = PALETTE.ink;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(chip, w - cw - 12 + cw / 2, 17);
    context.restore();
  }
  // The inked motif behind the rules text.
  drawMotif(context, motifOf(card.id), w / 2, h / 2 + 18, Math.min(w, h) * 0.28);
  // Rules text in the middle.
  context.fillStyle = PALETTE.inkSoft;
  context.font = `600 12px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  wrapText(context, card.text, w / 2, 62, w - 20, 14, 15);
  // The type line at the bottom.
  context.fillStyle = RARITY_SEAL[card.rarity] ?? PALETTE.teal;
  context.font = `700 11px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.fillText(card.isRare ? `RITE · ${card.type}` : card.type, w / 2, h - 22);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 1;
  context.fillText(card.upgrade ? '+' : '', w - 14, 12);
  context.restore();
}

/** The name clipped to the card's width. */
function clipName(name) {
  return name.length > 16 ? `${name.slice(0, 15)}…` : name;
}

/** A wax seal: a crimson circle with the number in gold ink. */
export function drawWaxSeal(context, x, y, r, number) {
  context.save();
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fillStyle = PALETTE.oxblood;
  context.fill();
  context.strokeStyle = PALETTE.oxbloodDark;
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = PALETTE.white;
  context.font = `700 ${Math.round(r * 1.35)}px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(number), x, y + 0.5);
  context.restore();
}

/** A tiny ink glyph keyed by motif name, drawn centred at (x, y) at radius r. */
function drawMotif(context, motif, x, y, r) {
  context.save();
  context.translate(x, y);
  context.globalAlpha = 0.18;
  context.strokeStyle = PALETTE.ink;
  context.fillStyle = PALETTE.ink;
  context.lineWidth = Math.max(1, r / 14);
  context.beginPath();
  switch (motif) {
    case 'sword': {
      context.moveTo(0, -r); context.lineTo(0, r * 0.8);
      context.moveTo(-r * 0.5, r * 0.2); context.lineTo(r * 0.5, r * 0.2);
      context.moveTo(0, r * 0.8); context.lineTo(-r * 0.3, r);
      context.moveTo(0, r * 0.8); context.lineTo(r * 0.3, r);
      break;
    }
    case 'shield': {
      context.moveTo(0, -r); context.lineTo(r, -r * 0.7); context.lineTo(r, r * 0.2);
      context.lineTo(0, r); context.lineTo(-r, r * 0.2); context.lineTo(-r, -r * 0.7);
      context.closePath();
      break;
    }
    case 'book': {
      context.arc(0, 0, r, 0, Math.PI * 2); context.moveTo(-r, 0); context.lineTo(r, 0);
      context.moveTo(0, -r); context.lineTo(0, r);
      break;
    }
    case 'blot': {
      context.arc(0, 0, r * 0.8, 0, Math.PI * 2); context.fill();
      break;
    }
    case 'flame': {
      context.moveTo(0, -r); context.quadraticCurveTo(r, 0, 0, r);
      context.quadraticCurveTo(-r, 0, 0, -r);
      break;
    }
    case 'snow': {
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        context.moveTo(0, 0); context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      break;
    }
    case 'drop': {
      context.moveTo(0, -r); context.quadraticCurveTo(r * 0.7, r * 0.2, 0, r);
      context.quadraticCurveTo(-r * 0.7, r * 0.2, 0, -r);
      break;
    }
    case 'eye': {
      context.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
      context.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      break;
    }
    case 'antler': {
      context.moveTo(0, r * 0.8); context.lineTo(0, -r * 0.8);
      context.moveTo(0, -r * 0.4); context.lineTo(-r, -r);
      context.moveTo(0, -r * 0.1); context.lineTo(r, -r * 0.6);
      context.moveTo(0, r * 0.2); context.lineTo(r, -r * 0.1);
      break;
    }
    case 'ring': {
      context.arc(0, 0, r, 0, Math.PI * 2);
      break;
    }
    case 'crown': {
      context.moveTo(-r, r * 0.6); context.lineTo(-r, -r * 0.4); context.lineTo(-r * 0.4, 0);
      context.lineTo(0, -r * 0.8); context.lineTo(r * 0.4, 0); context.lineTo(r, -r * 0.4);
      context.lineTo(r, r * 0.6); context.closePath();
      break;
    }
    case 'claw': {
      context.moveTo(-r, -r); context.quadraticCurveTo(0, -r, r * 0.4, 0);
      context.quadraticCurveTo(r, r * 0.4, r * 0.7, r); context.quadraticCurveTo(0, r * 0.2, -r, r);
      break;
    }
    case 'knot': {
      context.arc(0, -r * 0.3, r * 0.7, 0, Math.PI * 2);
      context.arc(0, r * 0.3, r * 0.7, 0, Math.PI * 2);
      break;
    }
    case 'oath': {
      // A scales of the charter, drawn as a cross of quills.
      context.moveTo(-r, r); context.lineTo(0, 0); context.lineTo(r, r);
      context.moveTo(0, 0); context.lineTo(0, -r);
      break;
    }
    case 'cross': {
      context.moveTo(0, -r); context.lineTo(0, r);
      context.moveTo(-r, 0); context.lineTo(r, 0);
      break;
    }
    case 'hole': {
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        context.closePath();
        context.arc(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, r * 0.18, 0, Math.PI * 2);
      }
      break;
    }
    default:
      context.arc(0, 0, r * 0.6, 0, Math.PI * 2);
  }
  context.stroke();
  context.restore();
}

/** Text wrapped into lines that fit the card's body. */
function wrapText(context, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (context.measureText(trial).width > maxWidth && line !== '') {
      if (isNaN(x)) return; // (the callers always pass a number)
      context.fillText(line, x, y + lines * lineHeight);
      line = word;
      lines += 1;
      if (lines >= maxLines) { context.fillText(trial + '…', x, y + lines * lineHeight); return; }
    } else {
      line = trial;
    }
  }
  context.fillText(line, x, y + lines * lineHeight);
}

/** The rect of hand card `index` in the fan. */
export function handRect(index, count) {
  const x = HAND.xStart + index * HAND.xStep - (count - 1) * (HAND.xStep - HAND.width) / 2 - HAND.xStart * 0;
  return { x, y: HAND.y, w: HAND.width, h: HAND.height };
}

/** Whether a point is inside a rect. */
export function inRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** A fly-to animation: a small card sprite moving from `from` to `to` over 0.5 s. */
export function flyCard(context, fly, time) {
  if (!fly || fly.start > time) return;
  const t = Math.min(1, (time - fly.start) / 0.5);
  const ease = 1 - (1 - t) * (1 - t);
  const x = fly.from.x + (fly.to.x - fly.from.x) * ease;
  const y = fly.from.y + (fly.to.y - fly.from.y) * ease;
  const scale = 1 - 0.5 * ease;
  const tw = fly.width * scale;
  const th = fly.height * scale;
  context.save();
  context.globalAlpha = 1 - 0.35 * t;
  drawCard(context, fly.cardId, x - tw / 2, y - th / 2, tw, th, false, time);
  context.restore();
}
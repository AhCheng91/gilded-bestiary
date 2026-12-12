// The parchment chart: eight floor columns, the rooms as inked medallions by kind, dotted ink
// paths down the floors, the Gate crowned at the right, visited rooms wax-stamped, the current
// room ringed and the reachable next rooms glowing. Below it the map legend and the footer hint.

import { FIELD, FONT_DISPLAY, FONT_SANS, MAP, PALETTE, RUN } from '../config.js';
import { ROOM_KINDS } from '../map.js';
import { gatePreview } from '../map.js';

/** The parked lane x/y for a room on the chart. */
export function roomPos(floor, lane, floorCount) {
  const span = MAP.xEnd - MAP.xStart;
  const x = MAP.xStart + (RUN.floorsPerAct - floorCount.length / 2) * 0; // (unused; computed in drawMap)
  const y = MAP.yTop + lane * (MAP.yBottom - MAP.yTop);
  return { x, y };
}

/** Paint the full map on parchment, given the run and the floor it is halted at. */
export function drawMap(context, run, time) {
  // The parchment sheet behind everything.
  context.fillStyle = PALETTE.parchment;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = 'rgba(155,138,94,0.16)';
  for (let i = 0; i < 240; i += 1) {
    context.fillRect(Math.random() * FIELD.width, Math.random() * FIELD.height, 2, 2);
  }
  const act = run.act;
  const routeAct = run.route[act - 1];
  // An act banner across the top of the chart.
  drawActBanner(context, run);
  // Draw the act's floors as columns: each floor is a column of its medallions.
  const maxFloors = routeAct.floors.length;
  for (let floor = 0; floor < maxFloors; floor += 1) {
    const rooms = routeAct.floors[floor].rooms;
    const x = colX(floor);
    for (let i = 0; i < rooms.length; i += 1) {
      const room = rooms[i];
      const y = laneY(rooms.length, i);
      const isGate = floor === maxFloors - 1;
      const size = isGate ? MAP.gateSize : MAP.medallion;
      drawMedallion(context, room, x, y, size, isGate, isCurrent(run, floor, i), isReachable(run, floor), time);
      if (isVisited(run, floor, i) && !isCurrent(run, floor, i)) drawStamp(context, x, y, size);
    }
  }
  // The Gate preview: the great beast's name and HP beside its crowned skull — the player sees
  // what waits before they walk in.
  drawGatePreview(context, run);
  // Dotted ink paths connecting each floor's rooms to the next floor's, never crossing lanes.
  for (let floor = 0; floor < maxFloors - 1; floor += 1) {
    const from = routeAct.floors[floor].rooms;
    const to = routeAct.floors[floor + 1].rooms;
    from.forEach((room, i) => {
      const target = to[Math.floor((i / from.length) * to.length)];
      drawPath(context, colX(floor), laneY(from.length, i), colX(floor + 1), laneY(to.length, targetIndex(to, target)));
    });
  }
  // The left column card with the run's numbers.
  drawLegend(context, run);
  drawFooter(context);
}

/** The act's banner at the top of the chart. */
function drawActBanner(context, run) {
  const actName = run.act === 1 ? 'HOLLOW WOOD' : 'MIREFEN';
  context.save();
  context.fillStyle = PALETTE.inkSoft;
  context.font = `700 26px ${FONT_DISPLAY}`;
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillText(`ACT ${run.act} — ${actName}`, FIELD.width / 2 + 20, 26);
  // The run's act milestone note.
  context.fillStyle = PALETTE.oxblood;
  context.font = `600 14px ${FONT_SANS}`;
  context.fillText(run.act === 2 ? 'the second great beast lies below' : 'a great beast lies below', FIELD.width / 2 + 20, 66);
  context.restore();
}

/** The Gate's preview plaque: name and HP above its medallion. */
function drawGatePreview(context, run) {
  const prev = gatePreview(run.act);
  if (!prev) return;
  const gx = colX(RUN.floorsPerAct - 1);
  const gy = laneY(1, 0);
  const y = gy - MAP.gateSize - 30;
  context.save();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = PALETTE.oxblood;
  context.font = `700 13px ${FONT_SANS}`;
  const line = `${prev.name} · ${prev.hp} HP`;
  const w = context.measureText(line).width + 24;
  // Never let the gate's label run off the chart's right edge.
  const cx = Math.min(gx, FIELD.width - w / 2 - 8);
  context.fillStyle = 'rgba(139,47,40,0.9)';
  context.fillRect(cx - w / 2, y - 12, w, 24);
  context.strokeStyle = PALETTE.sealGold;
  context.lineWidth = 1.5;
  context.strokeRect(cx - w / 2, y - 12, w, 24);
  context.fillStyle = PALETTE.parchment;
  context.font = `700 13px ${FONT_SANS}`;
  context.fillText(line, cx, y + 1);
  context.restore();
}

/** A floor's column x, evenly across the chart width. */
function colX(floor) {
  const span = MAP.xEnd - MAP.xStart;
  const step = span / (RUN.floorsPerAct - 1);
  return MAP.xStart + floor * step;
}

/** A room's y by lane fraction. */
function laneY(count, index) {
  const lane = count <= 1 ? 0.5 : (index + 0.5) / count;
  return MAP.yTop + lane * (MAP.yBottom - MAP.yTop);
}

function currentIndex(run, floor) {
  return run.floor === floor ? run.nodeIndex : -1;
}

function isCurrent(run, floor, i) {
  return run.floor === floor && run.nodeIndex === i && run.node;
}

function isReachable(run, floor) {
  return floor === run.floor + 1;
}

function isVisited(run, floor, i) {
  if (floor < run.floor) return true;
  if (floor > run.floor) return false;
  return i <= run.nodeIndex;
}

function targetIndex(to, target) {
  return to.indexOf(target);
}

/** A parchment medallion: a ring with the room's icon, and a pulsing ring over the current room. */
function drawMedallion(context, room, x, y, size, isGate, current, reachable, time) {
  context.save();
  // The reachable glow.
  if (reachable) {
    context.strokeStyle = 'rgba(216,161,58,0.75)';
    context.lineWidth = 6;
    context.beginPath();
    context.arc(x, y, size + 8, 0, Math.PI * 2);
    context.stroke();
  }
  // The medallion.
  context.fillStyle = PALETTE.parchmentEdge;
  context.beginPath();
  context.arc(x, y, size, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = PALETTE.inkSoft;
  context.beginPath();
  context.arc(x, y, size - 7, 0, Math.PI * 2);
  context.fill();
  // The room's icon.
  const kind = ROOM_KINDS[room.kind];
  context.fillStyle = PALETTE.parchment;
  drawRoomIcon(context, kind.icon, x, y + 2, size * 0.5);
  // The current room's pulsing ring.
  if (current) {
    const r = size + 10 + Math.sin(time * 3) * 3;
    context.strokeStyle = PALETTE.sealGold;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.stroke();
  }
  // The Gate is crowned: a skull drawn atop the medallion.
  if (isGate) {
    context.strokeStyle = PALETTE.sealGold;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x - 18, y - size - 4); context.lineTo(x - 10, y - size - 16); context.lineTo(x, y - size - 8);
    context.lineTo(x + 10, y - size - 16); context.lineTo(x + 18, y - size - 4);
    context.stroke();
  }
  context.restore();
}

/** The icon of a room kind, one simple ink glyph. */
function drawRoomIcon(context, icon, x, y, s) {
  context.strokeStyle = PALETTE.parchment;
  context.lineWidth = 2;
  context.beginPath();
  switch (icon) {
    case 'quills': {
      context.moveTo(x - s, y + s * 0.6); context.lineTo(x - s * 0.4, y - s); context.lineTo(x, y + s * 0.6);
      context.moveTo(x + s, y + s * 0.6); context.lineTo(x + s * 0.4, y - s); context.lineTo(x, y + s * 0.6);
      break;
    }
    case 'antler': {
      context.moveTo(x, y + s); context.lineTo(x, y - s * 0.5);
      context.moveTo(x, y - s * 0.2); context.lineTo(x - s, y - s);
      context.moveTo(x, y + 0.1 * s); context.lineTo(x + s, y - s * 0.6);
      break;
    }
    case 'candle': {
      context.moveTo(x - s * 0.3, y + s); context.lineTo(x - s * 0.3, y - 0); context.lineTo(x + s * 0.3, y - 0); context.lineTo(x + s * 0.3, y + s);
      context.moveTo(x, y - 0); context.lineTo(x, y - s * 0.6);
      context.arc(x, y - s * 0.7, s * 0.18, 0, Math.PI * 2);
      break;
    }
    case 'scales': {
      context.moveTo(x, y + s); context.lineTo(x, y - s * 0.6);
      context.moveTo(x, y - 0); context.lineTo(x - s, y - s * 0.8); context.lineTo(x - s, y - s * 0.2);
      context.moveTo(x, y - 0); context.lineTo(x + s, y - s * 0.8); context.lineTo(x + s, y - s * 0.2);
      break;
    }
    case 'chest': {
      context.strokeRect(x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.2);
      context.moveTo(x - s * 0.7, y - s * 0.2); context.lineTo(x + s * 0.7, y - s * 0.2);
      context.arc(x, y - s * 0.6, s * 0.2, 0, Math.PI * 2);
      break;
    }
    case 'crown': {
      context.moveTo(x - s * 0.7, y + s * 0.6); context.lineTo(x - s * 0.7, y - s * 0.4); context.lineTo(x - s * 0.25, 0);
      context.lineTo(x, y - s * 0.8); context.lineTo(x + s * 0.25, 0); context.lineTo(x + s * 0.7, y - s * 0.4);
      context.lineTo(x + s * 0.7, y + s * 0.6); context.closePath();
      break;
    }
    default:
      context.arc(x, y, s * 0.5, 0, Math.PI * 2);
  }
  context.stroke();
}

/** A dotted ink curve from a floor's medallion to the next. */
function drawPath(context, x0, y0, x1, y1) {
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 2;
  context.setLineDash([1, 9]);
  context.lineDashOffset = 0;
  context.beginPath();
  const mid = (y0 + y1) / 2 - 40;
  context.moveTo(x0, y0);
  context.bezierCurveTo(x0, mid, x1, mid, x1, y1);
  context.stroke();
  context.setLineDash([]);
}

/** A wax seal stamp over a visited room. */
function drawStamp(context, x, y, size) {
  context.save();
  context.globalAlpha = 0.9;
  context.beginPath();
  context.arc(x, y, size - 4, 0, Math.PI * 2);
  context.fillStyle = PALETTE.sealGold;
  context.fill();
  context.strokeStyle = 'rgba(27,22,32,0.6)';
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = PALETTE.inkSoft;
  context.font = `700 ${Math.round(size * 0.45)}px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('✓', x, y + 1);
  context.restore();
}

/** The left column card: act, floor, HP, gold, deck, renown. */
function drawLegend(context, run) {
  const x = MAP.leftColumn.x;
  const y = MAP.leftColumn.y;
  context.save();
  const w = MAP.leftColumn.width;
  context.fillStyle = PALETTE.oxblood;
  context.fillRect(x - 10, y - 12, w, 136);
  context.fillStyle = PALETTE.oxbloodDark;
  context.fillRect(x - 10, y - 12, w, 8);
  context.fillStyle = PALETTE.sealGold;
  context.font = `600 12px ${FONT_SANS}`;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.fillText('THE RUN', x + 2, y);
  // The banner already names the act; this card carries the numbers only.
  context.fillStyle = PALETTE.parchment;
  context.font = `600 16px ${FONT_SANS}`;
  const rows = [
    `FLOOR ${run.floor + 1}/8`,
    `HP ${run.hp}/${run.maxHp}`,
    `GOLD ${run.gold}`,
    `DECK ${run.deck.cards.length}`,
    `RENOWN ${run.renown}`,
  ];
  rows.forEach((line, i) => {
    context.fillText(line, x + 2, y + 22 + i * 22);
  });
  context.restore();
}

function drawFooter(context) {
  context.fillStyle = PALETTE.inkSoft;
  context.font = `500 15px ${FONT_SANS}`;
  context.textAlign = 'center';
  context.textBaseline = 'bottom';
  context.fillText('Click a glowing room to travel · D for the deck', FIELD.width / 2, FIELD.height - 16);
}
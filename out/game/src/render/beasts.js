// The woodcut drawing of every beast: layered polygons from the recipe in beasts.js, ink
// outlines, hatch lines and two pale eyes. A beast is drawn into a box anchored at its feet
// (its prescribed height, its width the recipe's aspect), the parts panned to that box.

import { COMBAT, PALETTE } from '../config.js';

/** Convert a recipe-part point to screen coords: u across the width, v up from the feet. */
function partPoint(box, u, v) {
  return {
    x: box.x + u * box.width,
    y: box.y + box.height - v * box.height,
  };
}

/** Draw one beast from its model, into box `box`. `time` drives idle nudge. */
export function drawBeast(context, beast, box, time) {
  const def = beast.def;
  const recipe = def.recipe;
  if (!recipe) return;
  const nudge = Math.sin(time * 1.5 + beast.def.id.length) * 3;
  const bx = { x: box.x, y: box.y + nudge, width: box.width, height: box.height };
  // A warning flash beneath a beast about to be struck: a rust ring when it holds a charge.
  if (beast.charging !== null) {
    const pulse = 0.5 + Math.sin(time * 10) * 0.5;
    context.save();
    context.strokeStyle = `rgba(166,61,43,${0.35 + pulse * 0.4})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(box.x + box.width / 2 - COMBAT.lean, box.y + box.height / 2, box.width * 0.52, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  context.save();
  for (const part of recipe.parts) {
    context.beginPath();
    context.moveTo(partPoint(bx, part.pts[0][0], part.pts[0][1]).x, partPoint(bx, part.pts[0][0], part.pts[0][1]).y);
    for (let i = 1; i < part.pts.length; i += 1) {
      const p = partPoint(bx, part.pts[i][0], part.pts[i][1]);
      context.lineTo(p.x, p.y);
    }
    context.closePath();
    context.fillStyle = part.fill;
    context.fill();
    if (part.hatch) drawHatch(context, part, bx);
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 2.2;
    context.stroke();
  }
  // The two pale eyes at the recipe's eye spots.
  const eyes = recipe.eyes || [[0.5, 0.5, 0.05]];
  for (const [u, v, r] of eyes) {
    const p = partPoint(bx, u, v);
    context.beginPath();
    context.arc(p.x, p.y, r * box.height, 0, Math.PI * 2);
    context.fillStyle = PALETTE.white;
    context.fill();
    context.strokeStyle = PALETTE.ink;
    context.lineWidth = 1;
    context.stroke();
    context.beginPath();
    context.arc(p.x - r * 0.18 * box.height, p.y, r * 0.42 * box.height, 0, Math.PI * 2);
    context.fillStyle = PALETTE.ink;
    context.fill();
  }
  context.restore();
}

/** Parallel hatch lines across a part's area, clipped to it: the woodcut's shading. */
function drawHatch(context, part, box) {
  const [u0, v0] = part.pts[0];
  const [u1, v1] = part.pts[1];
  const [u2, v2] = part.pts[2];
  // A bounding diamond across the part's middle, hatched at 45°.
  const cx = (partPoint(box, u0, v0).x + partPoint(box, u2, v2).x) / 2;
  const cy = (partPoint(box, u0, v0).y + partPoint(box, u2, v2).y) / 2;
  const w = Math.abs(partPoint(box, u1, v1).x - partPoint(box, u0, v0).x);
  const h = Math.abs(partPoint(box, u1, v1).y - partPoint(box, u0, v0).y);
  context.beginPath();
  context.save();
  partPath(context, part, box);
  context.clip();
  context.strokeStyle = 'rgba(27,22,32,0.28)';
  context.lineWidth = 1;
  for (let d = -h; d < h; d += 6) {
    context.beginPath();
    context.moveTo(cx - w / 2, cy + d);
    context.lineTo(cx + w / 2, cy + d + w * 0.5);
    context.stroke();
  }
  context.restore();
}

/** The current path of a part, so a caller can clip to it. */
function partPath(context, part, box) {
  context.beginPath();
  context.moveTo(partPoint(box, part.pts[0][0], part.pts[0][1]).x, partPoint(box, part.pts[0][0], part.pts[0][1]).y);
  for (let i = 1; i < part.pts.length; i += 1) {
    const p = partPoint(box, part.pts[i][0], part.pts[i][1]);
    context.lineTo(p.x, p.y);
  }
  context.closePath();
  return context;
}

/** Whether a beast has a drawing recipe (every beast does). */
export function hasRecipe(def) {
  return !!def.recipe;
}
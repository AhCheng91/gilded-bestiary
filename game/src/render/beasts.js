// The woodcut drawing of every beast: flat ink-outlined masses, hatch shading and one pale eye per
// head, built from a small archetype per species (a quadruped, a hound, a boar, a stag, a toad, a
// moth, a swarm, a wisp, a wyrm). A beast is drawn into a box anchored at its feet, its width set
// by the recipe's aspect, so every species is composed the same way and stays inside its box.

import { COMBAT, PALETTE } from '../config.js';

/** Normalized u across the box and v up from the feet → screen coords. */
const X = (b, u) => b.x + u * b.width;
const Y = (b, v) => b.y + b.height - v * b.height;

/** The base fill of a beast: its recipe's first part, so the palette stays the recipe's own. */
function bodyFill(def) {
  const part = def.recipe?.parts?.[0];
  return part?.fill || '#caa15f';
}

/** A slightly darker shade of a hex colour, for the far-side legs and the shadowed masses. */
function shade(hex, k = 0.78) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

/** The ground shadow that sits every beast on the floor. */
function shadow(ctx, b) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(X(b, 0.5), Y(b, 0.02), b.width * 0.40, b.height * 0.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,7,15,0.45)';
  ctx.fill();
  ctx.restore();
}

/** Fill the current path with `fill`, outline it in ink, then lay hatch lines across it. */
function mass(ctx, fill, hatchCount = 0) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (hatchCount > 0) hatch(ctx, hatchCount);
}

/** Parallel hatch strokes clipped to the path just filled: the woodcut's shading. */
function hatch(ctx, n) {
  const b = ctx.__box;
  if (!b || n <= 0) return;
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(27,22,32,0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < n; i += 1) {
    const v = 0.04 + (i / Math.max(1, n - 1)) * 0.92;
    const y = Y(b, v);
    ctx.beginPath();
    ctx.moveTo(b.x - b.width * 0.05, y);
    ctx.lineTo(b.x + b.width * 1.05, y - b.width * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

/** A leg: a tapered mass from the belly to the ground, with a hoof/foot block. */
function leg(ctx, b, u, vTop, width, fill) {
  const x = X(b, u);
  const w = b.width * width;
  const top = Y(b, vTop);
  const bottom = Y(b, 0.03);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, top);
  ctx.lineTo(x + w * 0.62, top);
  ctx.lineTo(x + w * 0.42, bottom);
  ctx.lineTo(x - w * 0.42, bottom);
  ctx.closePath();
  mass(ctx, fill);
}

/** One pale eye with an ink pupil, at the head's u/v. */
function eye(ctx, b, u, v, r) {
  const cx = X(b, u);
  const cy = Y(b, v);
  const rr = b.height * r;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rr, rr * 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.white;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - rr * 0.22, cy, rr * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  // A brow line: the woodcut's scowl.
  ctx.beginPath();
  ctx.moveTo(cx - rr * 1.5, cy - rr * 1.5);
  ctx.lineTo(cx + rr * 1.2, cy - rr * 1.1);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** A branch with two forks, for a stag's antler. */
function antler(ctx, b, u, v, len, flip) {
  const x0 = X(b, u);
  const y0 = Y(b, v);
  const s = flip ? -1 : 1;
  const L = b.height * len;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = b.height * 0.028;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + s * L * 0.10, y0 - L * 0.55);
  ctx.moveTo(x0 + s * L * 0.04, y0 - L * 0.18);
  ctx.lineTo(x0 + s * L * 0.46, y0 - L * 0.40);
  ctx.moveTo(x0 + s * L * 0.07, y0 - L * 0.38);
  ctx.lineTo(x0 + s * L * 0.50, y0 - L * 0.70);
  ctx.moveTo(x0 + s * L * 0.10, y0 - L * 0.55);
  ctx.lineTo(x0 + s * L * 0.30, y0 - L * 0.92);
  ctx.stroke();
  ctx.lineWidth = b.height * 0.012;
  ctx.strokeStyle = 'rgba(243,230,201,0.55)';
  ctx.stroke();
}

// ---------------------------------------------------------------- archetypes

/** A standing quadruped: haunch, barrel, neck, wedge head, four legs, tail. */
function quadruped(ctx, b, o) {
  const fill = o.fill;
  const dark = shade(fill, 0.74);
  const hy = o.headY ?? 0.62;
  const hu = o.headU ?? 0.72;
  shadow(ctx, b);
  // Far legs first, in the darker shade.
  for (const u of o.legs.slice(0, 2)) leg(ctx, b, u, o.belly, 0.075, dark);
  // Tail.
  if (o.tail !== false) {
    ctx.beginPath();
    ctx.moveTo(X(b, 0.06), Y(b, 0.52));
    ctx.quadraticCurveTo(X(b, -0.10), Y(b, 0.66), X(b, -0.02), Y(b, 0.86));
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = b.height * 0.022;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // Barrel of the body.
  ctx.beginPath();
  ctx.ellipse(X(b, 0.48), Y(b, 0.48), b.width * 0.36, b.height * 0.26, 0, 0, Math.PI * 2);
  mass(ctx, fill, 7);
  // Near legs.
  for (const u of o.legs.slice(2)) leg(ctx, b, u, o.belly, 0.085, fill);
  // Neck.
  ctx.beginPath();
  ctx.moveTo(X(b, hu - 0.16), Y(b, hy + 0.10));
  ctx.lineTo(X(b, hu + 0.06), Y(b, 0.82));
  ctx.lineTo(X(b, hu + 0.16), Y(b, 0.70));
  ctx.lineTo(X(b, hu - 0.04), Y(b, hy - 0.06));
  ctx.closePath();
  mass(ctx, fill);
  // Head with a wedge muzzle, pointing left (the beasts face the Keeper).
  const hx = X(b, hu);
  const hyy = Y(b, hy + (o.headLift ?? 0.06));
  ctx.beginPath();
  ctx.ellipse(hx, hyy, b.width * 0.145, b.height * 0.13, -0.12, 0, Math.PI * 2);
  ctx.__box = b;
  mass(ctx, fill, 3);
  ctx.beginPath();
  ctx.moveTo(hx - b.width * 0.02, hyy - b.height * 0.07);
  ctx.lineTo(hx - b.width * 0.20, hyy + b.height * 0.02);
  ctx.lineTo(hx - b.width * 0.02, hyy + b.height * 0.09);
  ctx.closePath();
  mass(ctx, fill);
  if (o.ears === 'point') {
    for (const dx of [-0.05, 0.05]) {
      ctx.beginPath();
      ctx.moveTo(hx + b.width * (dx - 0.03), hyy - b.height * 0.10);
      ctx.lineTo(hx + b.width * (dx + 0.02), hyy - b.height * 0.26);
      ctx.lineTo(hx + b.width * (dx + 0.05), hyy - b.height * 0.09);
      ctx.closePath();
      mass(ctx, fill);
    }
  } else if (o.ears === 'flop') {
    ctx.beginPath();
    ctx.moveTo(hx + b.width * 0.04, hyy - b.height * 0.06);
    ctx.quadraticCurveTo(hx + b.width * 0.16, hyy - b.height * 0.02, hx + b.width * 0.16, hyy + b.height * 0.12);
    ctx.quadraticCurveTo(hx + b.width * 0.06, hyy + b.height * 0.08, hx + b.width * 0.02, hyy - b.height * 0.02);
    ctx.closePath();
    mass(ctx, shade(fill, 0.9));
  }
  if (o.bristles) {
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const u = 0.26 + i * 0.055;
      ctx.moveTo(X(b, u), Y(b, 0.70));
      ctx.lineTo(X(b, u + 0.02), Y(b, 0.80));
      ctx.lineTo(X(b, u + 0.045), Y(b, 0.70));
    }
    ctx.fillStyle = PALETTE.ink;
    ctx.fill();
  }
  if (o.tusk) {
    ctx.beginPath();
    ctx.moveTo(hx - b.width * 0.16, hyy + b.height * 0.04);
    ctx.quadraticCurveTo(hx - b.width * 0.24, hyy + b.height * 0.00, hx - b.width * 0.26, hyy - b.height * 0.10);
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = b.height * 0.022;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  eye(ctx, b, hu - 0.05, hy + (o.headLift ?? 0.06) + 0.04, 0.032);
  return { hx, hyy };
}

/** A stag: slender legs, long neck, long muzzle, branching antlers. */
function stag(ctx, b, o) {
  const fill = o.fill;
  const dark = shade(fill, 0.74);
  shadow(ctx, b);
  for (const u of [0.34, 0.62]) leg(ctx, b, u, 0.46, 0.055, dark);
  for (const u of [0.40, 0.68]) leg(ctx, b, u, 0.44, 0.062, fill);
  // Barrel.
  ctx.beginPath();
  ctx.ellipse(X(b, 0.52), Y(b, 0.56), b.width * 0.30, b.height * 0.17, -0.05, 0, Math.PI * 2);
  ctx.__box = b;
  mass(ctx, fill, 5);
  // Neck, rising to the left.
  ctx.beginPath();
  ctx.moveTo(X(b, 0.36), Y(b, 0.62));
  ctx.lineTo(X(b, 0.30), Y(b, 0.88));
  ctx.lineTo(X(b, 0.42), Y(b, 0.90));
  ctx.lineTo(X(b, 0.50), Y(b, 0.62));
  ctx.closePath();
  mass(ctx, fill);
  // Head and long muzzle.
  const hx = X(b, 0.30);
  const hyy = Y(b, 0.90);
  ctx.beginPath();
  ctx.ellipse(hx, hyy, b.width * 0.11, b.height * 0.085, -0.25, 0, Math.PI * 2);
  ctx.__box = b;
  mass(ctx, fill, 2);
  ctx.beginPath();
  ctx.moveTo(hx - b.width * 0.02, hyy - b.height * 0.05);
  ctx.lineTo(hx - b.width * 0.19, hyy + b.height * 0.04);
  ctx.lineTo(hx - b.width * 0.03, hyy + b.height * 0.08);
  ctx.closePath();
  mass(ctx, fill);
  antler(ctx, b, 0.31, 0.97, 0.52, false);
  antler(ctx, b, 0.36, 0.96, 0.42, true);
  eye(ctx, b, 0.26, 0.91, 0.028);
  ctx.beginPath();
  ctx.arc(X(b, 0.36), Y(b, 0.72), b.height * 0.06, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** A squat toad: wide body, broad mouth, two domed eyes. */
function toad(ctx, b, o) {
  const fill = o.fill;
  shadow(ctx, b);
  ctx.beginPath();
  ctx.ellipse(X(b, 0.5), Y(b, 0.34), b.width * 0.44, b.height * 0.30, 0, 0, Math.PI * 2);
  ctx.__box = b;
  mass(ctx, fill, 8);
  // Haunches.
  for (const u of [0.16, 0.84]) {
    ctx.beginPath();
    ctx.ellipse(X(b, u), Y(b, 0.22), b.width * 0.13, b.height * 0.15, 0, 0, Math.PI * 2);
    mass(ctx, fill);
  }
  // Feet.
  for (const u of [0.22, 0.44, 0.62, 0.80]) {
    ctx.beginPath();
    ctx.ellipse(X(b, u), Y(b, 0.04), b.width * 0.075, b.height * 0.035, 0, 0, Math.PI * 2);
    mass(ctx, shade(fill, 0.85));
  }
  // Mouth line and chin.
  ctx.beginPath();
  ctx.moveTo(X(b, 0.12), Y(b, 0.40));
  ctx.quadraticCurveTo(X(b, 0.5), Y(b, 0.30), X(b, 0.88), Y(b, 0.40));
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Domed eyes on top.
  for (const u of [0.32, 0.68]) {
    ctx.beginPath();
    ctx.ellipse(X(b, u), Y(b, 0.62), b.width * 0.10, b.height * 0.09, 0, 0, Math.PI * 2);
    mass(ctx, fill);
    eye(ctx, b, u, 0.63, 0.030);
  }
  // Warts: ink specks over the back.
  ctx.fillStyle = 'rgba(27,22,32,0.45)';
  for (let i = 0; i < 14; i += 1) {
    const u = 0.2 + ((i * 37) % 60) / 100;
    const v = 0.2 + ((i * 53) % 26) / 100;
    ctx.beginPath();
    ctx.arc(X(b, u), Y(b, v), b.height * 0.012, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A moth: two big wings, a furry body and feathered antennae. */
function moth(ctx, b, o) {
  const fill = o.fill;
  const cx = X(b, 0.5);
  // Wings.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, Y(b, 0.62));
    ctx.quadraticCurveTo(X(b, 0.5 + s * 0.52), Y(b, 0.98), X(b, 0.5 + s * 0.44), Y(b, 0.44));
    ctx.quadraticCurveTo(X(b, 0.5 + s * 0.30), Y(b, 0.20), cx, Y(b, 0.34));
    ctx.closePath();
    ctx.fillStyle = s < 0 ? shade(fill, 0.88) : fill;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Wing veins.
    ctx.strokeStyle = 'rgba(27,22,32,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx, Y(b, 0.5));
      ctx.lineTo(X(b, 0.5 + s * (0.12 + i * 0.10)), Y(b, 0.44 + i * 0.14));
      ctx.stroke();
    }
    // Eye spot.
    ctx.beginPath();
    ctx.arc(X(b, 0.5 + s * 0.33), Y(b, 0.66), b.height * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.fill();
  }
  // Body.
  ctx.beginPath();
  ctx.ellipse(cx, Y(b, 0.42), b.width * 0.055, b.height * 0.26, 0, 0, Math.PI * 2);
  mass(ctx, shade(fill, 0.7));
  // Antennae.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, Y(b, 0.66));
    ctx.quadraticCurveTo(X(b, 0.5 + s * 0.22), Y(b, 0.94), X(b, 0.5 + s * 0.12), Y(b, 1.0));
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  eye(ctx, b, 0.5, 0.74, 0.026);
}

/** A swarm: three small moths, the largest at the front. */
function swarm(ctx, b, o) {
  const spots = [
    [0.42, 0.34, 0.62], [0.66, 0.62, 0.44], [0.30, 0.76, 0.34],
  ];
  for (const [u, v, s] of spots) {
    const sub = { x: X(b, u) - b.width * s * 0.5, y: Y(b, v) - b.height * s * 0.5, width: b.width * s, height: b.height * s };
    moth(ctx, sub, o);
  }
}

/** A wisp: a floating cold lantern with trailing ribbons of light. */
function wisp(ctx, b, o) {
  const cx = X(b, 0.5);
  const cy = Y(b, 0.56);
  const r = b.width * 0.28;
  // Ribbons.
  ctx.save();
  ctx.strokeStyle = 'rgba(140,200,205,0.55)';
  ctx.lineWidth = b.height * 0.02;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.7);
    ctx.quadraticCurveTo(cx + (i - 1) * r * 0.7, cy + r * 1.9, cx + (i - 1) * r * 1.3, cy + r * 2.6);
    ctx.stroke();
  }
  ctx.restore();
  // Halo.
  const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.9);
  grad.addColorStop(0, 'rgba(180,240,240,0.5)');
  grad.addColorStop(1, 'rgba(120,200,205,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  // Lantern body.
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#cfeaea';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - r * 0.16, cy - r * 0.16, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.white;
  ctx.fill();
}

/** A wyrm: a serpentine S-coil rising to a horned head. */
function wyrm(ctx, b, o) {
  const fill = o.fill;
  shadow(ctx, b);
  ctx.save();
  ctx.lineCap = 'round';
  // Body as one thick stroke, drawn twice: ink under, colour over.
  for (const pass of [0, 1]) {
    ctx.beginPath();
    ctx.moveTo(X(b, 0.78), Y(b, 0.06));
    ctx.bezierCurveTo(X(b, 0.34), Y(b, 0.02), X(b, 0.20), Y(b, 0.44), X(b, 0.52), Y(b, 0.56));
    ctx.bezierCurveTo(X(b, 0.84), Y(b, 0.68), X(b, 0.74), Y(b, 0.84), X(b, 0.56), Y(b, 0.88));
    ctx.strokeStyle = pass === 0 ? PALETTE.ink : fill;
    ctx.lineWidth = b.height * (pass === 0 ? 0.34 : 0.28);
    ctx.stroke();
  }
  // Scales: short arcs along the body's back.
  ctx.strokeStyle = 'rgba(27,22,32,0.25)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i += 1) {
    const t = 0.08 + i * 0.09;
    ctx.beginPath();
    ctx.arc(X(b, 0.30 + t * 0.45), Y(b, 0.18 + t * 0.55), b.height * 0.05, 0.2, 2.4);
    ctx.stroke();
  }
  ctx.restore();
  // Head at the top of the coil, muzzle to the left.
  const hx = X(b, 0.52);
  const hyy = Y(b, 0.88);
  ctx.beginPath();
  ctx.ellipse(hx, hyy, b.width * 0.15, b.height * 0.11, -0.15, 0, Math.PI * 2);
  ctx.__box = b;
  mass(ctx, fill, 3);
  ctx.beginPath();
  ctx.moveTo(hx - b.width * 0.05, hyy - b.height * 0.06);
  ctx.lineTo(hx - b.width * 0.26, hyy + b.height * 0.02);
  ctx.lineTo(hx - b.width * 0.06, hyy + b.height * 0.08);
  ctx.closePath();
  mass(ctx, fill);
  // Horns.
  for (const dx of [-0.02, 0.08]) {
    ctx.beginPath();
    ctx.moveTo(hx + b.width * dx, hyy - b.height * 0.08);
    ctx.lineTo(hx + b.width * (dx + 0.01), hyy - b.height * 0.24);
    ctx.lineTo(hx + b.width * (dx + 0.05), hyy - b.height * 0.07);
    ctx.closePath();
    mass(ctx, shade(fill, 0.7));
  }
  eye(ctx, b, 0.50, 0.90, 0.030);
}

const ARCHETYPES = {
  'bramble-cat': { kind: 'quadruped', legs: [0.30, 0.52, 0.36, 0.58], belly: 0.34, headU: 0.74, headY: 0.66, headLift: 0.04, ears: 'point' },
  'cairn-hound': { kind: 'quadruped', legs: [0.28, 0.56, 0.34, 0.62], belly: 0.36, headU: 0.76, headY: 0.70, headLift: 0.02, ears: 'flop' },
  'thornback-boar': { kind: 'quadruped', legs: [0.26, 0.46, 0.32, 0.52], belly: 0.30, headU: 0.80, headY: 0.56, headLift: -0.02, bristles: true, tusk: true },
  'antlered-warden': { kind: 'stag' },
  'the-hollow-stag': { kind: 'stag' },
  'mire-toad': { kind: 'toad' },
  'iron-moth': { kind: 'moth' },
  'mothling-swarm': { kind: 'swarm' },
  'fen-wisp': { kind: 'wisp' },
  'chained-wyrm': { kind: 'wyrm' },
  'the-gilded-wyrm': { kind: 'wyrm' },
};

/** Draw one beast from its model, into box `box`. `time` drives the idle nudge. */
export function drawBeast(context, beast, box, time) {
  const def = beast.def;
  if (!def.recipe) return;
  const nudge = Math.sin(time * 1.5 + def.id.length) * 3;
  const b = { x: box.x, y: box.y + nudge, width: box.width, height: box.height };
  // A warning flash beneath a beast about to be struck: a rust ring when it holds a charge.
  if (beast.charging !== null) {
    const pulse = 0.5 + Math.sin(time * 10) * 0.5;
    context.save();
    context.strokeStyle = `rgba(166,61,43,${0.35 + pulse * 0.4})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(b.x + b.width / 2 - COMBAT.lean, b.y + b.height / 2, b.width * 0.52, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
  const spec = ARCHETYPES[def.id] || { kind: 'quadruped', legs: [0.28, 0.52, 0.34, 0.58], belly: 0.34 };
  const o = { fill: bodyFill(def), ...spec };
  context.save();
  context.lineJoin = 'round';
  // The hatch helper reads the beast's box for its stroke length.
  context.__box = b;
  if (o.kind === 'stag') stag(context, b, o);
  else if (o.kind === 'toad') toad(context, b, o);
  else if (o.kind === 'moth') moth(context, b, o);
  else if (o.kind === 'swarm') swarm(context, b, o);
  else if (o.kind === 'wisp') wisp(context, b, o);
  else if (o.kind === 'wyrm') wyrm(context, b, o);
  else quadruped(context, b, o);
  context.__box = null;
  context.restore();
}

/** Whether a beast has a drawing recipe (every beast does). */
export function hasRecipe(def) {
  return !!def.recipe;
}

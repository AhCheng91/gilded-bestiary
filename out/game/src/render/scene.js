// Canvas setup, devicePixelRatio-correct scaling of the fixed 1280x720 field, the frame
// transition, screen shake and the parchment background. This is the one module that touches
// the canvas element and its context.

import { FADE, FIELD, FONT_DISPLAY, PALETTE } from '../config.js';

export const view = { scale: 1, x: 0, y: 0 };

/** Set the canvas buffer to the window size at the devicePixelRatio and the view to fit FIELD. */
export function resizeCanvas(canvas, context) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(window.innerWidth * ratio));
  const height = Math.max(1, Math.round(window.innerHeight * ratio));
  canvas.width = width;
  canvas.height = height;
  view.scale = Math.min(width / FIELD.width, height / FIELD.height);
  view.x = (width - FIELD.width * view.scale) / 2;
  view.y = (height - FIELD.height * view.scale) / 2;
}

/** Begin a frame: clear to the backdrop and transform to the field. */
export function beginFrame(context) {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = PALETTE.plumTable;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
}

/** Fill the whole field with the plum table colour. */
export function clearField(context) {
  context.fillStyle = PALETTE.plumTable;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
}

/** A faint vignette: a radial darkening toward the corners, drawn each frame of a combat. */
export function drawVignette(context, time) {
  const gradient = context.createRadialGradient(
    FIELD.width / 2, FIELD.height / 2, 260,
    FIELD.width / 2, FIELD.height / 2, 720,
  );
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(18,12,24,0.55)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
}

/** Scattered ink specks across the field, seeded by `time` so they stay per frame's salt. */
const specks = [];
export function scatterInk(context, salt) {
  if (specks.length === 0) {
    for (let i = 0; i < 46; i += 1) specks.push({ x: Math.random() * FIELD.width, y: Math.random() * FIELD.height, r: 1 + Math.random() * 2.4, a: 0.06 + Math.random() * 0.1 });
  }
  context.fillStyle = PALETTE.ink;
  for (const s of specks) {
    context.globalAlpha = s.a;
    context.beginPath();
    context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

/** The screen's name, from a state enum. */
export function screenName(screen) {
  return screen ?? 'title';
}

const frameState = { shake: 0, shakeX: 0, shakeY: 0 };

/** Ask for a screen shake of `strength` (a heavy hit shakes more). Applied next frames. */
export function shake(strength) {
  frameState.shake = Math.max(frameState.shake, strength);
}

/** Offset the field for the current shake, diminishing as time passes; called every frame. */
export function applyShake(context, delta) {
  if (frameState.shake <= 0) return;
  const magnitude = frameState.shake;
  frameState.shake = Math.max(0, frameState.shake - delta * 40);
  context.translate(
    (Math.random() * 2 - 1) * magnitude,
    (Math.random() * 2 - 1) * magnitude * 0.6,
  );
}

/** Reset the shake (a new fight). */
export function resetShake() {
  frameState.shake = 0;
  frameState.shakeX = 0;
  frameState.shakeY = 0;
}

/** An ink-wash crossfade: alpha rises to full over `fade.seconds`, then the new screen shows. */
export function inkWash(context, t) {
  if (t >= FADE.seconds) return;
  const alpha = Math.min(FADE.maxAlpha, (t / FADE.seconds) * FADE.maxAlpha);
  context.fillStyle = `rgba(24,16,30,${alpha})`;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
}

/** A rounded parchment panel the room screens sit on. */
export function parchmentPanel(context, rect, x, y, w, h) {
  context.save();
  context.fillStyle = PALETTE.parchmentEdge;
  context.fillRect(x + 8, y + 10, w, h);
  context.fillStyle = PALETTE.parchment;
  context.fillRect(x, y, w, h);
  context.strokeStyle = PALETTE.ink;
  context.lineWidth = 3;
  context.strokeRect(x + 2, y + 2, w - 4, h - 4);
  context.restore();
}
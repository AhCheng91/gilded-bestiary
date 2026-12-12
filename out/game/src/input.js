// Pointer and keyboard input for the deckbuilder. The canvas is scaled to fit the window; the
// field coords here are the game's logical 1280x720 (the scene module owns the transform). A
// pointer event over a hand card starts a pick (a click plays the card, a drag onto a beast
// aims it). Discrete presses (E end turn, D deck, M mute, R restart, any key to start) are
// queued as one-shot events taken once by the loop.

import { view } from './render/scene.js';

export const ACTION_CONFIRM = 1;
export const ACTION_END_TURN = 2;
export const ACTION_DECK = 4;
export const ACTION_MUTE = 8;
export const ACTION_BACK = 16;
export const ACTION_ANY = 32;

export const DRAG_THRESHOLD = 10;

function toField(clientX, clientY) {
  return {
    x: (clientX - view.x) / view.scale,
    y: (clientY - view.y) / view.scale,
  };
}

export function createInput(canvas) {
  const actions = []; // one-shot { kind, ... }
  const pointer = { x: 0, y: 0, down: false };
  let handRects = [];
  let endTurnRect = null;
  let hover = -1;
  let drag = null; // { card, x, y } in flight

  function onDown(event) {
    const p = toField(event.clientX, event.clientY);
    pointer.down = true;
    pointer.x = p.x;
    pointer.y = p.y;
    // An END TURN press is a click on its button; everything else is resolved on release.
    if (endTurnRect && inRect(p.x, p.y, endTurnRect)) return;
    drag = { card: -1, x: p.x, y: p.y, startX: p.x, startY: p.y };
  }

  function onMove(event) {
    const p = toField(event.clientX, event.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    hover = handRects.findIndex((r) => inRect(p.x, p.y, r));
    if (drag && drag.card < 0 && hover >= 0) drag.card = hover;
    if (drag && drag.card >= 0) {
      drag.x = p.x;
      drag.y = p.y;
    }
  }

  function onUp(event) {
    const p = toField(event.clientX, event.clientY);
    pointer.down = false;
    const wasDown = drag;
    drag = null;
    if (endTurnRect && inRect(p.x, p.y, endTurnRect)) {
      actions.push({ kind: 'endturn' });
      return;
    }
    if (wasDown) {
      const moved = Math.hypot(p.x - wasDown.startX, p.y - wasDown.startY);
      if (wasDown.card >= 0 && moved <= DRAG_THRESHOLD) {
        actions.push({ kind: 'card', index: wasDown.card });
        return;
      }
      if (wasDown.card >= 0) {
        // A drag: aimed at the beast under the release, or played at the hand if released short.
        const beast = beastAt(p.x, p.y);
        actions.push({ kind: 'aim', card: wasDown.card, beast });
        return;
      }
    }
    actions.push({ kind: 'click', x: p.x, y: p.y });
  }

  function beastAt(x, y) {
    const beasts = window.__beastList || [];
    for (let i = 0; i < beasts.length; i += 1) {
      const b = beasts[i];
      if (b && b.screenBox) {
        const bx = b.screenX - b.screenBox.width / 2;
        if (x >= bx && x <= bx + b.screenBox.width && y >= b.screenBox.y && y <= b.screenBox.y + b.screenBox.height) return i;
      }
    }
    return null;
  }

  window.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    onDown(event);
  });
  window.addEventListener('pointermove', (event) => {
    onMove(event);
  });
  window.addEventListener('pointerup', (event) => {
    onUp(event);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'KeyE') actions.push({ kind: 'endturn' });
    else if (code === 'KeyD' || code === 'Escape') actions.push({ kind: code === 'KeyD' ? 'deck' : 'back' });
    else if (code === 'KeyM') actions.push({ kind: 'mute' });
    else if (code === 'KeyR') actions.push({ kind: 'restart' });
    else if (code === 'Space' || code === 'Enter') actions.push({ kind: 'confirm' });
    else actions.push({ kind: 'key', code });
    event.preventDefault();
  });

  return {
    /** The pointer's field position and whether it is down. */
    pointer,
    /** The hand-card index under the pointer, or -1. */
    hoverCard() {
      return hover;
    },
    /** The in-flight card drag: { card, x, y } or null. */
    drag() {
      return drag;
    },
    /** The hand rects the input hits a card against, set each frame by the renderer. */
    setHandRects(rects) {
      handRects = rects || [];
    },
    setEndTurnRect(rect) {
      endTurnRect = rect || null;
    },
    /** The one-shot events since the last call. */
    take() {
      const taken = actions.splice(0, actions.length);
      hover = -1;
      return taken;
    },
  };
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
// WebAudio synthesis: every sound the game makes is drawn from a few oscillators and a noise
// buffer, started only after the first gesture (a click or key), with a gentle master gain and
// M to mute. Nothing here plays an asset file; everything is synthesised at the moment it hits.
//
//   pick      — card flick (a paper draw): a quick filtered noise tick
//   play      — card snap: a short high square pluck
//   thud      — damage: a low thud, panned to the side that was hit
//   block     — a clink: a metallic saw hit
//   growl     — a beast intent: a low sawtooth snarl before it acts
//   sizzle    — Kindle burns: a short noise hiss
//   chime     — a reward: two bright notes
//   gateOpen  — the Gate opening: a swelling low wash into a held note
//   lowString — the Keeper under 25% HP: a low, dark string note
//

import { AUDIO } from './config.js';

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let started = false;
  let lastLow = 0;

  /** Start the context on the first user gesture; safe to call every frame. */
  function start() {
    if (ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = AUDIO.masterGain;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }

  /** Toggle mute; returns the new muted state. */
  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : AUDIO.masterGain;
    return muted;
  }

  function ensure() {
    if (!started && ctx) started = true;
    if (!ctx || muted) return null;
    return ctx.currentTime;
  }

  /** A noise buffer shared by the hisses and flicks. */
  function noiseBuffer() {
    if (tangBuffer) return tangBuffer;
    const len = Math.floor(ctx.sampleRate * 0.3);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    tangBuffer = buf;
    return buf;
  }
  let tangBuffer = null;

  /** Sweep an oscillator's pitch from `from` to `to` over `dur` at `time`. */
  function tone(type, from, to, dur, gain, when, pan) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    const t = when ?? ctx.currentTime;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to ?? from), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      osc.connect(g); g.connect(p); p.connect(master);
    } else {
      osc.connect(g); g.connect(master);
    }
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** A short filtered noise burst (paper flick, Kindle sizzle). */
  function noise(dur, filter, gain, when, pan) {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filter;
    f.Q.value = 1;
    const g = ctx.createGain();
    const t = when ?? ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      src.connect(f); f.connect(g); g.connect(p); p.connect(master);
    } else {
      src.connect(f); f.connect(g); g.connect(master);
    }
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  return {
    start,
    toggleMute,
    get muted() { return muted; },
    get started() { return started; },
    /** Card pick: a paper flick. */
    pick() {
      if (!ensure()) return;
      noise(0.06, 2600, 0.22);
      tone('square', 520, 320, 0.05, 0.06);
    },
    /** Card play: a snap. */
    play() {
      if (!ensure()) return;
      tone('square', 760, 520, 0.07, 0.12);
      noise(0.04, 3800, 0.12);
    },
    /** Damage thud, panned: +1 hits the right (beasts), -1 the left (the Keeper heals on it). */
    thud(hard, pan) {
      if (!ensure()) return;
      const f = hard ? 150 : 96;
      tone('sine', f, 40, hard ? 0.22 : 0.16, hard ? 0.5 : 0.34, undefined, pan);
    },
    /** Block clink: a metallic saw tick. */
    block() {
      if (!ensure()) return;
      tone('triangle', 1420, 860, 0.06, 0.1);
      tone('sine', 2200, 1800, 0.04, 0.05);
    },
    /** Beast intent growl: a low snarl. */
    growl() {
      if (!ensure()) return;
      tone('sawtooth', 130, 55, 0.4, 0.1);
    },
    /** Kindle sizzle: a brief hiss. */
    sizzle() {
      if (!ensure()) return;
      noise(0.25, 3400, 0.16, undefined, -0.2);
      tone('sine', 1600, 600, 0.2, 0.05, undefined, -0.2);
    },
    /** Reward chime: two bright notes. */
    chime() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone('sine', 660, 660, 0.3, 0.14, t);
      tone('sine', 880, 880, 0.4, 0.12, t + 0.09);
    },
    /** Gate-opening swell: a rising low wash into a held note. */
    gateOpen() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone('sawtooth', 70, 140, 1.2, 0.14, t);
      tone('sine', 65, 62, 1.4, 0.18, t);
      noise(1.0, 400, 0.06, t);
    },
    /** The Keeper drops under 25% HP: a low, dark string. Not every frame. */
    lowString() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      if (now - lastLow < 2.2) return;
      lastLow = now;
      tone('triangle', 96, 78, 1.6, 0.13);
    },
  };
}
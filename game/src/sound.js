// Tiny WebAudio sounds, synthesized with oscillators: no audio files, no network. Every
// function is safe to call before any user gesture (the context is created lazily and any
// failure is swallowed, so headless play-tests never break on sound).

let context = null;
let master = null;
let muted = false;

function audio() {
  if (context !== null) return context;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

function tone(freq, dur, type, slideTo, when = 0) {
  const ctx = audio();
  if (ctx === null || master === null || muted) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is decoration: never let it break the game.
  }
}

function noise(dur, when = 0, low = false) {
  const ctx = audio();
  if (ctx === null || master === null || muted) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) * (low ? 0.5 : 1);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // Sound is decoration: never let it break the game.
  }
}

export function setMuted(value) {
  muted = value;
  if (master !== null) master.gain.value = value ? 0 : 0.16;
}

export function isMuted() {
  return muted;
}

export const sfx = {
  /** A seed drops into the soil. */
  plant() {
    noise(0.08, 0, true);
    tone(240, 0.09, 'sine', 160);
  },
  /** Water splashes from the can. */
  water() {
    noise(0.28);
    tone(520, 0.2, 'sine', 300, 0.05);
  },
  /** A ripe crop comes out of the ground. */
  harvest() {
    tone(523, 0.1, 'sine');
    tone(659, 0.1, 'sine', undefined, 0.09);
    tone(784, 0.16, 'sine', undefined, 0.18);
  },
  coin() {
    tone(988, 0.08, 'sine');
    tone(1319, 0.14, 'sine', undefined, 0.07);
  },
  buy() {
    tone(660, 0.08, 'square', 520);
    tone(880, 0.1, 'square', 700, 0.08);
  },
  denied() {
    tone(180, 0.14, 'square', 120);
  },
  click() {
    tone(700, 0.05, 'sine', 500);
  },
  /** The day ends and the garden sleeps. */
  sleep() {
    tone(392, 0.25, 'sine');
    tone(330, 0.25, 'sine', undefined, 0.22);
    tone(262, 0.4, 'sine', undefined, 0.44);
  },
  dawn() {
    tone(392, 0.15, 'sine');
    tone(523, 0.15, 'sine', undefined, 0.12);
    tone(659, 0.22, 'sine', undefined, 0.24);
  },
  season() {
    tone(523, 0.14, 'triangle');
    tone(659, 0.14, 'triangle', undefined, 0.12);
    tone(784, 0.14, 'triangle', undefined, 0.24);
    tone(1047, 0.24, 'triangle', undefined, 0.36);
  },
  yearEnd() {
    tone(523, 0.2, 'triangle');
    tone(659, 0.2, 'triangle', undefined, 0.18);
    tone(784, 0.2, 'triangle', undefined, 0.36);
    tone(1047, 0.4, 'triangle', undefined, 0.54);
  },
};

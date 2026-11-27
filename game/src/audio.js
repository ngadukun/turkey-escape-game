// audio.js — every sound is synthesized with WebAudio: no audio files, no
// network. A tiny helper builds short oscillator/noise blips; the game calls
// the named sounds (gobble, flap, pickup, alarm, sizzle, thud, jingle).

/** Create the sound board. Call unlock() from a user gesture first. */
export function makeSoundBoard() {
  return {
    ctx: null,
    master: null,
    muted: false,
    unlocked: false,
  };
}

/** Build the AudioContext on first user interaction (browsers require it). */
export function unlockAudio(board) {
  if (board.unlocked) return;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    board.ctx = new Ctor();
    board.master = board.ctx.createGain();
    board.master.gain.value = 0.5;
    board.master.connect(board.ctx.destination);
    board.unlocked = true;
  } catch {
    // No audio on this browser: the game still plays, silently.
    board.unlocked = false;
  }
}

/** Toggle mute; returns the new muted state. */
export function toggleMute(board) {
  board.muted = !board.muted;
  if (board.master) board.master.gain.value = board.muted ? 0 : 0.5;
  return board.muted;
}

/** One short oscillator note: frequency slides from f0 to f1 over seconds. */
function tone(board, type, f0, f1, seconds, when, volume) {
  if (!board.unlocked || board.muted || !board.ctx) return;
  const t0 = board.ctx.currentTime + (when || 0);
  const osc = board.ctx.createOscillator();
  const gain = board.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, f0), t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + seconds);
  gain.gain.setValueAtTime(volume || 0.18, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain);
  gain.connect(board.master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

/** A short burst of filtered noise (wing flaps, sizzles, thuds). */
function noiseBurst(board, seconds, when, volume, lowpass) {
  if (!board.unlocked || board.muted || !board.ctx) return;
  const t0 = board.ctx.currentTime + (when || 0);
  const length = Math.max(1, Math.floor(board.ctx.sampleRate * seconds));
  const buffer = board.ctx.createBuffer(1, length, board.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = board.ctx.createBufferSource();
  source.buffer = buffer;
  const filter = board.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass || 1200;
  const gain = board.ctx.createGain();
  gain.gain.setValueAtTime(volume || 0.2, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(board.master);
  source.start(t0);
}

/** The turkey's proud gobble: two quick descending clucks. */
export function playGobble(board) {
  tone(board, 'square', 520, 260, 0.09, 0, 0.12);
  tone(board, 'square', 460, 220, 0.09, 0.11, 0.12);
  tone(board, 'square', 560, 300, 0.08, 0.22, 0.1);
}

/** Wing flap when the turkey jumps. */
export function playFlap(board) {
  noiseBurst(board, 0.12, 0, 0.16, 900);
  tone(board, 'triangle', 300, 520, 0.1, 0, 0.08);
}

/** Happy chirp when corn is collected. */
export function playPickup(board) {
  tone(board, 'sine', 660, 660, 0.07, 0, 0.16);
  tone(board, 'sine', 880, 880, 0.07, 0.07, 0.16);
  tone(board, 'sine', 1320, 1320, 0.12, 0.14, 0.14);
}

/** Golden corn: a richer little arpeggio. */
export function playGoldenCorn(board) {
  tone(board, 'sine', 523, 523, 0.09, 0, 0.16);
  tone(board, 'sine', 659, 659, 0.09, 0.08, 0.16);
  tone(board, 'sine', 784, 784, 0.09, 0.16, 0.16);
  tone(board, 'sine', 1047, 1047, 0.16, 0.24, 0.16);
}

/** Warning wail when the farmer gets close. */
export function playAlarm(board) {
  tone(board, 'sawtooth', 220, 440, 0.28, 0, 0.1);
  tone(board, 'sawtooth', 440, 220, 0.28, 0.28, 0.1);
}

/** Oven sizzle when a flame jet fires. */
export function playSizzle(board) {
  noiseBurst(board, 0.35, 0, 0.12, 3200);
}

/** Heavy thud when the turkey is hit. */
export function playThud(board) {
  tone(board, 'sine', 140, 50, 0.22, 0, 0.3);
  noiseBurst(board, 0.15, 0, 0.2, 500);
}

/** A soft click for menus and buttons. */
export function playClick(board) {
  tone(board, 'sine', 900, 700, 0.05, 0, 0.12);
}

/** Cheerful win jingle when the turkey escapes. */
export function playWinJingle(board) {
  const notes = [523, 659, 784, 1047, 784, 1047, 1319];
  notes.forEach((freq, i) => tone(board, 'triangle', freq, freq, 0.16, i * 0.13, 0.18));
}

/** Sad trombone-ish slide when the farmer catches the turkey. */
export function playCaughtSting(board) {
  tone(board, 'sawtooth', 392, 370, 0.25, 0, 0.12);
  tone(board, 'sawtooth', 370, 349, 0.25, 0.25, 0.12);
  tone(board, 'sawtooth', 349, 311, 0.4, 0.5, 0.12);
  tone(board, 'sawtooth', 311, 233, 0.7, 0.9, 0.12);
}

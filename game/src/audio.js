// Derbi Senja — every sound is synthesized with WebAudio.
// One job: whistle, kick, save, goal cheer and click, with no audio files
// and no network request. Silent until the first user gesture.

let context = null;
let muted = false;

function audioContext() {
  if (context === null) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function unlockAudio() {
  audioContext();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, seconds, type, gainValue, when = 0) {
  const ctx = audioContext();
  if (ctx === null || muted) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noise(seconds, filterFreq, gainValue, when = 0) {
  const ctx = audioContext();
  if (ctx === null || muted) return;
  const start = ctx.currentTime + when;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
  source.stop(start + seconds + 0.05);
}

/** Short thump for a kick or a pass. */
export function playKick(hard) {
  tone(hard ? 110 : 150, 0.09, 'sine', hard ? 0.5 : 0.3);
  noise(0.06, 900, hard ? 0.25 : 0.12);
}

/** Referee whistle: one blast, or two for full time. */
export function playWhistle(doubleBlast) {
  tone(2350, 0.22, 'square', 0.12);
  tone(2350, 0.22, 'square', 0.12, 0.28);
  if (doubleBlast) {
    tone(2350, 0.45, 'square', 0.12, 0.6);
  }
}

/** Crowd swell after a goal. */
export function playCheer() {
  noise(1.6, 700, 0.35);
  noise(1.2, 1200, 0.2, 0.1);
  tone(660, 0.5, 'sine', 0.08, 0.05);
}

/** Glove thud when the keeper makes a save. */
export function playSave() {
  noise(0.12, 500, 0.3);
  tone(90, 0.12, 'sine', 0.35);
}

/** Soft UI click. */
export function playClick() {
  tone(880, 0.05, 'sine', 0.12);
}

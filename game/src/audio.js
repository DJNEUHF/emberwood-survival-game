// audio.js — every sound is synthesised with WebAudio. No audio files,
// no network. The context is created on the first user gesture (browsers
// require that), and everything after that is a tiny oscillator/noise recipe.

let ctx = null;
let master = null;
let muted = false;
let ambienceStarted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, type = 'lowpass') {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t);
}

/** Named sound effects, one recipe each. */
export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'chop': // axe into wood: low thud + woody knock
      noiseBurst(0.09, 0.5, 700);
      tone(140, 0.08, 'triangle', 0.35, 70);
      break;
    case 'stone': // pick on rock: bright tick
      tone(920, 0.05, 'square', 0.12, 500);
      noiseBurst(0.05, 0.3, 2400, 'highpass');
      break;
    case 'pickup': // berry / fibre pluck: soft rising blip
      tone(520, 0.09, 'sine', 0.25, 880);
      break;
    case 'craft': // build finished: warm two-note chime
      tone(392, 0.14, 'triangle', 0.3);
      setTimeout(() => tone(587, 0.2, 'triangle', 0.3), 90);
      break;
    case 'eat': // munch: two short filtered pops
      noiseBurst(0.06, 0.35, 900);
      setTimeout(() => noiseBurst(0.06, 0.3, 700), 110);
      break;
    case 'hurt': // player takes a bite: dull thump + low slide
      tone(180, 0.18, 'sawtooth', 0.25, 60);
      noiseBurst(0.12, 0.4, 400);
      break;
    case 'wolfDie': // wolf falls: descending yelp
      tone(420, 0.35, 'sawtooth', 0.2, 110);
      break;
    case 'growl': // wolf nearby: low pulsing sawtooth
      tone(82, 0.5, 'sawtooth', 0.16, 64);
      tone(87, 0.5, 'sawtooth', 0.12, 70);
      break;
    case 'swing': // weapon whoosh: airy noise sweep
      noiseBurst(0.12, 0.18, 1800, 'bandpass');
      break;
    case 'error': // cannot afford / cannot place: flat buzz
      tone(160, 0.12, 'square', 0.14, 140);
      break;
    case 'dawn': // survived the night: gentle rising arpeggio
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.22), i * 130));
      break;
    case 'dusk': // warning bell as night falls
      tone(220, 0.5, 'sine', 0.25, 196);
      tone(110, 0.7, 'triangle', 0.18);
      break;
    default: break;
  }
}

/** Looping wind + fire ambience. Called once after the first gesture. */
export function startAmbience() {
  if (!ctx || ambienceStarted) return;
  ambienceStarted = true;
  try {
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish wind
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.06;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
  } catch {
    // Ambience is decoration; the game plays fine without it.
  }
}

/** Random fire crackle pops while a campfire is on screen. */
export function crackle(strength) {
  if (!ctx || muted || Math.random() > strength) return;
  noiseBurst(0.03 + Math.random() * 0.04, 0.12 + Math.random() * 0.15, 1800 + Math.random() * 2000, 'highpass');
}

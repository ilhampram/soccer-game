// Solaris Cup — sound, synthesized live with the Web Audio API.
// One job: kicks, the referee's whistle, the post's clang and the crowd's
// roar, with no audio file anywhere. Everything is guarded: if the browser
// will not give us audio (headless screenshots), the game stays silent.
let ctx = null;
let master = null;

function ensureCtx() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  } catch {
    return null;
  }
}
export function unlockAudio() {
  ensureCtx();
}

function tone(freq0, freq1, dur, type, vol, when = 0) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq0, t0);
    if (freq1 !== freq0) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch { /* silent */ }
}

function noise(dur, vol, filterFreq, when = 0) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  } catch { /* silent */ }
}

export function playKick(power = 0.5) {
  tone(150, 55, 0.09, 'sine', 0.5 + power * 0.5);
  noise(0.05, 0.25, 900);
}

export function playWhistle(kind = 'kickoff') {
  if (kind === 'fulltime') {
    tone(2200, 2200, 0.35, 'square', 0.12);
    tone(2200, 2200, 0.35, 'square', 0.12, 0.45);
    tone(2200, 2200, 0.8, 'square', 0.14, 0.9);
  } else if (kind === 'goal') {
    tone(2200, 2200, 0.5, 'square', 0.12);
  } else {
    tone(2200, 2200, 0.3, 'square', 0.12);
  }
}

export function playPost() {
  tone(620, 590, 0.4, 'triangle', 0.3);
  tone(930, 880, 0.3, 'triangle', 0.16);
}

export function playCheer() {
  noise(1.4, 0.5, 800);
  noise(1.0, 0.3, 1400, 0.15);
}

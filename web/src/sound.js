// Key sounds, made on the spot with the browser's audio (no sound files to ship).
// soundParams() says what each sound is made of and is pure; createSound() plays it.

const KINDS = {
  //            body pitch (Hz) start -> end, length (s), loudness, wave, click loudness
  key:   { from: 190, to: 105, length: 0.075, gain: 0.22, wave: 'sine',     click: 0.09 },
  space: { from: 140, to: 78,  length: 0.095, gain: 0.26, wave: 'sine',     click: 0.07 },
  error: { from: 250, to: 150, length: 0.12,  gain: 0.2,  wave: 'triangle', click: 0 },
  back:  { from: 230, to: 165, length: 0.05,  gain: 0.11, wave: 'sine',     click: 0 },
};

// A little random variation (about 4%) so repeated keys do not sound mechanical.
export function soundParams(kind, rng = Math.random) {
  const base = KINDS[kind] ?? KINDS.key;
  const wobble = 1 + (rng() - 0.5) * 0.08;
  return { ...base, from: base.from * wobble, to: base.to * wobble };
}

export function createSound() {
  let ctx = null;
  let noise = null;
  let on = false;

  function context() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
      noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.03), ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  return {
    set enabled(value) { on = value; },
    play(kind) {
      if (!on) return;
      const audio = context();
      if (!audio) return;
      const p = soundParams(kind);
      const now = audio.currentTime;

      const body = audio.createOscillator();
      const level = audio.createGain();
      body.type = p.wave;
      body.frequency.setValueAtTime(p.from, now);
      body.frequency.exponentialRampToValueAtTime(p.to, now + p.length);
      level.gain.setValueAtTime(p.gain, now);
      level.gain.exponentialRampToValueAtTime(0.0001, now + p.length);
      body.connect(level).connect(audio.destination);
      body.start(now);
      body.stop(now + p.length + 0.02);

      if (p.click > 0) {
        const tick = audio.createBufferSource();
        const filter = audio.createBiquadFilter();
        const tickLevel = audio.createGain();
        tick.buffer = noise;
        filter.type = 'highpass';
        filter.frequency.value = 2500;
        tickLevel.gain.setValueAtTime(p.click, now);
        tickLevel.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
        tick.connect(filter).connect(tickLevel).connect(audio.destination);
        tick.start(now);
      }
    },
  };
}

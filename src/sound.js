// Todo sintetizado: un clic de pulsador y el latido del escape.
let ctx = null;
let on = false;
let next = 0;

function burst(t, freq, gain, len) {
  const n = ctx.createBufferSource();
  const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / d.length) * 9);
  n.buffer = b;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 3.2;
  const g = ctx.createGain();
  g.gain.value = gain;
  n.connect(f).connect(g).connect(ctx.destination);
  n.start(t);
}

export const sound = {
  get on() { return on; },
  toggle() {
    ctx ??= new AudioContext();
    ctx.resume();
    on = !on;
    next = ctx.currentTime + 0.05;
    return on;
  },
  click() {
    if (!on) return;
    burst(ctx.currentTime, 1900, 0.9, 0.035);
    burst(ctx.currentTime + 0.028, 3100, 0.45, 0.02);
  },
  // Seis golpes por segundo
  update(level) {
    if (!on || !ctx) return;
    if (next < ctx.currentTime - 0.5) next = ctx.currentTime;
    while (next < ctx.currentTime + 0.12) {
      burst(next, 4300, 0.16 * level, 0.012);
      burst(next + 0.009, 5600, 0.10 * level, 0.01);
      next += 1 / 6;
    }
  },
};

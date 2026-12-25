import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { createStage } from './stage.js';
import { createStory, freshState, SKIES } from './story.js';
import { createLabels } from './labels.js';
import { Chrono } from './chrono.js';
import { sound } from './sound.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const coma = (n, d = 2) => n.toFixed(d).replace('.', ',');

history.scrollRestoration = 'manual';
scrollTo(0, 0);

// ---- Carga: una pista de minutos que se completa ------------------------------
const ticks = $('#loaderTicks');
for (let i = 0; i < 60; i++) {
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  l.setAttribute('y1', -56); l.setAttribute('y2', i % 5 ? -51 : -45);
  l.setAttribute('transform', `rotate(${i * 6})`);
  ticks.append(l);
}
const progress = (p) => [...ticks.children].forEach((l, i) => l.classList.toggle('on', i < p * 60));

const chrono = new Chrono();
const S = freshState();
const press = { one: 0, two: 0 };
const ui = { intro: 1, explode: 0, dark: 0, burn: 1 };
const orbit = { az: 0, el: 0, va: 0, ve: 0, drag: false };

// ---- Secciones, navegacion y cielo ----------------------------------------------
const sections = $$('#track > section').map((el) => ({ id: el.id, el, panel: $('.panel', el), len: parseFloat(el.style.getPropertyValue('--len')) }));
const nav = $('#nav');
for (const s of sections) {
  const a = document.createElement('a');
  a.href = `#${s.id}`;
  a.innerHTML = `<span>${s.el.dataset.title}</span>`;
  a.setAttribute('aria-label', s.el.dataset.title);
  nav.append(a);
  s.link = a;
}
const sky = $('#sky');
const skies = SKIES.map(([id, a, b, bg, night, dir]) => {
  const el = document.createElement('i');
  el.style.setProperty('--bg', bg);
  el.style.setProperty('--dir', `${dir}deg`);
  sky.append(el);
  return { el, id, a, b, night, p: -1 };
});
const lightsOut = document.createElement('i');
lightsOut.style.setProperty('--bg', 'radial-gradient(70% 80% at 50% 45%, #0a1413, #000 75%)');
sky.append(lightsOut);
sky.style.background = 'linear-gradient(176deg, #e2e5e7, #b4bdc3)';
const burnEl = $('#burn');
const words = $$('.word').map((el) => ({ el, id: el.dataset.word }));

let stage, story, labels, unit = 1, start = {}, portrait = false, footerTop = 1e9;

function measure() {
  unit = sections[0].el.offsetHeight / sections[0].len;
  const top = $('#track').offsetTop;
  for (const s of sections) start[s.id] = s.start = (s.el.offsetTop - top) / unit;
  footerTop = $('footer').offsetTop / unit;
  const [W, H] = [innerWidth, innerHeight];
  portrait = W / H < 0.86;
  stage.resize();
  story = createStory({ start, portrait, aspect: W / H, balance: stage.watch.node.mv_balance.position });
  // Cada palabra se ajusta para llenar el ancho cuando su eje esta abierto
  for (const w of words) {
    if (w.id === 'hora') continue;
    w.el.style.fontSize = '100px';
    w.el.style.setProperty('--w', 140);
    if (w.id === 'apolo') burnEl.textContent = '14,00';
    const inner = [...w.el.children].reduce((a, c) => a + c.getBoundingClientRect().width, 0);
    const max = H * (portrait ? 0.3 : 0.44);
    w.el.style.fontSize = `${Math.min(max, (100 * W * (portrait ? (w.id === 'apolo' ? 0.6 : 0.9) : { apolo: 0.4, dorso: 0.62 }[w.id] ?? 0.8)) / inner)}px`;
  }
  burnEl.textContent = shot || '14';
}

// ---- Bucle -----------------------------------------------------------------------
const lenis = calm ? null : new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, anchors: false });
let shot = ''; // ultimo intento de los 14 segundos
let t = 0, lastT = 0, vel = 0, clockSec = -1, speedTxt = '', night = null, current = null;
const speedEl = $('#speed'), clockEl = $('#clock'), lapEl = $('#lap');

function applyDom(tt) {
  let n = false;
  for (const s of skies) {
    const p = clamp((tt - start[s.id] - s.a) / (s.b - s.a));
    if (p > 0.5) n = s.night;
    if (p !== s.p) {
      s.p = p;
      s.el.style.visibility = p > 0 ? 'visible' : 'hidden';
      s.el.style.setProperty('--p', p.toFixed(4));
    }
  }
  const out = ui.dark * ramp(tt, start.manos - 0.5, start.manos);
  lightsOut.style.visibility = out > 0.001 ? 'visible' : 'hidden';
  lightsOut.style.setProperty('--p', out.toFixed(4));
  if (out > 0.5) n = true;
  if (n !== night) { night = n; html.classList.toggle('night', n); }

  for (const s of sections) {
    const u = tt - s.start;
    const p = s.id === 'hora' ? 1 - ui.intro : clamp((u + 0.62) / 0.6);
    const o = 1 - ramp(u, s.len - 1 - 0.02, s.len - 1 + 0.3);
    const on = p > 0 && (o > 0.001 || s.id === 'manos');
    if (on !== s.on) { s.on = on; s.panel.style.visibility = on ? 'visible' : 'hidden'; }
    if (!on) continue;
    s.panel.style.setProperty('--p', p.toFixed(4));
    s.panel.classList.toggle('wipe', p < 1);
    s.panel.style.opacity = s.id === 'manos' ? 1 : o.toFixed(3);
  }
  let cur = sections[0];
  for (const s of sections) if (tt >= s.start - 0.45) cur = s;
  if (cur !== current) {
    current?.link.removeAttribute('aria-current');
    current = cur;
    cur.link.setAttribute('aria-current', 'true');
  }

  const H = innerHeight;
  for (const w of words) {
    const d = story.words[w.id];
    const on = tt > d.on[0] && tt < d.on[1];
    if (on !== w.on) { w.on = on; w.el.style.visibility = on ? 'visible' : 'hidden'; }
    if (!on) continue;
    const open = w.id === 'hora' ? d.w(tt) * 0.55 + (1 - ui.intro) * 0.45 : d.w(tt);
    if (d.p) { const p = d.p(tt); w.el.style.setProperty('--p', p.toFixed(4)); w.el.classList.toggle('wipe', p < 1); }
    w.el.style.setProperty('--w', (52 + open * 88).toFixed(1));
    w.el.style.transform = `translate3d(${(-stage.pointer.sx * 22).toFixed(1)}px, ${(d.y(tt) * H * 0.62 + stage.pointer.sy * 12).toFixed(1)}px, 0)`;
  }
  if (S.tachOn > 0) {
    const v = String(Math.round(3600 / Math.max(7.2, S.tach)));
    if (v !== speedTxt) { speedTxt = v; speedEl.textContent = v; }
    lapEl.textContent = coma(Math.max(7.2, S.tach), 1);
  }
}

function frame(time, deltaMs) {
  const dt = Math.min(0.1, deltaMs / 1000);
  lenis?.raf(time * 1000);
  const target = scrollY / unit;
  t += (target - t) * (calm ? 1 : 1 - Math.exp(-dt * 8));
  if (Math.abs(target - t) < 0.0004) t = target;
  vel += ((t - lastT) / Math.max(dt, 1e-3) - vel) * (1 - Math.exp(-dt * 6));
  lastT = t;

  story.sample(t, S);
  const hands = ramp(t, start.manos - 0.45, start.manos);
  // Orbita libre
  if (!orbit.drag) {
    orbit.az += orbit.va * dt; orbit.el += orbit.ve * dt;
    const f = Math.exp(-dt * 2.6);
    orbit.va *= f; orbit.ve *= f;
    if (hands === 0) orbit.az = orbit.el = 0;
  }
  orbit.el = clamp(orbit.el, -70, 62);
  const ex = ui.explode * hands;
  S.user = Math.max(ex, ui.intro * 0.62);
  S.uaz = orbit.az * hands + ex * 52 - ui.intro * 74;
  S.uel = orbit.el * hands + ex * 6 + ui.intro * 16;
  S.dist += ex * (portrait ? 20 : 17) + ui.intro * 13;
  // De perfil, el centro es el lazo entero y no la esfera
  const side = hands * (1 - ex) * (1 - Math.max(0, Math.cos((S.az + S.uaz) * Math.PI / 180) * Math.cos(S.uel * Math.PI / 180)));
  S.tz -= side * 2.3;
  S.dist += side * 2.5;
  S.par *= 1 - ex * 0.5;
  const dark = ui.dark * hands;
  if (dark > 0) {
    S.env += (0.09 - S.env) * dark; S.key += (0.12 - S.key) * dark; S.lume = Math.max(S.lume, dark); S.shade *= 1 - dark;
  }
  S.press1 = press.one; S.press2 = press.two;

  const date = new Date();
  if (date.getSeconds() !== clockSec) {
    clockSec = date.getSeconds();
    clockEl.textContent = date.toLocaleTimeString('es', { hour12: false });
  }
  applyDom(t);
  if (t < footerTop) {
    stage.frame(S, { time, dt, date, chrono, scroll: t });
    labels(ramp(t, start.despiece + 0.35, start.despiece + 1.15) * (1 - ramp(t, start.despiece + 2.5, start.despiece + 2.85)), portrait);
  }
  if (t > start.dorso - 4) stage.moon.ensure();
  sound.update(0.35 + 0.65 * ramp(t, start.calibre - 0.6, start.calibre + 0.3) * (1 - ramp(t, start.despiece, start.despiece + 1)));
}

// ---- Interaccion ------------------------------------------------------------------
const pop = (k) => gsap.fromTo(press, { [k]: 1 }, { [k]: 0, duration: 0.45, ease: 'elastic.out(1, .5)', overwrite: 'auto' });
function toggle() { pop('one'); sound.click(); chrono.toggle(); }
function reset() {
  pop('two'); sound.click();
  // Como en el reloj real: en marcha, el pulsador de las 4 no hace nada
  if (!chrono.reset()) for (const b of $$('[data-act=reset]')) gsap.fromTo(b, { x: -5 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.4, .3)' });
}
$$('[data-act=toggle]').forEach((b) => b.addEventListener('click', toggle));
$$('[data-act=reset]').forEach((b) => b.addEventListener('click', reset));

const ignite = $('#ignite'), verdict = $('#verdict');
let burning = false;
ignite.addEventListener('click', () => {
  if (burning) {
    burning = false;
    toggle();
    const s = chrono.elapsed, d = s - 14, a = Math.abs(d);
    burnEl.textContent = shot = coma(s);
    gsap.to('.word[data-word=apolo]', { opacity: 1, duration: 0.3 });
    verdict.textContent = a < 0.15 ? `${coma(s)} segundos. Clavado: la cápsula entra por el centro del pasillo.`
      : a < 0.6 ? `${coma(s)} segundos. Rumbo corregido, con ${coma(a)} de ${d > 0 ? 'más' : 'menos'}.`
      : d < 0 ? `${coma(s)} segundos. Te faltaron ${coma(a)}: la cápsula rebota en la atmósfera. Otra vez.`
      : `${coma(s)} segundos. Te pasaste ${coma(a)}: la entrada es demasiado empinada. Otra vez.`;
  } else {
    burning = true;
    verdict.textContent = 'Motor en marcha. Cuenta con la aguja larga, no hay más pantalla que esa.';
    gsap.to('.word[data-word=apolo]', { opacity: 0, duration: 0.4 });
    if (chrono.running) chrono.toggle();
    if (chrono.elapsed > 0) { chrono.reset(); setTimeout(() => burning && toggle(), 420); } else toggle();
  }
  sync();
});
function sync() {
  $$('[data-act=toggle]').forEach((b) => { b.textContent = chrono.running ? 'Parar cronógrafo' : 'Arrancar cronógrafo'; });
  if (!chrono.running && burning && chrono.elapsed > 0) burning = false;
  ignite.textContent = burning ? 'Apagar el motor' : 'Encender el motor';
  ignite.classList.toggle('on', burning);
}
chrono.addEventListener('change', sync);

$('#sound').addEventListener('click', (e) => {
  const on = sound.toggle();
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Silenciar' : 'Oír el latido';
});
$('#explode').addEventListener('input', (e) => gsap.to(ui, { explode: e.target.value / 100, duration: 0.7, ease: 'power3.out', overwrite: 'auto' }));
$('#lights').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Encender la luz' : 'Apagar la luz';
  gsap.to(ui, { dark: on ? 1 : 0, duration: calm ? 0 : 1.1, ease: 'power2.inOut', overwrite: 'auto' });
});

const goTo = (id) => {
  const s = sections.find((x) => x.id === id);
  if (!s) return;
  const u = { hora: 0, cristal: 0.4, bisel: 0.15, esfera: 0.7, calibre: 0.7, despiece: 1.3 }[id] ?? 0.2;
  const y = (s.start + u) * unit;
  if (lenis) lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / unit / 5, 1.2, 3.2) }); else scrollTo(0, y);
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a) { e.preventDefault(); goTo(a.hash.slice(1)); }
});

// Los pulsadores del propio reloj
const hit = { x: 0, y: 0, z: 0 };
function pusherAt(x, y) {
  if (S.full > 0.02 || S.user > 0.02) return null;
  const facing = Math.cos(((S.az + S.uaz) * Math.PI) / 180);
  if (facing < 0.35) return null;
  for (const [n, sy, act] of [['pusher_start', 1, toggle], ['pusher_reset', -1, reset]]) {
    stage.project(stage.watch.node[n], 21.6, sy * 9.2, -0.4, hit);
    if (Math.hypot(hit.x - x, hit.y - y) < Math.max(24, (28 * innerHeight) / 100 / S.dist)) return act;
  }
  return null;
}
const free = (e) => !e.target.closest('button, a, input, label, footer');
let down = null;
addEventListener('pointerdown', (e) => {
  if (!stage || !free(e)) return;
  down = { x: e.clientX, y: e.clientY, act: pusherAt(e.clientX, e.clientY) };
  if (!down.act && current?.id === 'manos') { orbit.drag = true; orbit.va = orbit.ve = 0; }
});
addEventListener('pointermove', (e) => {
  if (!stage) return;
  if (e.pointerType === 'mouse' && !calm) {
    stage.pointer.x = (e.clientX / innerWidth) * 2 - 1;
    stage.pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }
  if (orbit.drag && down) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.x = e.clientX; down.y = e.clientY;
    orbit.az -= dx * 0.32; orbit.el += dy * 0.26;
    orbit.va = -dx * 15; orbit.ve = dy * 11;
  } else if (e.pointerType === 'mouse') {
    html.style.cursor = free(e) && pusherAt(e.clientX, e.clientY) ? 'pointer' : '';
    $('#manos').classList.toggle('can-drag', !html.style.cursor);
  }
});
const up = (e) => {
  if (down?.act && e.type === 'pointerup' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) down.act();
  down = null; orbit.drag = false;
};
addEventListener('pointerup', up);
addEventListener('pointercancel', up);
$('#manos').addEventListener('keydown', (e) => {
  if (e.target.matches('input')) return;
  const k = { ArrowLeft: 12, ArrowRight: -12 }[e.key];
  if (k) orbit.va += k * 3;
});

// ---- Arranque ------------------------------------------------------------------------
async function boot() {
  stage = await createStage($('#stage'), { calm, onProgress: progress });
  labels = createLabels($('#labels'), stage);
  await document.fonts.ready;
  measure();
  let w0 = innerWidth, timer;
  addEventListener('resize', () => {
    // En moviles la barra del navegador cambia el alto sin parar: solo cuenta el ancho
    const jump = innerWidth !== w0 || matchMedia('(pointer: fine)').matches;
    w0 = innerWidth;
    stage.resize();
    clearTimeout(timer);
    if (jump) timer = setTimeout(measure, 120);
  });
  await stage.compile();
  if (calm) ui.intro = 0;
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    html.classList.remove('loading');
    if (!calm) gsap.to(ui, { intro: 0, duration: 3, ease: 'expo.inOut', delay: 0.05 });
  }));
  if (import.meta.env.DEV || location.hash === '#prueba') {
    window.reloj = { S, ui, stage, chrono, start, orbit, jump(x) { lenis?.scrollTo(x * unit, { immediate: true, force: true }); scrollTo(0, x * unit); t = x; lastT = x; } };
  }
}
boot().catch((err) => {
  console.error(err);
  html.classList.remove('loading');
  html.classList.add('flat');
  const p = document.createElement('p');
  p.className = 'nogl';
  p.textContent = 'Tu navegador no ha podido abrir la escena 3D. Activa la aceleración por hardware o prueba con otro navegador; el texto sigue aquí debajo.';
  document.body.prepend(p);
});

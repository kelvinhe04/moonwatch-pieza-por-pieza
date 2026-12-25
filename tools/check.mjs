// Prueba de uso real: intro, pulsadores, reto de los 14 segundos, orbita,
// despiece manual, navegacion y teclado.   node tools/check.mjs [carpeta de capturas]
import puppeteer from 'puppeteer-core';

const dir = process.argv[2];
const url = process.env.URL || 'http://localhost:5199/#prueba';
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'],
});
const p = await b.newPage();
let bad = 0;
const problems = [];
p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) problems.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => problems.push(e.message));
p.on('requestfailed', (r) => problems.push(`red: ${r.url()}`));
p.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
const ok = (name, cond, extra = '') => { if (!cond) bad++; console.log(cond ? 'bien ' : 'FALLA', name, extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => (dir ? p.screenshot({ path: `${dir}/check_${n}.jpg`, type: 'jpeg', quality: 80 }) : null);
const run = (f, ...a) => p.evaluate(f, ...a);
const jump = async (id, u) => { await run((i, k) => reloj.jump(reloj.start[i] + k), id, u); await wait(350); };

await p.setViewport({ width: 1440, height: 810 });
await p.goto(url, { waitUntil: 'load' });
await p.waitForFunction('window.reloj', { timeout: 60000 });
for (const [i, ms] of [[1, 900], [2, 500], [3, 500]]) { await wait(ms); await shot(`intro${i}`); }
await wait(1700);
ok('la intro termina', await run(() => reloj.ui.intro < 0.001));

// Pulsadores dibujados en 3D: posicion proyectada en pantalla
const pusher = (n, s) => run((name, sy) => { const o = {}; reloj.stage.project(reloj.stage.watch.node[name], 22, sy * 9.2, 0, o); return [o.x, o.y]; }, n, s);
const [x1, y1] = await pusher('pusher_start', 1), [x2, y2] = await pusher('pusher_reset', -1);
await p.mouse.move(x1, y1); await wait(300);
const [x3, y3] = await pusher('pusher_start', 1);
await p.mouse.click(x3, y3); await wait(1200);
ok('pulsador de las 2 arranca', await run(() => reloj.chrono.running), `en ${x1 | 0},${y1 | 0}`);
const [x4, y4] = await pusher('pusher_reset', -1);
await p.mouse.click(x4, y4); await wait(200);
ok('a cero en marcha no hace nada', await run(() => reloj.chrono.running && reloj.chrono.elapsed > 1));
await p.click('#hora [data-act=toggle]');
ok('el boton lo para', await run(() => !reloj.chrono.running && document.querySelector('#hora [data-act=toggle]').textContent === 'Arrancar cronógrafo'));
await p.mouse.click(x2, y2); await wait(900);
ok('pulsador de las 4 pone a cero', await run(() => reloj.chrono.elapsed === 0));

// Rueda del raton: el reloj se desarma
await p.mouse.move(700, 300);
for (let i = 0; i < 9; i++) { await p.mouse.wheel({ deltaY: 220 }); await wait(60); }
await wait(1200);
ok('la rueda levanta el cristal', await run(() => reloj.S.z_crystal > 5), await run(() => reloj.S.z_crystal.toFixed(1) + ' mm'));

// Reto
await jump('apolo', 0.4); await wait(500);
await p.click('#ignite'); await wait(1600); await shot('reto');
await p.click('#ignite'); await wait(400); await shot('reto2');
const v = await p.$eval('#verdict', (e) => e.textContent);
ok('el reto responde', /segundos/.test(v), v);

// Navegacion
await p.click('#nav a[href="#caja"]'); await wait(3600);
ok('la navegacion lleva a la caja', await run(() => document.querySelector('#nav [aria-current]').hash === '#caja'));

// Manos
await jump('manos', 0.3); await wait(500);
await p.mouse.move(720, 300); await p.mouse.down(); await p.mouse.move(860, 260, { steps: 12 }); await p.mouse.up(); await wait(700);
ok('arrastrar lo gira', await run(() => Math.abs(reloj.orbit.az) > 20), await run(() => reloj.orbit.az.toFixed(0) + ' grados'));
await shot('gira');
await p.$eval('#explode', (e) => { e.value = 100; e.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(1100); await shot('desarmado');
ok('desarmar a mano', await run(() => reloj.S.user > 0.98));
await p.$eval('#explode', (e) => { e.value = 0; e.dispatchEvent(new Event('input', { bubbles: true })); });
await p.click('#lights'); await wait(1500); await shot('noche');
ok('apagar la luz', await run(() => reloj.S.lume > 0.98 && document.documentElement.classList.contains('night')));
await p.click('#lights');

// Pie y accesibilidad minima
await run(() => { reloj.jump(document.body.scrollHeight / innerHeight); }); await wait(600); await shot('pie');
ok('botones con nombre', await run(() => [...document.querySelectorAll('button,a')].every((e) => (e.textContent || e.ariaLabel || '').trim())));
ok('sin desborde horizontal', await run(() => document.documentElement.scrollWidth <= innerWidth));

ok('sin errores en consola', !problems.length, problems.join(' | '));
await b.close();
console.log(bad ? `${bad} fallos` : 'todo bien');
process.exit(bad ? 1 : 0);

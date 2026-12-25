import { track } from './tracks.js';
import { ZERO } from './stage.js';

export const SKIES = [
  // [seccion, desfase inicio, desfase fin, fondo, noche, direccion]
  ['cristal', -0.85, -0.05, 'linear-gradient(165deg, #c6ced3, #8e9aa2)', false, 104],
  ['bisel', -0.85, -0.05, 'linear-gradient(170deg, #5d6c78, #2a343c)', true, 98],
  ['esfera', -0.85, -0.05, 'radial-gradient(90% 90% at 35% 45%, #2c363e, #0d1215)', true, 104],
  ['calibre', -0.85, -0.1, 'radial-gradient(80% 95% at 34% 50%, #45321f, #150e09 78%)', true, 258],
  ['despiece', -0.85, 0, 'linear-gradient(180deg, #e2e6e8, #bcc5ca)', false, 102],
  ['apolo', -0.9, -0.15, 'radial-gradient(70% 80% at 64% 50%, #0a1413, #000 75%)', true, 100],
  ['manos', -0.8, 0, 'linear-gradient(178deg, #dfe2e4, #adb7bd)', false, 92],
];

const MM = 0.1;

/** Construye todas las pistas en unidades de pantallas de scroll. */
export function createStory({ start, portrait, balance, aspect }) {
  const at = (id, u = 0) => start[id] + u;
  const P = (desk, port) => (portrait ? port : desk);
  const T = {};
  const add = (name, ...keys) => { T[name] = track(keys); };

  // Encuadre del despiece: el eje entero cabe a lo ancho (o a lo alto)
  const fit = aspect < 1.2 ? (1.2 / aspect) ** 0.62 : 1;
  const wide = P(35 * Math.max(1, 1.74 / aspect), 74) / fit;

  // ---- Camara ---------------------------------------------------------------
  add('az',
    [0, 0], [at('hora', 0.7), -8], [at('cristal', 0), 40], [at('cristal', 0.55), 26], [at('cristal', 1), 8],
    [at('bisel', 0), 0], [at('bisel', 2), 0], [at('esfera', 0), -34], [at('esfera', 1.2), 26],
    [at('caja', 0), 46], [at('caja', 0.75), 62], [at('caja', 1.4), 96], [at('calibre', 0), 180], [at('calibre', 1.1), 200],
    [at('calibre', 2.4), 152], [at('despiece', 0.5), 122], [at('despiece', 2.6), P(58, 62)], [at('despiece', 3.6), 24],
    [at('apolo', 0), 0], [at('apolo', 1.8), -10], [at('dorso', 0), 180], [at('dorso', 1.4), 190], [at('manos', 0), 384 - 28], [at('manos', 0.6), 384 - 28]);
  add('el',
    [0, 0], [at('hora', 0.7), -5], [at('cristal', 0), 16], [at('cristal', 0.55), 22], [at('cristal', 1), 8],
    [at('bisel', 0), 0], [at('bisel', 2), 0], [at('esfera', 0), -34], [at('esfera', 1.2), -20],
    [at('caja', 0), 12], [at('caja', 0.75), 20], [at('caja', 1.4), 8], [at('calibre', 0), 0], [at('calibre', 1.1), -20],
    [at('calibre', 2.4), 18], [at('despiece', 0.5), 16], [at('despiece', 2.6), 14], [at('despiece', 3.6), 8],
    [at('apolo', 0), 0], [at('apolo', 1.8), -4], [at('dorso', 0), 0], [at('dorso', 1.4), 5], [at('manos', 0), 8]);
  add('dist',
    [0, P(15.2, 16.8)], [at('hora', 0.7), P(14.4, 15.5)], [at('cristal', 0), 12.5], [at('cristal', 0.55), 6.2], [at('cristal', 1), 11],
    [at('bisel', 0), P(8.2, 12.2)], [at('bisel', 2), P(8.2, 12.2)], [at('esfera', 0), P(8.4, 9.4)], [at('esfera', 1.2), P(10, 10.6)],
    [at('caja', 0), 12], [at('caja', 0.75), 6.2], [at('caja', 1.4), 11.5], [at('calibre', 0), 10], [at('calibre', 1.1), P(5.2, 6.7)],
    [at('calibre', 2.4), 8.4], [at('despiece', 0.6), wide], [at('despiece', 2.8), wide], [at('despiece', 3.6), 22],
    [at('apolo', 0), 12.5], [at('apolo', 1.8), 11], [at('dorso', 0), 13], [at('dorso', 1.4), 11.4], [at('manos', 0), P(14.6, 17)]);
  add('fit', [at('despiece', -0.2), 1], [at('despiece', -0.19), 1]);
  add('roll',
    [at('hora', 0), 0], [at('cristal', 0), P(-6, 0)], [at('bisel', 0), 0], [at('esfera', 0), P(12, 0)], [at('esfera', 1.2), P(-6, 0)], [at('caja', 0), 0],
    [at('calibre', 2.4), 0], [at('despiece', 0.5), P(0, 90)], [at('despiece', 2.8), P(0, 90)], [at('despiece', 3.7), 0]);
  add('tx', [at('cristal', 0), 0], [at('cristal', 0.55), 0], [at('caja', 0), 0], [at('caja', 0.75), 1.1], [at('caja', 1.4), 0], [at('calibre', 0), 0],
    [at('calibre', 1.1), balance.x * MM * 0.3], [at('calibre', 2.4), 0]);
  add('ty', [at('caja', 0), 0], [at('caja', 0.75), 1.75], [at('caja', 1.4), 0], [at('calibre', 0), 0],
    [at('calibre', 1.1), balance.y * MM * 0.4], [at('calibre', 2.4), 0]);
  add('tz', [at('hora', 0.7), 0], [at('cristal', 0), 1.0], [at('cristal', 0.55), 2.3], [at('bisel', 0), 0.3], [at('esfera', 0), 0.5], [at('esfera', 1.2), 0.7],
    [at('caja', 0), 0], [at('calibre', 0), -0.3], [at('calibre', 2.4), -0.7],
    [at('despiece', 0.5), -0.3], [at('despiece', 2.6), -0.3], [at('despiece', 3.7), 0]);
  add('ox', [0, 0], [at('hora', 0.7), 0], [at('cristal', 0), P(0.13, 0)], [at('cristal', 1), P(0.12, 0)], [at('bisel', 0), P(0.215, 0)], [at('bisel', 2), P(0.215, 0)],
    [at('esfera', 0), P(-0.2, 0)], [at('esfera', 1.2), P(-0.23, 0)], [at('caja', 0), P(0.17, 0)], [at('caja', 1.4), P(0.17, 0)],
    [at('calibre', 0), P(-0.2, 0)], [at('calibre', 1.1), P(-0.27, 0)], [at('calibre', 2.4), P(-0.2, 0)], [at('despiece', 0.5), 0], [at('despiece', 3.6), 0],
    [at('apolo', 0), P(0.15, 0)], [at('apolo', 1.8), P(0.15, 0)], [at('dorso', 0), P(-0.2, 0)], [at('dorso', 1.4), P(-0.2, 0)], [at('manos', 0), 0]);
  add('oy', [0, P(0.01, 0.055)], [at('hora', 0.7), P(0.01, 0.08)], [at('cristal', 0), P(0, 0.11)], [at('bisel', 0), P(-0.1, 0.22)], [at('bisel', 2), P(-0.1, 0.22)],
    [at('esfera', 0), P(0, 0.11)], [at('caja', 1.4), P(0, 0.12)], [at('calibre', 0.6), P(0, 0.15)], [at('calibre', 2.4), P(0, 0.15)], [at('despiece', 0.5), P(-0.07, -0.1)], [at('despiece', 2.8), P(-0.07, -0.1)],
    [at('apolo', 0), P(0, 0.155)], [at('dorso', 1.4), P(0, 0.12)], [at('manos', 0), P(0.06, 0.155)]);
  add('par', [0, 7], [at('bisel', -0.4), 6], [at('bisel', 0), 2], [at('bisel', 2), 2], [at('esfera', 0), 6], [at('calibre', 1.1), 4], [at('despiece', 0.5), 6]);

  // ---- Despiece: cada pieza sale hacia la camara y la cruza ----------------------
  const OUT = 420;
  const leave = (name, lift, t0, t1, t2) => add(`z_${name}`, [t0, 0], [t0 + (t1 - t0) * 0.5, lift], [t1, lift * 1.15], [t2, OUT], [at('despiece', 1.4), OUT], [at('despiece', 1.5), 0]);
  leave('crystal', 17, at('cristal', -0.45), at('cristal', 1), at('bisel', -0.1));
  leave('insert', 8, at('bisel', 1.75), at('esfera', -0.85), at('esfera', -0.3));
  leave('ring', 4, at('bisel', 1.85), at('esfera', -0.75), at('esfera', -0.15));
  leave('chrono', 15, at('esfera', -0.1), at('esfera', 1.25), at('caja', -0.25));
  leave('minute', 11, at('esfera', -0.05), at('esfera', 1.3), at('caja', -0.2));
  leave('hour', 7, at('esfera', 0), at('esfera', 1.35), at('caja', -0.15));
  leave('sub', 3.4, at('esfera', 0.05), at('esfera', 1.4), at('caja', -0.1));
  leave('dial', 1.5, at('esfera', 0.9), at('caja', -0.6), at('caja', 0.1));
  const back = (name, lift) => add(`z_${name}`, [at('calibre', 1.3), 0], [at('calibre', 2.4), lift], [at('despiece', 1.4), lift], [at('despiece', 1.5), 0]);
  add('z_back', [at('calibre', -0.35), 0], [at('calibre', 0), -14], [at('calibre', 0.45), -OUT], [at('despiece', 1.4), -OUT], [at('despiece', 1.5), 0]);
  back('cock', -13); back('cbridge', -10); back('wheels', -7.2); back('steel', -5); back('balance', -3); back('hair', -1.8); back('bridge', -0.9);
  // El brazalete se aparta antes del bisel; caja y aro dejan solo al calibre
  const gone = [[at('despiece', 1.4), OUT], [at('despiece', 1.5), 0]];
  add('z_strap', [at('cristal', 0.75), 0], [at('bisel', -0.15), -OUT], [at('despiece', 1.4), -OUT], [at('despiece', 1.5), 0],
    // En vertical el brazalete taparia el texto: vuelve al final
    ...P([], [[at('despiece', 2.9), 0], [at('despiece', 3.7), -OUT], [at('manos', -0.5), -OUT], [at('manos', 0), 0]]));
  add('z_body', [at('calibre', 0.15), 0], [at('calibre', 0.8), OUT], ...gone);
  add('z_holder', [at('calibre', 0.12), 0], [at('calibre', 0.75), OUT], ...gone);
  add('full', [at('despiece', -0.55), 0], [at('despiece', 0.7), 1], [at('despiece', 2.75), 1], [at('despiece', 3.75), 0]);
  add('crown', [at('caja', 0.7), 0], [at('caja', 1.3), 0.7], [at('calibre', -0.3), 0.7], [at('calibre', 0), 0]);
  add('push', [at('caja', 0.75), 0], [at('caja', 1.4), 0.6], [at('calibre', -0.3), 0.6], [at('calibre', 0), 0]);
  add('lug', [at('caja', 0.05), 0], [at('caja', 0.6), 1], [at('caja', 1), 1], [at('caja', 1.4), 0]);
  add('open', [at('bisel', 0), 0], [at('bisel', 0.3), 1], [at('dorso', 1.4), 1], [at('manos', -0.15), 0]);
  add('links', [at('caja', 0.7), 0], [at('caja', 1.2), 0.5], [at('calibre', 0), 0], [at('despiece', 0), 0], [at('despiece', 0.8), 0.5], [at('despiece', 2.8), 0.5], [at('despiece', 3.7), 0]);

  // ---- Taquimetro ------------------------------------------------------------------
  add('tachOn', [at('bisel', -0.5), 0], [at('bisel', -0.3), 1], [at('bisel', 1.85), 1], [at('bisel', 2), 0]);
  add('tach', [at('bisel', -0.35), 0], [at('bisel', 0.05), 7.2], [at('bisel', 0.25), 7.2], [at('bisel', 1.8), 60]);
  add('follow', [at('bisel', -0.6), 0], [at('bisel', 0), 1], [at('bisel', 1.85), 1], [at('esfera', -0.4), 0]);

  // ---- Luz ---------------------------------------------------------------------------
  add('env', [0, 0.95], [at('bisel', 0), 0.9], [at('esfera', 0), 0.8], [at('caja', 0), 0.68], [at('calibre', 0.4), 0.72], [at('calibre', 1.1), 0.5], [at('calibre', 2.4), 0.95], [at('despiece', 0), 1],
    [at('despiece', 3.6), 1], [at('apolo', 0), 0.09], [at('apolo', 1.8), 0.09], [at('dorso', 0), 0.75], [at('manos', 0), 1]);
  add('key', [0, 1.1], [at('esfera', 0), 0.9], [at('caja', 0), 0.45], [at('calibre', 0.4), 0.8], [at('calibre', 1.1), 0.5], [at('calibre', 2.4), 1.1], [at('despiece', 0), 1.1], [at('despiece', 3.6), 1],
    [at('apolo', 0), 0.06], [at('apolo', 1.8), 0.06], [at('dorso', 0), 0.9], [at('manos', 0), 1.1]);
  add('expo', [0, 1]);
  add('lume', [at('apolo', -0.75), 0], [at('apolo', 0), 1], [at('apolo', 1.8), 1], [at('dorso', -0.3), 0]);
  add('shade', [0, 0.24], [at('hora', 0.75), 0.24], [at('cristal', -0.4), 0], [at('manos', -0.3), 0], [at('manos', 0), 0.2]);
  add('dust', [0, 0.35], [at('bisel', 0), 0.35], [at('esfera', 0), 0.5], [at('calibre', 0), 0.6], [at('despiece', -0.4), 0.25], [at('apolo', 0), 0.35], [at('manos', 0), 0.3]);

  // ---- Luna --------------------------------------------------------------------------
  add('moon', [at('dorso', -0.8), 0], [at('dorso', -0.35), 1], [at('manos', -0.5), 1], [at('manos', -0.05), 0]);
  add('moonX', [at('dorso', -0.6), P(-0.16, 0.35)], [at('dorso', 1.4), P(-0.3, 0.14)]);
  add('moonY', [at('dorso', -0.8), P(-0.75, -0.3)], [at('dorso', 0.2), P(0.08, 0.2)], [at('dorso', 1.4), P(0.16, 0.26)]);
  add('moonR', [at('dorso', -0.6), P(0.66, 0.7)], [at('dorso', 1.4), P(0.56, 0.6)]);
  add('moonTurn', [at('dorso', -0.8), -0.5], [at('manos', 0), 0.25]);
  add('moonSun', [at('dorso', -0.8), 4.1], [at('dorso', 0.2), 2.5], [at('dorso', 1.4), 1.95]);

  // ---- Palabras de fondo: [entra, sale] y anchura del eje wdth --------------------------
  const words = {
    hora: { y: track([[0, 0], [at('cristal', -0.2), -0.9]]), w: track([[0, 0], [at('hora', 0.7), 0.55], [at('cristal', -0.2), 1]]), on: [-1, at('cristal', -0.1)] },
  };
  for (const [id, a, b] of [['cristal', -0.45, 1.6], ['bisel', -0.35, 2.55], ['esfera', -0.5, 1.75], ['caja', -0.45, 1.9], ['calibre', -0.45, 2.85], ['apolo', -0.4, 2.3], ['dorso', -0.3, 1.9]]) {
    const e = at(id, b), s = at(id, a);
    words[id] = {
      p: track([[s, 0], [s + 0.6, 1]]),
      y: track([[s, 0.14], [s + 0.7, 0.03], [e - 0.7, -0.04], [e, -0.8]]),
      w: track([[s, 0], [(s + e) / 2, 0.6], [e, 1]]),
      on: [s, e],
    };
  }

  return {
    words,
    sample(t, S) {
      for (const k in T) S[k] = T[k](t);
      const a = ((S.tach * 6) % 360) * (Math.PI / 180);
      S.tx += Math.sin(a) * 1.55 * S.follow;
      S.ty += Math.cos(a) * 1.55 * S.follow;
      S.roll -= (a * 180) / Math.PI * S.follow;
      return S;
    },
  };
}

export const freshState = () => ({ ...ZERO, az: 0, el: 0, dist: 15, fit: 1, roll: 0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0, par: 0, uaz: 0, uel: 0, user: 0, sweep: 1, spin: 0, tachOn: 0, tach: 0, follow: 0, env: 1, key: 2, expo: 1, lume: 0, shade: 0, dust: 0, moon: 0, moonX: 0, moonY: 0, moonR: 0.5, moonTurn: 0, moonSun: 1 });

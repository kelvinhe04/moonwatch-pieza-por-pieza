// Dibuja las impresiones y grabados del reloj en SVG (en milimetros) y los
// rasteriza con Chrome. Salida: blender/out/*.png
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'blender/out';
mkdirSync(OUT, { recursive: true });

const font = (family, file, weight = 400) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${file}`).toString('base64')})}`;
const FONTS = [
  font('Michroma', 'michroma/files/michroma-latin-400-normal.woff2'),
  font('Jost', 'jost/files/jost-latin-400-normal.woff2', 400),
  font('Jost', 'jost/files/jost-latin-500-normal.woff2', 500),
  font('Barlow Condensed', 'barlow-condensed/files/barlow-condensed-latin-400-normal.woff2', 400),
  font('Barlow Condensed', 'barlow-condensed/files/barlow-condensed-latin-500-normal.woff2', 500),
].join('\n');

const rad = (d) => (d * Math.PI) / 180;
// Angulo horario desde las 12, en mm. SVG tiene la Y hacia abajo.
const pol = (r, deg) => [r * Math.sin(rad(deg)), -r * Math.cos(rad(deg))];
const f = (n) => n.toFixed(4);
const tick = (r0, r1, deg, w, c = [0, 0], cap = 'butt') => {
  const [x0, y0] = pol(r0, deg);
  const [x1, y1] = pol(r1, deg);
  return `<line x1="${f(c[0] + x0)}" y1="${f(c[1] + y0)}" x2="${f(c[0] + x1)}" y2="${f(c[1] + y1)}" stroke-width="${w}" stroke-linecap="${cap}"/>`;
};
const text = (s, x, y, size, fam, extra = '') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" font-family="${fam}" text-anchor="middle" ${extra}>${s}</text>`;

let uid = 0;
// Texto sobre arco. inward: mayusculas apuntando al centro (se lee por abajo).
function arcText(s, r, mid, size, fam, { inward = false, span = 0, weight = 400 } = {}) {
  const id = `p${uid++}`;
  const a0 = inward ? mid + 120 : mid - 120;
  const a1 = inward ? mid - 120 : mid + 120;
  const [x0, y0] = pol(r, a0);
  const [x1, y1] = pol(r, a1);
  const len = span ? `textLength="${f(rad(span) * r)}" lengthAdjust="spacing"` : '';
  return `<path id="${id}" d="M${f(x0)} ${f(y0)}A${r} ${r} 0 1 ${inward ? 0 : 1} ${f(x1)} ${f(y1)}" fill="none" stroke="none"/>
  <text font-size="${size}" font-family="${fam}" font-weight="${weight}" text-anchor="middle" ${len}><textPath href="#${id}" startOffset="50%">${s}</textPath></text>`;
}
function spline(pts, closed = false) {
  const n = pts.length;
  const g = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

const OMEGA = `M572 216L500 216C497 205 490 195 484 186L492 183C500 195 510 198 528 196C503 175 490 150 490 117C490 60 535 25 595 25C655 25 700 60 700 117C700 150 687 175 662 196C680 198 690 195 698 183L706 186C700 195 693 205 690 216L618 216L618 210C642 195 664 165 664 120C664 72 640 42 595 42C550 42 526 72 526 120C526 165 548 195 572 210Z`;
const omega = (x, y, h, fill) => `<path d="${OMEGA}" fill="${fill}" stroke="none" transform="translate(${x} ${y}) scale(${h / 191}) translate(-595 -120.5)"/>`;

// ---------------------------------------------------------------- Esfera
function dial() {
  const ink = '#f2f1ec';
  let s = '';
  for (let i = 0; i < 180; i++) {
    const a = i * 2;
    if (i % 15 === 0) s += tick(14.42, 14.97, a, 0.17);
    else if (i % 3 === 0) s += tick(12.5, 14.97, a, 0.07);
    else s += tick(14.48, 14.97, a, 0.065);
  }
  // Coordenadas de la ampliacion x5.2 de la foto frontal
  const T = 'translate(-4.4885 -10.1298) scale(0.00763359)';
  const word = `<g transform="${T}" fill="none" stroke="${ink}" stroke-width="23" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="289" cy="334" r="66"/>
    <path d="M387 400L425 270L465 398L506 270L541 400"/>
    <path d="M655 269H588V400H655M588 336H649"/>
    <path d="M826 291A66 66 0 1 0 829 340H766"/>
    <path d="M860 400L921 270L985 400M886 368H957"/></g>`;
  const L = [
    [[213, 515], [207, 484], [185, 466], [155, 463], [118, 474], [94, 503], [103, 532], [140, 551], [172, 570], [178, 592], [150, 612], [110, 616], [72, 606], [51, 587], [53, 563]],
    [[182, 566], [212, 542], [232, 517], [250, 504], [232, 548], [198, 620]],
    [[226, 556], [248, 526], [275, 508], [296, 508], [291, 530], [268, 562], [271, 580], [298, 575], [336, 550], [378, 531], [402, 513], [388, 503], [352, 519], [330, 555], [342, 580], [372, 580], [424, 549],
      [468, 531], [492, 513], [478, 503], [442, 519], [420, 555], [432, 580], [462, 580], [512, 551]],
    [[577, 511], [551, 503], [518, 529], [511, 567], [528, 583], [558, 566], [584, 526]],
    [[614, 461], [588, 515], [565, 568], [573, 584], [592, 574], [612, 548], [636, 505], [618, 545], [600, 583]],
    [[610, 560], [634, 522], [660, 508], [668, 520], [654, 552], [640, 583]],
    [[650, 560], [674, 522], [700, 508], [709, 520], [690, 560], [693, 583], [716, 574], [752, 542]],
    [[807, 511], [781, 503], [752, 529], [745, 567], [762, 583], [790, 566], [817, 526]],
    [[821, 506], [797, 564], [803, 584], [826, 573], [860, 538], [891, 503], [892, 540], [887, 574], [866, 584], [846, 573]],
    [[884, 580], [914, 558], [940, 524], [972, 461], [946, 520], [925, 566], [932, 584], [952, 577], [986, 550], [1022, 531], [1046, 513], [1032, 503], [1000, 519], [980, 555], [992, 580], [1022, 582], [1062, 549], [1098, 502]],
    [[1098, 502], [1106, 517], [1131, 524], [1110, 562], [1111, 583], [1143, 563]],
  ];
  const script = `<g transform="${T}" fill="none" stroke="${ink}" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round">${L.map((l) => `<path d="${spline(l)}"/>`).join('')}<path d="M927 497H986"/></g>`;
  s += word + script + omega(0.05, -9.21, 1.47, ink);
  s += text('PROFESSIONAL', 0.07, -4.55, 0.73, 'Michroma', `textLength="8.4" lengthAdjust="spacingAndGlyphs" fill="${ink}" stroke="none"`);

  const num = (t, c, dx, dy, w) => text(t, c[0] + dx, c[1] - dy + 0.47, 1.27, 'Michroma', `textLength="${w}" lengthAdjust="spacingAndGlyphs" fill="${ink}" stroke="none"`);
  const sec = [-6.75, 0], min = [6.75, 0], hr = [0, 6.75];
  for (let i = 1; i < 12; i++) s += tick(3.38, 4.12, i * 30, 0.075, sec);
  for (let i = 1; i < 30; i++) s += tick(i % 5 ? 3.42 : 3.1, 4.12, i * 12, i % 5 ? 0.07 : 0.1, min);
  for (let i = 1; i < 12; i++) s += tick(i % 3 ? 3.38 : 3.62, 4.12, i * 30, i % 3 ? 0.075 : 0.1, hr);
  s += num('60', sec, 0, 2.62, 2.05) + num('20', sec, 1.95, -1.32, 2.0) + num('40', sec, -1.95, -1.32, 2.0);
  s += num('30', min, 0, 2.62, 2.05) + num('10', min, 1.95, -1.12, 1.45) + num('20', min, -1.75, -1.12, 2.0);
  s += num('12', hr, 0, 2.62, 1.45) + num('3', hr, 2.82, 0, 0.95) + num('6', hr, 0, -2.7, 0.95) + num('9', hr, -2.82, 0, 0.95);
  s += `<g fill="${ink}" stroke="none">${arcText('SWISS', 15.68, 185.2, 0.5, 'Michroma', { inward: true, span: 8.6 })}${arcText('MADE', 15.68, 175.0, 0.5, 'Michroma', { inward: true, span: 7.8 })}</g>`;
  return { r: 16.6, bg: '#0b0b0c', body: `<g stroke="${ink}">${s}</g>` };
}

// ---------------------------------------------------------------- Bisel
function bezel() {
  const ink = '#eceae4';
  const at = (v) => (360 * 60) / v;
  const k = 1 / 30.2;
  const P = { 60: [609, 88], 65: [347, 152], 70: [176, 293], 75: [83, 468], 80: [50, 635], 85: [73, 790], 90: [132, 923], 500: [978, 238], 400: [1042, 312], 350: [1082, 373], 300: [1124, 457], 275: [1139, 514], 250: [1150, 583], 225: [1147, 723], 200: [1120, 826],
    100: [290, 1088], 110: [456, 1170], 120: [602, 1195], 130: [739, 1176], 140: [846, 1138], 150: [925, 1090], 160: [989, 1037], 170: [1036, 984], 180: [1075, 927], 190: [1104, 876] };
  let s = '';
  for (const [v, [x, y]] of Object.entries(P)) {
    const n = v.length;
    s += text(v, (x - 607) * k, (y - 643) * k + 0.52, 1.5, 'Barlow Condensed', `font-weight="400" textLength="${n === 2 ? 1.22 : 1.72}" lengthAdjust="spacingAndGlyphs" fill="${ink}" stroke="none"`);
    const [dx, dy] = pol(17.52, at(+v));
    s += `<circle cx="${f(dx)}" cy="${f(dy)}" r="0.125" fill="${ink}" stroke="none"/>`;
  }
  { const [dx, dy] = pol(17.52, at(450)); s += `<circle cx="${f(dx)}" cy="${f(dy)}" r="0.125" fill="${ink}" stroke="none"/>`; }
  const major = new Set([60, 65, 70, 75, 80, 85, 90, 100]);
  for (let v = 61; v < 100; v++) if (!major.has(v)) s += tick(17.35, 17.95, at(v), 0.07);
  for (const v of [105, 115, 125, 135]) s += tick(17.35, 18.0, at(v), 0.07);
  s += `<g fill="${ink}" stroke="none">${arcText('TACHYMÈTRE', 17.98, 21.6, 1.26, 'Jost', { span: 28.6, weight: 400 })}</g>`;
  return { r: 19.6, bg: '#0a0a0b', body: `<g stroke="${ink}">${s}</g>` };
}

// ---------------------------------------------------------------- Fondo
const RINGS = () => {
  let s = '';
  const o = { weight: 400 };
  s += arcText('FLIGHT-QUALIFIED BY NASA IN 1965 FOR', 12.45, 0, 2.02, 'Jost', { span: 190, ...o });
  s += arcText('ALL MANNED SPACE MISSIONS', 9.95, 0, 2.02, 'Jost', { span: 182, ...o });
  s += arcText('WORN ON THE MOON', 13.85, 180, 2.02, 'Jost', { inward: true, span: 104, ...o });
  s += arcText('THE FIRST WATCH', 11.35, 180, 2.02, 'Jost', { inward: true, span: 104, ...o });
  s += arcText('MASTER', 14.98, 0, 1.24, 'Jost', { span: 20 });
  s += arcText('CHRONOMETER', 14.98, 59, 1.24, 'Jost', { span: 39 });
  s += arcText('CO-AXIAL', 14.98, -60, 1.24, 'Jost', { span: 27 });
  s += arcText('MOONWATCH', 15.92, 120, 1.24, 'Jost', { inward: true, span: 34 });
  s += arcText('PROFESSIONAL', 15.92, 240, 1.24, 'Jost', { inward: true, span: 40 });
  return s;
};
function casebackInk() {
  return { r: 19.0, bg: '#ffffff', body: `<g fill="#0d0d0e" stroke="none">${RINGS()}</g>` };
}
function casebackHeight() {
  // Gris medio = plano; negro = grabado; blanco = relieve
  const Z = (pts) => pts.map(([x, y]) => [(x - 605) / 85.9, (y - 551) / 85.9]);
  const shape = (pts, c, closed = true) => `<path d="${spline(Z(pts), closed)}" fill="${c}" stroke="none"/>`;
  const poly = (pts, c) => `<path d="M${Z(pts).map((p) => p.map(f).join(' ')).join('L')}Z" fill="${c}" stroke="${c}" stroke-width="0.05" stroke-linejoin="round"/>`;
  const line = (pts, w, c) => `<path d="${spline(Z(pts))}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hi = '#e4e4e4', mid = '#c4c4c4', lo = '#707070';
  let s = `<circle r="7" fill="#808080"/>`;
  s += `<g fill="${hi}" stroke="${hi}" stroke-width="0.05" font-family="Georgia, serif">${arcText('SPEEDMASTER', 4.95, 0, 1.36, 'Georgia, serif', { span: 122, weight: 700 })}</g>`;
  s += omega(0.05, 5.4, 1.6, hi);
  // Pecho, cuerpo y cola
  s += poly([[400, 555], [470, 490], [555, 432], [600, 490], [655, 545], [590, 600], [540, 660], [515, 730], [505, 800], [520, 880], [525, 900], [440, 890], [380, 850], [340, 780], [390, 740], [430, 690], [470, 670], [430, 610]], mid);
  s += shape([[655, 545], [700, 590], [715, 650], [725, 710], [690, 800], [620, 850], [530, 895], [508, 820], [512, 740], [545, 655], [600, 595]], hi);
  s += shape([[710, 620], [740, 570], [790, 530], [860, 510], [920, 525], [960, 570], [978, 640], [935, 655], [945, 700], [955, 760], [930, 790], [905, 745], [912, 690], [900, 630], [860, 600], [825, 620], [800, 670], [770, 705], [735, 720], [718, 670]], mid);
  s += shape([[760, 740], [800, 710], [850, 760], [900, 770], [940, 795], [925, 830], [890, 810], [830, 815], [760, 840], [650, 885], [525, 905], [600, 850], [700, 800]], hi);
  s += line([[935, 800], [955, 855], [1000, 882], [1040, 855], [1056, 795], [1052, 735], [1068, 680]], 0.36, hi);
  s += poly([[1000, 690], [990, 750], [1018, 750], [1032, 700], [1010, 640], [1045, 595], [1062, 640], [1095, 600], [1112, 630], [1165, 632], [1130, 660], [1165, 690], [1118, 705], [1165, 740], [1112, 750], [1105, 785], [1075, 790], [1080, 740], [1055, 700], [1040, 760]], hi);
  // Aleta delantera
  s += poly([[230, 560], [260, 535], [300, 530], [345, 545], [385, 595], [392, 640], [440, 660], [412, 690], [425, 715], [385, 730], [380, 775], [330, 760], [250, 770], [235, 730], [195, 760], [165, 795], [100, 740], [160, 715], [195, 680], [212, 610]], hi);
  s += line([[232, 600], [240, 660], [290, 705], [350, 690]], 0.1, lo) + line([[262, 605], [290, 585], [318, 610], [300, 640]], 0.1, lo) + line([[150, 740], [200, 700], [222, 680]], 0.09, lo);
  // Cabeza, crin y barbas
  s += poly([[600, 150], [650, 165], [700, 205], [735, 265], [745, 330], [740, 380], [700, 320], [650, 250], [606, 205]], mid);
  for (const l of [[[625, 170], [640, 235]], [[652, 185], [668, 265]], [[678, 205], [692, 295]], [[704, 235], [714, 325]], [[726, 270], [732, 350]]]) s += line(l, 0.075, lo);
  s += poly([[542, 140], [575, 145], [600, 175], [606, 215], [640, 250], [700, 330], [735, 385], [720, 440], [665, 415], [640, 390], [612, 330], [622, 265], [590, 290], [530, 300], [490, 290], [455, 300], [440, 335], [425, 365], [395, 345], [410, 335], [388, 315], [392, 292], [440, 262], [485, 220], [525, 190], [550, 178]], hi);
  s += shape([[500, 345], [530, 335], [570, 360], [605, 390], [640, 415], [665, 450], [700, 470], [740, 475], [755, 465], [770, 500], [745, 535], [700, 540], [655, 510], [625, 470], [600, 490], [570, 460], [550, 420], [505, 420], [520, 390]], hi);
  s += line([[560, 375], [600, 440], [625, 480]], 0.09, lo) + line([[605, 400], [650, 470], [715, 505]], 0.09, lo) + line([[488, 240], [515, 225], [560, 215]], 0.08, lo) + line([[495, 250], [530, 255], [548, 240]], 0.08, lo);
  s += `<circle cx="${(484 - 605) / 85.9}" cy="${(322 - 551) / 85.9}" r="0.2" fill="${hi}"/>`;
  for (const [x, y] of [[620, 625], [595, 660], [570, 695], [555, 735], [550, 775], [550, 812], [552, 850], [670, 645], [678, 682], [682, 718]]) s += `<circle cx="${(x - 605) / 85.9}" cy="${(y - 551) / 85.9}" r="0.15" fill="#fff" stroke="${lo}" stroke-width="0.06"/>`;
  s += shape([[628, 665], [655, 740], [650, 800], [610, 840], [585, 800], [600, 730]], lo) + shape([[628, 700], [642, 750], [630, 800], [608, 800], [612, 740]], hi);
  return { r: 19.0, bg: '#808080', body: `<g fill="#303030" stroke="none">${RINGS()}</g>${s}` };
}

// ---------------------------------------------------------------- Puentes
function bridges(gold, bg) {
  const X = (x) => (440 + x / 2.838 - 801) / 25.04;
  const Y = (y) => (620 + y / 2.838 - 979) / 25.04;
  const k = 1 / (2.838 * 25.04);
  const along = (s, pts, size, len) => {
    const id = `p${uid++}`;
    return `<path id="${id}" d="${spline(pts.map(([x, y]) => [X(x), Y(y)]))}" fill="none" stroke="none"/><text font-size="${size}" font-family="Jost" font-weight="500" textLength="${len}" lengthAdjust="spacing"><textPath href="#${id}">${s}</textPath></text>`;
  };
  let s = omega(X(537), Y(755), 65 * k, gold);
  s += text('OMEGA', X(540), Y(850), 0.92, 'Jost', `font-weight="500" textLength="${270 * k}" lengthAdjust="spacing"`);
  s += text('3861', X(530), Y(928), 1.0, 'Jost', `font-weight="500" textLength="${160 * k}" lengthAdjust="spacing"`);
  s += along('SWISS', [[516, 282], [570, 246], [640, 212]], 0.62, 1.85);
  s += along('TWENTY SIX JEWELS (26)', [[436, 358], [560, 378], [700, 405], [850, 460], [1010, 540]], 0.62, 8.2);
  s += along('MASTER CO-AXIAL', [[722, 530], [760, 660], [820, 760], [960, 912]], 0.64, 6.1);
  s += along('19692026', [[868, 168], [905, 255], [960, 320], [1040, 392]], 0.66, 3.7);
  return { r: 13.8, bg, body: `<g fill="${gold}" stroke="none">${s}</g>` };
}

const jobs = [
  ['dial', dial(), 4096],
  ['bezel', bezel(), 4096],
  ['caseback_ink', casebackInk(), 3072],
  ['caseback_height', casebackHeight(), 3072],
  ['bridge_color', bridges('#d9a441', '#e6e6e8'), 2048],
  ['bridge_height', bridges('#000', '#fff'), 2048],
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
for (const [name, { r, bg, body }, size] of jobs) {
  const page = await browser.newPage();
  await page.setViewport({ width: size / 2, height: size / 2, deviceScaleFactor: 2 });
  await page.setContent(`<style>${FONTS}body{margin:0;background:${bg}}svg{display:block}</style><svg width="${size / 2}" height="${size / 2}" viewBox="${-r} ${-r} ${2 * r} ${2 * r}">${body}</svg>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.close();
  console.log(name, size);
}
await browser.close();

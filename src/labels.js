// Rotulos del despiece: se anclan a cada pieza y se reparten a los dos lados
// del eje.
const ITEMS = [
  // grupo, titulo, texto, punto de anclaje en mm, lado
  // y lo que se alarga la linea (px) para que los vecinos no se pisen
  ['crystal', 'Cristal', 'Hesalita abombada', 16, 1, 0],
  ['insert', 'Bisel', 'Aluminio negro con taquímetro', 19.5, -1, 0],
  ['minute', 'Agujas', 'Seis, una por función', 13, 1, 0],
  ['dial', 'Esfera', 'Escalonada, tres contadores', 16.5, -1, 0],
  ['body', 'Caja', 'Acero, corona y pulsadores', 15.5, 1, 0, 44],
  ['plate', 'Platina', 'Sostiene todo el tren', 13.6, -1, 0],
  ['balance', 'Volante', 'Oscila a 3 Hz', 5, 1, 0],
  ['wheels', 'Ruedas', 'Las del cronógrafo', 7, -1, 0],
  ['cbridge', 'Puentes', 'Acabado rodiado', 9, 1, 66],
  ['back', 'Tapa', 'Con el hipocampo grabado', 19, -1, 66],
];

export function createLabels(host, stage) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  host.append(svg);
  const list = ITEMS.map(([group, title, text, r, side, far, dx = 0], i) => {
    const el = document.createElement('div');
    el.innerHTML = `<strong>${title}</strong><span>${text}</span>`;
    const line = document.createElementNS(NS, 'line');
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', 3);
    svg.append(line, dot);
    host.append(el);
    return { group, r, side, far, dx, el, line, dot, i };
  });
  const p = {}, o = {};
  let shown = true;
  return function update(vis, portrait) {
    if (vis <= 0.001) {
      if (shown) { host.style.visibility = 'hidden'; shown = false; }
      return;
    }
    if (!shown) { host.style.visibility = 'visible'; shown = true; }
    const [W, H] = stage.size;
    for (const l of list) {
      const k = Math.min(1, Math.max(0, vis * (list.length + 3) - l.i) / 3);
      const g = stage.watch.group[l.group];
      const bal = l.group === 'balance' ? stage.watch.node.mv_balance.position : { x: 0, y: 0 };
      if (portrait) stage.project(g, bal.x, bal.y, 0, o); else stage.project(g, bal.x, bal.y + l.r * l.side, 0, o);
      stage.project(g, bal.x, bal.y, 0, p);
      let ax = o.x, ay = o.y, bx, by, tx, ty;
      if (portrait) {
        // eje vertical: texto a izquierda o derecha
        ax = p.x + l.side * H * (l.group === 'balance' ? 0.024 : 0.058);
        if (l.group === 'body') ay += 30; // por debajo del brazalete
        const lw = Math.min(170, W * 0.236);
        bx = l.side > 0 ? W - lw - 16 : lw + 20; by = ay;
        tx = l.side > 0 ? W - lw - 10 : 16; ty = ay - 12;
        l.el.style.textAlign = 'left';
        l.el.style.width = `${lw}px`;
      } else {
        const near = Math.min(H * 0.2, 190) + l.far * Math.min(1, H / 720);
        by = l.side > 0 ? p.y - near : p.y + near;
        bx = ax + l.dx;
        tx = Math.min(W - (W < 1000 ? 96 : 250), Math.max(14, bx - 1)); ty = l.side > 0 ? by - 58 : by + 8;
        l.el.style.width = '';
      }
      const off = portrait && (ay < H * 0.2 || ay > H * 0.96) ? 0 : 1;
      l.el.style.opacity = k * off;
      l.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      l.line.setAttribute('x1', ax); l.line.setAttribute('y1', ay);
      l.line.setAttribute('x2', ax + (bx - ax) * k); l.line.setAttribute('y2', ay + (by - ay) * k);
      l.line.style.opacity = l.dot.style.opacity = Math.min(1, k * 3) * off;
      l.dot.setAttribute('cx', ax); l.dot.setAttribute('cy', ay);
    }
  };
}

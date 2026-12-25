import gsap from 'gsap';

// Cronografo de palanca: el pulsador de las 2 arranca y para; el de las 4 solo
// pone a cero si esta parado, como en el reloj real. La aguja avanza a saltos
// de 1/6 de segundo.
export class Chrono extends EventTarget {
  running = false;
  acc = 0;
  t0 = 0;
  fly = { s: 0, m: 0, h: 0, k: 0 };

  get elapsed() { return this.acc + (this.running ? (performance.now() - this.t0) / 1000 : 0); }

  toggle() {
    if (this.running) {
      this.acc = this.elapsed;
      this.running = false;
    } else {
      this.fly.k = 0;
      gsap.killTweensOf(this.fly);
      this.t0 = performance.now();
      this.running = true;
    }
    this.dispatchEvent(new Event('change'));
  }

  reset() {
    if (this.running) return false;
    const a = this.angles();
    const near = (x) => { const r = ((x % 360) + 360) % 360; return r > 180 ? r - 360 : r; };
    this.acc = 0;
    Object.assign(this.fly, { s: near(a.s), m: near(a.m), h: near(a.h), k: 1 });
    gsap.to(this.fly, { k: 0, duration: 0.55, ease: 'elastic.out(1, 0.55)' });
    this.dispatchEvent(new Event('change'));
    return true;
  }

  angles() {
    const e = this.elapsed;
    const f = this.fly;
    return {
      s: Math.floor(e * 6) + f.s * f.k,
      m: Math.floor(e / 60) * 12 + f.m * f.k,
      h: (e / 3600) * 30 + f.h * f.k,
    };
  }
}

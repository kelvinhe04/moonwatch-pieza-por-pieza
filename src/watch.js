import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const { degToRad: rad } = THREE.MathUtils;
const PITCH = 4.72;
const ROWS = 11;

// Grupos que se mueven juntos y su sitio (mm, eje del cristal) en el despiece.
export const PARTS = {
  crystal: { nodes: ['crystal', 'crystal_mark', 'rehaut'], full: 112 },
  insert: { nodes: ['bezel_insert'], full: 95 },
  ring: { nodes: ['bezel_ring'], full: 83 },
  chrono: { nodes: ['hand_chrono'], full: 69 },
  minute: { nodes: ['hand_minute'], full: 60 },
  hour: { nodes: ['hand_hour'], full: 51 },
  sub: { nodes: ['hand_sub_sec', 'hand_sub_min', 'hand_sub_hr'], full: 42 },
  dial: { nodes: ['dial', 'dial_lume'], full: 32 },
  body: { nodes: ['case', 'crown', 'mv_stem', 'pusher_start', 'pusher_reset'], full: 0 },
  strap: { nodes: ['endlink_top', 'endlink_bottom', 'clasp'], full: 0 },
  holder: { nodes: ['mv_ring'], full: -19 },
  plate: { nodes: ['mv_plate'], full: -30 },
  train: { nodes: ['mv_barrel', 'mv_center_wheel', 'mv_third_wheel', 'mv_fourth_wheel', 'mv_escape_wheel'], full: -41 },
  bridge: { nodes: ['mv_bridge'], full: -51 },
  hair: { nodes: ['mv_hairspring'], full: -58 },
  balance: { nodes: ['mv_balance'], full: -64 },
  steel: { nodes: ['mv_hammer', 'mv_coupling_lever', 'mv_levers'], full: -74 },
  wheels: { nodes: ['mv_minute_wheel', 'mv_chrono_wheel', 'mv_coupling_wheel', 'mv_drive_wheel'], full: -84 },
  cbridge: { nodes: ['mv_chrono_bridge', 'mv_clutch_bridge'], full: -94 },
  cock: { nodes: ['mv_cock'], full: -101 },
  back: { nodes: ['caseback', 'gasket'], full: -118 },
};
const MOVEMENT = ['holder', 'plate', 'train', 'bridge', 'hair', 'balance', 'steel', 'wheels', 'cbridge', 'cock'];

// Hesalita: solo aporta reflejos y un borde lechoso. La refraccion real de
// three.js emborrona la esfera, que es justo lo que hay que ver nitido.
function hesalite() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, ior: 1.49, transparent: true, depthWrite: false, envMapIntensity: 0.9 });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float rimF = pow(1. - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 3.);
      vec3 gl = min(outgoingLight * .7, vec3(.5));
      gl_FragColor = vec4(gl + vec3(.62, .66, .7) * rimF * .28, rimF * .34 + dot(gl, vec3(.25)) + .012);`)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  return m;
}

function materials(tex, hq) {
  const N = (t, s) => ({ normalMap: t, normalScale: new THREE.Vector2(s, -s) });
  const ao = { aoMap: tex.ao, aoMapIntensity: 1 };
  const metal = (o) => new THREE.MeshPhysicalMaterial({ metalness: 1, ...ao, ...o });
  const m = {
    steel_brushed: metal({ map: tex.tone, roughnessMap: tex.tone, color: 0xeeeef1, roughness: 0.4, anisotropy: hq ? 0.55 : 0, ...N(tex.brush, 0.7) }),
    steel_polished: metal({ color: 0xdedfe2, roughness: 0.07 }),
    steel_dark: metal({ map: tex.tone, color: 0xa4a6ab, roughness: 0.3, ...N(tex.brush, 0.5) }),
    rhodium: metal({ map: tex.bridge, roughness: 0.25, ...N(tex.bridge_n, 0.8) }),
    perlage: metal({ color: 0xc4c5c9, roughness: 0.27, ...N(tex.perlage, 0.7) }),
    gold: metal({ color: 0xe2ad5c, roughness: 0.23, ...N(tex.brush, 0.18) }),
    caseback: metal({ map: tex.caseback, color: 0xd4d5d8, roughness: 0.24, ...N(tex.caseback_n, 1.0) }),
    silicon: metal({ color: 0x46568c, roughness: 0.2 }),
    ruby: new THREE.MeshPhysicalMaterial({ color: 0xa80f38, roughness: 0.06, clearcoat: 1, emissive: 0x3a0010, emissiveIntensity: 0.6 }),
    bezel: new THREE.MeshPhysicalMaterial({ map: tex.bezel, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.22, ...N(tex.grainB, 0.16) }),
    dial: new THREE.MeshPhysicalMaterial({ map: tex.dial, roughness: 0.6, specularIntensity: 0.7, ...ao, ...N(tex.grain, 0.42) }),
    black: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.5 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.75 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xefeee9, roughness: 0.34, clearcoat: 0.25 }),
    lume: new THREE.MeshStandardMaterial({ color: 0xdbe6c6, roughness: 0.75, emissive: 0x63ffb0, emissiveIntensity: 0 }),
    mark: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 }),
    hesalite: hesalite(),
  };
  for (const k in m) m[k].name = k;
  return m;
}

export async function loadWatch({ load, hq, onProgress }) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const names = { dial: 'dial', bezel: 'bezel', caseback: 'caseback', bridge: 'bridge' };
  const jobs = [
    loader.loadAsync('watch.glb'),
    ...Object.values(names).map((n) => load(n, { srgb: true })),
    load('caseback_n'), load('bridge_n'), load('perlage_n', { nosm: true }),
    load('brush_n', { repeat: 2.6, nosm: true }), load('brush', { repeat: 2.6, nosm: true }), load('grain_n', { repeat: 9, nosm: true }), load('ao', { channel: 1 }),
  ];
  let done = 0;
  jobs.forEach((j) => j.then(() => onProgress(++done / jobs.length)));
  const [gltf, dial, bezel, caseback, bridge, caseback_n, bridge_n, perlage, brush, tone, grain, ao] = await Promise.all(jobs);
  const grainB = grain.clone();
  grainB.repeat.set(12, 12);
  const mats = materials({ dial, bezel, caseback, bridge, caseback_n, bridge_n, perlage, brush, tone, grain, grainB, ao }, hq);

  const root = new THREE.Group();
  root.scale.setScalar(0.1);
  const node = {};
  // Piezas que no entraron en el atlas de oclusion: mismo metal, sin aoMap
  const bare = {};
  const NO_AO = /^(hand_|gasket|crown|mv_(hairspring|barrel|stem|balance|\w+_wheel))/;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let m = mats[o.material.name] ?? mats.steel_polished;
    let top = o;
    while (top.parent !== gltf.scene) top = top.parent;
    if (m.aoMap && NO_AO.test(top.name)) {
      if (!bare[m.name]) { bare[m.name] = m.clone(); bare[m.name].aoMap = null; }
      m = bare[m.name];
    }
    o.material = m;
    const clear = o.material === mats.hesalite || o.material === mats.mark;
    o.castShadow = !clear;
    o.receiveShadow = !clear;
  });

  for (const o of [...gltf.scene.children]) node[o.name] = o;

  const group = {};
  for (const [k, p] of Object.entries(PARTS)) {
    const g = new THREE.Group();
    g.name = k;
    for (const n of p.nodes) {
      const o = node[n];
      o.userData.home = o.position.clone();
      g.add(o);
    }
    root.add(g);
    group[k] = g;
  }

  // ---- Brazalete: una fila instanciada a lo largo de una cadena -----------
  const rowMeshes = [];
  node.link_row.updateMatrixWorld(true);
  node.link_row.traverse((o) => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, ROWS * 2);
    im.userData.local = o.matrixWorld.clone();
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    rowMeshes.push(im);
    group.strap.add(im);
  });
  const N0 = { y: 24.6, z: -1.1 };
  const CLASP = 15.2;
  const heading = (i, p) => rad(16) + (Math.PI - rad(16)) * ((i + 0.5) / ROWS) ** p;
  const reach = (p) => { let y = N0.y; for (let i = 0; i < ROWS; i++) y += Math.cos(heading(i, p)) * PITCH; return y; };
  let lo = 0.4, hi = 2.2; // forma del lazo que hace cerrar el brazalete en la hebilla
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (reach(mid) > CLASP) hi = mid; else lo = mid; }
  const power = (lo + hi) / 2;
  const M = new THREE.Matrix4(), Mr = new THREE.Matrix4(), Ms = new THREE.Matrix4(), flip = new THREE.Matrix4().makeRotationZ(Math.PI);
  let lastPose = '';
  function bracelet(open, spread) {
    const key = `${open.toFixed(4)}|${spread.toFixed(3)}`;
    if (key === lastPose) return;
    lastPose = key;
    let k = 0;
    for (const side of [1, -1]) {
      let { y, z } = N0;
      for (let i = 0; i < ROWS; i++) {
        const a = heading(i, power) * (1 - open);
        const step = PITCH + spread * (1 + i * 0.16);
        const ny = y + Math.cos(a) * step, nz = z - Math.sin(a) * step;
        const cy = ny - (Math.cos(a) * PITCH) / 2, cz = nz + (Math.sin(a) * PITCH) / 2;
        M.makeTranslation(0, cy, cz).multiply(Mr.makeRotationX(-a)).multiply(Ms.makeScale(1 - 0.021 * i, 1, 1));
        if (side < 0) M.premultiply(flip);
        for (const im of rowMeshes) im.setMatrixAt(k, Mr.multiplyMatrices(M, im.userData.local));
        k++;
        y = ny; z = nz;
      }
      if (side < 0) {
        const a = heading(ROWS - 1, power) * (1 - open) + (Math.PI - heading(ROWS - 1, power)) * (1 - open);
        const c = node.clasp;
        const d = CLASP + 0.6 + spread * 2.6;
        M.makeTranslation(0, y + Math.cos(a) * d, z - Math.sin(a) * d).multiply(Mr.makeRotationX(-a));
        M.premultiply(flip);
        M.decompose(c.position, c.quaternion, c.scale);
      }
    }
    for (const im of rowMeshes) im.instanceMatrix.needsUpdate = true;
  }

  // ---- Halo de lumen: planos aditivos detras de indices y agujas ------------
  const glow = [];
  const gmap = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(99,255,176,.55)');
    r.addColorStop(0.35, 'rgba(70,230,160,.16)');
    r.addColorStop(1, 'rgba(40,200,140,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const gm = new THREE.MeshBasicMaterial({ map: gmap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, toneMapped: false });
  const halo = (parent, x, y, w, h, a, z) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm);
    q.position.set(x, y, z);
    q.rotation.z = a;
    parent.add(q);
    glow.push(q);
  };
  for (let i = 0; i < 12; i++) {
    const a = -(i * Math.PI) / 6;
    halo(node.dial, Math.sin(-a) * 12.9, Math.cos(a) * 12.9, 5.4, 7.4, a, 2.42);
  }
  halo(node.hand_minute, 0, 7.4, 5, 17, 0, 0.26 + 3.12);
  halo(node.hand_hour, 0, 5, 5, 12, 0, 0.26 + 2.62);
  halo(node.hand_chrono, 0, 9.8, 4.6, 6.4, 0, 0.2 + 3.62);

  const setHand = (n, deg) => { node[n].rotation.z = -rad(deg); };

  return {
    root, node, group, mats, bracelet,
    /** S: estado de la historia. user: 0..1 del control manual */
    pose(S, user) {
      for (const k in PARTS) {
        const z = S[`z_${k}`] + (PARTS[k].full - S[`z_${k}`]) * Math.max(S.full, user);
        group[k].position.z = z;
        group[k].visible = Math.abs(z) < 330; // fuera de escena
      }
      const inside = Math.abs(group.back.position.z) > 0.4 || Math.abs(group.dial.position.z) > 0.6 || Math.abs(group.body.position.z) > 1;
      for (const k of MOVEMENT) group[k].visible &&= inside;
      const e = Math.max(S.full * 0.8, user * 0.8);
      const cr = Math.max(S.crown, e) * 13;
      node.crown.position.x = cr;
      node.mv_stem.position.x = cr;
      node.caseback.rotation.z = -Math.max(-60, group.back.position.z) * 0.035;
      node.gasket.position.z = Math.min(16, -group.back.position.z * 0.14);
      const pu = Math.max(S.push, e) * 9;
      for (const [n, s, press] of [['pusher_start', 1, S.press1], ['pusher_reset', -1, S.press2]]) {
        const d = pu - press * 0.85;
        node[n].position.set(Math.cos(rad(22.5)) * d, s * Math.sin(rad(22.5)) * d, -0.9);
      }
      const el = Math.max(S.lug, e * 0.35);
      node.endlink_top.position.y = el * 6;
      node.endlink_bottom.position.y = -el * 6;
      bracelet(Math.max(S.open, user), Math.max(S.links, user * 0.25) * 3.2);
    },
    hands(date, ch, S) {
      const sec = date.getSeconds() + Math.floor((date.getMilliseconds() / 1000) * 6) / 6;
      const min = date.getMinutes() + sec / 60;
      const hr = (date.getHours() % 12) + min / 60;
      const k = S.sweep; // 0: posicion de catalogo (10:08), 1: hora real
      const mix = (a, b) => a + (b - a) * k;
      setHand('hand_hour', mix(306, hr * 30));
      setHand('hand_minute', mix(50, min * 6));
      setHand('hand_sub_sec', mix(0, sec * 6));
      setHand('hand_chrono', S.tachOn > 0 ? ch.s * (1 - S.tachOn) + S.tach * 6 * S.tachOn : ch.s + S.spin);
      setHand('hand_sub_min', ch.m);
      setHand('hand_sub_hr', ch.h);
    },
    gears(t, ch) {
      if (!group.train.visible) return;
      const beat = Math.floor(t * 6) + Math.min(1, ((t * 6) % 1) * 4);
      const s = beat / 6; // segundos a saltos
      node.mv_balance.rotation.z = Math.sin(t * Math.PI * 6) * 2.5;
      const breathe = 1 + Math.sin(t * Math.PI * 6) * 0.055;
      node.mv_hairspring.scale.set(breathe, breathe, 1);
      node.mv_hairspring.rotation.z = node.mv_balance.rotation.z * 0.22;
      node.mv_escape_wheel.rotation.z = -s * 0.785;
      node.mv_fourth_wheel.rotation.z = s * (Math.PI / 30);
      node.mv_third_wheel.rotation.z = -s * 0.014;
      node.mv_center_wheel.rotation.z = s * (Math.PI / 1800);
      node.mv_barrel.rotation.z = -s * 0.0003;
      node.mv_coupling_wheel.rotation.z = s * (Math.PI / 30);
      node.mv_drive_wheel.rotation.z = -s * (Math.PI / 30) * (96 / 64);
      node.mv_chrono_wheel.rotation.z = -rad(ch.s);
      node.mv_minute_wheel.rotation.z = rad(ch.m);
    },
    lume(v) {
      mats.lume.emissiveIntensity = v * 1.5;
      gm.opacity = v;
      for (const q of glow) q.visible = v > 0.01;
    },
  };
}

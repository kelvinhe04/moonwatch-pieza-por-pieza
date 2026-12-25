import * as THREE from 'three';
import { buildStudio } from './studio.js';
import { buildMoon } from './moon.js';
import { loadWatch } from './watch.js';

const { degToRad: rad, clamp, lerp } = THREE.MathUtils;

/** Escena, camara, luz y texturas. No sabe nada del scroll: recibe un estado. */
export async function createStage(canvas, { onProgress, calm }) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(innerWidth, innerHeight) < 620;
  const hq = !(coarse || small);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = buildStudio(renderer, hq ? 512 : 256);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.12, 160);
  scene.add(camera);

  // ---- Texturas -------------------------------------------------------------
  // createImageBitmap descodifica fuera del hilo principal: sin tirones al bajar
  const bitmaps = [false, true].map((flip) => new THREE.ImageBitmapLoader().setOptions({
    imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
  }));
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), hq ? 12 : 4);
  const load = async (name, { srgb = false, flipY = false, repeat = 0, channel = 0, nosm = false } = {}) => {
    const t = new THREE.Texture(await bitmaps[+flipY].loadAsync(`tex/${name}${hq || nosm ? '' : '.sm'}.webp`));
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    t.channel = channel;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
    t.needsUpdate = true;
    renderer.initTexture(t);
    return t;
  };

  const watch = await loadWatch({ load, hq, onProgress });
  scene.add(watch.root);

  // ---- Luz principal, solidaria con la camara ---------------------------------
  const key = new THREE.DirectionalLight(0xfff6ea, 2);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(hq ? 2048 : 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  const sc = key.shadow.camera;
  scene.add(key, key.target);

  // Pared detras del reloj: solo recibe sombra, y cae sobre la palabra de fondo
  const wallMat = new THREE.ShadowMaterial({ color: 0x0c1418, opacity: 0.2, depthWrite: false });
  wallMat.onBeforeCompile = (sh) => {
    // Penumbra ancha: 28 muestras en espiral con giro por pixel
    sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmask_pars_fragment>', `
      float getShadowMask() {
        DirectionalLightShadow d = directionalLightShadows[0];
        float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, s = 0.;
        for (int i = 0; i < 28; i++) {
          float f = (float(i) + .5) / 28., b = a + float(i) * 2.3999632;
          vec4 c = vDirectionalShadowCoord[0];
          c.xy += vec2(cos(b), sin(b)) * sqrt(f) * .042;
          s += getShadow(directionalShadowMap[0], d.shadowMapSize, d.shadowIntensity, d.shadowBias, 1., c);
        }
        return s / 28.;
      }`);
  };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), wallMat);
  wall.position.z = -5.4;
  wall.receiveShadow = true;
  wall.renderOrder = -10;
  scene.add(wall);

  // ---- Polvo en suspension: tres profundidades para el parallax -----------------
  const N = calm ? 0 : hq ? 260 : 110;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos.set([(Math.random() - 0.5) * 26, (Math.random() - 0.5) * 16, -13 + Math.random() * 24], i * 3);
    seed[i] = Math.random();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const dustU = { time: { value: 0 }, scroll: { value: 0 }, px: { value: 1 }, color: { value: new THREE.Color(1, 1, 1) }, alpha: { value: 0 } };
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: dustU, transparent: true, depthWrite: false,
    vertexShader: `attribute float seed; uniform float time, scroll, px; varying float a;
      void main(){ vec3 p = position;
        p.y = mod(p.y + time * (.05 + seed * .1) + scroll * (.7 + seed * 1.6) + 8., 16.) - 8.;
        p.x += sin(time * .22 + seed * 40.) * .5;
        // En espacio de camara: el polvo pertenece al aire, no al reloj
        vec4 mv = vec4(p.xy, p.z - 14., 1.);
        float d = -mv.z; a = (.25 + .75 * seed) * smoothstep(.8, 4., d) * (1. - smoothstep(18., 28., d));
        gl_PointSize = px * (10. + seed * 26.) / d; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform float alpha; varying float a;
      void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(color, a * alpha * smoothstep(1., .15, r)); }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ---- Luna, colgada de la camara ------------------------------------------------
  const moon = buildMoon(load);
  camera.add(moon.mesh);

  // ---- Tamano y calidad adaptable ---------------------------------------------------
  let W = 1, H = 1, ratio = 1;
  const maxRatio = Math.min(devicePixelRatio || 1, hq ? 2 : 1.75);
  ratio = maxRatio;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    dustU.px.value = ratio * (H / 800);
    camera.aspect = W / H;
  }
  resize();
  let slow = 0, fast = 0, avg = 16;
  function adapt(dt) {
    if (dt > 0.2) return; // pestana recien recuperada
    avg = lerp(avg, dt * 1000, 0.06);
    if (avg > 24) { slow++; fast = 0; } else if (avg < 13) { fast++; slow = 0; } else { slow = fast = 0; }
    if (slow > 40) {
      slow = 0;
      if (ratio > 0.85) { ratio = Math.max(0.85, ratio * 0.8); resize(); }
      avg = 16;
    }
    if (fast > 400 && ratio < maxRatio * 0.99) { fast = 0; ratio = Math.min(maxRatio, ratio * 1.12); resize(); }
  }

  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), T = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

  function place(S, dt) {
    const k = 1 - Math.exp(-dt * 3.2);
    pointer.sx += (pointer.x - pointer.sx) * k;
    pointer.sy += (pointer.y - pointer.sy) * k;
    const aspect = W / H;
    const fit = aspect < 1.2 ? (1.2 / aspect) ** 0.62 : 1;
    const d = S.dist * (S.fit ? fit : 1);
    const az = rad(S.az + S.uaz + pointer.sx * S.par), el = rad(clamp(S.el + S.uel - pointer.sy * S.par * 0.7, -84, 84));
    T.set(S.tx, S.ty, S.tz);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(T);
    camera.up.set(0, 1, 0);
    camera.lookAt(T);
    camera.quaternion.multiply(q.setFromAxisAngle(Z, rad(S.roll)));
    camera.setViewOffset(W, H, -S.ox * W, S.oy * H, W, H);
    camera.updateMatrixWorld();
    scene.environmentRotation.setFromQuaternion(camera.quaternion);
    // Luz: arriba a la izquierda del espectador
    v.set(-5.5, 8.5, 9).applyQuaternion(camera.quaternion);
    key.target.position.set(0, 0, S.full * -0.2);
    key.position.copy(v).multiplyScalar(1.6).add(key.target.position);
    const r = lerp(lerp(4.2, 7.5, S.open), 12.6, Math.max(S.full, S.user));
    if (sc.right !== r) {
      sc.left = sc.bottom = -r; sc.right = sc.top = r;
      sc.near = 1; sc.far = 46;
      sc.updateProjectionMatrix();
    }
  }

  const ndc = new THREE.Vector3();
  return {
    renderer, scene, camera, watch, moon, pointer, resize,
    get size() { return [W, H]; },
    get info() { return { ratio, avg, hq, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
    async compile() {
      watch.pose({ ...ZERO, z_back: -20, z_dial: 20 }, 0);
      await renderer.compileAsync(scene, camera);
    },
    /** Posicion en pantalla de un punto en mm dentro de un grupo */
    project(obj, x, y, z, out) {
      ndc.set(x, y, z);
      obj.localToWorld(ndc);
      ndc.project(camera);
      out.x = (ndc.x * 0.5 + 0.5) * W;
      out.y = (-ndc.y * 0.5 + 0.5) * H;
      out.z = ndc.z;
      return out;
    },
    frame(S, { time, dt, date, chrono, scroll }) {
      const ch = chrono.angles();
      watch.pose(S, S.user);
      watch.hands(date, ch, S);
      watch.gears(calm ? 0 : time, ch);
      watch.lume(S.lume);
      place(S, dt);
      scene.environmentIntensity = S.env;
      key.intensity = S.key;
      renderer.toneMappingExposure = S.expo;
      wall.visible = S.shade > 0.01;
      wall.material.opacity = S.shade;
      dustU.time.value = time;
      dustU.scroll.value = scroll;
      dustU.alpha.value = S.dust;
      dust.visible = S.dust > 0.01;
      moon.mesh.visible = S.moon > 0.002 && !!moon.ready;
      if (moon.mesh.visible) {
        const h = Math.tan(rad(13)) * 60 * 2; // alto visible a 60 unidades
        const R = S.moonR * Math.min(h, h * (W / H) * 1.25);
        moon.mesh.scale.setScalar(R);
        moon.mesh.position.set((S.moonX - S.ox) * h * (W / H), (S.moonY - S.oy) * h, -60 - R);
        moon.mesh.rotation.set(0.12, -Math.PI / 2 + S.moonTurn + pointer.sx * 0.03, 0.06);
        moon.uniforms.fade.value = S.moon;
        moon.uniforms.sun.value.set(Math.cos(S.moonSun), 0.22, Math.sin(S.moonSun));
      }
      camera.near = 0.12;
      renderer.render(scene, camera);
      if (!document.hidden) adapt(dt);
    },
  };
}

const ZERO = {
  z_crystal: 0, z_insert: 0, z_ring: 0, z_chrono: 0, z_minute: 0, z_hour: 0, z_sub: 0, z_dial: 0, z_body: 0, z_strap: 0, z_holder: 0,
  z_plate: 0, z_train: 0, z_bridge: 0, z_hair: 0, z_balance: 0, z_steel: 0, z_wheels: 0, z_cbridge: 0, z_cock: 0, z_back: 0,
  full: 0, crown: 0, push: 0, press1: 0, press2: 0, lug: 0, open: 0, links: 0,
};
export { ZERO };

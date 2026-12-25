import * as THREE from 'three';

// Luna con el mapa de color y relieve de la sonda LRO (NASA SVS, CGI Moon Kit).
export function buildMoon(load) {
  const uniforms = {
    map: { value: null }, nmap: { value: null },
    sun: { value: new THREE.Vector3(1, 0.2, 0.4) }, fade: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true,
    vertexShader: `varying vec2 vUv; varying vec3 vN, vT, vB, vP;
      void main(){ vUv = uv; vN = normalize(normalMatrix * normal);
        vec3 t = normalize(cross(vec3(0.,1.,0.), normal) + vec3(1e-5));
        vT = normalize(normalMatrix * t); vB = cross(vN, vT);
        vec4 mv = modelViewMatrix * vec4(position,1.); vP = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map, nmap; uniform vec3 sun; uniform float fade;
      varying vec2 vUv; varying vec3 vN, vT, vB, vP;
      void main(){
        vec3 n = texture2D(nmap, vUv).xyz * 2. - 1.;
        vec3 N = normalize(vN), V = normalize(-vP), L = normalize(sun);
        vec3 M = normalize(vT * n.x * 1.5 + vB * n.y * 1.5 + N * n.z);
        float day = smoothstep(-.06, .10, dot(N, L));
        float nl = max(dot(M, L), 0.), nv = max(dot(N, V), .02);
        // Lommel-Seeliger: el regolito no se oscurece hacia el limbo
        float ls = nl / (nl + nv + .06) * 1.75;
        vec3 c = texture2D(map, vUv).rgb;
        c = pow(c, vec3(1.35)) * 1.25 * ls * day + c * vec3(.010,.014,.022);
        c = c / (1. + c * .35);
        float rim = smoothstep(.0, .035, dot(N, V));
        gl_FragColor = vec4(c, rim * fade);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), mat);
  mesh.visible = false;
  mesh.renderOrder = -5;
  let asked = false;
  return {
    mesh, uniforms,
    ensure() {
      if (asked) return;
      asked = true;
      load('moon', { srgb: true, flipY: true }).then((t) => { uniforms.map.value = t; });
      load('moon_n', { flipY: true }).then((t) => { uniforms.nmap.value = t; });
    },
    get ready() { return uniforms.map.value && uniforms.nmap.value; },
  };
}

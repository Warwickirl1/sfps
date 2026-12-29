// La forêt de la course : un chemin qui serpente, construit devant le joueur et recyclé derrière lui.
// Tout se repère par (s, x) : distance parcourue le long du chemin, écart à droite. 1 unité = 5 mm.
import * as THREE from 'three';
import { image } from './world.js'; import { paquet } from './paquet.js';
import { v3, clamp, lerp, smooth } from './core.js';
export const LONG = 80, DEMI = 15;   // longueur d'un morceau, demi-largeur du chemin
export const FIN = 5000, RUISSEAU = [900, 976], CREUX = [2040, 2190];
const AVANT = 6, ARRIERE = 2;
const hasard = g => () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- le chemin ----------
const N = FIN + 900, S0 = 400, PX = new Float32Array(N + S0), PZ = new Float32Array(N + S0), PA = new Float32Array(N + S0);
{ let x = 0, z = 0; for (let i = 0; i < N + S0; i++) { const s = i - S0, a = .72 * Math.sin(s / 330 + .4) + .26 * Math.sin(s / 143 + 1.3), k = 1 - smooth(FIN - 160, FIN - 20, s) , b = a * k + (1 - k) * (.72 * Math.sin((FIN - 90) / 330 + .4) + .26 * Math.sin((FIN - 90) / 143 + 1.3)); PX[i] = x; PZ[i] = z; PA[i] = b; x -= Math.sin(b); z -= Math.cos(b); } }
const lit = (A, s) => { s = clamp(s + S0, 0, N + S0 - 1.01); const i = Math.floor(s); return A[i] + (A[i + 1] - A[i]) * (s - i); };
export const cap = s => lit(PA, s);
export const point = (s, x, y = 0, o = v3()) => { const a = cap(s); return o.set(lit(PX, s) + Math.cos(a) * x, y, lit(PZ, s) - Math.sin(a) * x); };
export const versSX = (p, s) => { let x = 0; for (let i = 0; i < 4; i++) { const a = cap(s), dx = p.x - lit(PX, s), dz = p.z - lit(PZ, s); s += -Math.sin(a) * dx - Math.cos(a) * dz; x = Math.cos(a) * dx - Math.sin(a) * dz; } return [s, x]; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), H = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }, u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b; };
const gue = s => smooth(RUISSEAU[0] - 14, RUISSEAU[0] + 6, s) * (1 - smooth(RUISSEAU[1] - 6, RUISSEAU[1] + 14, s));
const serre = s => smooth(CREUX[0] - 55, CREUX[0] - 6, s) * (1 - smooth(CREUX[1] + 4, CREUX[1] + 50, s));
export const demi = s => { if (s > FIN - 60) return lerp(DEMI, 3, smooth(FIN - 60, FIN - 8, s)); return lerp(DEMI, 6.6, serre(s)); };
// hauteur du sol
export function haut(s, x) {
  const a = Math.abs(x), g = gue(s), b = smooth(DEMI - 1, 58, a), c = smooth(FIN - 45, FIN - 12, s);
  let h = (vn(s * .035, x * .04 + 9) - .5) * 2.6 * (1 - c) + (vn(s * .21, x * .21) - .5) * .55 * (1 - .6 * c) + b * (4 + 13 * vn(s * .012 + 4, x * .014)) * (1 - g * .8) + smooth(40, 150, a) * 10 * vn(s * .008, 3 + x * .009);
  h -= Math.exp(-(((a - 6.5) / 2.2) ** 2)) * .28 * (1 - g);
  h += smooth(8, 24, a) * 4.5 * serre(s); return h - g * (7.5 - Math.min(b, .8) * 3);
}
export const EAU = -2.6;
// branche qui sert de pont au-dessus du ruisseau
export const pont = s => s > RUISSEAU[0] - 12 && s < RUISSEAU[1] + 12 ? { x: 2.2 * Math.sin((s - 900) * .045), r: 3.1 } : null;
export const sol = (s, x) => { const h = haut(s, x), p = pont(s); if (p && Math.abs(x - p.x) < p.r + .5) return Math.max(h, 1.15 - ((x - p.x) / (p.r + 1)) ** 2 * .9); return h; };

// ---------- matières ----------
// lumière de sous-bois : taches de soleil entre les feuilles, soleil à travers les feuilles
export const VOILE = { t: { value: null }, d: { value: v3() }, k: { value: 1 }, h: { value: 0 } };
const chaine = (() => { let c = THREE.ShaderChunk.lights_fragment_begin; const i = c.indexOf('getDirectionalLightInfo( directionalLight, directLight );'), e = i + 'getDirectionalLightInfo( directionalLight, directLight );'.length; c = c.slice(0, e) + ' directLight.color *= voile;' + c.slice(e); const j = c.indexOf('RE_Direct( directLight', e), f = c.indexOf(';', j) + 1; return c.slice(0, f) + ' reflectedLight.directDiffuse += directLight.color * uTr * material.diffuseColor * (.35 * max(0., -dot(geometryNormal, directLight.direction)) + .55 * pow(max(0., -dot(geometryViewDir, directLight.direction)), 3.)) * RECIPROCAL_PI * 3.;' + c.slice(f); })();
export function ambiance(m, { tr = 0, vent = 0, avant, poils, cle = '' } = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uVo = VOILE.t; s.uniforms.uVd = VOILE.d; s.uniforms.uVk = VOILE.k; s.uniforms.uTr = { value: tr }; s.uniforms.uT = VOILE.h; s.uniforms.uVe = { value: vent };
    if (vent) s.vertexShader = 'uniform float uT, uVe;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { float w = max(transformed.y, 0.) * uVe; vec2 q = instanceMatrix[3].xz * .05; transformed.x += w * sin(uT * 1.7 + q.x + q.y); transformed.z += w * cos(uT * 1.3 + q.y * 1.7); }
#endif`);
    s.fragmentShader = 'uniform sampler2D uVo; uniform vec3 uVd; uniform float uVk, uTr;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', `vec3 vP = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz; vec2 vQ = vP.xz - uVd.xz * (vP.y / uVd.y); float vo = texture2D(uVo, vQ * .0052).r * .75 + texture2D(uVo, vQ * .0137 + .37).r * .42; float voile = mix(1., smoothstep(.46, .60, vo) * 1.3 + .03, uVk);\n` + chaine).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += uTr * material.diffuseColor * vec3(.30, .40, .14);');
    if (poils) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') + '\n { vec3 V = normalize(vViewPosition); float e = dot(normal, V); if (e < .12) normal = normalize(normal + V * (.12 - e) * 1.1); }');
    avant?.(s);
  };
  m.customProgramCacheKey = () => 'foret' + (tr > 0) + (vent > 0) + cle; return m;
}
const M = {}, G = {}; let chargeP = null; export const matieres = M, formes = G;
export const charge = () => chargeP ||= (async () => {
  const P = paquet('assets/foret/foret.bin'), noms = 'sol sol_n boue boue_n ecorce ecorce_n feuilles feuilles_n fougere nettle weed periwinkle celandine moss caillou caillou_n'.split(' ');
  const T = Object.fromEntries(await Promise.all(noms.map(async n => { const t = await image(`assets/foret/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; return [n, t]; })));
  Object.assign(G, (await P).G, { basse0: branche(), basse1: ronce() }); const std = o => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, vertexColors: true, envMapIntensity: .8, ...o });
  M.ecorce = ambiance(std({ map: T.ecorce, normalMap: T.ecorce_n, normalScale: new THREE.Vector2(1.5, 1.5) }), { cle: 'e' });
  M.creux = ambiance(std({ map: T.ecorce, normalMap: T.ecorce_n, normalScale: new THREE.Vector2(1.7, 1.7), side: THREE.DoubleSide }), { cle: 'c' });
  M.caillou = ambiance(std({ map: T.caillou, normalMap: T.caillou_n, roughness: .82 }), { cle: 'p' });
  M.peint = ambiance(std({ roughness: .48 }), { cle: 'v' });
  const f = (map, tr, vent, o = {}) => { const m = std({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .72, envMapIntensity: .6, ...o }); m.alphaToCoverage = true; return ambiance(m, { tr, vent, cle: 'f' }); };
  M.feuille = f(T.feuilles, .55, 0, { normalMap: T.feuilles_n, roughness: .80 }); M.fougere = f(T.fougere, 1, .010); M.ortie = f(T.nettle, .8, .012); M.rumex = f(T.weed, .8, .010); M.pervenche = f(T.periwinkle, .7, .005); M.ficaire = f(T.celandine, .8, .010); M.mousse = f(T.moss, .8, 0); M.herbe = ambiance(std({ side: THREE.DoubleSide, roughness: .6 }), { tr: 1, vent: .016, cle: 'h' });
  M.eau = ambiance(new THREE.MeshStandardMaterial({ color: 0x2a2a18, roughness: .05, metalness: 0, transparent: true, opacity: .86, envMapIntensity: 1.6 }), { cle: 'eau', avant: s => { s.fragmentShader = 'uniform float uT;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 e = (cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz).xz, g = vec2(0.), d = vec2(1., .35); float q = .5, a = .15; for (int i = 0; i < 6; i++) { g += d * cos(dot(e, d) * q + uT * (1.4 + float(i) * .5)) * a; d = mat2(.6, .8, -.8, .6) * d; q *= 1.6; a *= .78; } normal = normalize(normal - (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz * .5); }`); } });
  M.miel = new THREE.MeshPhysicalMaterial({ color: 0xf08a08, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, emissive: 0xff7a00, emissiveIntensity: .22, envMapIntensity: 2.4, transparent: true, opacity: .84 });
  M.sol = ambiance(std({ map: T.sol, normalMap: T.sol_n, normalScale: new THREE.Vector2(1.3, 1.3) }), { cle: 'sol', avant: s => {
    s.uniforms.uB = { value: T.boue }; s.uniforms.uBn = { value: T.boue_n }; s.vertexShader = 'attribute float piste; varying float vPi;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPi = piste;');
    s.fragmentShader = 'uniform sampler2D uB, uBn; varying float vPi; float kB;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 g0 = texture2D(map, vMapUv), g1 = texture2D(map, vMapUv * .23 + .4), b0 = texture2D(uB, vMapUv * .8), b1 = texture2D(uB, vMapUv * .19); kB = smoothstep(.35, .65, vPi + (g0.g - .25) * .9); vec3 gg = g0.rgb * (.55 + 1.9 * g1.g) * vec3(.80, .66, .46), bb = b0.rgb * (.5 + 3.2 * b1.g) * vec3(1.05, .80, .58); diffuseColor.rgb *= mix(gg, bb, kB);`)
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', '') .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz', 'mix( texture2D( normalMap, vNormalMapUv ).xyz, texture2D( uBn, vNormalMapUv * .8 ).xyz, kB )')); } });
  // ombre des feuillages : bouquets de taches rondes, comme sous de vrais arbres
  { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = hasard(8); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'lighter'; const rond = (x, y, q, a) => { for (const i of [-512, 0, 512]) for (const j of [-512, 0, 512]) { if (x + i < -q || x + i > 512 + q || y + j < -q || y + j > 512 + q) continue; const d = g.createRadialGradient(x + i, y + j, 0, x + i, y + j, q); d.addColorStop(0, `rgba(255,255,255,${a})`); d.addColorStop(.6, `rgba(255,255,255,${a * .8})`); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.beginPath(); g.arc(x + i, y + j, q, 0, 7); g.fill(); } };
    for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512; rond(x, y, 60 + r() * 50, .28); for (let k = 0; k < 16; k++) rond(x + (r() - .5) * 150, y + (r() - .5) * 150, 8 + r() * 26, .30); } for (let k = 0; k < 160; k++) rond(r() * 512, r() * 512, 4 + r() * 12, .25);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; VOILE.t.value = t; }
})();
// branches basses : on ne passe qu'en glissant dessous. Bas à 2,5 au-dessus du sol, posées sur les talus.
function tuyau(P, rayon, k, coul, geo) {
  const n = P.length - 1, o = geo.p.length / 3, t = v3(), a = v3(), b = v3(); for (let i = 0; i <= n; i++) { t.subVectors(P[Math.min(i + 1, n)], P[Math.max(i - 1, 0)]).normalize(); a.crossVectors(t, Math.abs(t.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(); b.crossVectors(a, t); for (let j = 0; j <= k; j++) { const w = j / k * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), r = rayon(i / n, w); geo.p.push(P[i].x + (a.x * c + b.x * s) * r, P[i].y + (a.y * c + b.y * s) * r, P[i].z + (a.z * c + b.z * s) * r); geo.u.push(j / k * 1.4, i / n * P.length * .11); geo.c.push(...coul(i / n, w)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = o + i * (k + 1) + j; geo.i.push(q, q + k + 1, q + 1, q + 1, q + k + 1, q + k + 2); }
}
const forme = g => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); h.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); h.setIndex(g.i); h.computeVertexNormals(); return h; };
function branche() {
  const g = { p: [], u: [], c: [], i: [] }, axe = x => v3(x, 4.35 + .28 * Math.sin(x * .19 + 1) + (x / 36) ** 2 * 1.2, .7 * Math.sin(x * .11)), P = []; for (let x = -38; x <= 38; x += 1.6) P.push(axe(x)); tuyau(P, (u, w) => (1.72 - .35 * u) * (1 + .07 * Math.sin(w * 3 + u * 17) + .05 * Math.sin(w * 7 - u * 41) + .10 * Math.sin(u * 23)), 16, () => [1, .95, .88], g);
  for (const [x, h, l, d] of [[-9, 1, 7, 1], [5, 1, 9, -1], [16, 1, 6, 1], [-20, 1, 8, -1], [11, .25, 5, 1]]) { const Q = []; for (let k = 0; k <= 9; k++) { const u = k / 9; Q.push(axe(x).add(v3(u * l * .55 * d + .25 * Math.sin(u * 8), h * u * l * .8 + .8 * h, Math.sin(u * 2.2) * l * .28 * d))); } tuyau(Q, u => .62 * (1 - u * .82), 9, () => [.95, .9, .82], g); } return forme(g);
}
function ronce() {
  const g = { p: [], u: [], c: [], i: [] }, r = hasard(77); for (let q = 0; q < 4; q++) { const f = q * 1.7, axe = x => v3(x, 4.35 + .95 * Math.sin(x * .17 + f) + (x / 36) ** 2 * 1.4, 1.0 * Math.cos(x * .17 + f)), P = [], v = q & 1; for (let x = -38; x <= 38; x += 1.3) P.push(axe(x)); tuyau(P, u => .40 + .07 * Math.sin(u * 60 + q), 8, (u, w) => { const k = .5 + .5 * Math.sin(u * 9 + w + q); return v ? [.16 + .16 * k, .05 + .05 * k, .045] : [.10 + .14 * k, .12 + .04 * k, .035]; }, g);
    for (let x = -34; x < 34; x += 1.5 + r() * 1.1) { const a = axe(x), w = r() * 6.28, d = v3(.45 * (r() < .5 ? 1 : -1), Math.sin(w), Math.cos(w)).normalize(), T = [0, .35, .7, 1].map(u => a.clone().addScaledVector(d, .3 + u * 1.05).add(v3(.22 * u * u, 0, 0))); if (a.y + d.y * 1.4 < 2.55) continue; tuyau(T, u => .20 * (1 - u) + .005, 5, u => [.34 + .3 * u, .10 + .22 * u, .05 + .1 * u], g); } } return forme(g);
}
// type : forme, matière, nombre maximal par morceau, projette une ombre
const TYPES = { tronc0: ['ecorce', 3, 0], tronc1: ['ecorce', 4, 0], tronc2: ['ecorce', 3, 0], racine: ['ecorce', 5, 1], arche: ['ecorce', 2, 1], basse0: ['ecorce', 4, 1], basse1: ['peint', 4, 1], brindille0: ['ecorce', 16, 1], brindille1: ['ecorce', 16, 1], feuille0: ['feuille', 150, 1], feuille1: ['feuille', 150, 1], feuille2: ['feuille', 130, 1], feuille3: ['feuille', 110, 1], fougere: ['fougere', 16, 1], herbe: ['herbe', 64, 1], ortie0: ['ortie', 8, 1], ortie1: ['ortie', 8, 1], ortie2: ['ortie', 10, 0], rumex0: ['rumex', 6, 1], rumex1: ['rumex', 6, 1], rumex2: ['rumex', 8, 1], pervenche0: ['pervenche', 5, 1], pervenche1: ['pervenche', 5, 1], ficaire0: ['ficaire', 6, 1], ficaire1: ['ficaire', 6, 1], mousse0: ['mousse', 80, 0], mousse1: ['mousse', 80, 0], mousse2: ['mousse', 80, 0], mousse3: ['mousse', 80, 0], caillou0: ['caillou', 14, 1], caillou1: ['caillou', 14, 1], caillou2: ['caillou', 14, 1], caillou3: ['caillou', 14, 1], caillou4: ['caillou', 14, 1], gland: ['peint', 8, 1], pigne: ['peint', 5, 1], amanite: ['peint', 4, 1], bolet: ['peint', 4, 1] };
const NOMS = Object.keys(TYPES), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = v3(), _p = v3(), _c = new THREE.Color(), _up = v3(0, 1, 0), _n = v3();
const NS = 40, XS = [-190, -150, -118, -92, -72, -57, -45, -36, -29, -24, -20, -17, -15, -13, -11, -9.4, -8, -6.6, -5.2, -3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9, 5.2, 6.6, 8, 9.4, 11, 13, 15, 17, 20, 24, 29, 36, 45, 57, 72, 92, 118, 150, 190];
class Morceau {
  constructor(g) {
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; g.add(this.g); this.i = null; const nx = XS.length, n = nx * (NS + 1), h = this.geo = new THREE.BufferGeometry(), I = [];
    for (const [k, m] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['piste', 1]]) h.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * m), m)); for (let b = 0; b < NS; b++) for (let a = 0; a < nx - 1; a++) { const k = b * nx + a; I.push(k, k + 1, k + nx + 1, k, k + nx + 1, k + nx); } h.setIndex(I);
    this.sol = new THREE.Mesh(h, M.sol); this.sol.receiveShadow = true; this.sol.frustumCulled = true; this.g.add(this.sol); this.L = {};
    for (const n of NOMS) { const [m, max, o] = TYPES[n], q = new THREE.InstancedMesh(G[n], M[m], max); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); q.castShadow = !!o; q.receiveShadow = true; q.count = 0; q.userData = { n, o: !!o }; this.g.add(q); this.L[n] = q; }
    this.obst = [];
  }
  // pose un objet ; y : null = au sol
  met(n, s, x, { y = 0, ry = 0, rx = 0, rz = 0, k = 1, t = 1, abs = false, pente = 0 } = {}) {
    const q = this.L[n]; if (q.count >= q.instanceMatrix.count) return; point(s, x, abs ? y : haut(s, x) + y, _p); _q.setFromEuler(_e.set(rx, ry + cap(s), rz, 'YXZ'));
    if (pente) { const e = 1.2, a = cap(s), dx = (haut(s, x + e) - haut(s, x - e)) / (2 * e), ds = (haut(s + e, x) - haut(s - e, x)) / (2 * e); _n.set(-dx * Math.cos(a) + ds * Math.sin(a), 1, dx * Math.sin(a) + ds * Math.cos(a)).normalize(); _q.premultiply(new THREE.Quaternion().setFromUnitVectors(_up, _n)); }
    q.setMatrixAt(q.count, _m.compose(_p, _q, _s.setScalar(k))); q.setColorAt(q.count, _c.setScalar(t)); q.count++;
  }
  pose(i, lvl) {
    this.i = i; const s0 = i * LONG, r = hasard(i * 7919 + 13), nx = XS.length, A = this.geo.attributes, p = v3(), a = v3(), b = v3();
    for (const n of NOMS) this.L[n].count = 0;
    for (let j = 0; j <= NS; j++) for (let k = 0; k < nx; k++) {
      const s = s0 + j / NS * LONG, x = XS[k], o = j * nx + k, h = haut(s, x); point(s, x, h, p); A.position.setXYZ(o, p.x, p.y, p.z); const e = Math.max(.7, Math.abs(x) * .04); point(s, x + e, haut(s, x + e), a).sub(point(s, x - e, haut(s, x - e), b)); const c = v3().subVectors(point(s + e, x, haut(s + e, x)), point(s - e, x, haut(s - e, x))); a.cross(c).normalize(); A.normal.setXYZ(o, a.x, a.y, a.z);
      A.uv.setXY(o, x / 34, s / 34); const pi = 1 - smooth(8, 15, Math.abs(x) + (vn(s * .09, x * .09) - .5) * 9); A.piste.setX(o, Math.max(pi, gue(s))); const t = .62 + .5 * vn(s * .05, x * .05 + 40); A.color.setXYZ(o, t, t, t);
    }
    for (const n in A) A[n].needsUpdate = true; this.geo.computeBoundingSphere();
    // ---------- décor ----------
    const R = (a, b) => a + r() * (b - a), S = () => s0 + r() * LONG, cote = () => r() < .5 ? -1 : 1, sec = s => gue(s) < .2 && s > -120, libre = (s, x) => !(s > CREUX[0] - 24 && s < CREUX[1] + 24 && Math.abs(x) < 34) && !(s > FIN - 75 && Math.abs(x) < 78);
    const semer = (n, nb, xa, xb, f) => { for (let q = 0; q < nb; q++) { const s = S(), x = cote() * lerp(xa, xb, r() ** 1.35); if (sec(s) && libre(s, x)) f(n, s, x); } };
    for (const [n, nb, a, b] of [['tronc0', 2, 66, 165], ['tronc1', 3, 48, 150], ['tronc2', 2, 96, 182]]) for (let q = 0; q < nb; q++) { const s = S(), x = cote() * R(a, b); if (!(s > CREUX[0] - 80 && s < CREUX[1] + 80 && Math.abs(x) < 118) && !(s > FIN - 120 && Math.abs(x) < 150)) this.met(n, s, x, { ry: r() * 6.28, k: R(.8, 1.15), y: -1, rx: R(-.04, .04), rz: R(-.04, .04), t: R(.75, 1.1) }); }
    const F = (n, s, x) => { const piste = Math.abs(x) < 11; this.met(n, s, x, { y: piste ? .02 : R(0, .7), ry: r() * 6.28, rx: piste ? 0 : R(-.35, .35), rz: piste ? 0 : R(-.35, .35), k: piste ? R(.35, .62) : R(.6, 1.15), t: R(.55, 1.15), pente: 1 }); };
    semer('feuille0', 118, 9, 75, F); semer('feuille1', 120, 9, 80, F); semer('feuille2', 100, 9, 70, F); semer('feuille3', 84, 11, 85, F); for (const n of ['feuille0', 'feuille1', 'feuille2']) semer(n, 9, 0, 10, F);
    const P = (a, b, y = -.3) => (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: R(a, b), y, rx: R(-.1, .1), rz: R(-.1, .1), t: R(.75, 1.15) }), dense = 1 + .6 * Math.sin(i * 1.7);
    semer('fougere', 6 * dense | 0, 27, 100, P(.7, 1.25)); semer('herbe', 34, 17, 75, P(.45, 1.15)); semer('herbe', 18, 15.5, 20, P(.5, .95)); semer('fougere', 3, 19, 26, P(.6, .9)); for (const n of ['ortie0', 'ortie1']) semer(n, 5 * dense, 20, 65, P(.7, 1.15)); semer('ortie2', 9, 15, 45, P(.8, 1.6)); for (const n of ['rumex0', 'rumex1', 'rumex2']) semer(n, 4, 19, 60, P(.55, .95)); if (i % 3 === 0) for (const n of ['pervenche0', 'pervenche1']) semer(n, 4, 24, 60, P(.45, .8)); if (i % 3 === 1) for (const n of ['ficaire0', 'ficaire1']) semer(n, 5, 18, 50, P(.45, .75));
    for (let q = 0; q < 9; q++) { const s = S(), x = cote() * R(14, 48); if (sec(s) && libre(s, x)) for (let k = 0; k < 28; k++) { const g = r() * 6.28, l = Math.sqrt(r()) * 5; this.met('mousse' + (k & 3), s + Math.cos(g) * l, x + Math.sin(g) * l, { ry: r() * 6.28, k: R(.28, .62), y: -.5, t: R(.8, 1.2) }); } }
    for (let k = 0; k < 5; k++) semer('caillou' + k, 7, 14, 60, (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: r() < .12 ? R(1.8, 4) : R(.25, 1.1), t: R(.7, 1.1), pente: 1 }));
    for (const n of ['brindille0', 'brindille1']) semer(n, 7, 17, 60, (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: R(.6, 1.6), t: R(.7, 1), pente: 1 })); semer('gland', 3, 16, 40, P(.8, 1.1, 0)); semer('pigne', 1, 20, 50, P(.9, 1.3, 0)); for (const n of ['amanite', 'bolet']) semer(n, 1.4 * dense, 19, 45, P(.8, 1.5, -.2));
    // ---------- obstacles ----------
    this.obst.length = 0; const O = (t, s, x, r_, h, o = {}) => this.obst.push({ t, s, x, r: r_, h, ...o }), dur = [0, .12, .22][lvl], avance = clamp(s0 / FIN, 0, 1);
    if (i >= 2) for (let s = s0 + 6 + r() * 5; s < s0 + LONG - 13; s += R(27, 43) * (1.18 - .35 * avance - dur)) {
      const ouvert = gue(s) < .02 && s > 150 && s < FIN - 95 && serre(s) < .08; if (!ouvert || Math.abs(s - RUISSEAU[0]) < 40 || Math.abs(s - RUISSEAU[1]) < 45) continue; const d = r(), x = R(-11, 11), B = (n, x, k, rr, h) => { this.met(n, s, x, { ry: r() * 6.28, k, t: R(.8, 1.1) }); O(n, s, x, rr * k, h * k); };
      if (d < .17) { let y = -9; for (let q = -12; q <= 12; q += 3) y = Math.max(y, haut(s, q)); this.met(r() < .6 ? 'basse0' : 'basse1', s, 0, { y: y + .15, abs: true, ry: R(-.10, .10) + (r() < .5 ? Math.PI : 0), k: 1, t: R(.8, 1.1) }); O('basse', s, 0, 99, 9); }
      else if (d < .33) { this.met('racine', s, 0, { ry: R(-.12, .12), k: 1, t: R(.75, 1), y: 0 }); O('racine', s, 0, 99, 1.55 + haut(s, 0) * 0); }
      else if (d < .46) { const l = R(1, 1.25), a = R(-.35, .35), n = r() < .5 ? 'brindille0' : 'brindille1'; this.met(n, s, x * .6, { ry: a, k: l }); O('brindille', s, x * .6, 7.6 * l, 1.15, { a, plat: 1 }); }
      else if (d < .66) { const k = R(1.2, 2.1), n = 'caillou' + (r() * 5 | 0); B(n, x, k, 2.0, 1.9); if (avance > .3 && r() < .5) { const y = x > 0 ? x - R(8, 12) : x + R(8, 12); B('caillou' + (r() * 5 | 0), y, R(1, 1.7), 2.0, 1.9); } }
      else if (d < .78) B(r() < .5 ? 'amanite' : 'bolet', x, R(.8, 1.05), 2.6, 9);
      else if (d < .87) B('gland', x, R(1, 1.25), 1.9, 2.5);
      else if (d < .93) B('pigne', x, 1, 3.8, 5.5);
      else { this.met('arche', s, R(-3, 3), { ry: R(-.15, .15), k: 1, t: R(.75, 1), y: 0 }); }
    }
    // gouttes de miellat : en file, sur un côté
    this.miel = []; if (i >= 3 && s0 < FIN - 160 && i % 2 === 1) { const s1 = s0 + R(8, 30), x1 = R(-10, 10); for (let k = 0; k < 4; k++) { const s = s1 + k * 8, p = pont(s), x = p ? p.x : clamp(x1 + Math.sin(k * .8 + i) * 2, -demi(s) + 2, demi(s) - 2); if (!this.obst.some(o => Math.abs(o.s - s) < 3 && Math.abs(o.x - x) < o.r + 1.5)) this.miel.push({ s, x, id: i * 10 + k }); } }
    for (const n of NOMS) { const q = this.L[n]; q.visible = q.count > 0; q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true; if (q.count) q.computeBoundingSphere(); }
    this.niv = -1;
  }
  // détail selon la distance, en morceaux
  detail(d, qual) { const l = d <= (qual > 1 ? 2 : 1) && d >= -1 ? 0 : 1; if (l !== this.niv) { this.niv = l; for (const n of NOMS) { const q = this.L[n]; q.geometry = l && G[n + '_lo'] || G[n]; if (/^(gland|pigne|amanite|bolet|mousse|brindille)/.test(n)) q.visible = q.count > 0 && (!l || d < 4 && !/mousse|gland/.test(n)); } } for (const n of NOMS) { const q = this.L[n]; q.castShadow = q.userData.o && d <= 1 && d >= -1; } }
}
export class Foret {
  constructor(scene, lvl) {
    this.sc = scene; this.lvl = lvl; this.g = new THREE.Group(); scene.add(this.g); this.m = Array.from({ length: AVANT + ARRIERE + 1 }, () => new Morceau(this.g)); this.pris = new Set();
    const un = (n, m) => { const o = new THREE.Mesh(G[n], M[m]); o.castShadow = o.receiveShadow = true; this.g.add(o); return o; };
    const c = un('creux', 'creux'), sm = (CREUX[0] + CREUX[1]) / 2; point(sm, 0, 0, c.position); c.rotation.y = cap(sm); this.creux = c;
    const f = un('souche', 'creux'); this.souche = f; point(FIN + 56, 0, -.6, f.position); f.rotation.y = cap(FIN + 40); f.traverse(o => o.isMesh);
    // branche au-dessus du ruisseau, et l'eau
    { const g = new THREE.BufferGeometry(), P = [], U = [], C = [], I = [], a = RUISSEAU[0] - 14, b = RUISSEAU[1] + 14, n = 60, k = 20, q = v3(); for (let i = 0; i <= n; i++) { const s = lerp(a, b, i / n), x = 2.2 * Math.sin((s - 900) * .045), e = i / n; for (let j = 0; j <= k; j++) { const t = j / k * Math.PI * 2, r = (3.5 + .25 * Math.sin(t * 5 + s * .1) + .2 * Math.sin(s * .4)) * (1 - .15 * e); point(s, x + Math.cos(t) * r, -2.25 + Math.sin(t) * r - (i === 0 || i === n ? 2 : 0), q); P.push(q.x, q.y, q.z); U.push(j / k * 2, s / 40); C.push(1, 1, 1); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const o = i * (k + 1) + j; I.push(o, o + 1, o + k + 2, o, o + k + 2, o + k + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, M.creux); o.castShadow = o.receiveShadow = true; this.g.add(o); this.br = g;
      const w = this.eau = new THREE.Mesh(new THREE.PlaneGeometry(420, 104).rotateX(-Math.PI / 2), M.eau), s1 = (RUISSEAU[0] + RUISSEAU[1]) / 2; point(s1, 0, EAU, w.position); w.rotation.y = cap(s1); w.receiveShadow = true; this.g.add(w); }
    this.gm = new THREE.SphereGeometry(.85, 20, 14); this.gm.translate(0, .1, 0); this.miel = new THREE.InstancedMesh(this.gm, M.miel, 60); this.miel.castShadow = false; this.miel.frustumCulled = false; this.g.add(this.miel);
  }
  // s : joueur ; construit au plus un morceau par image, sauf au départ
  avance(s, tout, qual) {
    const c = Math.floor(s / LONG), veut = []; for (let k = c - ARRIERE; k <= c + AVANT; k++) veut.push(k); const lib = this.m.filter(m => m.i === null || m.i < c - ARRIERE || m.i > c + AVANT); for (const k of veut) if (!this.m.some(m => m.i === k) && lib.length) { lib.pop().pose(k, this.lvl); if (!tout) break; }
    for (const m of this.m) if (m.i !== null) m.detail(m.i - c, qual); this.creux.visible = Math.abs(s - CREUX[0]) < 620; this.souche.visible = s > FIN - 560; this.eau.visible = Math.abs(s - RUISSEAU[0]) < 600;
  }
  obstacles(s, f) { for (const m of this.m) if (m.i !== null && Math.abs((m.i + .5) * LONG - s) < LONG) for (const o of m.obst) f(o); }
  gouttes(t) { let n = 0; const o = v3(); for (const m of this.m) for (const g of m.miel || []) { if (this.pris.has(g.id)) continue; point(g.s, g.x, sol(g.s, g.x) + 1.25 + .15 * Math.sin(t * 3 + g.id), o); _m.compose(o, _q.identity(), _s.set(1, 1 + .06 * Math.sin(t * 5 + g.id), 1)); if (n < 60) this.miel.setMatrixAt(n++, _m); } this.miel.count = n; this.miel.instanceMatrix.needsUpdate = true; }
  prend(s, x, y, f) { for (const m of this.m) for (const g of m.miel || []) if (!this.pris.has(g.id) && Math.abs(g.s - s) < 2.2 && Math.abs(g.x - x) < 2.3 && y < 3) { this.pris.add(g.id); f(g); } }
  remove() { this.g.removeFromParent(); for (const m of this.m) { m.geo.dispose(); for (const n of NOMS) m.L[n].dispose(); } this.br.dispose(); this.eau.geometry.dispose(); this.gm.dispose(); this.miel.dispose(); }
}
// Soleil bas à travers les feuillages, ciel de sous-bois, brume.
export class Jour {
  constructor(scene, hdr, qual) {
    this.sc = scene; scene.environment = hdr; scene.environmentIntensity = .46; scene.background = this.fond = voute(); scene.backgroundIntensity = 1; scene.fog = new THREE.FogExp2(0x9fae78, .0024);
    const d = this.d = v3(.50, .74, -.60).normalize(), l = this.l = new THREE.DirectionalLight(0xffd9a0, 12); l.castShadow = true; VOILE.d.value.copy(d); const c = l.shadow.camera, e = this.e = qual ? 105 : 80; c.left = c.bottom = -e; c.right = c.top = e; c.near = 10; c.far = 520; l.shadow.mapSize.setScalar(this.n = [1024, 2048, 3072][qual]); l.shadow.bias = -.0006; l.shadow.normalBias = .10; l.shadow.radius = 1.6; scene.add(l, l.target);
    this.r = v3().crossVectors(UPV, d).normalize(); this.h = v3().crossVectors(d, this.r);
  }
  suit(p, av) { const q = p.clone().addScaledVector(av, 38), t = 2 * this.e / this.n, a = Math.round(q.dot(this.r) / t) * t, b = Math.round(q.dot(this.h) / t) * t, c = q.dot(this.d); q.set(0, 0, 0).addScaledVector(this.r, a).addScaledVector(this.h, b).addScaledVector(this.d, c); this.l.target.position.copy(q); this.l.position.copy(q).addScaledVector(this.d, 260); this.l.target.updateMatrixWorld(); }
  remove() { this.l.shadow.map?.dispose(); this.l.dispose(); this.fond.dispose(); }
}
const UPV = v3(0, 1, 0);
// voûte lointaine : feuillages flous, trouées de lumière, plus claire du côté du soleil
function voute() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = hasard(21), h = g.createLinearGradient(0, 0, 0, H); for (const [k, q] of [[0, '#5c7a34'], [.28, '#74883f'], [.44, '#a9b483'], [.5, '#aab687'], [.56, '#8d8f62'], [1, '#4a4229']]) h.addColorStop(k, q); g.fillStyle = h; g.fillRect(0, 0, W, H);
  // direction du soleil dans l'image panoramique
  const sx = (Math.atan2(-.60, .50) / (2 * Math.PI) + .5) * W, sy = (.5 - Math.asin(.70) / Math.PI) * H, rond = (x, y, q, k, col, net) => { for (const o of [-W, 0, W]) { if (x + o < -q || x + o > W + q) continue; const d = g.createRadialGradient(x + o, y, 0, x + o, y, q); d.addColorStop(0, `rgba(${col},${k})`); d.addColorStop(net, `rgba(${col},${k * .9})`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.beginPath(); g.arc(x + o, y, q, 0, 7); g.fill(); } };
  for (let i = 0; i < 900; i++) { const y = r() ** 1.2 * H * .46, z = r(); rond(r() * W, y, 14 + r() * 46, .10 + .18 * r(), z < .45 ? '38,58,18' : z < .8 ? '92,122,40' : '140,160,62', .7); }
  for (let i = 0; i < 14; i++) { const x = r() * W, l = 14 + r() * 34, d = g.createLinearGradient(x - l, 0, x + l, 0); d.addColorStop(0, 'rgba(70,66,40,0)'); d.addColorStop(.35, 'rgba(70,66,40,.42)'); d.addColorStop(.65, 'rgba(70,66,40,.42)'); d.addColorStop(1, 'rgba(70,66,40,0)'); g.fillStyle = d; g.fillRect(x - l, 0, l * 2, H * .53); }
  g.globalCompositeOperation = 'lighter'; rond(sx, sy, 520, .55, '255,236,170', .02); for (let i = 0; i < 420; i++) { const y = r() * H * .43, x = r() * W, d = Math.min(Math.abs(x - sx), W - Math.abs(x - sx)), p = Math.exp(-((d / 330) ** 2) - ((y - sy) / 210) ** 2); rond(x, y, 6 + r() * (12 + 14 * p), .10 + .30 * r() + .45 * p * r(), '236,244,190', .82); } rond(sx, sy, 70, 1, '255,250,225', .4);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

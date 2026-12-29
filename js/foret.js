// La forêt de la course : une large vallée où des sentiers se croisent, construite devant le joueur et recyclée derrière lui.
// Tout se repère par (s, x) : distance parcourue le long du chemin, écart à droite. 1 unité = 5 mm.
import * as THREE from 'three';
import { image } from './world.js'; import { paquet } from './paquet.js';
import { v3, clamp, lerp, smooth } from './core.js';
export const LONG = 80, DEMI = 15, LARGE = 62;   // longueur d'un morceau, demi-largeur du départ et de l'arrivée, demi-largeur de la forêt ouverte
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
// demi-largeur où l'on court librement : étroite au départ et devant le nid, ouverte partout ailleurs
export const large = s => lerp(DEMI, LARGE, smooth(130, 280, s) * (1 - smooth(FIN - 310, FIN - 110, s)));
export const demi = s => s > FIN - 60 ? lerp(DEMI, 3, smooth(FIN - 60, FIN - 8, s)) : large(s);
const ouv = s => (large(s) - DEMI) / (LARGE - DEMI);
// deux sentiers de plus, qui vont d'un bord à l'autre et croisent le chemin du milieu
export const sentiers = s => { const o = ouv(s); return [o * 46 * Math.sin(s / 170 + .6), -o * 44 * Math.sin(s / 205 + 2.1 + .5 * Math.sin(s / 310))]; };
const foule = (s, x, S = sentiers(s)) => Math.max(1 - smooth(8, 15, Math.abs(x)), 1 - smooth(4, 8.5, Math.abs(x - S[0])), 1 - smooth(4, 8.5, Math.abs(x - S[1])));
// hauteur du sol
export function haut(s, x) {
  const a = Math.abs(x), g = gue(s), W = large(s), o = (W - DEMI) / (LARGE - DEMI), q = serre(s), b = smooth(W - 1, W + 43, a), c = smooth(FIN - 45, FIN - 12, s);
  let h = (vn(s * .035, x * .04 + 9) - .5) * 2.6 * (1 - c) + (vn(s * .21, x * .21) - .5) * .34 * (1 - .6 * c) + b * (4 + 13 * vn(s * .012 + 4, x * .014)) * (1 - g * .8) + smooth(W + 25, W + 135, a) * 10 * vn(s * .008, 3 + x * .009);
  if (o > 0) { h += o * (1 - g) * (1 - q) * (vn(s * .013 + 3, x * .017 + 21) - .5) * 10 * (.35 + .65 * smooth(8, 30, a)); for (const e of sentiers(s)) h -= Math.exp(-(((x - e) / 4.5) ** 2)) * .45 * o * (1 - g); }
  h -= Math.exp(-(((a - 6.5) / 2.2) ** 2)) * .28 * (1 - g);
  h += smooth(8, 24, a) * 4.5 * q; return h - g * (7.5 - Math.min(b, .8) * 3);
}
export const EAU = -2.6;
// trois branches servent de ponts au-dessus du ruisseau ; partout ailleurs on le traverse à la nage
export const PONTS = [0, -40, 41]; const axePont = (k, s) => PONTS[k] + 2.2 * Math.sin((s - 900) * .045 + k * 2);
export const pont = (s, x = 0) => { if (!(s > RUISSEAU[0] - 12 && s < RUISSEAU[1] + 12)) return null; let m = null; for (let k = 0; k < 3; k++) { const c = axePont(k, s); if (!m || Math.abs(x - c) < Math.abs(x - m.x)) m = { x: c, r: 3.1 }; } return m; };
export const sol = (s, x) => { const h = haut(s, x), p = pont(s, x); if (p && Math.abs(x - p.x) < p.r + .5) return Math.max(h, 1.15 - ((x - p.x) / (p.r + 1)) ** 2 * .9); return h; };
// sol adouci : ce que suivent le corps de la fourmi et la vue, sans les petites bosses
export const doux = (s, x) => (sol(s - 3, x) + sol(s - 1, x) + sol(s + 1, x) + sol(s + 3, x)) * .25;

// ---------- matières ----------
// lumière de sous-bois : taches de soleil entre les feuilles, soleil à travers les feuilles
export const VOILE = { t: { value: null }, d: { value: v3() }, k: { value: 1 }, h: { value: 0 }, p: { value: new THREE.Vector4(0, 0, 0, 0) }, f: { value: new THREE.Vector4(0, 0, 0, 0) } };   // p : le joueur, f : le fourmilier (x, z, rayon où les herbes s'écartent)
const chaine = (() => { let c = THREE.ShaderChunk.lights_fragment_begin; const i = c.indexOf('getDirectionalLightInfo( directionalLight, directLight );'), e = i + 'getDirectionalLightInfo( directionalLight, directLight );'.length; c = c.slice(0, e) + ' directLight.color *= voile;' + c.slice(e); const j = c.indexOf('RE_Direct( directLight', e), f = c.indexOf(';', j) + 1; return c.slice(0, f) + ' reflectedLight.directDiffuse += directLight.color * uTr * material.diffuseColor * (.35 * max(0., -dot(geometryNormal, directLight.direction)) + .55 * pow(max(0., -dot(geometryViewDir, directLight.direction)), 3.)) * RECIPROCAL_PI * 3.;' + c.slice(f); })();
export function ambiance(m, { tr = 0, vent = 0, avant, poils, cle = '' } = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uVo = VOILE.t; s.uniforms.uVd = VOILE.d; s.uniforms.uVk = VOILE.k; s.uniforms.uTr = { value: tr }; s.uniforms.uT = VOILE.h; s.uniforms.uVe = { value: vent };
    s.uniforms.uTv = VOILE.h; s.uniforms.uPj = VOILE.p; s.uniforms.uPf = VOILE.f;
    // le vent passe par vagues, les feuilles frémissent, et tout s'écarte sur le passage de la fourmi et du fourmilier
    if (vent) s.vertexShader = 'uniform float uT, uVe; uniform vec4 uPj, uPf;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { float ht = max(transformed.y, 0.), e2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); vec3 oo = instanceMatrix[3].xyz, wp = (instanceMatrix * vec4(transformed, 1.)).xyz; vec2 q = oo.xz * .05;
 float raf = .5 + .5 * sin(uT * .9 - dot(oo.xz, vec2(.024, .015))), w = ht * uVe * (.7 + 2.6 * raf * raf); vec3 of = vec3(w * (.75 + .7 * sin(uT * 1.7 + q.x + q.y)), 0., w * (.35 + .7 * cos(uT * 1.3 + q.y * 1.7)));
 of.xy += min(ht * .08, 1.) * (.10 + .22 * raf) * vec2(sin(uT * 5.3 + wp.x * .7 + wp.z * .5), cos(uT * 6.1 + wp.z * .8 - wp.x * .4));
 for (int i = 0; i < 2; i++) { vec4 P = i == 0 ? uPj : uPf; vec2 d = wp.xz - P.xy; float l = length(d), k = P.z > 0. ? (1. - smoothstep(0., P.z, l)) * min(ht * .22, 1.) : 0.; of.xz += d / max(l, .4) * k * P.z * .8; of.y -= k * ht * .3; }
 transformed += transpose(mat3(instanceMatrix)) * of / e2; }
#endif`);
    s.fragmentShader = 'uniform sampler2D uVo; uniform vec3 uVd; uniform float uVk, uTr, uTv;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', `vec3 vP = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz; vec2 vQ = vP.xz - uVd.xz * (vP.y / uVd.y); float vo = texture2D(uVo, (vQ + 4.5 * vec2(sin(uTv * .55 + vQ.y * .012), cos(uTv * .41 + vQ.x * .015))) * .0052).r * .75 + texture2D(uVo, (vQ + 3. * vec2(sin(uTv * .9 + vQ.y * .03), cos(uTv * .73))) * .0137 + .37).r * .42; float voile = mix(1., smoothstep(.46, .60, vo) * 1.3 + .03, uVk);\n` + chaine).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += uTr * material.diffuseColor * vec3(.30, .40, .14);');
    // une feuille collée à l'œil se dissout au lieu de boucher la vue
    if (vent) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `{ float pz = smoothstep(2.5, 11., length(vViewPosition)); if (pz < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > pz) discard; }\n#include <map_fragment>`);
    if (poils) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') + '\n { vec3 V = normalize(vViewPosition); float e = dot(normal, V); if (e < .12) normal = normalize(normal + V * (.12 - e) * 1.1); }');
    avant?.(s);
  };
  m.customProgramCacheKey = () => 'foret' + (tr > 0) + (vent > 0) + cle; return m;
}
const M = {}, G = {}; let chargeP = null; export const matieres = M, formes = G;
export const charge = () => chargeP ||= (async () => {
  const P = paquet('assets/foret/foret.bin'), noms = 'sol sol_n boue boue_n ecorce ecorce_n feuilles feuilles_n fougere nettle weed periwinkle celandine moss caillou caillou_n'.split(' ');
  const T = Object.fromEntries(await Promise.all(noms.map(async n => { const t = await image(`assets/foret/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; return [n, t]; })));
  Object.assign(G, (await P).G, { basse0: branche(), basse1: ronce() }); for (const [n, k] of [['amanite', .9], ['bolet', .9], ['gland', .55], ['pigne', .8]]) G[n + '_lo'] = grossier(G[n], k); const std = o => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, vertexColors: true, envMapIntensity: .8, ...o });
  M.ecorce = ambiance(std({ map: T.ecorce, normalMap: T.ecorce_n, normalScale: new THREE.Vector2(1.5, 1.5) }), { cle: 'e' });
  M.creux = ambiance(std({ map: T.ecorce, normalMap: T.ecorce_n, normalScale: new THREE.Vector2(1.7, 1.7), side: THREE.DoubleSide }), { cle: 'c' });
  M.caillou = ambiance(std({ map: T.caillou, normalMap: T.caillou_n, roughness: .82 }), { cle: 'p' });
  M.peint = ambiance(std({ roughness: .48 }), { cle: 'v' });
  const f = (map, tr, vent, o = {}) => { const m = std({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .72, envMapIntensity: .6, ...o }); m.alphaToCoverage = true; return ambiance(m, { tr, vent, cle: 'f' }); };
  M.feuille = f(T.feuilles, .55, 0, { normalMap: T.feuilles_n, roughness: .80 }); M.fougere = f(T.fougere, 1, .014); M.ortie = f(T.nettle, .8, .015); M.rumex = f(T.weed, .8, .014); M.pervenche = f(T.periwinkle, .7, .011); M.ficaire = f(T.celandine, .8, .016); M.mousse = f(T.moss, .8, 0); M.herbe = ambiance(std({ side: THREE.DoubleSide, roughness: .6 }), { tr: 1, vent: .026, cle: 'h' });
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
// forme allégée pour le lointain : les sommets d'une même petite case sont fondus en un seul
function grossier(g, c) { const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, I = g.index.array, M = new Map(), P = [], N = [], K = [], C = [], id = new Uint32Array(p.count), J = []; for (let i = 0; i < p.count; i++) { const q = Math.round(p.getX(i) / c) + ',' + Math.round(p.getY(i) / c) + ',' + Math.round(p.getZ(i) / c) + (n.getY(i) < -.3 ? 'b' : ''); let o = M.get(q); if (o === undefined) { M.set(q, o = C.length); C.push(0); P.push(0, 0, 0); N.push(0, 0, 0); K.push(0, 0, 0); } id[i] = o; C[o]++; for (const [A, a] of [[P, p], [N, n], [K, k]]) { A[o * 3] += a.getX(i); A[o * 3 + 1] += a.getY(i); A[o * 3 + 2] += a.getZ(i); } } for (let o = 0; o < C.length; o++) { const l = Math.hypot(N[o * 3], N[o * 3 + 1], N[o * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { P[o * 3 + j] /= C[o]; K[o * 3 + j] /= C[o]; N[o * 3 + j] /= l; } } for (let i = 0; i < I.length; i += 3) { const a = id[I[i]], b = id[I[i + 1]], d = id[I[i + 2]]; if (a !== b && b !== d && a !== d) J.push(a, b, d); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); h.setIndex(J); return h; }
// branches basses : on ne passe qu'en glissant dessous, ou en faisant le tour. Bas à 2,5 au-dessus du sol, les deux bouts plongent dans la terre.
export const PORTEE = 26; const plonge = x => smooth(23, 38, Math.abs(x)) * 7;
function tuyau(P, rayon, k, coul, geo) {
  const n = P.length - 1, o = geo.p.length / 3, t = v3(), a = v3(), b = v3(); for (let i = 0; i <= n; i++) { t.subVectors(P[Math.min(i + 1, n)], P[Math.max(i - 1, 0)]).normalize(); a.crossVectors(t, Math.abs(t.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(); b.crossVectors(a, t); for (let j = 0; j <= k; j++) { const w = j / k * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), r = rayon(i / n, w); geo.p.push(P[i].x + (a.x * c + b.x * s) * r, P[i].y + (a.y * c + b.y * s) * r, P[i].z + (a.z * c + b.z * s) * r); geo.u.push(j / k * 1.4, i / n * P.length * .11); geo.c.push(...coul(i / n, w)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = o + i * (k + 1) + j; geo.i.push(q, q + k + 1, q + 1, q + 1, q + k + 1, q + k + 2); }
}
const forme = g => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); h.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); h.setIndex(g.i); h.computeVertexNormals(); return h; };
function branche() {
  const g = { p: [], u: [], c: [], i: [] }, axe = x => v3(x, 4.35 + .28 * Math.sin(x * .19 + 1) - plonge(x), .7 * Math.sin(x * .11)), P = []; for (let x = -38; x <= 38; x += 1.6) P.push(axe(x)); tuyau(P, (u, w) => (1.72 - .35 * u) * (1 + .07 * Math.sin(w * 3 + u * 17) + .05 * Math.sin(w * 7 - u * 41) + .10 * Math.sin(u * 23)), 16, () => [1, .95, .88], g);
  for (const [x, h, l, d] of [[-9, 1, 7, 1], [5, 1, 9, -1], [16, 1, 6, 1], [-20, 1, 8, -1], [11, .25, 5, 1]]) { const Q = []; for (let k = 0; k <= 9; k++) { const u = k / 9; Q.push(axe(x).add(v3(u * l * .55 * d + .25 * Math.sin(u * 8), h * u * l * .8 + .8 * h, Math.sin(u * 2.2) * l * .28 * d))); } tuyau(Q, u => .62 * (1 - u * .82), 9, () => [.95, .9, .82], g); } return forme(g);
}
function ronce() {
  const g = { p: [], u: [], c: [], i: [] }, r = hasard(77); for (let q = 0; q < 4; q++) { const f = q * 1.7, axe = x => v3(x, 4.35 + .95 * Math.sin(x * .17 + f) - plonge(x), 1.0 * Math.cos(x * .17 + f)), P = [], v = q & 1; for (let x = -38; x <= 38; x += 1.3) P.push(axe(x)); tuyau(P, u => .40 + .07 * Math.sin(u * 60 + q), 8, (u, w) => { const k = .5 + .5 * Math.sin(u * 9 + w + q); return v ? [.16 + .16 * k, .05 + .05 * k, .045] : [.10 + .14 * k, .12 + .04 * k, .035]; }, g);
    for (let x = -34; x < 34; x += 1.5 + r() * 1.1) { const a = axe(x), w = r() * 6.28, d = v3(.45 * (r() < .5 ? 1 : -1), Math.sin(w), Math.cos(w)).normalize(), T = [0, .35, .7, 1].map(u => a.clone().addScaledVector(d, .3 + u * 1.05).add(v3(.22 * u * u, 0, 0))); if (Math.abs(x) < 25 && a.y + d.y * 1.4 < 2.55) continue; tuyau(T, u => .20 * (1 - u) + .005, 5, u => [.34 + .3 * u, .10 + .22 * u, .05 + .1 * u], g); } } return forme(g);
}
// type : forme, matière, nombre maximal par morceau, projette une ombre
const TYPES = { tronc0: ['ecorce', 3, 0], tronc1: ['ecorce', 6, 1], tronc2: ['ecorce', 3, 0], racine: ['ecorce', 6, 1], arche: ['ecorce', 2, 1], basse0: ['ecorce', 4, 1], basse1: ['peint', 4, 1], brindille0: ['ecorce', 22, 1], brindille1: ['ecorce', 22, 1], feuille0: ['feuille', 150, 1], feuille1: ['feuille', 150, 1], feuille2: ['feuille', 130, 1], feuille3: ['feuille', 110, 1], fougere: ['fougere', 20, 1], herbe: ['herbe', 120, 1], ortie0: ['ortie', 12, 1], ortie1: ['ortie', 12, 1], ortie2: ['ortie', 26, 0], rumex0: ['rumex', 8, 1], rumex1: ['rumex', 8, 1], rumex2: ['rumex', 12, 1], pervenche0: ['pervenche', 8, 1], pervenche1: ['pervenche', 8, 1], ficaire0: ['ficaire', 14, 1], ficaire1: ['ficaire', 14, 1], mousse0: ['mousse', 130, 0], mousse1: ['mousse', 130, 0], mousse2: ['mousse', 130, 0], mousse3: ['mousse', 130, 0], caillou0: ['caillou', 22, 1], caillou1: ['caillou', 22, 1], caillou2: ['caillou', 22, 1], caillou3: ['caillou', 22, 1], caillou4: ['caillou', 22, 1], gland: ['peint', 14, 1], pigne: ['peint', 8, 1], amanite: ['peint', 14, 1], bolet: ['peint', 14, 1] };
const NOMS = Object.keys(TYPES), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = v3(), _p = v3(), _c = new THREE.Color(), _up = v3(0, 1, 0), _n = v3();
const NS = 40, XP = [1.3, 2.6, 3.9, 5.2, 6.6, 8, 9.4, 11, 13, 15, 17.5, 20, 23, 26, 29, 32, 35, 38, 41, 44, 47, 50, 53.5, 57, 61, 66, 73, 83, 98, 120, 152, 200], XS = [...XP.map(x => -x).reverse(), 0, ...XP];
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
  // construction en plusieurs fois : chaque « yield » rend la main au jeu
  * pose(i, lvl) {
    this.i = i; this.pret = false; this.g.visible = false; this.obst.length = 0; this.miel = []; const s0 = i * LONG, r = hasard(i * 7919 + 13), nx = XS.length, A = this.geo.attributes, p = v3(), a = v3(), b = v3(), nr = NS + 3, H = new Float32Array(nr * nx), X = new Float32Array(nr * nx * 3);
    for (const n of NOMS) this.L[n].count = 0;
    // le relief d'abord, avec une rangée de plus de chaque côté pour que les morceaux se raccordent
    for (let j = 0; j < nr; j++) { const s = s0 + (j - 1) / NS * LONG; for (let k = 0; k < nx; k++) { const o = j * nx + k, h = H[o] = haut(s, XS[k]); point(s, XS[k], h, p); X[o * 3] = p.x; X[o * 3 + 1] = p.y; X[o * 3 + 2] = p.z; } if (j % 3 === 2) yield; }
    for (let j = 0; j <= NS; j++) {
      const s = s0 + j / NS * LONG, S = sentiers(s), g = gue(s); for (let k = 0; k < nx; k++) {
        const x = XS[k], o = j * nx + k, q = (j + 1) * nx + k, l = q - (k ? 1 : 0), e = q + (k < nx - 1 ? 1 : 0), u = q + nx, d = q - nx; A.position.setXYZ(o, X[q * 3], X[q * 3 + 1], X[q * 3 + 2]); a.set(X[e * 3] - X[l * 3], X[e * 3 + 1] - X[l * 3 + 1], X[e * 3 + 2] - X[l * 3 + 2]); b.set(X[u * 3] - X[d * 3], X[u * 3 + 1] - X[d * 3 + 1], X[u * 3 + 2] - X[d * 3 + 2]); a.cross(b).normalize(); A.normal.setXYZ(o, a.x, a.y, a.z);
        A.uv.setXY(o, x / 34, s / 34); const w = (vn(s * .09, x * .09) - .5) * 9, pi = Math.max(1 - smooth(8, 15, Math.abs(x) + w), .9 - .9 * smooth(3.5, 9, Math.abs(x - S[0]) + w * .5), .9 - .9 * smooth(3.5, 9, Math.abs(x - S[1]) + w * .5)); A.piste.setX(o, Math.max(pi, g)); const t = .62 + .5 * vn(s * .05, x * .05 + 40); A.color.setXYZ(o, t, t, t);
      } if (j % 5 === 4) yield;
    }
    this.geo.computeBoundingSphere(); yield;
    // ---------- décor ----------
    const R = (a, b) => a + r() * (b - a), S = () => s0 + r() * LONG, cote = () => r() < .5 ? -1 : 1, sec = s => gue(s) < .2 && s > -120, libre = (s, x) => !(s > CREUX[0] - 24 && s < CREUX[1] + 24 && Math.abs(x) < 34) && !(s > FIN - 75 && Math.abs(x) < 78), op = ouv(s0 + LONG / 2), O = (t, s, x, r_, h, o = {}) => this.obst.push({ t, s, x, r: r_, h, l: r_, ...o });
    // grands arbres : au bord, et quelques-uns en pleine forêt, dont on fait le tour
    for (const [n, nb, a, b] of [['tronc0', 2, 66, 165], ['tronc1', 3, 48, 150], ['tronc2', 2, 96, 182]]) for (let q = 0; q < nb; q++) { const s = S(), x = cote() * (R(a, b) + (large(s) - DEMI) * .6); if (!(s > CREUX[0] - 80 && s < CREUX[1] + 80 && Math.abs(x) < 118) && !(s > FIN - 120 && Math.abs(x) < 150)) this.met(n, s, x, { ry: r() * 6.28, k: R(.8, 1.15), y: -1, rx: R(-.04, .04), rz: R(-.04, .04), t: R(.75, 1.1) }); }
    if (op > .98 && r() < .75) { const s = s0 + R(18, 62); if (Math.min(Math.abs(s - RUISSEAU[0]), Math.abs(s - RUISSEAU[1])) > 55 && !(s > CREUX[0] - 110 && s < CREUX[1] + 110)) { let x = 0, m = 9; for (let q = 0; q < 6; q++) { const w = cote() * R(26, 50), f = Math.max(foule(s, w), foule(s, w - 9), foule(s, w + 9)); if (f < m) { m = f; x = w; } } const k = R(.42, .66); this.met('tronc1', s, x, { ry: r() * 6.28, k, y: -.8, t: R(.8, 1.1) }); O('tronc', s, x, 21.5 * k, 99); } }
    const loin = (s, x, m = 2) => { for (const o of this.obst) if (o.t === 'tronc' && Math.hypot(o.s - s, o.x - x) < o.r + m) return false; return true; };
    // au bord : les fourrés d'avant, repoussés avec la lisière ; dedans : bosquets et clairières, les sentiers restent dégagés
    const semer = (n, nb, xa, xb, f) => { for (let q = 0; q < nb; q++) { const s = S(), x = cote() * (large(s) - DEMI + lerp(xa, xb, r() ** 1.35)); if (sec(s) && libre(s, x)) f(n, s, x); } };
    const bosq = (s, x) => vn(s * .026 + 50, x * .034 + 70), dedans = (n, nb, f, m = 0, piste = .25) => { nb *= op; for (let q = 0; q < nb; q++) { const s = S(), x = R(-1, 1) * large(s), v = bosq(s, x); if (sec(s) && libre(s, x) && (m > 0 ? v > m : v < -m || !m) && foule(s, x) < piste && loin(s, x)) f(n, s, x); } };
    const F = (n, s, x) => { const pl = foule(s, x) > .3, in_ = Math.abs(x) < large(s) - 2; this.met(n, s, x, { y: pl ? .02 : in_ ? R(.02, .25) : R(0, .7), ry: r() * 6.28, rx: pl ? 0 : in_ ? R(-.12, .12) : R(-.35, .35), rz: pl ? 0 : in_ ? R(-.12, .12) : R(-.35, .35), k: pl ? R(.35, .62) : in_ ? R(.4, .85) : R(.6, 1.15), t: R(.55, 1.15), pente: 1 }); };
    for (const [n, a, b, d] of [['feuille0', 118, 75, 62], ['feuille1', 120, 80, 62], ['feuille2', 100, 70, 52], ['feuille3', 84, 85, 30]]) { semer(n, a * (1 - .52 * op), 9, b, F); dedans(n, d, F, 0, 2); yield; } if (op < .5) for (const n of ['feuille0', 'feuille1', 'feuille2']) for (let q = 0; q < 9; q++) { const s = S(), x = R(-10, 10); if (sec(s) && libre(s, x)) F(n, s, x); }
    const P = (a, b, y = -.3) => (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: R(a, b), y, rx: R(-.1, .1), rz: R(-.1, .1), t: R(.75, 1.15) }), dense = 1 + .6 * Math.sin(i * 1.7);
    semer('fougere', 6 * dense | 0, 27, 100, P(.7, 1.25)); semer('herbe', 30, 17, 75, P(.45, 1.15)); semer('herbe', 16, 15.5, 20, P(.5, .95)); semer('fougere', 3, 19, 26, P(.6, .9)); yield; for (const n of ['ortie0', 'ortie1']) semer(n, 5 * dense, 20, 65, P(.7, 1.15)); semer('ortie2', 9, 15, 45, P(.8, 1.6)); for (const n of ['rumex0', 'rumex1', 'rumex2']) semer(n, 4, 19, 60, P(.55, .95)); if (i % 3 === 0) for (const n of ['pervenche0', 'pervenche1']) semer(n, 4, 24, 60, P(.45, .8)); if (i % 3 === 1) for (const n of ['ficaire0', 'ficaire1']) semer(n, 5, 18, 50, P(.45, .75)); yield;
    dedans('herbe', 100, P(.32, .85), .57); dedans('fougere', 13, P(.5, .9), .6); for (const n of ['ortie0', 'ortie1']) dedans(n, 12, P(.5, .9), .58); dedans('ortie2', 26, P(.7, 1.3), .44); yield; dedans('rumex2', 12, P(.18, .30), .5); for (const n of ['ficaire0', 'ficaire1']) dedans(n, 16, P(.28, .55), -.5); for (const n of ['pervenche0', 'pervenche1']) dedans(n, 6, P(.3, .55), i % 2 ? .5 : -.46); yield;
    for (let q = 0; q < 9 + 9 * op; q++) { const s = S(), x = q < 9 ? cote() * (large(s) - DEMI + R(14, 48)) : R(-1, 1) * large(s); if (sec(s) && libre(s, x) && loin(s, x, -3)) for (let k = 0; k < 28; k++) { const g = r() * 6.28, l = Math.sqrt(r()) * 5, u = x + Math.sin(g) * l; if (q < 9 || foule(s, u) < .4) this.met('mousse' + (k & 3), s + Math.cos(g) * l, u, { ry: r() * 6.28, k: R(.28, .62), y: -.5, t: R(.8, 1.2) }); } if (q % 4 === 3) yield; }
    const C = (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: r() < .12 ? R(1.8, 4) : R(.25, 1.1), t: R(.7, 1.1), pente: 1 }), c = (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: R(.15, .5), t: R(.7, 1.1), pente: 1 }); for (let k = 0; k < 5; k++) { semer('caillou' + k, 7, 14, 60, C); dedans('caillou' + k, 7, c, 0, .8); } yield;
    for (const n of ['brindille0', 'brindille1']) { semer(n, 7, 17, 60, (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: R(.6, 1.6), t: R(.7, 1), pente: 1 })); dedans(n, 7, (n, s, x) => this.met(n, s, x, { ry: r() * 6.28, k: R(.25, .5), t: R(.7, 1), pente: 1 })); } semer('gland', 3, 16, 40, P(.8, 1.1, 0)); semer('pigne', 1, 20, 50, P(.9, 1.3, 0)); for (const n of ['amanite', 'bolet']) semer(n, 1.4 * dense, 19, 45, P(.8, 1.5, -.2)); yield;
    // ---------- obstacles ----------
    const dur = [0, .12, .22][lvl], avance = clamp(s0 / FIN, 0, 1), penche = (s, x, e) => { const g = haut(s, x - e), d = haut(s, x + e), m = haut(s, x); return { y: (g + d + m) / 3, rz: Math.atan2(d - g, 2 * e) }; };
    if (i >= 2) for (let s = s0 + 6 + r() * 5; s < s0 + LONG - 13; s += R(31, 48) * (1.18 - .35 * avance - dur)) {
      const ouvert = gue(s) < .02 && s > 150 && s < FIN - 95 && serre(s) < .08; if (!ouvert || Math.abs(s - RUISSEAU[0]) < 40 || Math.abs(s - RUISSEAU[1]) < 45) continue; const W = large(s) - 4, B = (n, x, k, rr, h) => { this.met(n, s, x, { ry: r() * 6.28, k, t: R(.8, 1.1) }); O(n, s, x, rr * k, h * k); }; let d = r(), xc = 0, lg = 0;
      // un grand obstacle en travers : on glisse dessous, on saute par-dessus, ou on fait le tour
      if (d < .42) { xc = W > 40 ? R(-W + 30, W - 30) : 0; lg = 40; if (d < .19) { const q = penche(s, xc, 20); let y = -9; for (let e = -24; e <= 24; e += 3) y = Math.max(y, haut(s, xc + e) - Math.tan(q.rz) * e); this.met(r() < .6 ? 'basse0' : 'basse1', s, xc, { y: y + .15, abs: true, ry: R(-.10, .10), rz: q.rz, k: 1, t: R(.8, 1.1) }); O('basse', s, xc, 99, 9, { l: 34 }); } else if (d < .36) { const q = penche(s, xc, 22); this.met('racine', s, xc, { ry: R(-.12, .12), rz: q.rz, y: q.y, abs: true, k: 1, t: R(.75, 1) }); O('racine', s, xc, 99, 1.55, { l: 31 }); } else { this.met('arche', s, xc, { ry: R(-.15, .15), k: 1, t: R(.75, 1), y: 0 }); for (const e of [-1, 1]) O('pied', s, xc + e * 31, 5, 8); O('arche', s, xc, 0, 0, { l: 34, vide: true }); } }
      for (let x = -W + R(0, 12); x < W; x += R(17, 28)) { d = r(); if (d < .26 || lg && Math.abs(x - xc) < lg || !loin(s, x, 7)) continue; d = r();
        if (d < .17) { const l = R(1, 1.25), a = R(-.35, .35), n = r() < .5 ? 'brindille0' : 'brindille1'; this.met(n, s, x, { ry: a, k: l }); O('brindille', s, x, 7.6 * l, 1.15, { a, plat: 1 }); }
        else if (d < .55) B('caillou' + (r() * 5 | 0), x, R(1.2, 2.1 + .8 * (r() < .2)), 2.0, 1.9); else if (d < .78) { const n = r() < .5 ? 'amanite' : 'bolet'; B(n, x, R(.8, 1.15), 2.6, 9); for (let q = R(0, 3.4) | 0; q > 0; q--) this.met(n, s + R(-7, 7), x + cote() * R(5, 9), { ry: r() * 6.28, k: R(.22, .42), t: R(.8, 1.1) }); }
        else if (d < .90) B('gland', x, R(1, 1.25), 1.9, 2.5); else B('pigne', x, 1, 3.8, 5.5); } yield;
    }
    // gouttes de miellat : en file, le long d'un des trois sentiers
    if (i >= 3 && s0 < FIN - 160) { const s1 = s0 + R(8, 30), v = r() * 3 | 0, dx = R(-3, 3); if (v || i % 2) for (let k = 0; k < 4; k++) { const s = s1 + k * 8, x0 = v ? sentiers(s)[v - 1] : dx * 2.5 + Math.sin(k * .8 + i) * 2, p = pont(s, x0), x = p ? p.x : clamp(x0, -demi(s) + 2, demi(s) - 2); if (!this.obst.some(o => Math.abs(o.s - s) < Math.min(o.r, 20) + 3 && Math.abs(o.x - x) < o.l + 1.5)) this.miel.push({ s, x, id: i * 10 + k }); } }
    yield; for (const n in A) A[n].needsUpdate = true; for (const n of NOMS) { const q = this.L[n]; q.visible = q.count > 0; q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = true; if (q.count) q.computeBoundingSphere(); }
    this.niv = -1; this.pret = true; this.g.visible = true;
  }
  // détail selon la distance, en morceaux
  detail(d, qual) { if (!this.pret) return; const l = d <= (qual > 1 ? 2 : 1) && d >= -1 ? 0 : 1; if (l !== this.niv) { this.niv = l; for (const n of NOMS) { const q = this.L[n]; q.geometry = l && G[n + '_lo'] || G[n]; if (/^(gland|pigne|amanite|bolet|mousse|brindille)/.test(n)) q.visible = q.count > 0 && (!l || d < (/amanite|bolet/.test(n) ? 6 : 4) && !/mousse|gland/.test(n)); } } for (const n of NOMS) { const q = this.L[n]; q.castShadow = q.userData.o && d <= 1 && d >= -1; } }
}
export class Foret {
  constructor(scene, lvl) {
    this.sc = scene; this.lvl = lvl; this.g = new THREE.Group(); scene.add(this.g); this.m = Array.from({ length: AVANT + ARRIERE + 1 }, () => new Morceau(this.g)); this.pris = new Set();
    const un = (n, m) => { const o = new THREE.Mesh(G[n], M[m]); o.castShadow = o.receiveShadow = true; this.g.add(o); return o; };
    const c = un('creux', 'creux'), sm = (CREUX[0] + CREUX[1]) / 2; point(sm, 0, 0, c.position); c.rotation.y = cap(sm); this.creux = c;
    const f = un('souche', 'creux'); this.souche = f; point(FIN + 56, 0, -.6, f.position); f.rotation.y = cap(FIN + 40); f.traverse(o => o.isMesh);
    // branche au-dessus du ruisseau, et l'eau
    this.br = []; for (let w = 0; w < 3; w++) { const g = new THREE.BufferGeometry(), P = [], U = [], C = [], I = [], a = RUISSEAU[0] - 14, b = RUISSEAU[1] + 14, n = 60, k = 20, q = v3(); for (let i = 0; i <= n; i++) { const s = lerp(a, b, i / n), x = axePont(w, s), e = i / n; for (let j = 0; j <= k; j++) { const t = j / k * Math.PI * 2, r = (3.5 + .25 * Math.sin(t * 5 + s * .1) + .2 * Math.sin(s * .4)) * (1 - .15 * e); point(s, x + Math.cos(t) * r, -2.25 + Math.sin(t) * r - (i === 0 || i === n ? 2 : 0), q); P.push(q.x, q.y, q.z); U.push(j / k * 2, s / 40); C.push(1, 1, 1); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const o = i * (k + 1) + j; I.push(o, o + 1, o + k + 2, o, o + k + 2, o + k + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, M.creux); o.castShadow = o.receiveShadow = true; this.g.add(o); this.br.push(g); }
    { const w = this.eau = new THREE.Mesh(new THREE.PlaneGeometry(420, 104).rotateX(-Math.PI / 2), M.eau), s1 = (RUISSEAU[0] + RUISSEAU[1]) / 2; point(s1, 0, EAU, w.position); w.rotation.y = cap(s1); w.receiveShadow = true; this.g.add(w); }
    this.gm = new THREE.SphereGeometry(.85, 20, 14); this.gm.translate(0, .1, 0); this.miel = new THREE.InstancedMesh(this.gm, M.miel, 90); this.miel.castShadow = false; this.miel.frustumCulled = false; this.g.add(this.miel);
  }
  // s : joueur ; le morceau suivant se construit par petits bouts, deux millièmes de seconde par image au plus, pour ne jamais faire sauter l'image
  avance(s, tout, qual) {
    const c = Math.floor(s / LONG); do {
      if (!this.jet) { let k = c, v = null; for (const d of [0, 1, -1, 2, 3, 4, -2, 5, 6]) if (d >= -ARRIERE && d <= AVANT && !this.m.some(m => m.i === c + d)) { v = c + d; break; } const m = v !== null && this.m.find(m => m.i === null || m.i < c - ARRIERE || m.i > c + AVANT); if (!m) break; this.jet = m.pose(v, this.lvl); }
      const t0 = performance.now(); let fini = false; while (!(fini = this.jet.next().done) && (tout || performance.now() - t0 < 2)); if (fini) this.jet = null;
    } while (tout);
    for (const m of this.m) if (m.i !== null) m.detail(m.i - c, qual); this.creux.visible = Math.abs(s - CREUX[0]) < 620; this.souche.visible = s > FIN - 560; this.eau.visible = Math.abs(s - RUISSEAU[0]) < 600;
  }
  // première image de chaque forme et de chaque matière, faite sous l'écran de chargement : rien à préparer pendant la course
  chauffe(p) { const L = []; for (const n of NOMS) for (const k of [n, n + '_lo']) if (G[k]) { const q = new THREE.InstancedMesh(G[k], M[TYPES[n][0]], 1); q.setMatrixAt(0, _m.compose(p, _q.identity(), _s.setScalar(.01))); q.setColorAt(0, _c.setScalar(1)); q.castShadow = !!TYPES[n][2]; q.receiveShadow = true; q.frustumCulled = false; this.g.add(q); L.push(q); } const V = [this.creux, this.souche, this.eau]; for (const o of V) { o.visible = true; o.frustumCulled = false; } return () => { for (const q of L) { q.removeFromParent(); q.dispose(); } for (const o of V) o.frustumCulled = true; }; }
  obstacles(s, f) { for (const m of this.m) if (m.i !== null && Math.abs((m.i + .5) * LONG - s) < LONG) for (const o of m.obst) f(o); }
  gouttes(t) { let n = 0; const o = v3(); for (const m of this.m) for (const g of m.miel || []) { if (this.pris.has(g.id)) continue; point(g.s, g.x, sol(g.s, g.x) + 1.25 + .15 * Math.sin(t * 3 + g.id), o); _m.compose(o, _q.identity(), _s.set(1, 1 + .06 * Math.sin(t * 5 + g.id), 1)); if (n < 90) this.miel.setMatrixAt(n++, _m); } this.miel.count = n; this.miel.instanceMatrix.needsUpdate = true; }
  prend(s, x, y, f) { for (const m of this.m) for (const g of m.miel || []) if (!this.pris.has(g.id) && Math.abs(g.s - s) < 2.2 && Math.abs(g.x - x) < 2.3 && y < 3) { this.pris.add(g.id); f(g); } }
  remove() { this.g.removeFromParent(); for (const m of this.m) { m.geo.dispose(); for (const n of NOMS) m.L[n].dispose(); } for (const g of this.br) g.dispose(); this.eau.geometry.dispose(); this.gm.dispose(); this.miel.dispose(); }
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

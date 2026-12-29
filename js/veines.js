// Mission « Dans le sang » : le réseau de vaisseaux. Une seule fonction, sonde(), donne la distance à la paroi et le courant : elle sert au décor, aux chocs et aux tirs.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, rnd, damp } from './core.js';
export const T = { value: 0 }, POULS = { value: 0 };
// ---------- plan : foyers A, B, C reliés entre eux, puis la valvule et la grande veine ----------
export const FOYERS = [v3(-182, -12, -214), v3(206, 20, -206), v3(0, -72, -352)], RF = [41, 41, 44], VEINE = v3(0, -46, -524), RV = 60, DEPART = v3(0, 0, 16), VALVE = v3(0, -62, -428), RVA = 21, AIGUILLE = v3(0, -30, -578);
const ROUTES = [
  [[0, 0, 34, 20], [0, 3, -20, 24], [3, 4, -70, 24], [8, 0, -126, 27]],
  [[8, 0, -126, 24], [-46, 12, -160, 18], [-112, -6, -186, 16], [-182, -12, -214, 24]],
  [[8, 0, -126, 24], [70, -12, -160, 18], [138, 12, -188, 16], [206, 20, -206, 24]],
  [[8, 0, -126, 24], [14, -26, -196, 18], [-8, -56, -272, 18], [0, -72, -352, 26]],
  [[-182, -12, -214, 22], [-196, -42, -286, 15], [-122, -76, -352, 15], [-60, -78, -360, 17], [0, -72, -352, 24]],
  [[206, 20, -206, 22], [212, -20, -286, 15], [128, -62, -362, 15], [62, -72, -362, 17], [0, -72, -352, 24]],
  [[3, 8, -58, 13], [64, 52, -88, 10], [142, 62, -136, 10], [200, 50, -178, 12], [206, 24, -204, 16]],
  [[3, 0, -48, 13], [-58, -40, -84, 10], [-138, -52, -140, 10], [-178, -40, -188, 12], [-182, -16, -212, 16]],
  [[0, -72, -352, 24], [0, -64, -404, 21], [0, -61, -440, 22], [0, -46, -524, 34]]
];
const S = []; // segments : a, b, rayons, direction du courant
for (const R of ROUTES) {
  const c = new THREE.CatmullRomCurve3(R.map(p => v3(p[0], p[1], p[2])), false, 'centripetal'), n = Math.max(6, Math.round(c.getLength() / 9)), P = []; for (let i = 0; i <= n; i++) { const u = i / n * (R.length - 1), k = Math.min(Math.floor(u), R.length - 2); P.push([c.getPoint(i / n), lerp(R[k][3], R[k + 1][3], u - k)]); }
  for (let i = 0; i < n; i++) seg(P[i][0], P[i + 1][0], P[i][1], P[i + 1][1], 1);
}
function seg(a, b, ra, rb, f) { const d = b.clone().sub(a), l = d.length() || 1; S.push({ ax: a.x, ay: a.y, az: a.z, dx: d.x, dy: d.y, dz: d.z, l2: l * l, ra, rb, fx: d.x / l * f, fy: d.y / l * f, fz: d.z / l * f }); }
[...FOYERS, VEINE].forEach((p, i) => { const r = i < 3 ? RF[i] : RV; S.push({ ax: p.x, ay: p.y, az: p.z, dx: 0, dy: 0, dz: 0, l2: 1, ra: r, rb: r, fx: 0, fy: 0, fz: 0, boule: 1 }); });
// segments rangés par cases : on ne regarde que ceux qui sont tout près
const C = 24, cases = new Map(), cle = (x, y, z) => (x + 64) * 16384 + (y + 64) * 128 + z + 64;
for (const s of S) { const m = Math.max(s.ra, s.rb) + 12, lo = [0, 1, 2].map(i => Math.floor((Math.min(s['a' + 'xyz'[i]], s['a' + 'xyz'[i]] + s['d' + 'xyz'[i]]) - m) / C)), hi = [0, 1, 2].map(i => Math.floor((Math.max(s['a' + 'xyz'[i]], s['a' + 'xyz'[i]] + s['d' + 'xyz'[i]]) + m) / C)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = cle(x, y, z); let L = cases.get(k); if (!L) cases.set(k, L = []); L.push(s); } }
const VIDE = [], ou = (x, y, z) => cases.get(cle(Math.floor(x / C), Math.floor(y / C), Math.floor(z / C))) || VIDE;
// plis de la paroi
const plis = (x, y, z) => 1.15 * Math.sin(x * .115 + 1.7 * Math.sin(z * .061)) * Math.sin(y * .127 + z * .093) + .5 * Math.sin(x * .31 + y * .23) * Math.sin(z * .29 - y * .19);
const KF = 5.5;
// distance à la paroi, négative à l'intérieur du vaisseau
export function dist(x, y, z) {
  let d = 99; for (const s of ou(x, y, z)) { const px = x - s.ax, py = y - s.ay, pz = z - s.az, h = Math.min(Math.max((px * s.dx + py * s.dy + pz * s.dz) / s.l2, 0), 1), ex = px - s.dx * h, ey = py - s.dy * h, ez = pz - s.dz * h, e = Math.sqrt(ex * ex + ey * ey + ez * ez) - s.ra - (s.rb - s.ra) * h, q = Math.max(KF - Math.abs(d - e), 0) / KF; d = Math.min(d, e) - q * q * KF * .22; }
  return d > 90 ? d : d + plis(x, y, z);
}
export function pente(x, y, z, o = v3()) { const e = .35; return o.set(dist(x + e, y, z) - dist(x - e, y, z), dist(x, y + e, z) - dist(x, y - e, z), dist(x, y, z + e) - dist(x, y, z - e)).normalize(); }
// courant : suit l'axe du vaisseau le plus proche, tourne dans les foyers, plus lent près des parois
export function courant(p, o = v3()) {
  let fx = 0, fy = 0, fz = 0, w = 1e-4, m = -99, bo = null; for (const s of ou(p.x, p.y, p.z)) { const px = p.x - s.ax, py = p.y - s.ay, pz = p.z - s.az, h = Math.min(Math.max((px * s.dx + py * s.dy + pz * s.dz) / s.l2, 0), 1), ex = px - s.dx * h, ey = py - s.dy * h, ez = pz - s.dz * h, r = s.ra + (s.rb - s.ra) * h, k = 1 - Math.sqrt(ex * ex + ey * ey + ez * ez) / r; if (k <= 0) continue; if (s.boule) { bo = s; m = k; continue; } const q = k * k; fx += s.fx * q; fy += s.fy * q; fz += s.fz * q; w += q; }
  const v = 6.2 * (.75 + .6 * POULS.value) * Math.min(w * 5, 1) / w; o.set(fx * v, fy * v, fz * v); if (bo) { const k = smooth(0, .3, m) * 4.6, dx = p.x - bo.ax, dz = p.z - bo.az, l = Math.hypot(dx, dz) || 1, g = Math.min(l / 14, 1); o.multiplyScalar(1 - .75 * smooth(0, .4, m)); o.x += -dz / l * k * g; o.z += dx / l * k * g; o.y += Math.sin(p.x * .06 + T.value * .3) * k * .3; } return o;
}
export const ETAT = { ouverte: 0 };   // valvule : 0 fermée, 1 ouverte
const AX = v3(0, .06, -1).normalize();
const devant = p => (p.x - VALVE.x) * AX.x + (p.y - VALVE.y) * AX.y + (p.z - VALVE.z) * AX.z, pres = p => Math.hypot(p.x - VALVE.x, p.y - VALVE.y) < RVA + 8;
// garde une boule de rayon r à l'intérieur ; renvoie vrai si elle touchait la paroi
export function garde(p, r, v) {
  let t = false; if (ETAT.ouverte < .5 && pres(p)) { const k = devant(p); if (k > -r - 2.5 && k < 8) { p.addScaledVector(AX, -(k + r + 2.5)); if (v) { const q = v.dot(AX); if (q > 0) v.addScaledVector(AX, -q); } t = true; } }
  for (let i = 0; i < 3; i++) { const d = dist(p.x, p.y, p.z) + r; if (d <= 0) break; if (d > 60) return true; const n = pente(p.x, p.y, p.z, N1); p.addScaledVector(n, -d); if (v) { const q = v.dot(n); if (q > 0) v.addScaledVector(n, -q); } t = true; } return t;
}
const N1 = v3(), RP = v3();
export function rayon(o, d, far = 260) {
  let t = .05; for (let i = 0; i < 110 && t < far; i++) { RP.copy(o).addScaledVector(d, t); if (ETAT.ouverte < .5 && pres(RP)) { const k = devant(RP), q = d.dot(AX); if (k < 0 && q > 0 && -k / q < 1.2 + Math.abs(k) * .5) { const e = Math.max(-k / q, 0); if (e < 1.5) return { d: t + e, p: RP.clone().addScaledVector(d, e), n: AX.clone().negate(), surf: 'chair' }; } } const k = dist(RP.x, RP.y, RP.z); if (k > -.06) return { d: t, p: RP.clone(), n: pente(RP.x, RP.y, RP.z).negate(), surf: 'chair' }; t += Math.max(-k * .82, .12); } return null;
}
const SD = v3(); export const voit = (a, b) => { SD.subVectors(b, a); const l = SD.length(); if (l < .5) return true; const h = rayon(a, SD.clone().divideScalar(l), l - .4); return !h; };
// points tirés au hasard à l'intérieur, pour faire naître globules et poussières
const DEDANS = []; { let g = 11; const r = () => (g = g * 16807 % 2147483647) / 2147483647; for (const s of S) { const n = s.boule ? Math.round(s.ra * 2.2) : 9; for (let i = 0; i < n; i++) { const h = r(), R = (s.ra + (s.rb - s.ra) * h) * .86, q = v3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (q.length() > 1) continue; q.multiplyScalar(R); DEDANS.push(v3(s.ax + s.dx * h, s.ay + s.dy * h, s.az + s.dz * h).add(q)); } } }
export const auHasard = (p, a, b) => { for (let i = 0; i < 40; i++) { const k = DEDANS[Math.random() * DEDANS.length | 0], d = k.distanceTo(p); if (d > a && d < b) { const q = v3(k.x + rnd(-7, 7), k.y + rnd(-7, 7), k.z + rnd(-7, 7)); return dist(q.x, q.y, q.z) < -2 ? q : k.clone(); } } return null; };

// ---------- texture de la paroi : cellules serrées, noyaux, fibres ; calculée une fois ----------
let TX = null; function peau() {
  if (TX) return TX; const n = 512, G = 11, H = new Float32Array(n * n), D = new Uint8Array(n * n * 4), P = []; let g = 5; const r = () => (g = g * 16807 % 2147483647) / 2147483647; for (let i = 0; i < G * G; i++) P.push([(i % G + .12 + .76 * r()) / G, (Math.floor(i / G) + .12 + .76 * r()) / G, r()]);
  const id = new Float32Array(n * n), tau = Math.PI * 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let u = x / n, v = y / n; u += .012 * Math.sin(tau * (v * 3 + .3)) + .004 * Math.sin(tau * (v * 11 + u * 2)); v += .012 * Math.sin(tau * (u * 2 + .1)) + .004 * Math.sin(tau * (u * 13)); let a = 9, b = 9, c = 0; const cx = Math.floor(u * G), cy = Math.floor(v * G); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = (cx + i + G) % G, Y = (cy + j + G) % G, p = P[Y * G + X]; let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); dx = Math.min(dx % 1, 1 - dx % 1); dy = Math.min(dy % 1, 1 - dy % 1); const d = Math.sqrt(dx * dx + dy * dy * 2.1) * G; if (d < a) { b = a; a = d; c = p[2]; } else if (d < b) b = d; }
    const bo = smooth(-.05, .62, b - a), no = Math.exp(-a * a * 9), gr = Math.sin(tau * (u * 23 + 2 * Math.sin(tau * v * 3))) * Math.sin(tau * (v * 19 + 2 * Math.sin(tau * u * 2))); H[y * n + x] = .18 + bo * (.36 + .16 * c) + no * .34 + gr * .022; id[y * n + x] = c; }
  const at = (x, y) => H[((y + n) % n) * n + (x + n) % n]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, dx = (at(x + 1, y) - at(x - 1, y)) * 5, dy = (at(x, y + 1) - at(x, y - 1)) * 5, l = Math.hypot(dx, dy, 1); D[i] = 127.5 - 127.5 * dx / l; D[i + 1] = 127.5 - 127.5 * dy / l; D[i + 2] = clamp(at(x, y) * 215, 0, 255); D[i + 3] = 255 * id[y * n + x]; }
  const t = TX = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// foyers : la paroi est malade autour d'eux, puis guérit
export const MAL = { value: FOYERS.map(p => new THREE.Vector4(p.x, p.y, p.z, 1)).concat(new THREE.Vector4(VEINE.x, VEINE.y, VEINE.z, 1)) };
const MONDE = s => { s.vertexShader = 'varying vec3 vW, vWn;\n' + s.vertexShader; s.fragmentShader = 'varying vec3 vW, vWn;\n' + s.fragmentShader; };
export function chair() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0, envMapIntensity: .8 }); m.onBeforeCompile = s => {
    MONDE(s); s.uniforms.uP = { value: peau() }; s.uniforms.uT = T; s.uniforms.uB = POULS; s.uniforms.uM = MAL; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWn = normal; transformed -= normal * .42 * pow(.5 + .5 * sin(position.z * .045 + position.x * .02 + uT * 6.8), 6.); vW = transformed;');
    s.fragmentShader = 'uniform sampler2D uP; uniform float uT, uB; uniform vec4 uM[4]; float hC, mal;\n' + s.fragmentShader.replace('#include <map_fragment>', `
 vec3 aw = pow(abs(normalize(vWn)), vec3(5.)); aw /= aw.x + aw.y + aw.z; vec4 tx = texture2D(uP, vW.zy / 27.), ty = texture2D(uP, vW.xz / 27.), tz = texture2D(uP, vW.xy / 27.), tb = tx * aw.x + ty * aw.y + tz * aw.z; vec3 q = vW / 97.; vec4 g1 = texture2D(uP, q.zy) * aw.x + texture2D(uP, q.xz) * aw.y + texture2D(uP, q.xy) * aw.z; hC = tb.z;
 mal = 0.; for (int i = 0; i < 4; i++) mal = max(mal, uM[i].w * (1. - smoothstep(i == 3 ? 46. : 30., i == 3 ? 84. : 66., distance(vW, uM[i].xyz)))); mal *= smoothstep(.20, .62, g1.z + .35 * mal);
 // petits vaisseaux sous la peau : le bord des grandes cellules
 float vs = 1. - smoothstep(.20, .42, g1.z); vec3 c = mix(vec3(.26, .018, .018), vec3(.56, .105, .075), smoothstep(.15, .85, hC)); c = mix(c, vec3(.62, .20, .13), smoothstep(.55, .95, g1.z) * .45); c = mix(c, c * vec3(1.25, 1.05, .9), tb.w); c = mix(c, vec3(.16, .012, .040), vs * .62); vec3 md = mix(vec3(.05, .035, .030), vec3(.36, .33, .10), hC * hC); md = mix(md, vec3(.16, .05, .17), smoothstep(.45, .8, tb.w)); c = mix(c, md, mal * .88); diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.46, .27, hC) + mal * .14;')
      .replace('#include <normal_fragment_maps>', `{ vec3 N0 = normalize(vWn); vec3 a = tx.xyz * 2. - 1., b = ty.xyz * 2. - 1., d = tz.xyz * 2. - 1.; vec3 k = vec3(0., a.y, a.x) * aw.x + vec3(b.x, 0., b.y) * aw.y + vec3(d.x, d.y, 0.) * aw.z; vec3 e = vec3(0., g1.y * 2. - 1., g1.x * 2. - 1.) * .55; N0 = normalize(N0 + k * 1.15 + e * .5); normal = normalize((viewMatrix * vec4(N0, 0.)).xyz) * (gl_FrontFacing ? 1. : 1.); }`)
      // la lumière traverse la chair, par vagues à chaque battement
      .replace('#include <emissivemap_fragment>', `{ float on = pow(.5 + .5 * sin(vW.z * .045 + vW.x * .02 + uT * 6.8), 4.), fr = 1. - abs(dot(normalize(vViewPosition), normal)); vec3 sss = mix(vec3(.24, .016, .010), vec3(.46, .056, .026), hC) * (.36 + .26 * on + .55 * fr * fr) * (1. - vs * .7); totalEmissiveRadiance += mix(sss, sss.ggg * vec3(1.9, 2.2, .7) + vec3(.02, .004, .024) * fr, mal * .85); }`);
  }; m.customProgramCacheKey = () => 'veine'; return m;
}
// ---------- maillage : on suit la surface cube par cube (« surface nets »), puis chaque point est posé exactement dessus ----------
const attend = () => new Promise(r => setTimeout(r));
async function maille(mat, prog) {
  const h = 2, n = C / h, W = n + 2, g = new THREE.Group(), K = [...cases.keys()], V = new Float32Array(W * W * W), I = new Int32Array(W * W * W); let t0 = performance.now(), fait = 0;
  for (const k of K) {
    fait++; if (performance.now() - t0 > 30) { prog?.(fait / K.length); await attend(); t0 = performance.now(); } const z0 = (k % 128) - 64, y0 = (Math.floor(k / 128) % 128) - 64, x0 = Math.floor(k / 16384) - 64, X = x0 * C, Y = y0 * C, Z = z0 * C; if (Math.abs(dist(X + C / 2, Y + C / 2, Z + C / 2)) > C * 1.05) continue;
    for (let x = 0; x < W; x++) for (let y = 0; y < W; y++) for (let z = 0; z < W; z++) V[(x * W + y) * W + z] = dist(X + x * h, Y + y * h, Z + z * h);
    const P = [], N = [], F = [], at = (x, y, z) => V[(x * W + y) * W + z], q = v3();
    for (let x = 0; x < W - 1; x++) for (let y = 0; y < W - 1; y++) for (let z = 0; z < W - 1; z++) {
      let a = 0, sx = 0, sy = 0, sz = 0, c = 0; const E = (ax, ay, az, bx, by, bz) => { const u = at(x + ax, y + ay, z + az), v = at(x + bx, y + by, z + bz); if (u < 0 === v < 0) return; const t = u / (u - v); sx += ax + (bx - ax) * t; sy += ay + (by - ay) * t; sz += az + (bz - az) * t; c++; };
      E(0, 0, 0, 1, 0, 0); E(0, 1, 0, 1, 1, 0); E(0, 0, 1, 1, 0, 1); E(0, 1, 1, 1, 1, 1); E(0, 0, 0, 0, 1, 0); E(1, 0, 0, 1, 1, 0); E(0, 0, 1, 0, 1, 1); E(1, 0, 1, 1, 1, 1); E(0, 0, 0, 0, 0, 1); E(1, 0, 0, 1, 0, 1); E(0, 1, 0, 0, 1, 1); E(1, 1, 0, 1, 1, 1);
      const i = (x * W + y) * W + z; if (!c) { I[i] = -1; continue; } q.set(X + (x + sx / c) * h, Y + (y + sy / c) * h, Z + (z + sz / c) * h); const m = pente(q.x, q.y, q.z, N1); q.addScaledVector(m, -clamp(dist(q.x, q.y, q.z), -1, 1)); I[i] = P.length / 3; P.push(q.x, q.y, q.z); N.push(-m.x, -m.y, -m.z);
    }
    const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? F.push(a, b, c, a, c, d) : F.push(a, c, b, a, d, c); }, id = (x, y, z) => I[(x * W + y) * W + z];
    for (let x = 0; x < W - 1; x++) for (let y = 0; y < W - 1; y++) for (let z = 0; z < W - 1; z++) { const a = at(x, y, z) < 0; if (y && z && x < n && y <= n && z <= n && a !== at(x + 1, y, z) < 0) quad(id(x, y - 1, z - 1), id(x, y, z - 1), id(x, y, z), id(x, y - 1, z), !a); if (x && z && y < n && x <= n && z <= n && a !== at(x, y + 1, z) < 0) quad(id(x - 1, y, z - 1), id(x - 1, y, z), id(x, y, z), id(x, y, z - 1), !a); if (x && y && z < n && x <= n && y <= n && a !== at(x, y, z + 1) < 0) quad(id(x - 1, y - 1, z), id(x, y - 1, z), id(x, y, z), id(x - 1, y, z), !a); }
    if (!F.length) continue; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setIndex(F); o.computeBoundingSphere(); const M = new THREE.Mesh(o, mat); M.matrixAutoUpdate = false; g.add(M);
  } return g;
}
// ---------- valvule : trois voiles de chair qui s'écartent ----------
class Valvule {
  constructor(p, mat) {
    this.g = new THREE.Group(); this.g.position.copy(VALVE); this.g.quaternion.setFromUnitVectors(v3(0, 0, -1), AX); p.add(this.g); this.u = { value: 0 }; const L = [], I = [], n = 40, m = 16, R = RVA + 7; for (let k = 0; k < 3; k++) { const o = L.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) L.push(k, i / n, j / m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setIndex(I); const u = this.u, t = this.m = new THREE.MeshStandardMaterial({ color: 0xb0594a, roughness: .5, side: THREE.DoubleSide, envMapIntensity: .9 });
    t.onBeforeCompile = s => { s.uniforms.uO = u; s.uniforms.uT = T; s.uniforms.uP = { value: peau() }; s.vertexShader = `uniform float uO, uT; varying vec2 vU;
vec3 voile(vec3 q) { float a = (q.x + q.y) * 2.0943951, c = (q.x + .5) * 2.0943951, r = q.z, e = abs(q.y * 2. - 1.); float fl = sin(uT * 2.1 + q.y * 9. + q.x * 2.) * .5 * (1. - r); vec2 bo = vec2(cos(a), sin(a)) * ${R.toFixed(1)}, ce = vec2(cos(a), sin(a)) * ${R.toFixed(1)} * mix(0., .84, uO); vec2 p = mix(ce, bo, r); float cr = sin((1. - r) * 2.3) * mix(10., 15., uO); return vec3(p, -cr * (1. - .85 * e * e * e) + fl - (1. - r) * (1. - r) * 3.); }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 q0 = voile(position), q1 = voile(position + vec3(0., .012, 0.)), q2 = voile(position + vec3(0., 0., .02)); vec3 objectNormal = normalize(cross(q1 - q0, q2 - q0) + vec3(0., 0., 1e-4));').replace('#include <begin_vertex>', 'vec3 transformed = q0; vU = position.yz;'); s.fragmentShader = 'uniform sampler2D uP; varying vec2 vU;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 pU = vec2(vU.x * 1.6, vU.y * 1.1); vec4 tU = texture2D(uP, pU), gU = texture2D(uP, pU * .37 + .2); float seU = abs(vU.x * 2. - 1.), veU = 1. - smoothstep(.20, .40, gU.z); diffuseColor.rgb = mix(vec3(.34, .05, .04), vec3(.74, .33, .24), tU.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .02, .05), veU * .6); diffuseColor.rgb *= mix(1., .16, smoothstep(.78, 1., seU)) * mix(.45, 1., smoothstep(0., .22, vU.y));').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + vec3((tU.xy - .5) * 1.1 + (gU.xy - .5) * .7, 0.));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(.30, .040, .022) * (.3 + .7 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.));'); }; t.customProgramCacheKey = () => 'valve';
    const o = this.o = new THREE.Mesh(g, t); o.frustumCulled = false; this.g.add(o); ETAT.ouverte = 0; this.but = 0;
  }
  tick(dt) { ETAT.ouverte = lerp(ETAT.ouverte, this.but, damp(1.1, dt)); this.u.value = ETAT.ouverte; }
}
// ---------- globules rouges ----------
const instance = (g, m, n, p) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); p.add(o); return o; };
function disque(a, b) { const P = []; for (let i = 0; i <= b; i++) { const u = i / b * Math.PI, r = Math.sin(u), q = r * r, y = .5 * Math.cos(u) / Math.max(Math.abs(Math.cos(u)), 1e-6) * Math.sqrt(Math.max(1 - q, 0)) * (.2072 + 2.0026 * q - 1.1228 * q * q); P.push(new THREE.Vector2(r, Math.abs(Math.cos(u)) < 1e-6 ? 0 : -y)); } const g = new THREE.LatheGeometry(P.reverse(), a); g.scale(1.9, 1.9, 1.9); g.computeVertexNormals(); return g; }
const lueur = (c, k, f) => m => { m.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 aE; varying vec4 vE; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = aE; ' + (f || '')); s.uniforms.uT = T; s.fragmentShader = 'varying vec4 vE;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `{ float fr = 1. - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += vec3(${c}) * (${k}); }`).replace('#include <map_fragment>', 'diffuseColor.rgb *= .72 + .5 * vE.x;'); }; m.customProgramCacheKey = () => 'lueur' + c + k + (f || ''); return m; };
export class Globules {
  constructor(p, n) {
    const m = this.m = lueur('.62, .030, .012', '.10 + .75 * fr * fr', 'transformed.y += .22 * sin(position.x * 1.3 + uT * (1.2 + aE.x) + aE.y * 6.28) * (.4 + aE.z);')(new THREE.MeshStandardMaterial({ color: 0xb01410, roughness: .36, envMapIntensity: 1 })); this.N = n; this.o = [[30, 18], [14, 8]].map(q => { const g = disque(...q); g.setAttribute('aE', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); return instance(g, m, n, p); });
    this.L = Array.from({ length: n }, () => ({ p: v3(0, 1e4, 0), v: v3(), q: new THREE.Quaternion().random(), w: v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.5), k: 0, s: rnd(.86, 1.12), e: [Math.random(), Math.random(), 0, 0], t: 0, f: v3() })); this.i = 0; this.a = new THREE.Matrix4(); this.dq = new THREE.Quaternion();
  }
  seme(c) { for (const g of this.L) { const q = auHasard(c, 6, 118); if (q) { g.p.copy(q); g.k = 1; } } }
  // chasse : tout ce qui bouge vite (joueurs, microbes) écarte les globules
  tick(dt, cam, av, gens) {
    const n = [0, 0], fin = 1 - Math.exp(-2.2 * dt); let ne = 6; this.i++; for (let i = 0; i < this.N; i++) {
      const g = this.L[i], dx = g.p.x - cam.x, dy = g.p.y - cam.y, dz = g.p.z - cam.z, l2 = dx * dx + dy * dy + dz * dz; if (l2 > 17000) { if (ne-- <= 0) continue; const q = auHasard(cam, 72, 122); if (!q) continue; g.p.copy(q); g.k = 0; g.v.set(0, 0, 0); continue; }
      g.k = Math.min(g.k + dt * .9, 1); if ((this.i + i) % 6 === 0) { courant(g.p, g.f); const d = dist(g.p.x, g.p.y, g.p.z) + 2.6; if (d > 0) { const m = pente(g.p.x, g.p.y, g.p.z, N1); g.v.addScaledVector(m, -d * 2.5); if (d > 2) g.p.addScaledVector(m, -d * .3); } if (ETAT.ouverte < .5 && pres(g.p) && Math.abs(devant(g.p) + 5) < 6) g.v.addScaledVector(AX, -3); }
      for (const e of gens) { const x = g.p.x - e.x, y = g.p.y - e.y, z = g.p.z - e.z, r = 2.4 + e.r, d2 = x * x + y * y + z * z; if (d2 < r * r) { const d = Math.sqrt(d2) + .01, k = (r - d) / d * 26 * dt; g.v.x += x * k; g.v.y += y * k; g.v.z += z * k; g.w.x += z * k * .3; g.w.z -= x * k * .3; if (d < r * .8) { const u = (r * .8 - d) / d * .5; g.p.x += x * u; g.p.y += y * u; g.p.z += z * u; } g.e[2] = Math.min(g.e[2] + dt * 5, 1.5); } }
      g.v.lerp(g.f, fin); g.p.addScaledVector(g.v, dt); g.e[2] *= 1 - dt; const wl = g.w.length(); if (wl > .7) g.w.multiplyScalar(1 - 1.2 * dt); this.dq.setFromAxisAngle(N1.copy(g.w).divideScalar(wl || 1), wl * dt); g.q.premultiply(this.dq);
      if (dx * av.x + dy * av.y + dz * av.z < -6) continue; const o = l2 < 1300 ? 0 : 1, j = n[o]++; this.a.compose(g.p, g.q, N1.setScalar(g.s * g.k)); this.a.toArray(this.o[o].instanceMatrix.array, j * 16); const A = this.o[o].geometry.attributes.aE; A.array.set(g.e, j * 4);
    } this.o.forEach((o, i) => { o.count = n[i]; const m = o.instanceMatrix, a = o.geometry.attributes.aE; m.clearUpdateRanges(); m.addUpdateRange(0, n[i] * 16); a.clearUpdateRanges(); a.addUpdateRange(0, n[i] * 4); m.needsUpdate = a.needsUpdate = true; });
  }
}
// ---------- poussière du plasma : protéines, plaquettes, sucres ; entièrement calculée par la carte graphique ----------
export class Plasma {
  constructor(p, n = 1500) {
    const P = new Float32Array(n * 3), A = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = Math.random() * 60; A[i * 2] = Math.random(); A[i * 2 + 1] = Math.random(); } const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 2)); this.de = v3();
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: v3() }, d: { value: this.de }, h: { value: 600 }, t: T }, vertexShader: 'attribute vec2 a; uniform vec3 c, d; uniform float h, t; varying vec4 v; void main() { vec3 p = position + d * (.7 + .5 * a.x) + vec3(sin(t * .7 + a.x * 40.), sin(t * .9 + a.y * 40.), cos(t * .6 + a.x * 31.)) * .8; p = mod(p - c, 60.) - 30. + c; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float l = length(q.xyz); gl_PointSize = min((.035 + .10 * a.y * a.y * a.y) * h / max(-q.z, .3), 26.); float k = smoothstep(30., 18., l) * smoothstep(.6, 2.5, l); v = vec4(mix(vec3(1.1, .34, .16), vec3(1.2, .95, .55), step(.7, a.x)), k * (.20 + .35 * a.x)); }', fragmentShader: 'varying vec4 v; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(v.rgb, v.a * smoothstep(1., .25, r)); }' }); this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 4; p.add(this.o);
  }
  tick(dt, cam, h) { this.m.uniforms.c.value.copy(cam); this.m.uniforms.h.value = h; this.de.addScaledVector(courant(cam, N1), dt); }
}
// ---------- filaments de la paroi (glycocalyx) : ils ondulent dans le courant ----------
function filaments(p, murs, n) {
  const g = new THREE.CylinderGeometry(.012, .06, 1, 4, 5, true).translate(0, .5, 0), m = new THREE.MeshStandardMaterial({ color: 0xc4584a, roughness: .5, emissive: 0x7a1610, emissiveIntensity: .5, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = T; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 o = instanceMatrix[3].xyz; float y = position.y * position.y; transformed.x += y * (.28 * sin(uT * 1.6 + o.z * .21 + o.x * .13) + .10 * sin(uT * 3.9 + o.y)); transformed.z += y * (.35 + .24 * cos(uT * 1.3 + o.z * .17 + o.y * .2)); }'); }; m.customProgramCacheKey = () => 'fil';
  const G = new THREE.Group(), q = new THREE.Quaternion(), a = new THREE.Matrix4(), Y = v3(0, 1, 0), P = v3(), N = v3(); let tot = 0; for (const w of murs.children) tot += w.geometry.attributes.position.count; for (const w of murs.children) { const A = w.geometry.attributes, c = A.position.count, k = Math.round(n * c / tot); if (!k) continue; const o = new THREE.InstancedMesh(g, m, k); for (let i = 0; i < k; i++) { const j = Math.random() * c | 0; P.fromBufferAttribute(A.position, j); N.fromBufferAttribute(A.normal, j); q.setFromUnitVectors(Y, N.add(v3(rnd(-.4, .4), rnd(-.4, .4), rnd(-.4, .4))).normalize()); const s = rnd(1.2, 3.6); a.compose(P, q, v3(1.1, s, 1.1)); o.setMatrixAt(i, a); } o.computeBoundingSphere(); o.boundingSphere.radius += 3; G.add(o); } p.add(G); return G;
}
// petite pièce rouge et lumineuse qui sert de reflets, calculée une fois
let ENV = null; function reflets(r) { if (ENV) return ENV; const s = new THREE.Scene(), b = (x, y, z, w, h, d, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; b(0, 0, 0, 20, 14, 20, [.26, .045, .035], 1); b(0, 6.4, 0, 9, .1, 9, [1, .55, .42], 4.2); b(-8, 3, -5, .1, 2.4, 3, [1, .85, .75], 7); b(8, 2, 5, .1, 1.6, 4, [1, .42, .30], 5); b(0, -6.6, 0, 18, .1, 18, [.10, .010, .014], 1); b(3, 4, -9, 2, 1.2, .1, [1, .92, .85], 6); const p = new THREE.PMREMGenerator(r); ENV = p.fromScene(s, .02).texture; p.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return ENV; }
export class Vaisseaux {
  constructor(scene, r, qual) { this.sc = scene; this.r = r; this.q = qual; const g = this.g = new THREE.Group(); scene.add(g); scene.environment = this.env = reflets(r); scene.environmentIntensity = .55; scene.fog = new THREE.FogExp2(0x5c0d0a, .0125); scene.background = new THREE.Color(0x5c0d0a); MAL.value.forEach(m => m.w = 1); T.value = 0; }
  async monte(prog) {
    this.mat = chair(); this.murs = await maille(this.mat, prog); this.g.add(this.murs); this.valve = new Valvule(this.g); this.glo = new Globules(this.g, [260, 460, 640][this.q]); this.pla = new Plasma(this.g, [700, 1300, 1900][this.q]); this.fil = filaments(this.g, this.murs, [2500, 6500, 10000][this.q]);
    this.hemi = new THREE.HemisphereLight(0xff9a80, 0x40060a, 1.5); this.dir = new THREE.DirectionalLight(0xffc2a4, 1.5); this.dir.position.set(.3, 1, .45); this.lampe = new THREE.PointLight(0xffe2cf, 11, 95, .6); this.g.add(this.hemi, this.dir, this.lampe); return this;
  }
  tick(dt, cam, av, gens, h) {
    T.value += dt; const b = T.value * 6.8 / 6.2832 % 1; POULS.value = Math.exp(-b * 5) * smooth(0, .06, b) + .4 * Math.exp(-(((b - .32) / .07) ** 2)); this.valve.tick(dt); this.lampe.position.copy(cam).addScaledVector(av, 1.5); this.glo.tick(dt, cam, av, gens); this.pla.tick(dt, cam, h);
    // seuls les morceaux proches sont dessinés : le reste est noyé dans le plasma
    for (const G of [this.murs, this.fil]) { const L = G === this.fil ? 62 : 205; for (const o of G.children) { const s = o.boundingSphere || o.geometry.boundingSphere; o.visible = s.center.distanceTo(cam) - s.radius < L; } }
  }
  remove() { this.g.removeFromParent(); this.g.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); o.material.dispose?.(); o.isInstancedMesh && o.dispose(); } }); this.sc.fog = null; }
}
// ---------- carte des vaisseaux : cases de 7 reliées entre elles, pour trouver son chemin d'un bout à l'autre ----------
const CC = 7; let carte = null;
function relie() {
  const id = new Map(), P = [], F = [], cl = (x, y, z) => (x + 128) * 65536 + (y + 128) * 256 + z + 128, mets = (x, y, z) => { const k = cl(x, y, z); let i = id.get(k); if (i !== undefined) return i; const p = v3((x + .5) * CC, (y + .5) * CC, (z + .5) * CC); i = dist(p.x, p.y, p.z) < -2.4 ? P.length : -1; id.set(k, i); if (i >= 0) { P.push(p); F.push([x, y, z]); } return i; };
  mets(Math.floor(DEPART.x / CC), Math.floor(DEPART.y / CC), Math.floor(DEPART.z / CC)); const L = [], W = []; for (let i = 0; i < P.length; i++) { const [x, y, z] = F[i], a = [], w = []; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let t = -1; t < 2; t++) { if (!u && !v && !t) continue; const j = mets(x + u, y + v, z + t); if (j >= 0) { a.push(j); w.push([0, 5, 7, 9][Math.abs(u) + Math.abs(v) + Math.abs(t)]); } } L.push(a); W.push(w); }
  // le milieu du vaisseau coûte moins cher que ses bords
  return { id, cl, P, L, W, n: P.length, bord: P.map(p => { const d = dist(p.x, p.y, p.z); return d > -5 ? 5 : d > -9 ? 2 : 0; }), porte: P.map(p => pres(p) && Math.abs(devant(p)) < 7) };
}
export const prepareCarte = () => { carte ||= relie(); return carte.n; };
export function caseDe(p) { const x = Math.floor(p.x / CC), y = Math.floor(p.y / CC), z = Math.floor(p.z / CC), i = carte.id.get(carte.cl(x, y, z)); if (i >= 0) return i; let b = -1, m = 1e9; for (let u = -2; u < 3; u++) for (let v = -2; v < 3; v++) for (let t = -2; t < 3; t++) { const j = carte.id.get(carte.cl(x + u, y + v, z + t)); if (j >= 0) { const d = carte.P[j].distanceToSquared(p); if (d < m) { m = d; b = j; } } } return b; }
// longueur du chemin de chaque case jusqu'à p ; libre : passe même si la valvule est fermée
export function champ(p, o, libre) {
  const C_ = carte, D = o || new Int32Array(C_.n), s = caseDe(p), fer = !libre && ETAT.ouverte < .5; D.fill(1e8); if (s < 0) return D; const B = [[s]]; D[s] = 0; for (let c = 0; c < B.length; c++) { const q = B[c]; if (!q) continue; for (const i of q) { if (D[i] !== c) continue; const L = C_.L[i], W = C_.W[i]; for (let k = 0; k < L.length; k++) { const j = L[k], e = c + W[k] + C_.bord[j]; if (e < D[j] && !(fer && C_.porte[j])) { D[j] = e; (B[e] ||= []).push(j); } } } B[c] = null; } return D;
}
const suite = (i, D) => { let b = i, m = D[i]; for (const j of carte.L[i]) if (D[j] < m) { m = D[j]; b = j; } return b; };
// où aller depuis q pour descendre le champ, n cases plus loin
export function vers(q, D, n = 3) { let i = caseDe(q); if (i < 0) return null; for (let k = 0; k < n; k++) i = suite(i, D); return carte.P[i]; }
export const reste = (q, D) => { const i = caseDe(q); return i < 0 ? 1e8 : D[i] * CC / 5; };
export function trajet(q, D) { const L = []; let i = caseDe(q); for (let k = 0; i >= 0 && k < 400; k++) { L.push(carte.P[i]); const j = suite(i, D); if (j === i) break; i = j; } return L; }

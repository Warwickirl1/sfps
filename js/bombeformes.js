// L'intérieur de la bombe, première partie : matières et formes (tôles, câbles, composants, roues dentées, boîtiers). La mécanique est inventée pour le jeu.
import * as THREE from 'three';
import { v3 } from './core.js'; import { image } from './world.js';
export const alea = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const X = v3(1, 0, 0), Y = v3(0, 1, 0);
// ---------- matières ----------
const TX = {};
const carte = (n, srgb) => TX[n] ||= image(`assets/bombe/${n}.webp`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
let MAT = null;
const ECH = { acier: 9, peint: 11, circuit: 13, beton: 170, raye: 3 };   // taille d'une image, en unités
export async function matieres() {
  if (MAT) return MAT; const std = async (n, o) => { const [map, normalMap, r] = await Promise.all([carte(n, true), carte(n + '_n'), carte(n + '_r')]); return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1, vertexColors: true, ...o }); };
  const [acier, peint, circuit, beton] = await Promise.all([std('acier'), std('peint'), std('circuit'), std('beton')]), c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#b98a12'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#15130f'; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(i * 64, 128); x.lineTo(i * 64 + 32, 128); x.lineTo(i * 64 + 160, 0); x.lineTo(i * 64 + 128, 0); x.fill(); } const rt = new THREE.CanvasTexture(c); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 8;
  const S = (r, m, o) => new THREE.MeshStandardMaterial({ roughness: r, metalness: m, vertexColors: true, ...o });
  return MAT = { acier, peint, circuit, beton, raye: S(.6, .1, { map: rt, normalMap: peint.normalMap, normalScale: new THREE.Vector2(.5, .5) }), plast: S(.42, 0), gaine: S(.36, 0), cuivre: S(.27, 1), lisse: S(.2, 1), lueur: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) };
}
// ---------- assemblage : tout ce qui ne bouge pas tient dans un objet par matière ----------
const E = new THREE.Euler(0, 0, 0, 'YXZ');
export const pos = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(E.set(rx, ry, rz)), v3(s, s, s));
export class Lot {
  constructor() { this.L = {}; }
  // uv : garde les coordonnées de la forme au lieu de les projeter
  add(m, g, M = pos(0, 0, 0), c = [1, 1, 1], uv) { (this.L[m] ||= []).push([g, M, c, uv]); return this; }
  pose(gr, MT, om = true) {
    for (const [n, L] of Object.entries(this.L)) {
      const tex = ECH[n]; let nb = 0; const Q = L.map(([g, M, c, uv]) => { const h = g.index ? g.toNonIndexed() : g; nb += h.attributes.position.count; return [h, M, c, uv]; }); const P = new Float32Array(nb * 3), N = new Float32Array(nb * 3), C = new Float32Array(nb * 3), U = tex ? new Float32Array(nb * 2) : null, p = v3(), q = v3(), NM = new THREE.Matrix3(), a = [v3(), v3(), v3()]; let o = 0;
      for (const [h, M, c, uv] of Q) { const hp = h.attributes.position, hn = h.attributes.normal, hu = h.attributes.uv; NM.getNormalMatrix(M); const k = hp.count; for (let i = 0; i < k; i += 3) { for (let j = 0; j < 3; j++) { a[j].fromBufferAttribute(hp, i + j).applyMatrix4(M).toArray(P, (o + i + j) * 3); p.fromBufferAttribute(hn, i + j).applyMatrix3(NM).normalize().toArray(N, (o + i + j) * 3); C.set(c, (o + i + j) * 3); }
        if (U) { if (uv) for (let j = 0; j < 3; j++) { U[(o + i + j) * 2] = hu.getX(i + j) / tex; U[(o + i + j) * 2 + 1] = hu.getY(i + j) / tex; } else { q.subVectors(a[1], a[0]).cross(p.subVectors(a[2], a[0])); const x = Math.abs(q.x), y = Math.abs(q.y), z = Math.abs(q.z); for (let j = 0; j < 3; j++) { const w = a[j]; U[(o + i + j) * 2] = (x > y && x > z ? w.z : w.x) / tex; U[(o + i + j) * 2 + 1] = (y >= x && y >= z ? w.z : w.y) / tex; } } } } o += k; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); const me = new THREE.Mesh(g, MT[n]); if (n !== 'lueur') { me.castShadow = om; me.receiveShadow = true; } gr.add(me);
    }
    this.L = {}; return gr;
  }
}
// ---------- formes ----------
const memo = {}, garde = (k, f) => memo[k] ||= f();
// bloc aux arêtes arrondies
export const bloc = (w, h, d, b = .08) => garde(`b${w},${h},${d},${b}`, () => {
  b = Math.min(b, w / 2.01, h / 2.01, d / 2.01); const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], a = v3(); for (let i = 0; i < p.count; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)], s = c.map(x => Math.abs(x) > .4 ? Math.sign(x) : 0); a.set(...s).normalize(); p.setXYZ(i, ...c.map((x, j) => (s[j] || Math.sign(x)) * (H[j] - b) + a.getComponent(j) * b)); n.setXYZ(i, a.x, a.y, a.z); } return g;
});
export const cyl = (a, b, h, n = 18) => garde(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
export const tour = (L, n = 22) => garde('t' + n + L, () => new THREE.LatheGeometry(L.map(q => new THREE.Vector2(q[0], q[1])), n));
export const boule = (r, n = 14) => garde(`s${r},${n}`, () => new THREE.SphereGeometry(r, n, Math.round(n * .7)));
export const tore = (R, r, a = 8, b = 36) => garde(`o${R},${r},${a},${b}`, () => new THREE.TorusGeometry(R, r, a, b));
export const tuyau = (P, r, n = 7, k = 5) => new THREE.TubeGeometry(P.length > 2 ? new THREE.CatmullRomCurve3(P) : new THREE.LineCurve3(...P), Math.max(2, (P.length - 1) * k), r, n);
export const helice = (R, h, n, e, k = 16, m = 6) => garde(`h${R},${h},${n},${e},${k}`, () => { const P = []; for (let i = 0; i <= n * k; i++) { const a = i / k * Math.PI * 2; P.push(v3(Math.cos(a) * R, h * i / (n * k), Math.sin(a) * R)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n * k, e, m); });
// roue dentée à plat (axe vertical), épaisseur e, centrée ; dessus à +e/2
export const roue = (r, n, e = .8, br = 5, pl = 0) => garde(`r${r},${n},${e},${br},${pl}`, () => {
  const s = new THREE.Shape(), H = Math.min(.9, r * .16), p = (a, q) => [Math.cos(a) * q, Math.sin(a) * q], T = Math.PI * 2 / n; for (let i = 0; i < n; i++) { const a = i * T; for (const [u, q] of [[-.27, r - H], [-.15, r], [.15, r], [.27, r - H]]) { const c = p(a + u * T, q); i || u !== -.27 ? s.lineTo(...c) : s.moveTo(...c); } } s.closePath();
  if (!pl) { const a0 = r * .24, a1 = r - H - r * .16, w = r * .07; for (let i = 0; i < br; i++) { const h = new THREE.Path(), t = i / br * Math.PI * 2, d = Math.PI * 2 / br, q0 = w / a0, q1 = w / a1; h.absarc(0, 0, a1, t + q1, t + d - q1, false); h.absarc(0, 0, a0, t + d - q0, t + q0, true); h.closePath(); s.holes.push(h); } }
  const g = new THREE.ExtrudeGeometry(s, { depth: e - .16, bevelEnabled: true, bevelSize: .07, bevelThickness: .08, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -(e - .16) / 2).rotateX(-Math.PI / 2); return g;
});
// profil de la coque : murs droits puis voûte
export const profil = (W, H, h, n = 16) => { const P = [[-W / 2, 0], [-W / 2, h]]; for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); P.push([Math.cos(a) * W / 2, h + Math.sin(a) * (H - h)]); } P.push([W / 2, h], [W / 2, 0]); return P; };
const forme = P => { const s = new THREE.Shape(); P.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s; }, ex = (s, d, b = .1) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 8 });
// la peau intérieure, de z=0 à z=-L ; les faces regardent dedans
export function peau(P, L) {
  const p = [], n = [], u = []; let s = 0; const N = P.map((_, i) => { const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }); for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [q, z] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const c = q ? b : a, m = N[i + q]; p.push(c[0], c[1], -L * z); n.push(m[0], m[1], 0); u.push(s + l * q, L * z); } s += l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
// nervure : un arceau qui suit la coque
export const arceau = (W, H, h, e = .6, d = .8) => garde(`a${W},${H},${h},${e},${d}`, () => ex(forme([...profil(W + .3, H + .15, h), ...profil(W - 2 * e, H - e, h).reverse()]), d));
// cloison percée d'une porte de largeur w et de hauteur k (w=0 : pleine)
export const cloison = (W, H, h, w, k, d) => { const P = profil(W + .4, H + .2, h); return ex(forme(w ? [...P, [w / 2, 0], [w / 2, k - .8], [w / 2 - .8, k], [-w / 2 + .8, k], [-w / 2, k - .8], [-w / 2, 0]] : P), d, .08); };
// ---------- composants posés sur une plaque : y vers le haut ; renvoie [demi-largeur, hauteur, demi-profondeur] pour les chocs ----------
const M4 = (M, ...a) => M.clone().multiply(pos(...a)), ALU = [.86, .87, .88], OR = [1, .72, .30], NOIR = [.035, .037, .04], CU = [.95, .45, .22];
export const GAINES = [[.62, .035, .03], [.05, .12, .55], [.80, .50, .04], [.04, .30, .12], [.62, .62, .58], [.05, .05, .055], [.78, .20, .03]];
export const COMP = {
  resist(l, M, r, k = 1) { const c = [[.55, .40, .24], [.12, .32, .48], [.50, .42, .30]][r() * 3 | 0], q = .62 * k, L = 2.6 * k; l.add('plast', tour([[0, -L / 2], [q * .7, -L / 2], [q, -L * .42], [q, -L * .28], [q * .86, -L * .22], [q * .86, L * .22], [q, L * .28], [q, L * .42], [q * .7, L / 2], [0, L / 2]], 20), M4(M, 0, q + .45, 0, 0, 0, Math.PI / 2), c); const B = [[.45, .02, .02], [.02, .02, .02], [.7, .35, .02], [.05, .2, .45], [.75, .55, .15]]; for (let i = 0; i < 4; i++) l.add('plast', cyl(q * .885, q * .885, .22 * k, 20), M4(M, (-.42 + i * .28) * k, q + .45, 0, 0, 0, Math.PI / 2), i === 3 ? B[4] : B[r() * 4 | 0]); for (const s of [-1, 1]) l.add('lisse', tuyau([v3(s * L * .48, q + .45, 0), v3(s * (L * .5 + .3), q + .45, 0), v3(s * (L * .5 + .55), q + .2, 0), v3(s * (L * .5 + .55), 0, 0)], .09, 6, 4), M, ALU); return [L / 2 + .7, q * 2 + .45, q]; },
  condo(l, M, r, k = 1) { const q = (.9 + r() * .7) * k, h = q * (2 + r() * 1.3), c = [[.03, .05, .16], [.02, .02, .025], [.20, .05, .16], [.02, .13, .11]][r() * 4 | 0]; l.add('gaine', tour([[0, 0], [q * .94, 0], [q, .08], [q, h * .07], [q * .95, h * .10], [q, h * .13], [q, h - .12], [q * .93, h], [q * .88, h]], 26), M, c).add('lisse', tour([[q * .88, h - .01], [q * .86, h - .05], [0, h - .05]], 26), M, ALU); for (const a of [0, Math.PI / 3, -Math.PI / 3]) l.add('plast', bloc(q * 1.5, .02, .06, .01), M4(M, 0, h - .045, 0, a), NOIR); l.add('gaine', bloc(.36 * q, h * .74, .05, .02), M4(M, 0, h * .55, q - .004), [.55, .56, .56]); return [q, h, q]; },
  puce(l, M, r, k = 1) { const n = 5 + (r() * 5 | 0), L = n * .62 * k, w = 1.9 * k, h = .75 * k; l.add('plast', bloc(w, h, L, .10), M4(M, 0, h / 2 + .28, 0), NOIR).add('plast', cyl(.13, .13, .02, 14), M4(M, -w * .3, h + .285, -L * .42), [.12, .12, .12]); for (let i = 0; i < n; i++) for (const s of [-1, 1]) l.add('lisse', bloc(.42, .10, .24, .03), M4(M, s * (w / 2 + .16), h * .5 + .2, (i - (n - 1) / 2) * .60 * k), ALU).add('lisse', bloc(.10, h * .5 + .22, .22, .03), M4(M, s * (w / 2 + .34), h * .25 + .11, (i - (n - 1) / 2) * .60 * k), ALU); return [w / 2 + .4, h + .28, L / 2]; },
  ceram(l, M, r, k = 1) { const q = .85 * k, c = [[.55, .24, .05], [.05, .20, .42], [.50, .40, .10]][r() * 3 | 0], g = new THREE.SphereGeometry(1, 18, 12); l.add('gaine', g, M4(M, 0, q + .7, 0).multiply(new THREE.Matrix4().makeScale(q, q, .34 * k)), c); for (const s of [-1, 1]) l.add('lisse', cyl(.07, .07, .9, 6), M4(M, s * .4 * k, .45, 0), ALU); return [q, q * 2 + .7, .4 * k]; },
  bobine(l, M, r, k = 1) { const q = .85 * k, h = 2.1 * k; l.add('plast', cyl(q * .8, q * .8, h + .5, 18), M4(M, 0, h / 2 + .2, 0), [.06, .06, .065]).add('plast', cyl(q * 1.25, q * 1.25, .2, 24), M4(M, 0, .1, 0), NOIR).add('plast', cyl(q * 1.25, q * 1.25, .2, 24), M4(M, 0, h + .4, 0), NOIR).add('cuivre', helice(q, h, 8, .125 * k, 14), M4(M, 0, .28, 0), CU); return [q * 1.25, h + .5, q * 1.25]; },
  transfo(l, M, r, k = 1) { const w = 3 * k, h = 2.7 * k, d = 1.9 * k; for (let i = 0; i < 9; i++) l.add('acier', bloc(w, h, d / 10.5, .02), M4(M, 0, h / 2, (i - 4) * d / 9), [.55, .56, .6]); l.add('plast', bloc(w * .62, h * .62, d * 1.75, .22), M4(M, 0, h / 2, 0), [.45, .30, .05]); for (const s of [-1, 1]) for (const e of [-1, 1]) l.add('lisse', cyl(.16, .16, d * 1.12, 6), M4(M, s * w * .42, h / 2 + e * h * .42, 0, 0, Math.PI / 2), ALU); return [w / 2, h, d * .88]; },
  vis(l, M, r, k = 1) { const q = 1.0 * k; l.add('acier', tour([[q * 1.45, 0], [q * 1.45, .10], [q * 1.38, .16], [q, .17]], 24), M, [1.3, 1.3, 1.3]).add('acier', cyl(q, q * 1.04, .62 * k, 6), M4(M, 0, .17 + .31 * k, 0, r() * 3), [1.5, 1.5, 1.5]).add('acier', cyl(q * .55, q * .6, .25, 14), M4(M, 0, .25 + .62 * k, 0), [1.2, 1.2, 1.2]); return [q * 1.3, .75 * k, q * 1.3]; },
  voyant(l, M, r, k = 1) { const c = r() < .55 ? [7, .5, .2] : r() < .5 ? [.3, 5, 1.2] : [6, 2.6, .2]; l.add('lisse', cyl(.26 * k, .30 * k, .22, 12), M4(M, 0, .11, 0), ALU).add('lueur', boule(.20 * k, 10), M4(M, 0, .26, 0), c); return [.3, .4, .3]; }
};
export const COUL = { ALU, OR, NOIR, CU };
// câble isolé au bout dénudé : brins de cuivre écartés
export function dechire(l, P, r, c, al) { l.add('gaine', tuyau(P, r, 10, 6), undefined, c); const a = P.at(-1), d = a.clone().sub(P.at(-2)).normalize(); for (let i = 0; i < 9; i++) { const q = v3(al() - .5, al() - .5, al() - .5).multiplyScalar(r * 1.5), b = a.clone().addScaledVector(d, .3).add(q.clone().multiplyScalar(.45)); l.add('cuivre', tuyau([a.clone().addScaledVector(d, -.1).add(q.clone().multiplyScalar(.3)), b, a.clone().addScaledVector(d, .75 + al() * .5).addScaledVector(q, 1.3)], r * .10, 5, 3), undefined, CU); } }
// isolateur en porcelaine surmonté d'une boule de cuivre : une électrode
export function electrode(l, M, h, k = 1) { const n = Math.max(2, Math.round(h / .5)); for (let i = 0; i < n; i++) l.add('plast', tour([[.24 * k, 0], [.52 * k, .10], [.55 * k, .18], [.26 * k, .34], [.24 * k, .5]], 18), M4(M, 0, i * .5, 0), [.50, .20, .12]); l.add('cuivre', cyl(.12 * k, .12 * k, .4, 10), M4(M, 0, n * .5 + .1, 0), CU).add('cuivre', boule(.36 * k, 18), M4(M, 0, n * .5 + .5, 0), CU); return n * .5 + .5; }

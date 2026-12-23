// Les personnages : trois figurines. Toutes les formes sont fabriquées ici, à partir de blocs simples.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { R, COLORS, v3, rnd, lerp, clamp } from './core.js';
// hp : vie, mv : vitesse, s : taille, jp : saut
export const CLASSES = {
  soldat: { n: 'Soldat vert', d: 'Le classique, moulé d\'un bloc. Maintiens la touche de saut en l\'air : son parachute s\'ouvre et il plane.', hp: 120, mv: 1, s: 1, jp: 1, glide: true },
  briko: { n: 'Briko', d: 'Tout petit, très rapide, mais fragile. Il tombe en morceaux quand il est éliminé.', hp: 70, mv: 1.24, s: .78, jp: 1.03, eclats: true },
  kosmo: { n: 'Kosmo', d: 'Grande figurine en plastique épais. Plus lente, plus facile à toucher, mais elle encaisse.', hp: 185, mv: .9, s: 1.17, jp: 1 }
};
export const FIGS = Object.keys(CLASSES), okClass = c => Object.hasOwn(CLASSES, c) ? c : 'soldat';

// ---------- outils de forme ----------
const _c = new THREE.Color();
function paint(g, col) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(col); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export function bx(w, h, d, x, y, z, col, b = .018) { b = Math.min(b, w * .3, h * .3, d * .3); const s = new THREE.Shape(), X = w / 2 - b, Y = h / 2 - b; s.moveTo(-X, -Y); s.lineTo(X, -Y); s.lineTo(X, Y); s.lineTo(-X, Y); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -d / 2 + b); g.translate(x, y, z); return paint(g, col); }
export const cy = (r1, r2, h, x, y, z, col, ax = 'y', n = 18) => { const g = new THREE.CylinderGeometry(r1, r2, h, n); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
export const bl = (r, x, y, z, col, sx = 1, sy = 1, sz = 1, n = 18) => { const g = new THREE.SphereGeometry(r, n, Math.round(n * .66)); g.scale(sx, sy, sz); g.computeVertexNormals(); g.translate(x, y, z); return paint(g, col); };
export const cap = (r, l, x, y, z, col, n = 14) => { const g = new THREE.CapsuleGeometry(r, Math.max(l - 2 * r, .001), 5, n); g.translate(x, y, z); return paint(g, col); };
export const tor = (r, t, x, y, z, col, ax = 'y') => { const g = new THREE.TorusGeometry(r, t, 8, 22); if (ax === 'y') g.rotateX(Math.PI / 2); if (ax === 'x') g.rotateY(Math.PI / 2); g.translate(x, y, z); return paint(g, col); };
export const fuse = l => { const g = mergeGeometries(l); g.computeBoundingSphere(); return g; };
export const PLAST = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: 0, envMapIntensity: 1.1 });
const peg = (x, y, z, c, w = .07) => bx(w, .035, w, x, y, z, c, .008);

// ---------- figurines : mêmes repères que le soldat, donc mêmes animations ----------
const DARK = '#23262d', CREAM = '#efe6d2';
const FIG = {
  // Briko : un robot en petites briques à plots carrés
  briko: T => { const A = '#ff9d2e', B = '#2fa8a0', C = '#7a4fd0'; return {
    Pelvis: [bx(.36, .15, .25, 0, 0, 0, DARK), bx(.38, .05, .27, 0, .06, 0, A)],
    Torso: [bx(.40, .13, .26, 0, .04, 0, T), bx(.45, .14, .28, 0, .18, 0, CREAM), bx(.50, .14, .30, 0, .325, 0, T), bx(.17, .10, .03, 0, .19, -.15, DARK), bx(.035, .035, .02, -.04, .19, -.17, A, .005), bx(.035, .035, .02, .04, .19, -.17, B, .005), peg(-.19, .41, .06, T), peg(.19, .41, .06, T), peg(-.19, .41, -.06, T), peg(.19, .41, -.06, T), bx(.24, .22, .08, 0, .25, .18, C)],
    Head: [bx(.12, .05, .12, 0, .015, 0, DARK), bx(.29, .26, .28, 0, .165, 0, CREAM), bx(.06, .075, .02, -.07, .18, -.145, DARK, .004), bx(.06, .075, .02, .07, .18, -.145, DARK, .004), bx(.02, .02, .022, -.055, .20, -.15, '#ffffff', .003), bx(.02, .02, .022, .085, .20, -.15, '#ffffff', .003), bx(.13, .025, .02, .0, .095, -.145, '#c4473a', .004), bx(.30, .07, .29, 0, .30, 0, T), peg(-.075, .35, -.07, T), peg(.075, .35, -.07, T), peg(-.075, .35, .07, T), peg(.075, .35, .07, T)],
    UpperArm: [bx(.135, .13, .145, 0, -.05, 0, B), bx(.115, .15, .12, 0, -.19, 0, CREAM)], ForeArm: [bx(.12, .12, .125, 0, -.05, 0, A), bx(.105, .13, .11, 0, -.18, 0, DARK)],
    Thigh: [bx(.165, .18, .18, 0, -.09, 0, T), bx(.15, .17, .165, 0, -.29, 0, DARK)], Shin: [bx(.155, .16, .17, 0, -.08, 0, A), bx(.145, .16, .16, 0, -.27, 0, CREAM)], Foot: [bx(.175, .11, .32, 0, -.022, -.055, C), peg(0, .035, -.14, C)]
  }; },
  // Kosmo : une grande figurine d'explorateur, rotules apparentes et casque à visière
  kosmo: T => { const W = '#f4f1ea', G = '#8b93a3', A = '#ffb21a', N = '#28324a'; return {
    Pelvis: [bl(.19, 0, 0, 0, W, 1, .72, .82), tor(.17, .028, 0, .09, 0, T)],
    Torso: [cap(.205, .52, 0, .19, 0, W, 20), bl(.2, 0, .30, 0, W, 1.32, .72, .95), bx(.24, .15, .06, 0, .20, -.19, N, .02), cy(.024, .024, .03, -.065, .22, -.225, A, 'z', 12), cy(.024, .024, .03, 0, .22, -.225, '#e8483c', 'z', 12), cy(.024, .024, .03, .065, .22, -.225, '#35c27a', 'z', 12), bx(.15, .02, .02, 0, .165, -.222, W, .004), bx(.32, .36, .15, 0, .22, .22, T, .04), cy(.05, .05, .32, -.1, .24, .31, G), cy(.05, .05, .32, .1, .24, .31, G)],
    Head: [tor(.135, .035, 0, .03, 0, G), bl(.2, 0, .175, 0, W, 1, 1, 1, 24), bl(.165, 0, .175, -.062, A, 1.02, .82, .95, 22), bx(.05, .06, .30, 0, .365, .02, T, .02), cy(.035, .035, .05, .2, .17, 0, G, 'x'), cy(.035, .035, .05, -.2, .17, 0, G, 'x'), cy(.007, .007, .16, .2, .28, 0, G), bl(.022, .2, .37, 0, '#e8483c')],
    UpperArm: [bl(.095, 0, 0, 0, G), cap(.082, .3, 0, -.15, 0, W), tor(.08, .018, 0, -.12, 0, T)], ForeArm: [bl(.07, 0, 0, 0, G), cap(.078, .26, 0, -.13, 0, W), tor(.072, .022, 0, -.21, 0, T)],
    Thigh: [bl(.1, 0, 0, 0, G), cap(.108, .42, 0, -.21, 0, W)], Shin: [bl(.088, 0, 0, 0, G), cap(.098, .36, 0, -.19, 0, W), cy(.115, .13, .14, 0, -.33, 0, T)], Foot: [bl(.12, 0, .0, -.03, N, .95, .72, 1.35), bx(.2, .05, .34, 0, -.062, -.04, G, .02)]
  }; }
};
const cache = new Map();
export function figGeo(cl, slot) { const k = cl + slot; let g = cache.get(k); if (!g) { g = {}; const p = FIG[cl](COLORS[slot]); for (const n in p) g[n] = fuse(p[n]); cache.set(k, g); } return g; }
// main simple tenant l'arme, pour les personnages en blocs
export const handCol = { briko: '#ff9d2e', kosmo: '#28324a' };

// ---------- destruction en morceaux ----------
export class Shatter {
  constructor(world, objs, vel, dir, pow = 1) { this.w = world; this.o = objs.map(({ m, r }) => ({ m, r, p: m.position.clone(), v: vel.clone().multiplyScalar(.55).addScaledVector(dir, rnd(1, 3.4) * pow).add(v3(rnd(-2.2, 2.2), rnd(2.2, 5.5), rnd(-2.2, 2.2)).multiplyScalar(pow)), a: v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), s: rnd(4, 16), on: true, y0: 1 })); this.t = 0; }
  tick(dt, life) {
    this.t += dt; const q = new THREE.Quaternion(), d = v3();
    for (const o of this.o) {
      if (o.on) { o.v.y -= R.GRAVITY * dt; d.copy(o.v).multiplyScalar(dt); const l = d.length(), h = l > 1e-5 && this.w.ray(o.p, d.clone().divideScalar(l), l + o.r); if (h) { const k = o.v.dot(h.n); if (k < 0) { o.v.addScaledVector(h.n, -1.45 * k).multiplyScalar(.62); o.s *= .6; o.a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); } o.p.addScaledVector(h.n, Math.max(o.r - h.d, 0)); if (h.n.y > .6 && o.v.length() < .7) o.on = false; } else o.p.add(d); if (o.p.y < -40) o.on = false; }
      o.m.position.copy(o.p); if (o.on) o.m.quaternion.premultiply(q.setFromAxisAngle(o.a, o.s * dt)); if (life < 1) o.m.scale.setScalar(Math.max(life, .01) * (o.m.userData.s0 || 1));
    }
  }
}
// un objet composé est séparé en blocs : chaque bloc détaché part de son côté
export function pieces(geo, max = 5) { if (geo.userData.pcs) return geo.userData.pcs; const p = geo.attributes.position, n = p.count, b = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), S = b.getSize(v3()), ax = S.x > S.y && S.x > S.z ? 'x' : S.y > S.z ? 'y' : 'z', k = Math.max(1, Math.min(max, Math.round(S[ax] / .16))), L = Array.from({ length: k }, () => []), c = v3(); for (let i = 0; i < n; i += 3) { c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v3().fromBufferAttribute(p, i + j)); c.divideScalar(3); L[clamp(Math.floor((c[ax] - b.min[ax]) / S[ax] * k), 0, k - 1)].push(i); }
  return geo.userData.pcs = L.filter(l => l.length > 3).map(l => { const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { const s = geo.attributes[a].array, o = new Float32Array(l.length * 9); l.forEach((i, j) => o.set(s.subarray(i * 3, i * 3 + 9), j * 9)); g.setAttribute(a, new THREE.BufferAttribute(o, 3)); } g.computeBoundingBox(); const o = g.boundingBox.getCenter(v3()); g.translate(-o.x, -o.y, -o.z); g.computeBoundingSphere(); return { g, o, r: Math.min(g.boundingSphere.radius * .6, .2) }; }); }

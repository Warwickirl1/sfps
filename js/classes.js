// Les personnages : trois figurines. Toutes les formes sont fabriquées ici, à partir de blocs simples.
import { _t } from './lang.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs } from './plastique.js'; import { R, COLORS, v3, rnd, lerp, clamp } from './core.js';
// hp : vie, mv : vitesse, s : taille, jp : saut
export const CLASSES = {
  soldat: { n: _t('Soldat vert'), d: _t('Le classique, moulé d\'un bloc. Maintiens la touche de saut en l\'air : son parachute s\'ouvre et il plane.'), hp: 120, mv: 1, s: 1, jp: 1, glide: true },
  briko: { n: 'Briko', d: _t('Tout petit, très rapide, mais fragile. Il tombe en morceaux quand il est éliminé.'), hp: 70, mv: 1.24, s: .78, jp: 1.03, eclats: true },
  kosmo: { n: 'Kosmo', d: _t('Grande figurine en plastique épais. Plus lente, plus facile à toucher, mais elle encaisse.'), hp: 185, mv: .9, s: 1.17, jp: 1 }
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
// pavé aux arêtes arrondies et lisses ; ev : évasement vers le bas (largeur, profondeur)
export function rb(w, h, d, x, y, z, col, r = .02, ev = 0, n = 8) {
  const g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, m = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H.map(v => v * .98)); const K = n / 4;
  const f = (c, a) => { const t = Math.abs(c), i = a - r, v = t <= .5 ? t * 2 * i : i + (t - .5) * 2 * r; return Math.sign(c) * v; };
  for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => f(c, H[k])), q = a.map((v, k) => clamp(v, r - H[k], H[k] - r)), e = a.map((v, k) => v - q[k]), l = Math.hypot(...e) || 1, o = q.map((v, k) => v + e[k] / l * r), t = 1 + ev * (.5 - o[1] / h); p.setXYZ(i, o[0] * t, o[1], o[2] * (1 + (t - 1) * .5)); m.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); }
  g.translate(x, y, z); return paint(g, col);
}
// repère de matière d'une pièce (voir plastique.js)
const pt = (k, g) => { g.setAttribute('aPt', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; };
export const fuse = l => { if (l.some(g => g.attributes.aPt)) for (const g of l) if (!g.attributes.aPt) pt(0, g); const g = mergeGeometries(l); g.computeBoundingSphere(); return g; };
export const PLAST = abs();

// ---------- figurines : mêmes repères que le soldat, donc mêmes animations ----------
const DARK = '#23262d', CREAM = '#efe6d2';
const FIG = {
  // Briko : un petit bonhomme en briques jaune, tête carrée aux coins ronds, plots carrés creux, sac et casquette
  briko: T => { const J = '#ffc60c', A = '#ffb000', B = J, C = '#27408f', INK = '#08080a', PO = '#8d8576';
    // tenon creux : quatre parois fines autour d'un fond où la poussière s'est déposée
    const ten = (x, y, z, c, w = .085, h = .04) => { const t = .014, k = w / 2 - t / 2; return [rb(w, h, t, x, y, z - k, c, .005, 0, 4), rb(w, h, t, x, y, z + k, c, .005, 0, 4), rb(t, h, w - t, x - k, y, z, c, .005, 0, 4), rb(t, h, w - t, x + k, y, z, c, .005, 0, 4), pt(3, bx(w - t, .008, w - t, x, y - h / 2 + .006, z, PO, .001))]; };
    const oeil = x => pt(5, cy(.0175, .0175, .006, x, .188, -.1395, INK, 'z', 24)), sourire = (() => { const g = new THREE.TorusGeometry(.078, .0062, 6, 26, 1.75); g.rotateZ(-Math.PI / 2 - .875); g.scale(1, 1, .5); g.translate(0, .160, -.1375); return pt(5, paint(g, INK)); })();
    return {
    Pelvis: [rb(.37, .13, .245, 0, -.012, 0, DARK, .016), rb(.40, .045, .27, 0, .067, 0, A, .012)],
    Torso: [rb(.43, .215, .275, 0, .085, 0, T, .018, .10), rb(.405, .20, .262, 0, .300, 0, T, .024, .06), rb(.13, .022, .13, 0, .412, 0, INK, .006, 0, 4), pt(5, bx(.15, .085, .006, 0, .285, -.1335, CREAM, .002)), pt(5, bx(.032, .032, .006, -.036, .285, -.1365, A, .002)), pt(5, bx(.032, .032, .006, .036, .285, -.1365, B, .002)), rb(.25, .23, .085, 0, .235, .178, C, .018), ...ten(-.06, .372, .178, C, .066, .034), ...ten(.06, .372, .178, C, .066, .034)],
    Head: [rb(.145, .10, .145, 0, -.012, 0, DARK, .012), rb(.285, .255, .275, 0, .160, 0, J, .062, 0, 12), oeil(-.062), oeil(.062), sourire, rb(.298, .062, .288, 0, .302, 0, T, .022), rb(.20, .020, .085, 0, .283, -.165, T, .009), ...ten(0, .352, 0, T, .12, .044)],
    UpperArm: [rb(.135, .135, .15, 0, -.045, 0, B, .045, 0, 12), rb(.108, .17, .115, 0, -.185, 0, B, .022)], ForeArm: [cy(.056, .056, .122, 0, -.005, 0, DARK, 'x', 28), rb(.112, .15, .118, 0, -.085, 0, B, .022), rb(.088, .055, .092, 0, -.188, 0, DARK, .012)],
    ThighL: [rb(.168, .36, .185, 0, -.185, 0, T, .014)], ThighR: [pt(2, rb(.168, .36, .185, 0, -.185, 0, T, .014))], Shin: [cy(.062, .062, .160, 0, -.0, 0, DARK, 'x', 28), rb(.160, .33, .175, 0, -.185, 0, A, .014)], Foot: [pt(1, rb(.176, .105, .325, 0, -.022, -.055, C, .016)), ...ten(0, .040, -.150, C, .06, .026)]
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
export const pince = (x, y, z) => { const c = '#ffc60c', L = [rb(.095, .085, .030, 0, 0, .048, c, .013, 0, 6), rb(.030, .085, .085, -.036, 0, .006, c, .013, 0, 6), rb(.030, .085, .085, .036, 0, .006, c, .013, 0, 6), rb(.020, .085, .026, -.026, 0, -.036, c, .009, 0, 4), rb(.020, .085, .026, .026, 0, -.036, c, .009, 0, 4)].map(g => pt(4, g)); return fuse(L).translate(x, y, z); };
export const handCol = { briko: '#ffc60c', kosmo: '#28324a' };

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
  return geo.userData.pcs = L.filter(l => l.length > 3).map(l => { const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { if (!geo.attributes[a]) continue; const s = geo.attributes[a].array, o = new Float32Array(l.length * 9); l.forEach((i, j) => o.set(s.subarray(i * 3, i * 3 + 9), j * 9)); g.setAttribute(a, new THREE.BufferAttribute(o, 3)); } g.computeBoundingBox(); const o = g.boundingBox.getCenter(v3()); g.translate(-o.x, -o.y, -o.z); g.computeBoundingSphere(); return { g, o, r: Math.min(g.boundingSphere.radius * .6, .2) }; }); }

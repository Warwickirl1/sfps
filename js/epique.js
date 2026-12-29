// Passages épiques de la course : le temps ralentit et l'on voit la scène de l'extérieur, comme au cinéma. L'hôte les déclenche, tout le monde les voit ensemble.
// La vraie poursuite continue dessous ; pendant un passage personne ne peut être blessé, et la fourmi suit une trajectoire écrite. Aucune secousse de caméra. 1 unité = 5 mm.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, damp, rnd } from './core.js'; import * as F from './foret.js'; import { NEZ } from './fourmilier.js'; import { sfx } from './sfx.js';
const POUSSE = { c: [.20, .15, .10, .5], s0: .8, s1: 4.4, life: 1.0, v0: 3, v1: 11, g: -4, sp: 1.5 }, GOUTTES = { c: [.6, .68, .62, .5], s0: .3, s1: 1.3, life: .9, v0: 5, v1: 14, g: -16, sp: 1 }, ECLATS = { c: [.24, .17, .10, .8], s0: .22, s1: .16, life: 1.2, v0: 6, v1: 17, g: -26, sp: 1.3 };
const JUS = { c: [.42, .50, .10, .85], s0: .22, s1: .10, life: .9, v0: 5, v1: 14, g: -26, sp: 1.6 };
const suite = (K, t) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const [a, x] = K[i - 1], [b, y] = K[i]; return lerp(x, y, smooth(a, b, t)); };
// un bond : départ g0, durée d (temps ralenti), hauteur h ; renvoie la hauteur et la pente
const bond = (g, g0, d, h) => { const u = clamp((g - g0) / d, 0, 1); return [4 * h * u * (1 - u), u > 0 && u < 1 ? 4 * h * (1 - 2 * u) / d : 0, u > 0 && u < 1]; };
const { FIN, CREUX, RUISSEAU, EAU } = F, bas = (e, s, x, n) => { for (let i = 0; i < n; i++) { const S = s + rnd(-6, 6), X = x + rnd(-6, 6); e.co.fx.a.emit(2, F.point(S, X, F.sol(S, X) + .2), v3(0, 1, 0), i % 3 ? POUSSE : ECLATS); } };
// s : où ; fixe : lié au décor ; d : durée réelle ; k : allure du temps ; v : vitesse de la fourmi
// va(e, g) : hauteur, glissade ; bete(e, g) : fourmilier ; cam(e, u, g) : [recul s, x, hauteur, visée s, x, hauteur, champ] autour de la fourmi (ou « abs » : dans la forêt)
export const PASSAGES = [
  { n: 'langue', s: 470, d: 3.5, v: 46, k: [[0, .9], [.35, .24], [2.5, .24], [2.9, 1], [3.5, 1]],
    va: (e, g) => ({ h: bond(g, .10, .86, 6.6) }), bete: (e, g) => { const p = e.p, k = smooth(.16, .34, g) * (1 - smooth(.58, .80, g)); return { s: p.s - 30, x: e.x - 2, v: 44, tx: e.x, ty: 5, vif: 7, fixe: 1, lg: k > .02 ? { a: F.point(p.s + 9, e.x + lerp(-3, 2.5, smooth(.3, .6, g)), F.sol(p.s + 9, e.x) + .9), k } : null }; },
    suit: .5, cam: (e, u) => [lerp(9, 5, u), lerp(10.5, 12, u), lerp(1.6, 2.6, u), -4, -1, 4.2, 52], sons: [[.16, 'b_spit', 3], [.36, 'b_splat', 0], [.47, 'b_die', 4], [.80, 'b_bite', 3], [.98, 'land', -8]],
    // la langue nous rate et repart avec une autre fourmi
    proie(e, g) { const l = e.B.lg, s = e.p.s + 9, x = e.x + 2.5; if (g < .46) return { n: 'fourmi', p: F.point(s, x, F.doux(s, x)), a: F.cap(s) }; return l && l.k > .06 ? { n: 'fourmi', p: e.co.bete.nez.clone().lerp(l.a, l.k), a: F.cap(s) + .6 * Math.sin(g * 38), r: .5 * Math.sin(g * 47), t: .4, agite: 1 } : null; }, une: { .34: e => bas(e, e.p.s + 8, e.x, 9) } },
  { n: 'ruisseau', s: 876, fixe: 1, d: 4.3, v: 58, k: [[0, 1], [.35, .9], [.7, .27], [3.0, .27], [3.6, 1], [4.3, 1]], lane: x => x < 0 ? -20 : 20, debut(e) { for (const q of e.co.vie.lib.L) { q.w = 6; q.ts = rnd(912, 975); q.tx = e.x - e.cote * rnd(6, 26); q.ty = EAU + rnd(4, 13); q.s = q.ts; q.x = q.tx; } },
    // d'une rive à l'autre, au-dessus de l'eau
    va(e, g) { const a = 890, b = 990, u = clamp((e.p.s - a) / (b - a), 0, 1), h = u > 0 && u < 1; return { y: h ? lerp(F.doux(a, e.x), F.doux(b, e.x), u) + 4 * 10 * u * (1 - u) : null, pente: h ? (40 * (1 - 2 * u) + F.doux(b, e.x) - F.doux(a, e.x)) / (b - a) * 58 : 0, vol: h }; },
    bete: (e, g) => ({ s: Math.min(842 + 44 * g, 903), x: e.x, v: g < 1.35 ? 44 : 0, tx: e.x, ty: lerp(12, 24, smooth(.5, 1.4, g)), vif: 4, haut: 0 }),
    cam: (e, u) => ({ abs: [Math.max(lerp(934, 946, u), e.p.s + 7), e.x + e.cote * lerp(14, 9, u), EAU + lerp(5, 8.5, u), e.p.s - 5, e.x, lerp(EAU + 4, e.p.y, .85), 60] }), sons: [[.25, 'b_leap', -4], [.55, 'b_roar', 3], [1.35, 'plouf', 2]], une: { 1.3: e => { for (let i = 0; i < 26; i++) e.co.fx.a.emit(2, F.point(904 + rnd(-6, 8), e.x + rnd(-14, 14), EAU + .3), v3(0, 1, 0), GOUTTES); } } },
  { n: 'pattes', s: 1400, d: 3.6, v: 56, k: [[0, .9], [.3, .26], [2.5, .26], [3.0, 1], [3.6, 1]],
    va: (e, g) => ({ h: bond(g, .36, .72, 4.2) }), bete(e, g) { const v = 40; if (!e.ph0) { e.ph0 = 1; const b = e.co.bete; b.ph = (((.73 - .34 / (38 / v / .58)) % 1) + 1) % 1; } return { s: e.s0 + 66 + .34 * 56 + v * (g - .34), x: e.x + 5, v, tx: e.x + 2, ty: 21, vif: 3 }; },
    cam: (e, u) => [lerp(13, 9, u), lerp(7, 5.5, u), lerp(1.6, 2.4, u), -7, -2.2, lerp(5.2, 4.2, u), 60], sons: [[.33, 'b_slam', 4], [.34, 'boum', 0], [.345, 'b_die', 3], [.4, 'b_roar', 0]],
    // un autre insecte finit sous la patte
    proie(e, g) { if (g > .335) return null; const s = e.s0 + 22 - (.335 - g) * 40, x = e.x - 7.5; return { n: e.co.pro.pret ? 'cafard' : 'coccinelle', p: F.point(s, x, F.doux(s, x)), a: F.cap(s) }; }, une: { .335: e => { bas(e, e.s0 + 22, e.x - 7.5, 22); e.co.fx.a.emit(20, F.point(e.s0 + 22, e.x - 7.5, F.sol(e.s0 + 22, e.x - 7.5) + 1), v3(0, .8, 0), JUS); e.co.vie.tombe(F.point(e.p.s + 20, e.x, 0), 9); } } },
  { n: 'rondin', s: 1990, fixe: 1, d: 4.3, v: 50, k: [[0, 1], [.5, 1], [.8, .26], [3.3, .26], [3.8, 1], [4.3, 1]], lane: () => 0, debut(e) { for (const q of e.co.vie.coc.L) if (q.s > 2030 && q.s < 2110) q.s += 90; },
    va: (e, g) => ({ gl: e.p.s > 2022 && e.p.s < 2060 }), bete(e, g) { const s = Math.min(e.p.s - 17, 2037), t = clamp((g - .95) / .16, 0, 1) * (1 - smooth(1.28, 1.42, g)); return { s, x: 0, v: s < 2036 ? 46 : 0, tx: Math.sin(g * 9) * 1.6, ty: 4.6, vif: 6, fixe: 1, lg: t > .02 ? { a: F.point(Math.min(e.p.s - 4.5, 2068), .8 * Math.sin(g * 7), F.sol(2060, 0) + 2.2), k: t } : null }; },
    cam: (e, u) => ({ abs: [Math.max(2059, e.p.s + lerp(11, 8.5, u)), lerp(2.6, 1.4, u), F.sol(2060, 1) + lerp(2.4, 3.2, u), e.p.s - 14, -.4, F.doux(e.p.s, 0) + 3.4, 58] }), sons: [[.45, 'slide', -4], [.85, 'b_slam', 4], [.95, 'b_spit', 3], [1.1, 'b_roar', 2]], une: { .9: e => { bas(e, 2041, 0, 24); } } },
  { n: 'arbre', s: 2850, d: 3.9, v: 54, k: [[0, 1], [.25, .8], [.6, .28], [2.9, .28], [3.3, 1], [3.9, 1]],
    va: (e, g) => ({ gl: g > .5 && g < 1.12 }), bete: (e, g) => ({ s: Math.min(e.p.s - 36, e.sT - 17), x: e.x * .9, v: g < 1.2 ? 46 : 0, tx: e.x, ty: lerp(12, 20, smooth(1, 1.3, g)), vif: 4 }), debut(e) { e.sT = e.s0 + 54 * 1.02 - 6.5; e.co.arbre(e.sT, e.x + e.cote * 36, e.cote); }, geste: (e, g) => e.co.chute(clamp((g - .12) / .90, 0, 1)),
    cam: (e, u) => ({ abs: [e.sT + lerp(23, 19, u), e.x - e.cote * lerp(8, 5.5, u), F.doux(e.sT + 21, e.x - e.cote * 7) + lerp(2.0, 1.5, u), lerp(e.p.s - 4, e.sT + 2, smooth(.2, .75, u)), e.x + e.cote * lerp(4, 0, u), F.doux(e.sT, e.x) + lerp(9, 4.6, smooth(.2, .8, u)), 60] }), sons: [[.1, 'h_grince', 2], [1.02, 'b_slam', 6], [1.03, 'boum', 2], [1.3, 'b_roar', 0]], une: { 1.02: e => { for (let x = -34; x < 34; x += 4) bas(e, e.sT, e.x + x, 4); e.co.vie.tombe(F.point(e.sT + 8, e.x, 0), 16); } } },
  { n: 'papillons', s: 3650, d: 4.0, v: 48, k: [[0, .9], [.35, .25], [3.0, .25], [3.4, 1], [4.0, 1]],
    va: (e, g) => ({ h: bond(g, .12, 1.0, 9.5) }), bete: e => ({ s: e.p.s - 46, x: e.x - e.cote * 5, v: 44, tx: e.x, ty: 22, vif: 3 }), debut(e) { for (const t of e.co.vie.pap) for (const q of t.L) { q.s = e.s0 + 8 + rnd(0, 52); q.x = e.x - e.cote * rnd(4.5, 17); q.y = rnd(5, 15); q.a = rnd(-.5, .5); q.h = undefined; q.fu = 1; } },
    cam: (e, u) => [lerp(13, 3, u), -lerp(9, 13, u), lerp(1.8, 3.4, u), lerp(-3, 1, u), 0, 3.8, 50], suit: .8, sons: [[.1, 'b_leap', -4], [.5, 'b_heal', -12], [1.12, 'land', -8]] },
  { n: 'nid', s: FIN - 62, fixe: 1, d: 3.7, v: 46, k: [[0, 1], [.3, .8], [.6, .25], [2.8, .25], [3.2, 1], [3.7, 1]], lane: () => 0, fin: 1,
    va: (e, g) => ({ h: bond(g, .42, .78, 6.5) }), bete: (e, g) => { const k = smooth(.55, .72, g) * (1 - smooth(.86, 1.02, g)); return { s: e.p.s - lerp(34, 13, smooth(.2, .8, g)) - 14 * smooth(.95, 1.3, g), x: -1.5, v: 44, tx: 0, ty: lerp(7, 3.6, smooth(.3, .8, g)), vif: 7, fixe: 1, lg: k > .02 ? { a: F.point(e.p.s - 4, .5, e.p.y + .3), k } : null }; },
    suit: .45, cam: (e, u) => { const s = lerp(15, 9, u); return [s, lerp(6.5, -.6, smooth(FIN - 36, FIN - 18, e.p.s + s)), lerp(1.4, 3.0, u), -6, -.6, 4.2, 56]; }, sons: [[.42, 'b_leap', -4], [.58, 'b_spit', 3], [.8, 'b_bite', 3], [.95, 'b_roar', 2]] }];
// couloir sans tronc ni caillou pour toute la trajectoire, le plus près possible du joueur ; null s'il n'y en a pas
export function voie(foret, c, s, x) {
  if (c.lane) return c.lane(x); const L = [], b = s + c.v * 1.7 + 8, D = F.demi(s + 40) - 14; for (const q of [s, s + 70, s + 120]) foret.obstacles(q, o => { if (!o.vide && o.s > s - 4 && o.s < b && !L.includes(o)) L.push(o); });
  let m = null, bs = 1e9; const S = F.sentiers(s + 45), C = [0, 3, -3, S[0], S[1]]; for (let i = -10; i <= 10; i++) C.push(x + i * 4); for (const y of C) { if (Math.abs(y) > D) continue; if (L.some(o => Math.abs(y - o.x) < (o.t === 'tronc' ? o.r + 9 : o.t === 'basse' || o.t === 'racine' ? o.l + 2 : o.r + 2.6))) continue; const n = Math.abs(y - x) * .3 + 12 * Math.min(Math.abs(y) / 9, Math.abs(y - S[0]) / 6, Math.abs(y - S[1]) / 6, 1.5); if (n < bs) { bs = n; m = y; } } return m;
}
export class Epique {
  constructor(co, n, p, s, x) {
    this.co = co; this.c = PASSAGES[n]; this.p = p; this.s0 = s; this.x = x; this.r = this.g = 0; this.fait = new Set(); this.moi = co.moi === p; this.base = F.doux(s, x); this.rac = 0; this.d = 14; const y = co.bete; this.sv = [y.ph, y.haut]; y.y0 = undefined; y.xc = undefined;
    this.cote = x > 0 ? -1 : 1; if (p === co.moi) { p.s = s; p.x = x; p.cp = p.px = p.tr = 0; p.gl = p.gi = 0; } co.A = null; this.c.debut?.(this); this.B = this.c.bete(this, 0); y.vise.x = this.B.tx; y.vise.y = this.B.ty; sfx.play('h_souffle', -5, .04); sfx.play('h_choc', -9, .06); sfx.lent(1);
    { const V = co.vie, k = this.cote; for (const l of [V.sau, V.coc, V.esc, V.che]) for (const q of l.L) if (Math.abs(q.s - s - 45) < 55 && (q.x - x) * k > 1.5) { q.s = -500; q.vol = false; } }   // aucune bestiole devant l'objectif
    const h = document.getElementById('hud'); h.classList.add('ral'); this.bar = document.createElement('div'); this.bar.id = 'epb'; h.append(this.bar);
  }
  // temps de la scène : renvoie la durée ralentie de l'image
  temps(dt) { this.r += dt; const q = dt * suite(this.c.k, this.r); this.g += q; for (const [t, n, db] of this.c.sons) if (this.g >= t && !this.fait.has(n + t)) { this.fait.add(n + t); sfx.at(n, /land|leap|slide|heal/.test(n) ? this.p.b.p : this.co.bete.nez, db, 16, .05); } for (const t in this.c.une || {}) if (this.g >= +t && !this.fait.has(t)) { this.fait.add(t); this.c.une[t](this); } if (this.r > this.c.d - .75) sfx.lent(0); return q; }
  get fini() { return this.r >= this.c.d; }
  // la fourmi du héros suit sa trajectoire
  mene(p, dt) {
    const V = this.c.v, q = this.c.va(this, this.g), y0 = Math.max(F.doux(p.s, p.x), EAU - 1.1); p.s += V * dt; p.x = this.x; p.v = p.vs = V; p.vx = p.cp = 0; p.el = true; p.im = 1; p.choc = 0; p.gl = q.gl ? .2 : 0; const h = q.h ? q.h[0] : 0, vol = q.vol ?? !!q.h?.[2], sol = p.sol; p.y = q.y ?? y0 + h; p.vy = q.pente ?? (q.h ? q.h[1] : 0); p.sol = !vol; p.h = p.y - y0;
    if (vol !== !sol) bas(this, p.s, p.x, 5); p.f.yaw = F.cap(p.s); p.f.pitch = this.c.n === 'nid' ? 0 : -.05; p.f.jump = false;
  }
  tick(dt) { this.B = this.c.bete(this, this.g); this.c.geste?.(this, this.g); this.base = lerp(this.base, F.doux(this.p.s, this.p.x), damp(3, dt)); return this.B; }
  // l'insecte qui n'a pas notre chance
  dessine(dt, zoo) { const q = this.c.proie?.(this, this.g); if (!q) return; this.pb ||= { p: v3(), q: new THREE.Quaternion(), v: v3(), id: 70, stT: 0, ph: 0 }; this.co.pro.montre(q.n, this.pb, q.p, new THREE.Quaternion().setFromEuler(new THREE.Euler(q.t || 0, q.a, q.r || 0, 'YXZ')), dt, zoo, q.agite); }
  // caméra ; raccord : elle plonge ensuite derrière les yeux du cavalier
  cam(c, dt) {
    const p = this.p, u = smooth(0, 1, clamp(this.r / this.c.d, 0, 1)), q = this.c.cam(this, u, this.g), P = v3(), A = v3(); let f; if (q.abs) { const [s, x, y, S, X, Y, v] = q.abs; F.point(s, x, y, P); F.point(S, X, Y, A); f = v; } else { const [s, x, y, S, X, Y, v] = q, k = this.c.suit ? Math.max(0, p.y - this.base) * this.c.suit : 0; F.point(p.s + s, p.x + x * -this.cote, this.base + y + k, P); F.point(p.s + S, p.x + X, this.base + Y + k * 1.1, A); f = v; }
    const [s, x] = F.versSX(P, p.s), sol = Math.max(F.doux(s, x) + .9 - P.y, 0); this.leve = lerp(this.leve ?? sol, sol, damp(5, dt)); P.y += this.leve; P.y = Math.max(P.y, F.haut(s, x) + .35); this.d = P.distanceTo(p.b.p); const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(P, A, v3(0, 1, 0))), fin = this.moi && !p.mort; this.dos ??= 0; if (!this.rac) this.dos = Q.angleTo(c.quaternion) > 1.1 ? 1 : 0;   // vue de face : coupe franche, comme au cinéma ; vue de dos ou de côté : la caméra glisse
    const r = this.rac = !fin ? 0 : this.dos ? (this.r > this.c.d - .42 ? 1 : 0) : smooth(this.c.d - .6, this.c.d, this.r); if (r > .5) this.rideau(); c.position.lerp(P, 1 - r); c.quaternion.slerp(Q, 1 - r); c.fov = lerp(f, c.fov, r); c.updateProjectionMatrix();
  }
  rideau() { if (this.ouvert) return; this.ouvert = true; document.getElementById('hud').classList.remove('ral'); const b = this.bar; b.classList.add('va'); setTimeout(() => b.remove(), 260); }
  remove() { if (this.mort) return; this.mort = true; sfx.lent(0); this.rideau(); const y = this.co.bete; if (y) { y.y0 = y.xc = undefined; y.haut = 0; } }
}

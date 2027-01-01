// Cinématique d'ouverture de la course à dos de fourmi : la forêt paisible, les fourmis qui se figent, puis le fourmilier. Jouée dans la vraie forêt de la course.
// Temps des plans, répliques et bande-son : js/ouverturedata.js, écrit par outils/course/film/son.py. 1 unité = 5 mm.
import { _t } from './lang.js';
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, damp, rnd, fwd, wrap } from './core.js'; import * as F from './foret.js'; import { sfx } from './sfx.js'; import { OUV } from './ouverturedata.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }, QUI = { r: ['Radio', ''], c: [_t('Cavalier'), 'morel'] }, eul = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const NOMS = Object.keys(OUV.plans), POUSSE = { c: [.20, .15, .10, .5], s0: .5, s1: 2.6, life: 1.1, v0: 2, v1: 7, g: -5, sp: 1.6 };
export const DUREE = OUV.duree, prepare = () => sfx.film(OUV.son);
export class Ouverture {
  constructor(co, reste = DUREE) {
    this.co = co; this.t0 = performance.now() - (DUREE - reste) * 1000; this.u = 0; this.bs = sfx.piste(OUV.son); this.muet = sfx.muet; sfx.muet = true; this.fait = new Set(); this.nom = ''; this.lg = null;
    const I = $('intro'); I.textContent = ''; this.noir = el('u', 'noir'); this.noir.style.opacity = 1; this.ti = el('h1', 'ti', _t('Course à dos de fourmi')); this.st = el('q', 'st'); this.da = el('q', 'da'); this.da.append(el('b', '', _t('La forêt')), el('span', '', _t('À 25 mètres du nid'))); I.append(this.da, el('u', 'bande'), this.noir, this.ti, this.st); I.classList.add('cine', 'parle'); $('hud').classList.add('ent');
    this.Z = co.vie.fou.map((q, i) => ({ b: q.b, i, s: 0, x: 0, v: 0, a: 0, y: null }));
  }
  // une seule fois par repère
  une(k, t, f) { if (this.u >= t && !this.fait.has(k)) { this.fait.add(k); if (this.u < t + .5) f(); } }
  tick(dt) {
    const u = this.u = Math.min((performance.now() - this.t0) / 1000, DUREE), P = OUV.plans, R = OUV.rep, i = Math.max(NOMS.findLastIndex(n => u >= P[n]), 0), pl = NOMS[i], a = P[pl], b = NOMS[i + 1] ? P[NOMS[i + 1]] : DUREE; this.w = u - a; this.k = clamp(this.w / (b - a), 0, 1); const neuf = this.nom !== pl; this.nom = pl; this.bs?.cale(u);
    const co = this.co, M = co.moi, f = M.f, B = co.B, by = co.bete, w = this.w, k = this.k; if (neuf) this.place(pl); B.v = 0; B.x = 0; this.tete = { tx: 0, ty: 14, vif: 2.6, v: 0 }; this.lg = null; M.b.look = undefined; M.cab = 0;
    // le cavalier : il regarde sa fourmi, puis les autres, puis derrière lui
    let y = 0, p = 0; if (pl === 'foret' || pl === 'titre') { y = .35 * Math.sin(u * .7); p = .05; } else if (pl === 'fourmi') { p = lerp(.05, -.62, smooth(.1, .8, w)); y = -.12; } else if (pl === 'nom') { p = lerp(-.62, .12, smooth(1.5, 2.1, w)); } else if (pl === 'arret' || pl === 'sol') y = -.5 * smooth(1.6, 2.2, w + (pl === 'sol' ? 3 : 0)); else if (pl === 'retourne') { const r = 1 - smooth(1.75, 2.35, w); y = 2.35 * r; p = .30 * r; } this.y = lerp(this.y ?? y, y, neuf ? 1 : damp(9, dt)); f.yaw = F.cap(M.s) + this.y; f.pitch = p;
    if (pl === 'nom') M.b.look = this.cp || undefined; else if (pl === 'arret' && u > R.stop) M.b.look = F.point(M.s - 40, M.x - 8, 8); if (pl === 'galope') M.cab = .55 * smooth(.1, .5, w) * (1 - smooth(.85, 1.25, w));
    // le fourmilier
    if (pl === 'patte') { const v = 12; B.v = v; B.s = 55 + v * (u - R.pose); B.x = 9; Object.assign(this.tete, { tx: 9, ty: 20, v }); if (neuf) { by.ph = (((.73 - (R.pose - u) / (38 / v / .58)) % 1) + 1) % 1; by.xc = 9; } }
    else if (pl === 'langue') { const v = 9; B.v = v; B.s = -20 + v * w; const h = u - R.coup, q = this.Z[0], c = F.point(q.s, q.x, F.sol(q.s, q.x) + 1); Object.assign(this.tete, { tx: q.x, ty: 6, vif: 7, v }); if (h > -.08) { const kk = h < .06 ? smooth(-.08, .06, h) : 1 - smooth(.16, .62, h); this.lg = { a: c, k: kk }; if (h >= .06) { this.pris = lerp(0, 1, kk); this.but = c.clone(); } } }
    else if (pl === 'retourne') { B.s = lerp(8, 15, smooth(0, 1, k)); B.v = 6; Object.assign(this.tete, { tx: M.x - 1, ty: lerp(17, 11, smooth(.3, 2.2, w)), vif: 3, v: 6 }); }
    else if (pl === 'galope') { B.s = 14; Object.assign(this.tete, { tx: M.x, ty: 15 }); } else B.s = -120;
    if (neuf) { by.y0 = undefined; by.vise.x = this.tete.tx; by.vise.y = this.tete.ty; if (pl !== 'patte') by.xc = B.x; }
    // le sol tremble : poussière et feuilles, sans secouer la caméra
    const saute = (s, x, n) => { for (let j = 0; j < n; j++) { const S = s + rnd(-9, 9), X = x + rnd(-9, 9); co.fx.a.emit(2, F.point(S, X, F.sol(S, X) + .1), v3(0, 1, 0), POUSSE); } }; for (const [r, n] of [['b1', 10], ['b2', 20]]) this.une(r, R[r], () => { saute(72, 0, n); co.vie.tombe(F.point(66, 0, 0), n / 2); for (const z of this.Z) z.h = .8 + rnd(.6); }); this.une('pose', R.pose + .03, () => { saute(-8, -3, 34); co.vie.tombe(F.point(-30, 0, 0), 12); });
    this.texte(u); this.noir.style.opacity = 1 - smooth(P.foret - .55, P.foret + .7, u); this.ti.style.opacity = smooth(.15, .5, u) * (1 - smooth(P.foret - .1, P.foret + .45, u)); this.da.style.opacity = smooth(P.foret + .9, P.foret + 1.5, u) * (1 - smooth(P.fourmi - .7, P.fourmi - .1, u));
  }
  texte(u) { const q = OUV.dit.find(q => u >= q.t - .05 && u < q.t + q.d + .4); if (q !== this.qd) { this.qd = q; if (q) { const [n, c] = QUI[q.q]; this.st.textContent = ''; this.st.append(el('b', c, n), _t(q.x)); } } this.st.style.opacity = q ? 1 : 0; }
  // les autres fourmis au début de chaque plan
  place(pl) {
    for (const z of this.Z) { const i = z.i; z.y = null; z.h = 0; z.a = 0; z.b.st = 'marche'; z.b.look = undefined; z.v = 0; z.vis = true;
      if (pl === 'titre') { z.s = 66 + i * 8.5; z.x = (i % 2 ? 3.4 : -3.2) + Math.sin(i * 7) * 1.2; z.v = 5.5; } else if (pl === 'foret') z.v = 5.5; else if (pl === 'arret') { z.s = 57 + i * 5.6; z.x = -3.4 + (i % 3) * 1.7 + Math.sin(i * 5) * .7; z.v = 7; } else if (pl === 'sol') { z.s = 66 + i * 3.6; z.x = -5.5 + ((i * 3) % 7) * 1.7; z.a = z.fa = 0; } else if (pl === 'langue') { z.s = 6 - (i ? -6 - i * 7 : 0); z.x = i ? (i % 2 ? 1 : -1) * (4 + i) : 0; z.v = i ? 26 : 13; } else z.vis = false; }
    this.pris = undefined;
  }
  // dessinées avec les fourmis des joueurs
  fourmis(dt, zoo, world) {
    const u = this.u, R = OUV.rep, pl = this.nom; for (const z of this.Z) {
      if (!z.vis) continue; const b = z.b, i = z.i; if (pl === 'arret') { const st = R.stop + i * .035; z.v = u > st ? lerp(z.v, 0, damp(16, dt)) : 7; if (u > st + .55 + i * .06) b.look = F.point(z.s - 40, z.x - 14, 14); }
      if (pl === 'sol') { b.look = F.point(z.s - 40, z.x, 14); const e = u - R.fuite - i * .05; if (e > 0) { b.look = undefined; z.v = lerp(z.v, 34, damp(7, dt)); z.a = lerp(z.a, [-.4, .05, -.15, .02, -.3, -.55, -.08][i], damp(6, dt)); } }
      z.s += z.v * Math.cos(z.a) * dt; z.x += z.v * Math.sin(z.a) * dt; const g = F.doux(z.s, z.x), a = F.cap(z.s); z.y = z.y === null ? g : lerp(z.y, g, damp(18, dt)); z.h = (z.h || 0) * Math.exp(-7 * dt); F.point(z.s, z.x, z.y + (z.h > .05 ? z.h * .5 : 0), b.p); b.q.copy(eul(Math.atan2(F.doux(z.s + 2.5, z.x) - F.doux(z.s - 2.5, z.x), 5), a - z.a, 0)); b.v.copy(fwd(a - z.a, 0)).multiplyScalar(z.v);
      // happée : elle part avec le bout de la langue
      if (pl === 'langue' && !i && this.pris !== undefined) { z.v = 0; if (this.pris < .04) continue; b.st = 'stun'; b.p.copy(this.co.bete.nez).lerp(this.but, this.pris); b.p.y += 2.5 * Math.sin(this.pris * Math.PI) - .6; b.q.multiply(eul(u * 9, 0, u * 5)); }
      zoo.draw(b, dt, world, false);
    }
  }
  cam(c, champ) {
    const M = this.co.moi, w = this.w, k = this.k, z = smooth(0, 1, k), pl = this.nom, P = v3(), A = v3(), u = this.u, h = (s, x) => F.doux(s, x), va = (s, x, y, S, X, Y) => { F.point(s, x, h(s, x) + y, P); F.point(S, X, h(S, X) + Y, A); }; let fv = 40, ro = 0, s = M.s, x = M.x;
    if (pl === 'titre' || pl === 'foret') { const q = smooth(OUV.plans.foret - .5, OUV.plans.fourmi + .5, u); va(lerp(116, 84, q), lerp(9, 4.5, q), lerp(19, 4.2, q), lerp(74, 62, q), lerp(-3, 0, q), lerp(3, 3, q)); fv = lerp(46, 36, q); }
    else if (pl === 'fourmi') { va(s + lerp(9.6, 8.6, z), x + lerp(4.4, 3.8, z), 3.3, s + .4, x + .1, 2.15); fv = 27; }
    else if (pl === 'nom') { va(s + lerp(7.4, 6.6, z), x - lerp(1.6, 1.2, z), 1.5, s + 1.2, x, 1.75); fv = 29; }
    else if (pl === 'arret') { va(lerp(80, 77.5, z), 9.5, lerp(2.4, 2.0, z), lerp(74, 72.5, z), -3, 1.3); fv = 40; }
    else if (pl === 'sol') { va(lerp(95.5, 94, k), lerp(3.6, 2.6, k), 2.1, 76, -.6, 1.5); fv = 36; }
    else if (pl === 'patte') { va(lerp(14, 11.5, z), -3.4, lerp(1.8, 1.4, z), -10, -3, lerp(8.5, 6, z)); fv = 48; ro = -.03; }
    else if (pl === 'langue') { va(33, 5.5, 2.4, 8, .5, 3.6); fv = 40; }
    else if (pl === 'retourne') { va(s + lerp(9.4, 8.2, z), x + lerp(2.6, 2.1, z), 2.5, s - 5, x - .3, lerp(4.0, 4.3, z)); fv = 46; }
    else { va(s + lerp(8, 9.5, z), x + lerp(6.5, 5.5, z), 1.5, s, x, 3.6); fv = 44; ro = .02; }
    // main tenue, à peine : aucune secousse
    P.add(v3(Math.sin(u * .71), Math.sin(u * .53 + 2), Math.sin(u * .61 + 4)).multiplyScalar(.035)); this.cp = P.clone(); this.d = P.distanceTo(A); champ(fv); c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(A); if (ro) c.rotateZ(ro);
  }
  // plan rapproché : profondeur de champ d'un objectif ; le plan large garde l'image du jeu, plus légère
  get net() { return this.u >= OUV.plans.fourmi; }
  get fini() { return this.u >= DUREE; }
  remove() { if (this.mort) return; this.mort = true; this.bs?.fin(.35); sfx.muet = this.muet; const M = this.co.moi; if (M) { M.cab = 0; M.b.look = undefined; M.f.yaw = F.cap(M.s); M.f.pitch = 0; } for (const z of this.Z) { z.b.st = 'marche'; z.b.look = undefined; } for (const q of this.co.vie.fou) q.s = -1e4; const I = $('intro'); I.textContent = ''; I.classList.remove('cine', 'parle'); $('hud').classList.remove('ent'); $('passer').hidden = true; }
}

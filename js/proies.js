// Les autres proies : pendant la fuite, le fourmilier attrape sous nos yeux des insectes affolés qui courent avec nous. L'hôte choisit, tout le monde voit la même scène.
// L'insecte double le joueur, la langue file à côté de nous, le colle, il se débat, puis il repart en arrière jusqu'à la gueule. Aucune secousse de caméra. 1 unité = 5 mm.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, damp, rnd, fwd } from './core.js'; import * as F from './foret.js'; import { loadBugs } from './bugs.js'; import { sfx } from './sfx.js';
// n : nom ; z : dessiné par le zoo des insectes, sinon par la forêt ; lent : il ne fuit pas assez vite, on le rattrape ; h : hauteur de prise
const GENRES = [{ n: 'fourmi', z: { sp: 'fourmi', s: 4.1, c: 0xffffff }, h: .9 }, { n: 'cafard', z: { sp: 'cafard', s: 1.0, c: 0xffffff }, h: .9 }, { n: 'sauterelle', o: 'sau', k: 1.4, h: 1.1, saut: 1 }, { n: 'coccinelle', o: 'coc', k: 1.75, h: .8, lent: 1 }, { n: 'chenille', o: 'che', k: 1.1, h: .8, lent: 1 }];
export const FUITE = 1.7, TIENT = .95, TIRE = .55, FINI = FUITE + .1 + TIENT + TIRE, LOIN = 120;
const POUSSE = { c: [.20, .15, .10, .5], s0: .5, s1: 3, life: .8, v0: 2, v1: 7, g: -4, sp: 1.4 }, JUS = { c: [.42, .50, .10, .85], s0: .20, s1: .10, life: .8, v0: 4, v1: 12, g: -26, sp: 1.6 }, BAVE = { c: [.9, .55, .55, .5], s0: .10, s1: .05, life: .7, v0: 2, v1: 7, g: -20, sp: 1.4 };
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = v3();
export class Proies {
  constructor(co) {
    this.co = co; this.v = null; this.peur = 0; this.pas = 5.5; this.der = -1; this.pret = false; this.chaud = 0; loadBugs(['cafard']).then(() => { this.pret = true; }).catch(() => {}); this.m = {};
    // une seule bête de chaque, avec les formes et les matières déjà prêtes dans la forêt : rien à préparer en pleine course
    for (const g of GENRES) if (g.o) { const o = co.vie[g.o].o, q = this.m[g.n] = new THREE.InstancedMesh(o.geometry, o.material, 1); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.count = 0; co.sc.add(q); }
  }
  // ---- hôte : quand, qui, de quel côté ----
  choisit(dt, V) {
    const co = this.co; if (co.ep || co.etat !== 'jeu') { this.pas = Math.max(this.pas, 1.6); return; } if (this.v || !V.length || (this.pas -= dt) > 0 || co.A || co.B.att < .5) return;
    const p = V[Math.floor(Math.random() * V.length)], e = p.s - co.B.s; if (e > 92 || e < 14 || p.s > F.FIN - 330 || p.s > F.CREUX[0] - 190 && p.s < F.CREUX[1] + 10 || p.s > F.RUISSEAU[0] - 170 && p.s < F.RUISSEAU[1] + 10) { this.pas = .6; return; }
    let n; do n = Math.floor(Math.random() * GENRES.length); while (n === this.der || GENRES[n].n === 'cafard' && !this.pret); this.der = n; const c = p.x > 40 ? -1 : p.x < -40 ? 1 : Math.random() < .5 ? -1 : 1, r = x => Math.round(x * 100) / 100;
    co.tous({ k: 'g', id: p.id, n, s: r(p.s), x: r(clamp(p.x + c * rnd(5, 7.5), 3 - F.demi(p.s), F.demi(p.s) - 3)) }); this.pas = rnd(4.6, 7.4) - 1.2 * clamp(p.s / F.FIN, 0, 1) + (GENRES[n].lent ? 1.5 : 0);
  }
  lance(p, n, s, x) { const g = GENRES[n]; if (!g || this.v) return; this.v = { g, p, t: 0, s: g.lent ? s + LOIN : s - 15, x, x0: x, y: null, cp: 0, ph: rnd(9), etat: 0, u: 0, a: v3(), pos: v3(), q: new THREE.Quaternion(), b: g.z && { T: g.z, p: v3(), q: new THREE.Quaternion(), v: v3(), id: 60 + n, st: 'marche', stT: 0, ph: 0 } }; }
  // la langue est prise ailleurs : la proie est lâchée ou avalée aussitôt
  lache() { const v = this.v; this.v = null; if (v) this.cache(); }
  cache() { for (const n in this.m) this.m[n].count = 0; }
  // dessine un insecte n'importe où : sert aussi aux passages au ralenti
  montre(n, b, pos, q, dt, zoo, agite, w = 40) { const g = GENRES.find(g => g.n === n); if (g.z) { b.T = g.z; b.p.copy(pos); b.q.copy(q); b.v.set(0, 0, -w).applyQuaternion(q); b.st = agite ? 'stun' : 'marche'; zoo.draw(b, dt, this.co.px.world, false); } else { const o = this.m[n]; o.setMatrixAt(0, _m.compose(pos, q, _s.setScalar(g.k))); o.instanceMatrix.needsUpdate = true; o.count = 1; } }
  // renvoie la langue { a, k, tx, ty } quand elle est sortie
  tick(dt, zoo) {
    const co = this.co, v = this.v; this.cache(); this.peur = Math.max(this.peur - dt * .32, 0); if (co.etat !== 'jeu' && this.pret && this.chaud < 3) { this.chaud++; zoo.draw({ T: GENRES[1].z, p: F.point(co.moi.s + 30, 0, -60), q: new THREE.Quaternion(), v: v3(), id: 61, st: 'marche', stT: 0, ph: 0 }, dt, null, false); }
    if (!v) return null; const p = v.p, g = v.g; if (co.etat !== 'jeu' || p.mort || p.arrive || co.ep) { this.lache(); return null; } v.t += dt; v.ph += dt; const nez = co.bete.nez, W = F.demi(v.s) - 2; let lg = null;
    if (!v.etat) {   // il fuit : il nous double, ou bien on le rattrape
      let vs; if (g.lent) { vs = 5; if (v.s - p.s < 21) this.prend(v); else if (v.t > 9) { this.lache(); return null; } } else { const but = lerp(-15, 17, smooth(0, FUITE, v.t)); vs = clamp(p.vs + (p.s + but - v.s) * 5, 0, 115); if (v.t > FUITE) this.prend(v); if (v.t > FUITE - .5 && !v.sif) { v.sif = 1; sfx.at('b_hiss', nez, -2, 24, .08); sfx.at('b_chit', v.pos, 0, 10, .15); } }
      let tx = v.x0 = lerp(v.x0, p.x + Math.sign(v.x0 - p.x || 1) * clamp(Math.abs(v.x0 - p.x), 4.2, 9), damp(1.5, dt)); co.foret.obstacles(v.s + 10, o => { if (o.vide || o.t === 'basse' || o.t === 'racine' || o.plat) return; const u = o.s - v.s, r = o.r + 2.5; if (u > -r && u < r + 18 && Math.abs(tx - o.x) < r) tx = o.x + Math.sign(v.x - o.x || 1) * r; });
      const ox = v.x; v.x = clamp(lerp(v.x, tx, damp(g.lent ? .4 : 5, dt)), -W, W); v.cp = lerp(v.cp, clamp((v.x - ox) / Math.max(vs * dt, .01), -.6, .6), damp(9, dt)); v.s += vs * dt; v.vs = vs;
      const gy = Math.max(F.doux(v.s, v.x), F.EAU - .6); v.y = v.y === null ? gy : lerp(v.y, gy, damp(18, dt)); const b = g.saut ? Math.abs(Math.sin(v.ph * 5.2)) : 0; F.point(v.s, v.x, v.y + b * 3.4, v.pos); v.q.slerp(_q.setFromEuler(_e.set(Math.atan2(F.doux(v.s + 2.5, v.x) - F.doux(v.s - 2.5, v.x), 5) + (g.saut ? .5 * Math.cos(v.ph * 5.2) * Math.sign(Math.sin(v.ph * 5.2)) : 0), F.cap(v.s) - v.cp, 0, 'YXZ')), damp(12, dt)); if (!g.lent && Math.random() < dt * 30) co.fx.a.emit(1, v.pos, v3(0, .8, 0), POUSSE);
      this.montre(g.n, v.b, v.pos, v.q, dt, zoo, false, vs);
    }
    if (v.etat) {
      v.u += dt; const u = v.u, lat = Math.sign(v.x - p.x || 1) * clamp(Math.abs(v.x - p.x), 5, 6.2); if (u < .1) { F.point(v.s, v.x, F.sol(v.s, v.x) + g.h, v.a); v.s += (v.vs || 0) * dt; lg = { a: v.a, k: smooth(0, .1, u) }; v.pos.copy(v.a); }
      else {
        if (!v.colle) { v.colle = 1; v.rs = v.s - p.s; this.peur = 1; sfx.at('b_splat', v.a, 2, 13, .06); sfx.at('b_die', v.a, 3, 12, .12); co.fx.a.emit(10, v.a, v3(0, 1, 0), POUSSE); co.fx.a.emit(8, v.a, v3(0, 1, 0), BAVE); }
        const h = u - .1, r = clamp((h - TIENT) / TIRE, 0, 1), rs = lerp(v.rs, Math.min(v.rs, 11.5), smooth(0, .4, h)), s = p.s + rs, x = clamp(p.x + lat, -W, W), sec = 1 - r; v.s = s; v.x = lerp(v.x, x, damp(8, dt)); F.point(s, v.x, F.sol(s, v.x) + g.h + 4.3 * smooth(.06, .42, h) + .3 * Math.sin(h * 31), v.a);
        lg = { a: v.a, k: 1 - r * r }; v.pos.lerpVectors(nez, v.a, lg.k); v.pos.y += 1.2 * Math.sin(Math.PI * r); if (h < TIENT && Math.random() < dt * 50) co.fx.a.emit(2, v.a, v3(0, .8, 0), POUSSE);
        if (r >= 1) { this.avale(v); return { ...lg, k: .02, tx: v.x, ty: 5 }; }
      }
      // il se débat, tête vers nous, pattes affolées
      const k = v.u; v.q.setFromEuler(_e.set(.45 * Math.sin(k * 31) + (v.colle ? .35 : 0), F.cap(v.s) + (v.colle ? .9 * Math.sign(v.x - p.x || 1) + .5 * Math.sin(k * 23) : 0), .6 * Math.sin(k * 27 + 1), 'YXZ')); v.pos.y += v.colle ? .35 : -g.h * .8; if (v.colle) v.pos.addScaledVector(_s.subVectors(v.a, nez).normalize(), 1.1); this.montre(g.n, v.b, v.pos, v.q, dt, zoo, true, 60); return { ...lg, tx: v.x, ty: 5 };
    }
    return null;
  }
  prend(v) { v.etat = 1; v.u = 0; sfx.at('b_spit', this.co.bete.nez, 4, 26, .06); if (v.g.lent) sfx.at('b_hiss', this.co.bete.nez, 0, 24, .08); }
  avale(v) { const co = this.co, n = co.bete.nez; sfx.at('b_bite', n, 3, 20, .05); sfx.at('flesh', n, 2, 20, .08); if (Math.random() < .45) sfx.at('b_roar', n, -2, 26, .06); co.fx.a.emit(16, n, v3(0, .4, 0), JUS); co.fx.a.emit(8, n, v3(0, 0, 0), BAVE); this.lache(); }
  remove() { for (const n in this.m) { this.m[n].removeFromParent(); this.m[n].dispose(); } }
}

// La fin de la mission du géant : quand le tueur va toucher le sol, on se met dessous, on martèle Espace pour accumuler de la force, puis on le renvoie dans l'espace.
// L'hôte compte les appuis de tout le monde. Moins le tueur a de vie, plus chaque appui donne de force et moins elle retombe. Tout est à vitesse normale, sans secousse.
import { _t } from './lang.js';
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, damp, rnd } from './core.js'; import { RT } from './terre.js'; import { sfx } from './sfx.js'; import { Cratere } from './cratere.js'; import { touche } from './touches.js';
const Y = v3(0, 1, 0), A = v3(), B = v3(), Q = new THREE.Quaternion(), QI = new THREE.Quaternion(), QR = new THREE.Quaternion();
export const CONSIGNE = 15, PRES = 10, DUREE = 14, MAINS = 1.92, VOL = 3.6, ELAN = .34, CHOC = .28;
// force gagnée par appui et perdue par seconde ; v : vie restante du tueur (0 à 1), i : difficulté, n : nombre de pousseurs
export const gain = (v, i, n = 1) => lerp(.078, .027, Math.min(v * 1.15, 1) ** .8) * [1.2, 1, .88][i] / n ** .75, perte = v => lerp(.10, .17, v);
// l'explosion du tueur, vue de n'importe où
export function explose(co, b) {
  const C = co.ci, f = C.f, p = b.p.clone(), l = p.distanceTo(co.centre(co.moi)), s = clamp(l / 60, .55, 1.9), R = () => v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1));  b.garde = 0; b.alive = true; b.p0.copy(p); b.t = 0; C.eclate(b); f.ajoute({ k: 1, p: p.clone(), s0: 60 * s, s1: 80 * s, d: 2.2, c: [5, 2.8, 1.4], al: 1.4 }); f.ajoute({ k: 4, p: p.clone(), s0: 6 * s, s1: 88 * s, d: 3.4, c: [1.6, 1.3, 1.1], al: .8 }); f.ajoute({ k: 4, p: p.clone(), at: .22, s0: 6 * s, s1: 52 * s, d: 3, c: [2.4, 1.1, .5], al: .7 });
  for (let i = 0; i < 9; i++) f.ajoute({ k: 2, p: p.clone().addScaledVector(R(), 6 * s), v: R().multiplyScalar(5), fr: .6, s0: 5 * s, s1: rnd(12, 21) * s, d: rnd(1.8, 3.4), at: i * .05, c: [.12, .10, .10] }); for (let i = 0; i < 90; i++) { const d = R().normalize(); f.ajoute({ k: 0, p: p.clone().addScaledVector(d, 4), v: d.multiplyScalar(rnd(12, 46) * s), g: 2.2, fr: .12, s0: rnd(.15, .6), s1: .06, L: rnd(5, 15), d: rnd(2.2, 5.5), c: [.10, .09, .09], al: .6, i: 1.2 }); }
  C.lam.push({ p, r: 9, c: new THREE.Color(14, 8, 4), t: 0, d: 3 }); C.pluie = 16; sfx.play('geant_boum', 2);
}
export class Poussee {
  // e : 1 aller dessous, 2 pousser, 3 renvoyé, 4 raté
  constructor(co, b) {
    this.co = co; this.b = b; this.e = 1; this.F = this.Fv = 0; this.x = 0; this.t = 0; this.imp = 0; this.n = 0; this.net = 0; this.H = b.r * .93 + MAINS;
    // où et quand il arrive à hauteur de mains
    const r = RT + this.H, d = b.dir, k = b.p0.dot(d), q = k * k - b.p0.lengthSq() + r * r; this.tc = q > 0 ? (-k - Math.sqrt(q)) / b.vv : 1e9; this.u = b.p0.clone().addScaledVector(b.v, this.tc).normalize();
    const h = this.h = document.createElement('div'); h.className = 'po'; h.innerHTML = '<b></b><div class="jf"><i></i></div><kbd></kbd><span></span>'; h.children[2].textContent = touche('saut'); co.h.append(h); this.mk = document.createElement('div'); this.mk.className = 'sous'; co.h.append(this.mk); co.parle('a13'); co.dit(_t('Mets-toi dessous !'), _t('Il va toucher le sol. Va sous l\'astéroïde pour l\'arrêter à mains nues'), 4.5); sfx.play('geant_alerte', -8);
  }
  reste() { return this.tc - this.b.t; }
  loin(p) { return this.co.haut(p, A).angleTo(this.u) * RT; }
  // plus on est loin, plus on court vite : tout le monde peut arriver à temps
  allure() { return this.e === 1 ? Math.max(1, this.loin(this.co.moi) / Math.max(this.reste() - 3, 1.5) / 10) : 1; }
  presse(id) { if (this.e !== 2) return; const n = Math.max(this.P.length, 1); this.F = Math.min(this.F + gain(this.vie, this.co.niv.i, n), 1); if (this.F >= 1) this.plein = true; this.n++; }
  appui() { if (this.e !== 2 || !this.P.includes(this.co.moi)) return; const co = this.co, b = this.b; this.bat = 1; if (co.G.isHost) this.presse(co.moi.id); else { this.F = Math.min(this.F + gain(this.vie, co.niv.i, this.P.length), .99); co.envoie({ k: 'o', id: co.moi.id }); }
    sfx.play('geant_pas', -7 + 6 * this.F, .12); const p = co.haut(co.moi).multiplyScalar(RT + MAINS), f = co.ci.f; for (let i = 0; i < 5; i++) { const a = rnd(6.28), v = v3(Math.cos(a) * rnd(1, 3), rnd(-1.6, .4), Math.sin(a) * rnd(1, 3)).applyQuaternion(co.moi.Q); f.ajoute({ k: 0, p: p.clone(), v, g: 3, s0: .035, s1: .01, L: rnd(.25, .7), d: rnd(.3, .7), al: 0, i: 1 }); } if (this.n % 2 === 0) co.nuage(co.moi, 2); }
  // changement d'étape, reçu par tous
  etape(m) {
    const co = this.co, b = this.b, S = document.getElementById('hud').classList; if (m.e <= this.e) return; this.e = m.e; this.t = 0; this.mk.style.opacity = 0;
    if (m.e === 2) { this.vie = clamp(+m.v || 0, 0, 1); b.tenu = true; b.muet = 1; { const d = this.u.clone().negate(), [p, l] = co.ci.pointe(b, d); this.L = l; this.qf = new THREE.Quaternion().setFromUnitVectors(p, d); b.qr = new THREE.Quaternion(); } this.P = [...co.P.values()].filter(p => !p.mort && this.loin(p) < PRES + 6); co.eco.ferme(false); S.add('porte'); for (const c of co.ci.L.values()) if (c !== b && c.alive) co.ci.eclate(c); for (const p of this.P) { p.v.set(0, 0, 0); p.vh = 0; if (p.f.model) p.f.model.ghost(false); } this.C0 = co.G.cam.position.clone(); this.Q0 = co.G.cam.quaternion.clone(); this.fov0 = co.G.cam.fov; this.enf = 0; this.Fm = 0; this.pal = 0; co.crat?.remove(); co.crat = new Cratere(co, this.u, this.P.length > 1 ? 1.75 : .5); this.lat = rnd() < .5 ? 1 : -1; const me = co.moi, w = me.f.yaw; this.cap = w; }
    else if (m.e === 3) { this.h.remove(); this.y0 = b.p.length() - RT; sfx.play('geant_renvoi', 1); const f = co.ci.f, p = this.u.clone().multiplyScalar(RT + 1.2); f.ajoute({ k: 4, p, s0: 9, s1: .6, d: ELAN, c: [2.6, 1.7, .8], al: .8 }); for (let i = 0; i < 46; i++) { const d = v3(rnd(-1, 1), rnd(0, .9), rnd(-1, 1)).normalize().applyQuaternion(co.crat.q), l = rnd(3, 7); f.ajoute({ k: 0, p: p.clone().addScaledVector(d, l), v: d.clone().multiplyScalar(-l / ELAN), s0: .05, s1: .02, L: rnd(.6, 1.6), d: ELAN, al: 0, i: 1.4 }); } }
    else if (m.e === 4) { this.h.remove(); if (this.P) this.y0 = b.p.length() - RT; else b.tenu = false; }
  }
  tick(dt) {
    const co = this.co, b = this.b, G = co.G; this.t += dt;
    if (this.e === 1) { if (co.moi.mort || !co.moi.prot) co.moi.prot = Math.max(co.moi.prot, .25); if (G.isHost && this.reste() <= 0) { const ok = [...co.P.values()].some(p => !p.mort && this.loin(p) < PRES); this.ok = ok; if (ok) co.tous({ k: 'l', e: 2, v: b.hp / b.max }); else co.tous({ k: 'l', e: 4 }); } return; }
    if (this.e === 2) {
      this.x = clamp(this.x + dt / DUREE, 0, 1); this.F = Math.max(this.F - perte(this.vie) * dt, 0); if (G.isHost) { if ((this.net -= dt) < 0) { this.net = .08; co.envoie({ k: 'j', F: Math.round(this.F * 1e3) / 1e3, x: Math.round(this.x * 1e3) / 1e3 }, true); } if (this.plein) { co.tous({ k: 'l', e: 3 }); return; } if (this.x >= 1) { co.tous({ k: 'l', e: 4 }); return; } }
      // chaque gain de force enfonce les pieds, tend les jambes et soulève les dalles
      const C = co.crat, t = this.t, df = Math.max(this.F - (this.F0 ?? 0), 0); this.F0 = this.F; this.Fv = lerp(this.Fv, this.F, damp(12, dt)); if (df > .006) { this.imp = Math.min(this.imp + .5, 1); this.enf += df; C.coup(.45 + .4 * this.F); } this.imp *= Math.exp(-6 * dt); this.iv = lerp(this.iv || 0, this.imp, damp(20, dt)); this.bat = Math.max((this.bat || 0) - dt * 7, 0);
      if (!this.choc && t > CHOC) { this.choc = 1; this.onde(1); C.k = .30; C.coup(1.6); sfx.play('geant_boum', 0); sfx.play('geant_grave', 1); sfx.play('geant_craque', 0, .05); }
      const pal = this.F > .86 ? 3 : this.F > .6 ? 2 : this.F > .32 ? 1 : 0; if (pal > this.pal) { this.pal = pal; this.onde(.35 + .15 * pal); C.coup(1.3); sfx.play('geant_craque', -3 + pal, .10); sfx.play('geant_boum', -11 + 2 * pal, .08); } this.Fm = Math.max(this.Fm, this.Fv); if (this.choc) C.k = Math.max(C.k, .30 + .22 * this.x + .48 * this.Fm); C.F = this.Fv; if (this.choc) C.jambes = this.P.flatMap(p => p.f.model ? ['L', 'R'].map(n => { const m = p.f.model.p, w = m['Shin' + n].getWorldPosition(v3()).lerp(m['Foot' + n].getWorldPosition(v3()), .55).applyQuaternion(QI.copy(C.q).invert()); return [w.x, w.z]; }) : []);
      const cho = smooth(CHOC - .06, CHOC + .10, t), so = this.so = cho * (.22 + .30 * (1 - Math.exp(-this.enf * 1.6)) + .14 * this.x), plie = clamp(cho * .40 + smooth(.05, 1, this.x) * .55 - this.Fv * .42 - this.iv * .34 + .28 * Math.exp(-(((t - CHOC - .14) / .16) ** 2)), 0, .9);
      this.P.forEach((p, i) => { const k = this.P.length > 1 ? 1.05 : 0, a = i / this.P.length * 6.283; B.copy(this.u).applyQuaternion(QI.copy(p.Q).invert()); const x = B.x * RT + Math.cos(a) * k, z = B.z * RT + Math.sin(a) * k, l = Math.hypot(x, z); if (l > .01) co.glisse(p, v3(x, 0, z), Math.min(l, 22 * dt)); p.h = t < CHOC ? lerp(p.h, 0, damp(12, dt)) : -so; p.sol = true; const f = p.f; f.porte = smooth(0, .25, t); f.crouch = plie; f.eye = 1.64 - .62 * plie; f.pitch = lerp(f.pitch, lerp(-.10, .55, clamp(this.Fv * 1.3 + this.iv * .25, 0, 1)), damp(7, dt)); f.ads = f.sprint = 0; f.reload = -1; });
      const h = this.L - .10 + MAINS - .62 * plie - so; b.qr.identity().slerp(this.qf, smooth(0, CHOC, t)); b.p0.copy(this.u).multiplyScalar(RT + lerp(this.H, h, smooth(0, CHOC, t)));
      // braises et poussière aspirées vers le haut, de plus en plus fort
      const f = co.ci.f; if (rnd() < dt * (10 + 55 * this.Fv)) { const a = rnd(6.28), r = rnd(.6, 4.5); f.ajoute({ k: 0, p: v3(Math.cos(a) * r, RT + .1, Math.sin(a) * r).applyQuaternion(C.q), v: v3(-Math.cos(a) * .6, rnd(2, 5 + 6 * this.Fv), -Math.sin(a) * .6).applyQuaternion(C.q), fr: .5, s0: rnd(.018, .045), s1: .01, L: rnd(.3, .9), d: rnd(.7, 1.5), al: 0, i: 1.2 }); } f.pose(1, b.p.clone().addScaledVector(this.u, -this.L * .86), 1 + 1.6 * this.Fv + .8 * this.iv, null, 0, [3, 1.7, .7], .10 + .22 * this.Fv + .10 * this.iv, 0, 0, 0);
      const e = this.h.children; e[0].textContent = this.P.includes(co.moi) ? _t('Martèle pour le renvoyer') : _t`${this.P[0]?.f.name || _t('Ton équipier')} le retient`; e[1].firstChild.style.transform = `scaleX(${this.Fv.toFixed(3)})`; e[2].style.visibility = this.P.includes(co.moi) ? '' : 'hidden'; e[2].style.transform = `scale(${(1 + .16 * this.bat + .05 * Math.sin(this.t * 14)).toFixed(3)})`; e[3].textContent = `${Math.ceil((1 - this.x) * DUREE)} s`; e[3].style.color = this.x > .65 ? '#ff6a4a' : ''; return;
    }
    // raté : le rocher retombe sur les bras du soldat et touche le sol
    if (this.e === 4) { if (!this.P) return; const t = this.t; for (const p of this.P) { p.h = -(this.so || 0) - .5 * Math.min(t / .5, 1) ** 2; p.f.crouch = Math.min(t / .45, 1); p.f.eye = 1.64 - .9 * p.f.crouch; if (t > .5 && p.f.model) p.f.model.g.visible = false; } if (b.tenu) { b.p0.copy(this.u).multiplyScalar(RT + lerp(this.y0, this.L * .2, Math.min(t / .55, 1) ** 2)); if (t > .55) { b.v.copy(this.u).multiplyScalar(-b.vv); b.dir.copy(this.u).negate(); b.p0.addScaledVector(b.v, -b.t); b.tenu = false; } } return; }
    // renvoi : les jambes se plient, puis tout part d'un coup
    if (this.e === 3) {
      const t = this.t, q = t - ELAN, C = co.crat; b.dir.copy(this.u); if (q > 0 && !this.jet) { this.jet = 1; this.onde(2.2); C.k = 1; C.souffle(); this.salve(); }
      const c = q < 0 ? smooth(0, ELAN, t) : 0, h = q < 0 ? this.y0 - .30 * c : this.y0 - .30 + 22 * q + 6.5 * q * q; b.p0.copy(this.u).multiplyScalar(RT + h); if (q > 0 && q < 2.2) for (let i = 0; i < 2; i++) if (rnd() < dt * 60) co.ci.f.ajoute({ k: 0, p: b.p.clone().addScaledVector(v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), b.r * .7), v: this.u.clone().multiplyScalar(rnd(2, 9)), g: 3, s0: rnd(.05, .16), s1: .03, L: rnd(1, 3), d: rnd(.8, 1.8), al: .4 });
      for (const p of this.P) { const f = p.f; f.porte = 1 - smooth(1.5, 2.3, t); const cr = q < 0 ? lerp(f.crouch, .75, damp(14, dt)) : lerp(f.crouch, 0, damp(22, dt)); f.crouch = cr; f.eye = 1.64 - .62 * cr; f.pitch = lerp(f.pitch, .75, damp(q < 0 ? 3 : 9, dt)); p.h = q < 0 ? -this.so : q < .8 ? lerp(-this.so, 0, smooth(0, .12, q)) + 1.5 * Math.sin(q / .8 * Math.PI) : 0; p.sol = p.h < .02; if (q > .8 && !p.atter) { p.atter = 1; sfx.play('geant_pas', -4); co.nuage(p, 10); } }
      if (t > VOL && !this.boum) { this.boum = 1; b.tenu = false; if (co.phase === 2) co.bossMort(b); else if (co.G.isHost) co.revient(b); }
    }
  }
  get vue() { return this.e > 1 && this.P?.length > 0; }
  // onde au sol qui chasse les nuages, et rideau de poussière
  onde(f) {
    const co = this.co, F = co.ci.f, C = co.crat, T = co.te, c = this.u.clone().multiplyScalar(RT); T.imp.push({ p: c, r: 1.1 + 1.5 * f, t: 0, v: 5 + 5 * f, n: 1, s: .55 }); if (T.imp.length > 16) T.imp.shift(); const j = T.jour(c.clone().setLength(RT + .4), new THREE.Color()), k = [j.r * .5 + .10, j.g * .42 + .06, j.b * .4 + .04], n = Math.round(12 + 14 * f);
    for (let i = 0; i < n; i++) { const a = (i + rnd()) / n * 6.283, d = v3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(C.q), v = rnd(3, 6) * (.5 + f); F.ajoute({ k: 3, p: c.clone().addScaledVector(d, 1.5 + f).addScaledVector(this.u, .5), v: d.clone().multiplyScalar(v).addScaledVector(this.u, rnd(.2, .9)), fr: 1.5, s0: .35, s1: rnd(.9, 1.7) * (.6 + .5 * f), d: rnd(1.4, 2.8), c: k, al: .16 + .2 * Math.min(f, 1), i: .5 }); if (i % 2) F.ajoute({ k: 0, p: c.clone().addScaledVector(d, .8).addScaledVector(this.u, .15), v: d.clone().multiplyScalar(rnd(3, 9) * (.6 + .5 * f)).addScaledVector(this.u, rnd(3, 8) * (.6 + .5 * f)), g: 9, s0: rnd(.03, .09), s1: .02, L: rnd(.4, 1.2), d: rnd(.7, 1.6), c: [.10, .08, .07], al: .6, i: 1.1 }); }
  }
  // l'instant du renvoi : lumière, anneaux qui montent derrière le rocher
  salve() { const co = this.co, f = co.ci.f, p = this.u.clone().multiplyScalar(RT + 2); f.ajoute({ k: 1, p: p.clone(), s0: 9, s1: 13, d: .32, c: [4, 2.4, 1.1], al: .55 }); f.ajoute({ k: 4, p: p.clone(), s0: 1, s1: 30, d: 1.3, c: [2, 1.3, .8], al: .8 }); for (let i = 0; i < 4; i++) f.ajoute({ k: 4, p: p.clone().addScaledVector(this.u, 7 + i * 11), at: .22 + i * .30, s0: 2, s1: 15 + 3 * i, d: 1.2, c: [1.7, 1, .5], al: .55 }); co.ci.lam.push({ p, r: 5, c: new THREE.Color(9, 5, 2.4), t: 0, d: 1.1 }); }
  // caméra : une suite de plans, chacun glisse sans secousse ; [angle, distance, hauteur, hauteur visée, champ, dérive par seconde]
  plan() {
    const L = this.lat, p = this.pl ||= { n: 0, t0: 0 }, t = this.t; if (this.e === 3) { const n = t < ELAN + .95 ? 10 : t < ELAN + 2.05 ? 11 : 12; if (p.n !== n) { p.n = n; p.t0 = t; } }
    else if (this.e === 4) { if (p.n !== 13) { p.n = 13; p.t0 = t; } }
    else if (this.e === 2) { const fort = this.Fv > .80, d = t - p.t0, D = [1.7, 2.0, 2.4, 2.4]; if (p.n < 9 && fort && d > .7) { p.n = 9; p.t0 = t; } else if (p.n === 9) { if (this.Fv < .55 && d > 1.6) { p.n = 1; p.t0 = t; } } else if (d > D[p.n % 4]) { p.n++; if (p.n > 8) p.n = 1; p.t0 = t; } }
    const s = p.n > 4 && p.n < 9 ? -L : L, m = this.P.length > 1 ? 1.65 : 1; p.s = t - p.t0; if (p.n === 13) return [L * 1.35, 27, 5, 4, 46, L * .035, 1];
    return p.n === 9 ? [L * .55, 5.0 * m, 1.45, 1.75, 60, L * .05, -.35] : p.n === 10 ? [L * .55, 5.4 * m, 1.2, 1.75, 62, L * .04, 3.2] : [[L * .42, 6.2 * m, 1.75, 1.75, 62, L * .06, -.3], [Math.PI - s * .62, 2.3 * m, 1.05, -.02, 40, s * .10, -.12], [Math.PI + s * .38, 2.7 * m, .95, 1.55, 60, -s * .09, .1], [s * 1.35, 25, 3.4, 4.6, 42, s * .035, -.5]][p.n ? (p.n - 1) % 4 + 1 & 3 : 0];
  }
  cam(c, champ, dt) {
    const M = this.P.includes(this.co.moi) ? this.co.moi : this.P[0], [a0, d, y, v, fov, da, dd] = this.plan(), p = this.pl, up = this.u.clone(), s = p.s, P = v3(), V = v3(), R = QR.setFromUnitVectors(this.co.haut(M), up).multiply(M.Q);
    if (p.n === 11 || p.n === 12) { const a = this.cap + this.lat * (p.n === 11 ? 1.1 : .42), q = p.n === 11 ? [30, 84] : [7.5, 1]; P.set(Math.sin(a) * q[0], RT + q[1] + (p.n === 11 ? 5 * s : 0), Math.cos(a) * q[0]).applyQuaternion(R); V.copy(this.b.p); if (p.n === 11) V.addScaledVector(this.u, -9); if (p.n === 12) V.lerp(v3(0, RT + 1.8, 0).applyQuaternion(R), .06); }
    else { const a = this.cap + a0 + da * s, l = d + dd * s; P.set(Math.sin(a) * l, RT + y, Math.cos(a) * l).applyQuaternion(R); V.set(0, RT + v, 0).applyQuaternion(R); if (p.n === 10) V.lerp(this.b.p, .72 * smooth(ELAN, ELAN + .9, this.t)); }
    if (P.length() < RT + .6) P.setLength(RT + .6); if (p.v !== p.n) { p.v = p.n; if (this.t > .02) this.vise = V.clone(); } this.vise ||= V.clone(); this.vise.lerp(V, damp(12, dt));
    c.position.copy(P); c.up.copy(up); c.lookAt(this.vise); c.up.copy(Y); const k = this.e === 2 && !p.n ? smooth(0, .7, this.t) : 1; if (k < 1) { Q.copy(c.quaternion); c.position.lerpVectors(this.C0, P, k); c.quaternion.slerpQuaternions(this.Q0, Q, k); } champ(lerp(this.fov0, p.n === 11 ? 52 : p.n === 12 ? 40 : fov, k));
  }
  // le repère au sol pendant la consigne
  hud(c) {
    if (this.e !== 1) return; const M = this.co.moi, d = this.loin(M), ok = d < PRES * .7, W = innerWidth, H = innerHeight; A.copy(this.u).multiplyScalar(RT + .6).project(c); let x = A.x, y = A.y; const z = A.z > 1; if (z) { x = -x; y = -Math.abs(y) - 1; } const m = Math.max(Math.abs(x) / .86, Math.abs(y) / .70); if (m > 1) { x /= m; y /= m; } this.mk.style.opacity = 1; this.mk.style.transform = `translate(${(x + 1) / 2 * W}px,${(1 - y) / 2 * H}px) translate(-50%,-50%)`; const t = Math.max(Math.ceil(this.reste()), 0), s = ok ? _t`Reste là, ${t} s` : _t`Ici, ${Math.round(d * 27.8)} km, ${t} s`; if (s !== this.ms) { this.ms = s; this.mk.textContent = s; this.mk.classList.toggle('ok', ok); }
  }
  // cercle de lumière là où il va tomber
  sol(dt) { if (this.e !== 1) return; const f = this.co.ci.f, p = this.u.clone().multiplyScalar(RT + .62); f.pose(1, p, 6.5, null, 0, [2.6, 1.3, .35], .55 + .25 * Math.sin(this.t * 7), 0, 0, 0); if ((this.on = (this.on || 0) - dt) < 0) { this.on = .8; f.ajoute({ k: 4, p, s0: 11, s1: 2, d: .8, c: [2, 1.1, .4], al: .6 }); } }
  remove() { for (const p of this.co.P.values()) { const m = p.f.model; if (m?.nu) { m.nu = 0; for (const s of m.rig.sets) s.body.visible = s.mag.visible = s.bolt.visible = true; m.rig.glass.visible = m.rig.vi.visible = true; m.g.visible = true; m.rig.setW(p.f.w); } } this.h.remove(); this.mk.remove(); document.getElementById('hud').classList.remove('porte'); for (const p of this.co.P.values()) { p.f.porte = 0; p.f.crouch = 0; p.h = Math.max(p.h, 0); delete p.atter; } }
}

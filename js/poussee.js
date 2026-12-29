// La fin de la mission du géant : quand le tueur va toucher le sol, on se met dessous, on martèle Espace pour accumuler de la force, puis on le renvoie dans l'espace.
// L'hôte compte les appuis de tout le monde. Moins le tueur a de vie, plus chaque appui donne de force et moins elle retombe. Tout est à vitesse normale, sans secousse.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, damp, rnd } from './core.js'; import { RT } from './terre.js'; import { sfx } from './sfx.js'; import { touche } from './touches.js';
const Y = v3(0, 1, 0), A = v3(), B = v3(), Q = new THREE.Quaternion(), QI = new THREE.Quaternion();
export const CONSIGNE = 15, PRES = 10, DUREE = 14, MAINS = 1.92, VOL = 2.7;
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
    const h = this.h = document.createElement('div'); h.className = 'po'; h.innerHTML = '<b></b><div class="jf"><i></i></div><kbd></kbd><span></span>'; h.children[2].textContent = touche('saut'); co.h.append(h); this.mk = document.createElement('div'); this.mk.className = 'sous'; co.h.append(this.mk); co.parle('a13'); co.dit('Mets-toi dessous !', 'Il va toucher le sol. Va sous l\'astéroïde pour l\'arrêter à mains nues', 4.5); sfx.play('geant_alerte', -8);
  }
  reste() { return this.tc - this.b.t; }
  loin(p) { return this.co.haut(p, A).angleTo(this.u) * RT; }
  // plus on est loin, plus on court vite : tout le monde peut arriver à temps
  allure() { return this.e === 1 ? Math.max(1, this.loin(this.co.moi) / Math.max(this.reste() - 3, 1.5) / 10) : 1; }
  presse(id) { if (this.e !== 2) return; const n = Math.max(this.P.length, 1); this.F = Math.min(this.F + gain(this.vie, this.co.niv.i, n), 1); if (this.F >= 1) this.plein = true; this.n++; }
  appui() { if (this.e !== 2 || !this.P.includes(this.co.moi)) return; const co = this.co, b = this.b; this.imp = Math.min(this.imp + .32, .7); this.bat = 1; if (co.G.isHost) this.presse(co.moi.id); else { this.F = Math.min(this.F + gain(this.vie, co.niv.i, this.P.length), .99); co.envoie({ k: 'o', id: co.moi.id }); }
    sfx.play('geant_pas', -9 + 6 * this.F, .12); const p = co.haut(co.moi).multiplyScalar(RT + MAINS), f = co.ci.f; for (let i = 0; i < 5; i++) { const a = rnd(6.28), v = v3(Math.cos(a) * rnd(1, 3), rnd(-1.6, .4), Math.sin(a) * rnd(1, 3)).applyQuaternion(co.moi.Q); f.ajoute({ k: 0, p: p.clone(), v, g: 3, s0: .035, s1: .01, L: rnd(.25, .7), d: rnd(.3, .7), al: 0, i: 1 }); } if (this.n % 2 === 0) co.nuage(co.moi, 2); }
  // changement d'étape, reçu par tous
  etape(m) {
    const co = this.co, b = this.b, S = document.getElementById('hud').classList; if (m.e <= this.e) return; this.e = m.e; this.t = 0; this.mk.style.opacity = 0;
    if (m.e === 2) { this.vie = clamp(+m.v || 0, 0, 1); b.tenu = true; b.muet = 1; { const d = this.u.clone().negate(), [p, l] = co.ci.pointe(b, d); this.L = l; this.qf = new THREE.Quaternion().setFromUnitVectors(p, d); b.qr = new THREE.Quaternion(); } this.P = [...co.P.values()].filter(p => !p.mort && this.loin(p) < PRES + 6); co.eco.ferme(false); S.add('porte'); for (const c of co.ci.L.values()) if (c !== b && c.alive) co.ci.eclate(c); for (const p of this.P) { p.v.set(0, 0, 0); p.vh = 0; if (p.f.model) p.f.model.ghost(false); } this.C0 = co.G.cam.position.clone(); this.Q0 = co.G.cam.quaternion.clone(); this.fov0 = co.G.cam.fov; const f = co.ci.f, p = this.u.clone().multiplyScalar(RT + .5); f.ajoute({ k: 4, p, s0: 1, s1: 13, d: 1.1, c: [1.6, 1.0, .6], al: .8 }); sfx.play('geant_boum', -5); sfx.play('geant_grave', 0); this.lat = rnd() < .5 ? 1 : -1; const me = co.moi, w = me.f.yaw; this.cap = w; }
    else if (m.e === 3) { this.h.remove(); sfx.play('geant_lumiere', -8); sfx.play('geant_boum', 0); sfx.play('geant_grave', 2); const f = co.ci.f, p = this.u.clone().multiplyScalar(RT + .6); f.ajoute({ k: 4, p, s0: 1, s1: 26, d: 1.5, c: [2.4, 1.6, 1], al: .9 }); f.ajoute({ k: 1, p: b.p.clone().addScaledVector(this.u, -b.r), s0: 16, s1: 22, d: .5, c: [5, 3, 1.4], al: 1 }); for (const p of this.P) co.nuage(p, 16); this.y0 = b.p.length() - RT; }
    else if (m.e === 4) { this.h.remove(); if (this.P) this.y0 = b.p.length() - RT; else b.tenu = false; }
  }
  tick(dt) {
    const co = this.co, b = this.b, G = co.G; this.t += dt;
    if (this.e === 1) { if (co.moi.mort || !co.moi.prot) co.moi.prot = Math.max(co.moi.prot, .25); if (G.isHost && this.reste() <= 0) { const ok = [...co.P.values()].some(p => !p.mort && this.loin(p) < PRES); this.ok = ok; if (ok) co.tous({ k: 'l', e: 2, v: b.hp / b.max }); else co.tous({ k: 'l', e: 4 }); } return; }
    if (this.e === 2) {
      this.x = clamp(this.x + dt / DUREE, 0, 1); this.F = Math.max(this.F - perte(this.vie) * dt, 0); if (G.isHost) { if ((this.net -= dt) < 0) { this.net = .08; co.envoie({ k: 'j', F: Math.round(this.F * 1e3) / 1e3, x: Math.round(this.x * 1e3) / 1e3 }, true); } if (this.plein) { co.tous({ k: 'l', e: 3 }); return; } if (this.x >= 1) { co.tous({ k: 'l', e: 4 }); return; } }
      this.Fv = lerp(this.Fv, this.F, damp(12, dt)); this.imp *= Math.exp(-7 * dt); this.bat = Math.max((this.bat || 0) - dt * 7, 0); const plie = clamp(smooth(.05, 1, this.x) * .95 - this.Fv * .75, 0, .8);
      this.P.forEach((p, i) => { const k = this.P.length > 1 ? 1.15 : 0, a = i / this.P.length * 6.283; B.copy(this.u).applyQuaternion(QI.copy(p.Q).invert()); const x = B.x * RT + Math.cos(a) * k, z = B.z * RT + Math.sin(a) * k, l = Math.hypot(x, z); if (l > .01) co.glisse(p, v3(x, 0, z), Math.min(l, 22 * dt)); p.h = lerp(p.h, 0, damp(9, dt)); p.sol = true; const f = p.f; f.porte = smooth(0, .35, this.t); f.crouch = plie; f.eye = 1.64 - .62 * plie; f.pitch = lerp(f.pitch, .38, damp(6, dt)); f.ads = f.sprint = 0; f.reload = -1; });
      const h = this.L - .10 + MAINS - .62 * plie + this.imp * .22; b.qr.identity().slerp(this.qf, smooth(0, .55, this.t)); b.p0.copy(this.u).multiplyScalar(RT + lerp(this.H, h, smooth(0, .3, this.t))); if (rnd() < dt * (6 + 22 * this.Fv)) { const a = rnd(6.28), q = this.P[0]; if (q) co.ci.f.ajoute({ k: 0, p: co.haut(q).multiplyScalar(RT + MAINS), v: v3(Math.cos(a) * 3, -1, Math.sin(a) * 3).applyQuaternion(q.Q), g: 3, s0: .04, s1: .01, L: .5, d: .5, al: 0 }); } if (this.P[0]) co.ci.f.pose(1, b.p.clone().addScaledVector(this.u, -this.L * .8), 1.2 + 2.6 * this.Fv, null, 0, [3, 1.7, .7], .15 + .35 * this.Fv, 0, 0, 0);
      const e = this.h.children; e[0].textContent = this.P.includes(co.moi) ? 'Martèle pour le renvoyer' : `${this.P[0]?.f.name || 'Ton équipier'} le retient`; e[1].firstChild.style.transform = `scaleX(${this.Fv.toFixed(3)})`; e[2].style.visibility = this.P.includes(co.moi) ? '' : 'hidden'; e[2].style.transform = `scale(${(1 + .16 * this.bat + .05 * Math.sin(this.t * 14)).toFixed(3)})`; e[3].textContent = `${Math.ceil((1 - this.x) * DUREE)} s`; e[3].style.color = this.x > .65 ? '#ff6a4a' : ''; return;
    }
    // raté : le rocher retombe sur les bras du soldat et touche le sol
    if (this.e === 4) { if (!this.P) return; const t = this.t; for (const p of this.P) { p.f.crouch = Math.min(t / .45, 1); p.f.eye = 1.64 - .9 * p.f.crouch; if (t > .5 && p.f.model) p.f.model.g.visible = false; } if (b.tenu) { b.p0.copy(this.u).multiplyScalar(RT + lerp(this.y0, this.L * .2, Math.min(t / .55, 1) ** 2)); if (t > .55) { b.p0.addScaledVector(b.v, -b.t); b.tenu = false; } } return; }
    if (this.e === 3) { const t = this.t; b.p0.copy(this.u).multiplyScalar(RT + this.y0 + 9 * t + 13 * t * t); b.dir.copy(this.u); b.cha = 1; for (const p of this.P) { p.f.porte = 1 - smooth(1.2, 2.2, t); p.f.crouch = 0; p.f.eye = 1.64; p.f.pitch = lerp(p.f.pitch, .7, damp(3, dt)); p.h = Math.max(1.1 * Math.sin(Math.min(t / .75, 1) * Math.PI), 0); p.sol = p.h < .02; } if (t > VOL && !this.boum) { this.boum = 1; b.tenu = false; if (co.phase === 2) co.bossMort(b); else if (co.G.isHost) co.revient(b); } }
  }
  get vue() { return this.e > 1 && this.P?.length > 0; }
  // caméra : elle recule doucement derrière le soldat, puis suit le rocher des yeux
  cam(c, champ, dt) {
    const co = this.co, M = this.P.includes(co.moi) ? co.moi : this.P[0], k = this.e === 2 ? smooth(0, .9, this.t) : 1, a = this.cap + this.lat * (.42 + .05 * (this.e === 2 ? this.t : 0)), l = 6.9 - .9 * this.Fv, P = v3(Math.sin(a) * l, RT + .95, Math.cos(a) * l).applyQuaternion(M.Q); const lh = v3(0, RT + 1.75, 0).applyQuaternion(M.Q); if (this.e === 3) lh.lerp(this.b.p, .60 * smooth(.05, 1.3, this.t)); this.vise ||= lh.clone(); this.vise.lerp(lh, damp(9, dt)); if (P.length() < RT + .7) P.setLength(RT + .7);
    c.position.copy(P); c.up.copy(co.haut(M)); c.lookAt(this.vise); c.up.copy(Y); if (k < 1) { Q.copy(c.quaternion); c.position.lerpVectors(this.C0, P, k); c.quaternion.slerpQuaternions(this.Q0, Q, k); } champ(lerp(this.fov0, 64, k));
  }
  // le repère au sol pendant la consigne
  hud(c) {
    if (this.e !== 1) return; const M = this.co.moi, d = this.loin(M), ok = d < PRES * .7, W = innerWidth, H = innerHeight; A.copy(this.u).multiplyScalar(RT + .6).project(c); let x = A.x, y = A.y; const z = A.z > 1; if (z) { x = -x; y = -Math.abs(y) - 1; } const m = Math.max(Math.abs(x) / .86, Math.abs(y) / .70); if (m > 1) { x /= m; y /= m; } this.mk.style.opacity = 1; this.mk.style.transform = `translate(${(x + 1) / 2 * W}px,${(1 - y) / 2 * H}px) translate(-50%,-50%)`; const t = Math.max(Math.ceil(this.reste()), 0), s = ok ? `Reste là, ${t} s` : `Ici, ${Math.round(d * 27.8)} km, ${t} s`; if (s !== this.ms) { this.ms = s; this.mk.textContent = s; this.mk.classList.toggle('ok', ok); }
  }
  // cercle de lumière là où il va tomber
  sol(dt) { if (this.e !== 1) return; const f = this.co.ci.f, p = this.u.clone().multiplyScalar(RT + .62); f.pose(1, p, 6.5, null, 0, [2.6, 1.3, .35], .55 + .25 * Math.sin(this.t * 7), 0, 0, 0); if ((this.on = (this.on || 0) - dt) < 0) { this.on = .8; f.ajoute({ k: 4, p, s0: 11, s1: 2, d: .8, c: [2, 1.1, .4], al: .6 }); } }
  remove() { for (const p of this.co.P.values()) { const m = p.f.model; if (m?.nu) { m.nu = 0; for (const s of m.rig.sets) s.body.visible = s.mag.visible = s.bolt.visible = true; m.rig.glass.visible = m.rig.vi.visible = true; m.g.visible = true; m.rig.setW(p.f.w); } } this.h.remove(); this.mk.remove(); document.getElementById('hud').classList.remove('porte'); for (const p of this.co.P.values()) { p.f.porte = 0; p.f.crouch = 0; } }
}

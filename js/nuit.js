// La mission d'horreur : le jardin dans le noir complet, une lampe torche, des bruits dans le dos, des sursauts et de la musique par moments.
import { _t } from './lang.js';
import * as THREE from 'three';
import { v3, lerp, clamp, smooth, rnd, pick, damp, fwd } from './core.js'; import { sfx } from './sfx.js'; import { NOIR, tex } from './world.js'; import { touche as nomT } from './touches.js';
const NUIT = new THREE.Color(.0016, .0024, .0042), LUNE = new THREE.Color(.40, .55, 1), PORTEE = 60, AMIS = 2;
export class Nuit {
  constructor(g) {
    this.g = g; this.k = 0; this.to = 1; this.peur = .3; this.ec = 0; this.on = true; this.lv = 0; this.cou = 0; this.te = rnd(25, 45); this.tb = 9; this.ts = rnd(26, 40); this.tm = rnd(20, 35); this.tc = 0; this.fant = null; this.mus = null; this.t = 0; this.ton = [];
    const s = g.scene, r = g.r; this.o = { ex: r.toneMappingExposure, bg: s.backgroundIntensity, env: s.environmentIntensity, sun: g.sun.intensity, c: g.sun.color.clone(), fd: s.fog.density, fc: s.fog.color.clone() };
    this.image = { flou: 0, halo: .4, vig: .42 };
    // la lampe du joueur porte des ombres ; celles des deux amis les plus proches éclairent sans ombre
    const L = (i, sh) => { const l = new THREE.SpotLight(0xffe9c4, 0, PORTEE, .54, .9, 1.15); l.castShadow = sh; if (sh) { l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3; l.shadow.camera.near = .35; } s.add(l, l.target); return l; };
    this.l = [L(0, true), ...Array.from({ length: AMIS }, (_, i) => L(i + 1, false))]; this.dir = v3(0, 0, -1); this.m = new THREE.SpriteMaterial({ map: tex('glow.png', true), color: new THREE.Color(5, 4.2, 2.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); this.s = Array.from({ length: 7 }, () => { const p = new THREE.Sprite(this.m); p.visible = false; p.scale.setScalar(.4); s.add(p); return p; });
    const e = this.aide = document.createElement('div'); e.id = 'lampe'; e.textContent = ''; document.getElementById('hud').append(e); this.pose();
  }
  // k : 0 en plein jour, 1 dans le noir
  pose() {
    const { g, o } = this, k = this.k, s = g.scene, e = this.ec, q = (1 - k) ** 2; NOIR.value = lerp(.020, 1, q) + e * .30; s.backgroundIntensity = o.bg * (lerp(.006, 1, q) + e * .35); s.environmentIntensity = o.env * (lerp(.030, 1, q) + e * .25); g.sun.intensity = o.sun * (lerp(.012, 1, q) + e * .10); g.sun.color.copy(o.c).lerp(LUNE, k); s.fog.color.copy(o.fc).lerp(NUIT, Math.min(k * 1.6, 1)); if (e) s.fog.color.lerp(LUNE, e * .06); s.fog.density = lerp(o.fd, .017, k); this.image.vig = lerp(.42, .85, k);
    const V = g.bras()?.scene; if (V) V.environmentIntensity = o.env * (lerp(.055, 1, q) + e * .3 + (this.lv > .1 ? .05 : 0) * k);
  }
  info(t, d) { this.aide.textContent = t; this.aide.className = t ? 'on' : ''; clearTimeout(this.ti); if (d) this.ti = setTimeout(() => this.info(''), d * 1000); }
  touche() { this.on = !this.on; const g = this.g, l = +this.on; if (g.isHost) g.net.all({ t: 'lp', id: g.my?.id, l }); else g.net.to(0, { t: 'lp', l }); this.info(this.on ? '' : _t`Lampe éteinte. ${nomT('lampe')} pour la rallumer`); sfx.play('h_clic', -4, .08); }
  // la lampe tremble un court instant, sans jamais s'éteindre toute seule
  panne(s) { this.cou = Math.max(this.cou, Math.min(s, .45)); sfx.play('h_panne', -8, .1); }
  // appelée juste avant l'image : la lampe suit le regard
  lampes(cam, dt) {
    const g = this.g, me = g.my, d = v3(0, 0, -1).applyQuaternion(cam.quaternion), t = this.t; this.dir.lerp(d, damp(60, dt)).normalize(); this.cou -= dt;
    const panne = this.cou > 0, vac = panne ? (Math.sin(t * 61) * Math.sin(t * 37 + 1) > .2 ? .9 : .45) : 1 - .10 * Math.max(0, Math.sin(t * 7.3) * Math.sin(t * 2.1) - .6); this.lv = this.k * ((me?.alive ? this.on : !g.spc.on || !g.spc.f.noire) ? vac : 0);
    const l = this.l[0], c = Math.sin(t * 5) * .004 * (me?.speed?.() || 0), r = v3(1, 0, 0).applyQuaternion(cam.quaternion); /* collée à un mur, la lampe revient vers les yeux ; de près, elle éblouit moins */ const mur = g.world.ray(cam.position, r.clone().negate(), .55); this.ec1 = lerp(this.ec1 ?? .3, mur ? Math.max(mur.d - .25, 0) : .30, damp(14, dt)); l.intensity = 150 * this.lv * lerp(.30, 1, smooth(1, 9, this.rd ?? 12)); l.position.copy(cam.position).addScaledVector(r, -this.ec1).add(v3(0, -.12, 0)).addScaledVector(d, .06); l.target.position.copy(cam.position).addScaledVector(this.dir, 12).addScaledVector(r, c * 12); l.target.updateMatrixWorld();
    // la surface éclairée renvoie un peu de lumière sur l'arme et les mains
    const V = g.bras()?.scene; if (V) { const b = this.reb ||= new THREE.PointLight(0xffdfb0, 0, 5, 1.1); if (b.parent !== V) { V.add(b); b.position.set(-.42, .40, .12); } const h = g.world.ray(cam.position, this.dir, 12)?.d ?? 12; this.rd = lerp(this.rd ?? h, h, damp(7, dt)); b.intensity = this.lv * (.05 + .42 * smooth(9, 1, this.rd)); }
    const A = [...g.fighters.values()].filter(f => f !== me && f.alive && f !== g.oeil()).sort((a, b) => a.vis.distanceToSquared(cam.position) - b.vis.distanceToSquared(cam.position));
    for (let i = 1; i <= AMIS; i++) { const f = A.filter(f => !f.noire)[i - 1], q = this.l[i]; if (q.qui !== f) { q.qui = f; q.va = 0; } q.va = Math.min((q.va || 0) + dt * 3, 1); q.intensity = f ? 60 * this.k * q.va : 0; if (!f) continue; const u = fwd(f.aimYaw(), f.aimPitch()), p = f.eyePos().addScaledVector(u, .35); q.position.copy(p); q.target.position.copy(p).add(u); q.target.updateMatrixWorld(); }
    this.s.forEach((p, i) => { const f = A[i]; p.visible = !!f && !f.noire && this.k > .3; if (!p.visible) return; const u = fwd(f.aimYaw(), f.aimPitch()); p.position.copy(f.eyePos()).addScaledVector(u, .34); const w = Math.max(0, u.dot(v3().subVectors(cam.position, p.position).normalize())); p.scale.setScalar(.10 + w ** 6 * 1.5); });
  }
  // une silhouette surgit une fraction de seconde au bord de la lumière
  surgit() {
    const g = this.g, me = g.my, W = g.world, y = me.yaw + rnd(-.25, .25), d = v3(-Math.sin(y), 0, -Math.cos(y)), o = me.eyePos(), h = W.ray(o, d, 8), r = Math.min(h ? h.d - 1.4 : 6.5, 6.5); if (r < 2.6) return false; const p = o.addScaledVector(d, r), s = W.ray(p, v3(0, -1, 0), 5); if (!s) return false;
    this.fant = { T: this.type, id: 5, p: s.p.clone(), q: new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), y + Math.PI), v: v3(), st: 'rear', stT: .3, k: 2.2, fin: .42, d }; return true;
  }
  sursaut() {
    const g = this.g, me = g.my, dos = (r = 5) => { const a = me.yaw + rnd(-.8, .8); return me.p.clone().add(v3(Math.sin(a) * r, .8, Math.cos(a) * r)); }, n = pick(['murmure', 'murmure', 'souffle', 'cri', 'grince', 'gratte', 'panne', 'surgit', 'surgit', 'choc']);
    if (n === 'murmure') sfx.at('h_murmure', dos(1.2), 3, 3, .12); else if (n === 'souffle') sfx.at('h_souffle', dos(1.5), 4, 3, .08); else if (n === 'cri') sfx.at('h_cri', dos(14), 8, 8, .15); else if (n === 'grince') sfx.at('h_grince', dos(8), 4, 6, .15); else if (n === 'gratte') { for (let i = 0; i < 3; i++) setTimeout(() => sfx.at('h_gratte', dos(2.5), 2, 4, .15), i * 700); }
    else if (n === 'panne') { this.panne(rnd(1.6, 3)); setTimeout(() => sfx.at('h_murmure', dos(1), 4, 3, .1), 700); }
    else { this.panne(.5); setTimeout(() => { if (g.phase !== 'play' || !me.alive) return; if (n === 'surgit') this.surgit(); sfx.play('h_choc', 3, .06); g.shake(.9); this.cou = 0; }, 520); }
  }
  musique(n, db, boucle) { this.mus?.fin(3); this.mus = sfx.nappe(n, db, boucle ? .35 : 1.5, boucle); if (this.mus) this.mus.n = n; }
  vague(i, n, boss) { this.peur = .35 + .65 * i / Math.max(n - 1, 1); if (boss) { this.musique('h_traque', -9, true); this.panne(.9); setTimeout(() => sfx.play('h_choc', 1), 850); } else if (this.mus?.n === 'h_traque') { this.mus.fin(2); this.mus = null; } }
  repos() { if (this.mus?.n === 'h_traque') { this.mus.fin(3); this.mus = null; } if (rnd() < .6) this.musique('h_boite', -13); }
  tick(dt) {
    const g = this.g, me = g.my; this.t += dt; const nuit = g.phase === 'play' && !g.intro || this.k > .5 && g.phase !== 'end'; if (nuit && !this.deb) { this.deb = true; sfx.play('h_panne', -3); setTimeout(() => sfx.play('h_choc', 0), 700); this.fond = sfx.nappe('h_nappe', -13, 4, true); this.info(_t`${nomT('lampe')} : lampe torche`, 6); }
    const T = nuit ? this.to : g.phase === 'end' ? this.to : 0, d = T - this.k; if (Math.abs(d) > .001 || this.ec > 0) { this.k += clamp(d, -dt * .25, dt * .75); this.ec = Math.max(this.ec - dt * 2.2, 0); } this.pose();
    if (this.fant) { const f = this.fant; f.fin -= dt; f.stT += dt; f.p.addScaledVector(f.d, -dt * 5); if (f.fin <= 0) this.fant = null; }
    if (!me || g.phase !== 'play' || this.k < .5) return;
    if (me.alive && me.hp < me.max * .4 && (this.tc -= dt) <= 0) { this.tc = .95; sfx.play('h_coeur', -2); }
    if ((this.tb -= dt) <= 0) { this.tb = rnd(9, 20) / (.5 + this.peur); const a = me.yaw + rnd(-.9, .9), p = me.p.clone().add(v3(Math.sin(a) * 6, .5, Math.cos(a) * 6)); for (let i = 0; i < 5; i++) setTimeout(() => sfx.at('b_step', p, -3, 5, .2), i * 130); setTimeout(() => sfx.at(rnd() < .5 ? 'b_chit' : 'b_hiss', p, -3, 5, .2), 520); }
    if (me.alive && (this.ts -= dt) <= 0) { this.ts = rnd(22, 48) / (.55 + this.peur * .6); this.sursaut(); }
    if ((this.te -= dt) <= 0) { this.te = rnd(28, 55); this.ec = 1; setTimeout(() => { this.ec = Math.max(this.ec, .7); }, 160); setTimeout(() => sfx.play('h_tonnerre', rnd(-5, 3), .15), rnd(300, 1500)); }
    if ((this.tm -= dt) <= 0) { this.tm = rnd(45, 90); if (!this.mus || this.mus.mort) this.musique(rnd() < .65 ? 'h_cordes' : 'h_boite', rnd() < .3 ? -4 : -11); }
  }
  aube() { this.to = 0; this.fond?.fin(3); this.mus?.fin(2); this.fond = this.mus = null; }
  remove() { this.aube(); this.k = this.ec = 0; const { g, o } = this, s = g.scene; this.pose(); NOIR.value = 1; g.r.toneMappingExposure = o.ex; g.sun.color.copy(o.c); g.sun.intensity = o.sun; s.fog.color.copy(o.fc); s.fog.density = o.fd; for (const l of this.l) { l.removeFromParent(); l.target.removeFromParent(); l.dispose(); } for (const p of this.s) p.removeFromParent(); this.m.dispose(); clearTimeout(this.ti); this.aide.remove(); }
}

// Cinématiques du mode histoire : le prologue explique pourquoi il faut rétrécir, l'épilogue ramène l'équipe.
// Le prologue suit l'horloge du compte à rebours, comme l'entrée en scène : tout le monde voit la même chose.
import * as THREE from 'three';
import { R, v3, lerp, clamp, smooth, rnd } from './core.js'; import { TYPES } from './mission.js'; import { Soldier } from './actors.js'; import { CLASSES } from './classes.js'; import { Heli, K } from './entree.js'; import { sfx } from './sfx.js'; import { LONG } from './ver.js';
const $ = i => document.getElementById(i), Y = v3(0, 1, 0), flat = v => v.setY(0).normalize(), el = (t, c, x) => { const e = document.createElement(t); e.className = c; if (x) e.textContent = x; return e; };
const P1 = 5.4, P2 = 11, P3 = 16.4, L1 = 20.4, L2 = 24.6; export const CINE = 29.6;
// menace vue du ciel, menace vue du sol, chef, puis la conclusion une fois la mission réussie
const HIST = {
  jardin: ['Depuis trois nuits, plus un bruit au fond du jardin. Plus un oiseau, plus un chat.', 'Elles sont des milliers. Elles sortent à la nuit tombée, et elles approchent de la maison.', 'Leur impératrice pond dans une galerie large comme un doigt. Aucun humain ne peut y entrer.', 'L\'impératrice est tombée. Le jour se lève sur le jardin.'],
  fourmis: ['Un pot de basilic, au bord d\'une fenêtre. C\'est ici que tout commence.', 'Une colonie enragée s\'y est installée. Ce soir, elle sera dans la maison.', 'La reine se cache entre les racines. Vider le pot ne ferait que la faire fuir.', 'La colonie n\'a plus de reine. Le basilic est sauvé.'],
  cafard: ['La cuisine, après le repas. Quelqu\'un a laissé des miettes.', 'Elles sortent des fentes du mur. Le poison ne leur fait plus rien.', 'Leur roi vit derrière les plinthes, là où aucune main ne passe.', 'Le roi des restes est tombé. La cuisine est de nouveau à nous.'],
  araignee: ['Un bureau ordinaire. Personne n\'a déplacé ces livres depuis l\'hiver.', 'Toute une portée a grandi dessous. Trop rapide pour une main, trop petite pour nos armes.', 'La mère chasse entre les objets. Il faut aller la chercher chez elle.', 'Le nid est vide. On peut rouvrir les livres.'],
  guepes: ['Le déjeuner est servi. Personne n\'ose plus approcher de l\'assiette.', 'On en chasse une, dix reviennent.', 'La reine des frelons les commande. À notre taille, impossible de la viser.', 'L\'essaim se disperse. Le déjeuner peut reprendre.'],
  ver: ['Le basilic meurt par les racines. Quelque chose le dévore par en dessous.', 'Les insectes fuient vers la surface. Même eux ont peur.', 'À leur échelle, ce ver est long comme un train. Il ne sort que pour ce qui marche sur sa terre.', 'La terre ne bouge plus. Le basilic va repousser.'],
  invasion: ['Cette fois, elles ne viennent plus d\'un seul nid.', 'Fourmis, cafards, araignées, guêpes : toutes les espèces attaquent ensemble.', 'Quatre chefs les dirigent. Tant qu\'ils vivent, rien ne les arrêtera.', 'Les quatre chefs sont tombés. La maison est sauvée.']
};
const LABO = ['À notre taille, on ne peut rien contre elles. Elles passent entre nos balles et disparaissent dans une fissure.', 'Il faut descendre à leur échelle et entrer dans le nid. Mais un corps humain ne survit pas à la réduction.', 'Le plastique, si. La machine va donc vous changer en figurines, puis vous rétrécir.'];

// un soldat moderne qui partage la position et la démarche d'un joueur
export function moderne(f, scene, seul) { const o = Object.create(f), met = v => { for (const k in v) Object.defineProperty(o, k, { value: v[k], writable: true, enumerable: true, configurable: true }); }; met({ cl: 'moderne', w: 0, W: { rl: 2 }, kind: 'photo', kit: { g: [0, 2], s: ['origine', 'origine'], c: 'soldat' } }); if (seul) met({ vis: v3(), v: v3(), yaw: 0, pitch: 0, eye: R.EYE, crouch: 0, prone: 0, slide: 0, sprint: 0, ads: 0, reload: -1, grounded: true, glide: false, aimYaw() { return this.yaw; }, aimPitch: () => -.35 }); const m = new Soldier(o, scene); m.ghost(false); m.o = o; return m; }

export class Prologue {
  constructor(g, intro) {
    this.g = g; this.i = intro; const M = g.mi.M, w = M.waves; this.h = HIST[g.mi.key] || HIST.invasion; this.done = new Set(); this.b = []; this.noir = el('u', 'noir'); this.st = el('q', 'st'); this.ti = el('h1', 'ti', M.n); $('intro').append(el('u', 'bande'), this.noir, this.ti, this.st); $('intro').classList.add('cine');
    this.L = this.piste(); const esp = [...new Set(w.slice(0, 4).flatMap(x => Object.keys(x.o)))].slice(0, 4), boss = TYPES[w.at(-1).boss?.[0]] || TYPES.reine; this.boss = boss; const N = 14;
    for (let i = 0; i < N; i++) { const T = TYPES[esp[i % esp.length]], s = this.bug(T, 60 + i); s.s0 = i / N * 1.25; s.lat = (i % 3 - 1) * 1.25 + rnd(-.3, .3); s.vit = rnd(2.7, 3.3); s.haut = T.fly ? rnd(1, 2.4) : 0; this.b.push(s); }
    this.B = this.bug(boss, 90); const T = boss.sp === 'ver' ? { ...boss } : { ...boss, s: boss.s * (boss.sp === 'araignee' ? 8.5 : 13) / boss.hl, c: 0x1a78ff, lu: 9 }; this.H = this.bug(T, 91); 
    // au labo : le faisceau de l'hologramme et deux gardes
    const q = this.q = new THREE.Group(); q.position.set(.45, 0, -8.7); intro.r.add(q); this.holo = intro.projecteur(q); this.gd = [[-2.3, -3.9, .35], [3.0, -3.8, -.3]].map(([x, z, y]) => { const m = moderne(g.my, g.scene, true); m.o.p0 = v3(x, 0, z); m.o.yaw = intro.ry + y; m.g.scale.setScalar(m.s * K); return m; });
    this.son = sfx.nappe('h_nappe', -20, 3);
  }
  bug(T, id) { return { T, id, p: v3(0, -500, 0), q: new THREE.Quaternion(), v: v3(), st: 'walk', stT: 0, k: 1 }; }
  // une longue ligne de sol dégagée, pas trop loin du départ
  piste() {
    const W = this.g.world, my = this.g.my.p, C = W.goodL.filter((_, i) => i % 3 === 0).map(i => W.pos(i)).filter(p => p.distanceTo(my) < 48); let best = null, note = -1; const n = Math.min(C.length, 60), so = this.g.sd.clone().negate();
    for (let j = 0; j < n; j++) { const a = C[Math.floor(j * C.length / n)]; for (let k = 0; k < 8; k++) { const d = v3(Math.cos(k * .785), 0, Math.sin(k * .785)), P = [a]; let p = a; for (let i = 0; i < 17; i++) { const o = p.clone().add(v3(0, 1.3, 0)); if (W.ray(o, d, 1.7)) break; const h = W.ray(o.addScaledVector(d, 1), v3(0, -1, 0), 2); if (!h || Math.abs(h.p.y - p.y) > .4 || h.n.y < .75) break; p = h.p.clone(); P.push(p); } if (P.length < 8) continue; const lar = [.3, .55, .85].reduce((s, q) => { const m = P[Math.floor(P.length * q)].clone().add(v3(0, 1.2, 0)); return s + (W.ray(m, so, 60) ? 0 : 5) + [1, -1].reduce((x, e) => x + Math.min(W.ray(m, v3(-d.z * e, 0, d.x * e), 5)?.d ?? 5, 5), 0) * .8; }, 0), v = P.length * .7 + lar; if (v > note) { note = v; best = P; } } }
    best ||= [my.clone(), my.clone().add(v3(1, 0, 0))]; while (best.length < 3) best.push(best.at(-1).clone().add(best.at(-1).clone().sub(best.at(-2)))); return best;
  }
  sur(s) { const L = this.L, n = L.length - 1, x = clamp(s, 0, n - .001), i = Math.floor(x); return L[i].clone().lerp(L[i + 1], x - i); }
  get dir() { return flat(this.L.at(-1).clone().sub(this.L[0])); }
  une(n, u, f) { if (this.u >= u && !this.done.has(n)) { this.done.add(n); if (this.u < u + .5) f(); } }
  // t négatif : temps restant avant l'entrée en scène
  tick(dt, t) {
    const u = this.u = t + CINE, g = this.g, I = this.i, plan = this.plan = u < P1 ? 0 : u < P2 ? 1 : u < P3 ? 2 : u < L1 ? 3 : u < L2 ? 4 : 5, D = [0, P1, P2, P3, L1, L2, CINE], a = D[plan], b = D[plan + 1]; I.brume(plan > 2); I.r.visible = plan > 2; this.dt = dt;
    const txt = plan < 3 ? this.h[plan] : LABO[plan - 3]; if (this.txt !== txt) { this.txt = txt; this.st.textContent = txt; } this.st.style.opacity = smooth(a + .35, a + .9, u) * (1 - smooth(b - .5, b - .1, u)); this.ti.style.opacity = smooth(.5, 1.4, u) * (1 - smooth(P1 - .9, P1 - .2, u)); this.noir.style.opacity = Math.max(1 - smooth(a, a + (plan ? .22 : 1.1), u), smooth(b - .16, b, u));
    this.une('w', P1 + .3, () => sfx.play('b_step', -8)); this.une('w2', P1 + 1.8, () => sfx.play('b_hiss', -10)); this.une('r', P2 + 2.1, () => sfx.play('b_roar', -5)); this.une('l', P3 + .2, () => sfx.play('machine', -14)); this.une('t', L1 + .1, () => sfx.play('scan', -16)); this.une('p', L2 + .2, () => sfx.play('porte', -14));
    // la colonne avance vers la caméra
    const d = this.dir, side = v3(-d.z, 0, d.x), n = this.L.length - 1, W = g.world; this.vus = [];
    if (plan === 1) for (const s of this.b) { const x = (s.s0 * n * .8 - 1.5 + (u - P1) * s.vit * .62); if (x > n - .4 || x < 0) continue; const p = this.sur(x).addScaledVector(side, s.lat), h = W.ray(p.clone().add(v3(0, 1.1, 0)), v3(0, -1, 0), 2.4); if (h) p.copy(h.p); p.y += s.haut + (s.haut ? Math.sin(u * 3 + s.id) * .25 : 0); s.p.copy(p); s.v.copy(d).multiplyScalar(s.vit * 1.6); this.face(s, d, h && !s.haut ? h.n : Y); s.st = s.haut ? 'fly' : 'walk'; if (s.T.sp === 'guepe') s.st = 'walk'; s.stT += dt; this.vus.push(s); }
    if (plan === 2) { const B = this.B, k = u - P2, m = this.sur(n * .42), av = B.T.sp === 'ver' ? 0 : 1.5 * (1 - smooth(0, 1.9, k)); B.p.copy(m).addScaledVector(d, -av * 1.6); const h = W.ray(B.p.clone().add(v3(0, 1.4, 0)), v3(0, -1, 0), 3); if (h) B.p.y = h.p.y; if (B.T.fly) B.p.y += 1.3; B.v.copy(d).multiplyScalar(k < 1.8 ? 2.6 : 0); this.face(B, d, Y); const st = B.T.sp === 'ver' ? k < .9 ? 'under' : k < 1.6 ? 'wind' : k < 2.1 ? 'emerge' : 'roar' : k < 2 ? 'walk' : 'roar'; if (B.st !== st) { B.st = st; B.stT = 0; } B.stT += dt; this.vus.push(B); }
    const lab = plan > 2, q = this.q; q.visible = lab; if (lab) { const H = this.H, y = q.localToWorld(v3(0, .62, 0)); H.p.copy(y); if (H.T.fly) H.p.y += 6; this.face(H, v3(0, 0, -1).applyAxisAngle(Y, I.ry + .9 + u * .35), Y); H.v.set(0, 0, 0); H.st = Math.sin(u * .9) > .55 && H.T.sp !== 'ver' ? 'roar' : 'walk'; H.stT = u; this.vus.push(H); I.holoTick(this.holo, u); }
    for (const m of this.gd) { m.g.visible = lab; if (lab) { m.o.vis.copy(I.r.localToWorld(m.o.p0.clone())); m.pose(dt); m.g.scale.setScalar(m.s * K); m.g.updateMatrixWorld(true); } }
    I.poste(dt, lab);
  }
  face(s, d, n) { const z = d.clone().negate().addScaledVector(n, d.dot(n)).normalize(), x = n.clone().cross(z).normalize(); s.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z)); }
  betes(Z, dt) { for (const s of this.vus || []) Z.draw(s, dt, this.g.world, true, false); const w = this.vus?.includes(this.H) && Z.ver?.L.get(91), k = 1.9; if (w) { w.h.visible = false; w.m.scale.setScalar(k); w.m.position.copy(this.H.p).multiplyScalar(1 - k); } }
  cam(c) {
    const u = this.u, g = this.g, W = g.world, r = this.i.r, A = v3(), P = v3(), pl = this.plan, d = this.dir, side = v3(-d.z, 0, d.x), n = this.L.length - 1; let fv = 50; const vise = (o, l) => { const e = P.clone().sub(o), m = e.length(), h = W.ray(o, e.divideScalar(m), m + .5); if (h) P.copy(o).addScaledVector(e, Math.max(h.d - .5, l)); };
    if (pl === 0) { const b = W.b, k = u / P1, s = W.sect, R_ = Math.min(b.r || Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2, 40), o = s ? g.my.p.clone() : v3(0, g.my.p.y, 0), a = 1.1 + k * .55; o.y += 1.5; A.copy(o); P.copy(o).add(v3(Math.cos(a) * R_ * lerp(1.15, .8, k), R_ * lerp(.85, .42, k), Math.sin(a) * R_ * lerp(1.15, .8, k))); vise(o.clone().add(v3(0, 2, 0)), 6); fv = 48; }
    else if (pl === 1) { const k = (u - P1) / (P2 - P1), e = this.sur(n - .2); P.copy(e).addScaledVector(side, lerp(.9, .2, k)).add(v3(0, lerp(.42, .8, k), 0)).addScaledVector(d, lerp(-.8, .4, k)); A.copy(this.sur(n * .45)).add(v3(0, lerp(.5, .3, k), 0)); vise(e.clone().add(v3(0, .9, 0)), .2); fv = 52; }
    else if (pl === 2) { const k = (u - P2) / (P3 - P2), T = this.B.T, z = T.sp === 'ver' ? 15 : T.fly ? T.hl * 3 + 3.2 : T.sp === 'araignee' ? T.hl * 5 + 2.5 : T.hl * 1.9 + 2, m = this.sur(n * .42).add(v3(0, T.sp === 'ver' ? 5.6 : T.fly ? 2 : T.hl * .42, 0)), a = lerp(.75, .25, k); A.copy(m); A.y += (T.sp === 'ver' ? 0 : T.hl * .35 + (T.sp === 'araignee' ? .8 : 0)) * smooth(P2 + 1.8, P2 + 2.6, u); P.copy(m).addScaledVector(d.clone().applyAxisAngle(Y, a), z * lerp(1.15, .95, k)); P.y = this.sur(n * .42).y + lerp(.45, .7, k) + (T.fly ? 1.5 : 0); vise(m, 1.6); const s = .05 * smooth(P2 + 1.9, P2 + 2.2, u) * (1 - smooth(P2 + 3.2, P2 + 3.9, u)); P.add(v3(rnd(-s, s), rnd(-s, s), rnd(-s, s))); fv = 55; }
    else { const loc = (a, b) => { r.localToWorld(P.set(...a)); r.localToWorld(A.set(...b)); }, k = pl === 3 ? (u - P3) / (L1 - P3) : pl === 4 ? (u - L1) / (L2 - L1) : (u - L2) / (CINE - L2);
      if (pl === 3) { loc([lerp(3.7, 3.1, k), lerp(2.2, 2, k), lerp(-3.9, -4.4, k)], [.1, 1.15, -8.2]); fv = 48; } else if (pl === 4) { loc([lerp(-2.7, -1.9, k), 1.55, lerp(-10.6, -10.2, k)], [.85, 1.25, -5.2]); fv = lerp(44, 38, k); } else { loc([lerp(-1.6, -.9, k), lerp(.7, 1.1, k), lerp(-4.6, -3.7, k)], [0, lerp(1.7, 1.45, k), 0]); fv = 50; } }
    c.position.copy(P); c.up.copy(Y); c.lookAt(A); if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  remove() { this.son?.fin(1.5); for (const m of this.gd) m.remove(); this.q.removeFromParent(); $('intro').classList.remove('cine'); for (const e of [...$('intro').querySelectorAll('.bande,.noir,.ti,.st')]) e.remove(); }
}

// ---------- mission réussie : l'hélicoptère revient chercher l'équipe ----------
const HOOK = 3.7, CAP = .085, ARR = 3.6, SAUT = 4.4, DEP = 5.1; export const FINALE = 9.4;
export class Epilogue {
  constructor(g) {
    this.g = g; this.e = 0; const W = g.world, F = [...g.fighters.values()].filter(f => f.alive && f.model).sort((a, b) => (b === g.my) - (a === g.my)).slice(0, 4), haut = p => (W.ray(p.clone().add(v3(0, .5, 0)), Y, 30)?.d ?? 30) > 13, o = g.my.p, S = [];
    if (F.length) { const C = W.goodL.map(i => W.pos(i)).sort((a, b) => a.distanceToSquared(o) - b.distanceToSquared(o)); let n = 0; for (const p of C) { if (S.length >= F.length || n > 500) break; if (S.some(q => q.distanceTo(p) < 5 || q.distanceTo(p) > 15)) continue; n++; if (haut(p)) S.push(p); } }
    this.L = F.slice(0, S.length).map((f, i) => ({ f, p: S[i], y: rnd(-.5, .5), h: new Heli(g, f.slot), r: rnd(0, .35) * (i > 0), s: f.model.s })); const c = this.c = v3(); for (const q of this.L) c.add(q.p); if (this.L.length) c.divideScalar(this.L.length); else c.copy(o);
    let b = -1; for (let i = 0; i < 12; i++) { const a = i * .5236, l = W.ray(c.clone().add(v3(0, 1.4, 0)), v3(Math.cos(a), .12, Math.sin(a)).normalize(), 14)?.d ?? 14; if (l > b) { b = l; this.a = a; } } this.dist = clamp(b - .6, 2.5, this.L.length > 1 ? 10 : 7);
    for (const q of this.L) { q.y = Math.atan2(-Math.cos(this.a), -Math.sin(this.a)) + q.y; q.f.model.ghost(false); } this.st = el('q', 'st', HIST[g.mi.key]?.[3]); $('intro').append(el('u', 'bande'), this.st); $('intro').classList.add('cine'); $('hud').classList.add('ent'); this.sons = new Set();
  }
  une(n, t, f) { if (this.e >= t && !this.sons.has(n)) { this.sons.add(n); f(); } }
  tick(dt) {
    const e = this.e += dt, g = this.g; this.st.style.opacity = smooth(.8, 1.5, e) * (1 - smooth(FINALE - .8, FINALE - .1, e)); this.une('h', .5, () => sfx.play('helico', -8)); this.une('j', SAUT, () => sfx.play('jump2', -12)); this.une('l', SAUT + .5, () => sfx.play('land', -10));
    for (const q of this.L) {
      const f = q.f, m = f.model; if (!m) continue; const w = e - q.r, h = q.h, a = clamp((w - .3) / (ARR - .3), 0, 1), l = Math.max(w - DEP, 0), av = v3(-Math.sin(q.y), 0, -Math.cos(q.y)), pose = q.p.clone().addScaledVector(av, -1.5); h.tick(dt); h.cp.visible = true;
      if (w < DEP + 5) h.at(pose.clone().add(v3(0, HOOK + 24 * (1 - a) ** 2.1 + 3.2 * l ** 1.9, 0)).addScaledVector(av, -14 * (1 - a) ** 1.6 + 1.4 * l ** 2), q.y, a < 1 ? -.12 * (1 - a) : -.16 * smooth(0, 1.4, l), 0, .05 * Math.sin(w * 3) * (1 - a) + .05 * Math.sin(l * 5)); else h.g.visible = false;
      const j = clamp((w - SAUT) / .5, 0, 1), vis = q.p.clone(); if (j > 0) { vis.lerp(h.pied(), j); vis.y += Math.sin(j * Math.PI) * .8; } f.vis.copy(vis); const y0 = f.yaw, p0 = f.pitch, v0 = f.v.clone(); f.yaw = q.y; f.pitch = 0; f.v.set(0, 0, 0); f.grounded = j <= 0 || j >= 1; m.pose(dt); f.yaw = y0; f.pitch = p0; f.v.copy(v0); m.g.visible = h.g.visible;
      if (a > .7 && w < DEP + .8 && rnd() < .6) g.fx.a.emit(1, pose.clone().add(v3(rnd(-1.4, 1.4), .1, rnd(-1.4, 1.4))), v3(rnd(-1, 1), .1, rnd(-1, 1)), { c: [.62, .57, .5, .3], s0: .3, s1: 1.3, life: .8, v0: 3, v1: 7, g: .6, sp: .8 });
    }
  }
  cam(c) {
    const e = this.e, W = this.g.world, k = smooth(0, DEP + 1, e), a = this.a + lerp(-.45, .35, Math.min(e / FINALE, 1.6)), o = this.c.clone().add(v3(0, 1.2, 0)), d = v3(Math.cos(a), lerp(.16, .05, k), Math.sin(a)).normalize(), h = W.ray(o, d, this.dist + .6), P = o.clone().addScaledVector(d, h ? Math.max(h.d - .6, 1.6) : this.dist), A = o.clone(); A.y += lerp(.2, 1.7, smooth(1, ARR, e)); const H = this.L[0]?.h; if (H && e > DEP) A.lerp(H.pied().add(v3(0, 1.5, 0)), Math.min(smooth(DEP, DEP + 1.2, e), .9) * (H.g.visible ? 1 : 0) || (this.fin ? 1 : 0)); if (H?.g.visible || !this.der) this.der = A.clone();
    c.position.copy(P); c.up.copy(Y); c.lookAt(this.der); const fv = 58; if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  remove() { for (const q of this.L) { q.h.remove(); } $('intro').textContent = ''; $('intro').classList.remove('cine'); $('hud').classList.remove('ent'); }
}

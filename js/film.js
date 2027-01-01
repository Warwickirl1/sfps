// Film parlé d'une mission : même horloge que le prologue, avec des personnages qui jouent (gestes CC0 de Quaternius, outils/film/gestes.py) et une bande-son mixée à part.
import { _t } from './lang.js';
import * as THREE from 'three';
import { v3, lerp, clamp, smooth, damp } from './core.js'; import { Prologue, Epilogue, moderne } from './cine.js'; import { TYPES } from './mission.js'; import { K } from './entree.js'; import { sfx } from './sfx.js'; import { FILMS } from './filmdata.js'; import { heros, herosCarte, habille, vivant } from './heros.js'; import { anime } from './accessoires.js'; import { Decor, faisceau, poussiere } from './decor.js'; export { heros };
const $ = i => document.getElementById(i), Y = v3(0, 1, 0), Q = () => new THREE.Quaternion(), qE = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), el = (t, c, x) => { const e = document.createElement(t); e.className = c; if (x) e.textContent = x; return e; };
const NOM = { vasseur: 'Vasseur', morel: 'Morel', aubry: 'Aubry', kessler: 'Kessler', siege1: _t('Siège 1'), siege7: _t('Siège 7'), tokyo: _t('Journal, Tokyo'), saopaulo: _t('Journal, São Paulo'), berlin: _t('Journal, Berlin'), newyork: _t('Journal, New York') };
// la caméra glisse, elle ne tremble jamais
export const tremble = () => v3();

// ---------- gestes ----------
let GE = null;
const OS = ['Pelvis', 'Torso', 'Head', 'UpperArmL', 'UpperArmR', 'ForeArmL', 'ForeArmR', 'ThighL', 'ThighR', 'ShinL', 'ShinR', 'FootL', 'FootR', 'HandL', 'HandR'], UA = .29, FA = .25, TH = .43, SH = .415;
export async function gestes() { const r = await fetch('assets/film/gestes.bin'), b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); GE = { ...h, d: new Int16Array(b, 4 + n) }; }
function lit(c, t, o) {
  const [de, n] = GE.c[c], N = GE.n, x = (t * GE.fps) % (n - 1), i = Math.floor(x), k = x - i, a = de + i * N, b = a + N, D = GE.d; o.p.set(...[0, 1, 2].map(j => lerp(D[a + j], D[b + j], k) / 8000));
  OS.forEach((_, j) => { const q = (s, w) => w.set(D[s + 3 + j * 4], D[s + 4 + j * 4], D[s + 5 + j * 4], D[s + 6 + j * 4]).normalize(); q(a, o.q[j]).slerp(q(b, tq), k); }); return o;
}
const tq = Q(), vide = () => ({ p: v3(), q: OS.map(Q) }), A = vide(), B = vide(), dn = (q, l) => v3(0, -l, 0).applyQuaternion(q);
// un personnage : une suite de gestes fondus l'un dans l'autre, un regard, une arme portée ou non
export class Acteur {
  constructor(m, o = {}) { this.m = m; this.c = this.c0 = o.c || 'debout'; this.t = o.t ?? Math.random() * 3; this.t0 = 0; this.f = 1; this.vit = 1; this.ry = this.rp = this.py = 0; this.o = o; this.r = { p: v3(), q: OS.map(Q) }; const g = m.rig; this.av0 = { v: [...g.sets.flatMap(s => [s.body, s.mag, s.bolt]), g.vi, g.glass].map(o => [o, o.visible]), h: [g.hl, g.hr].map(o => [o, o.position.clone(), o.quaternion.clone()]) }; if (!o.arme) for (const s of m.rig.sets) for (const q of [s.body, s.mag, s.bolt]) q.visible = false; m.rig.vi.visible = m.rig.glass.visible = !!o.arme; }
  // rend l'arme et les mains au jeu
  rend() { const g = this.m.rig, s = this.av0; for (const [o, v] of s.v) o.visible = v; for (const [o, p, q] of s.h) { o.position.copy(p); o.quaternion.copy(q); } }
  geste(c, fondu = .55, t) { if (c === this.c) return; this.c0 = this.c; this.t0 = this.t; this.c = c; this.t = t ?? .2; this.f = 0; this.df = 1 / fondu; }
  // regard : lacet et tangage de la tête, en plus du geste ; le buste suit un peu
  regard(y, p = 0) { this.ny = clamp(y, -1.15, 1.15); this.np = clamp(p, -.5, .5); }
  // figurines trapues : un genou à terre, buste penché, elles ont l'air à quatre pattes. Le buste se redresse, les mains quittent le sol.
  droit(r) {
    if (this.m.c === 'soldat' || this.m.c === 'moderne') return; const w = this.c === 'genou' ? smooth(0, 1, this.f) : this.c0 === 'genou' ? 1 - smooth(0, 1, this.f) : 0; if (w <= 0) return;
    const o = r.q[1].clone(), F = v3(0, 0, -1).applyQuaternion(o), U = v3(0, 1, 0).applyQuaternion(o), h = F.setY(0).lengthSq() > .02 ? F : U.setY(0), cap = Q().setFromAxisAngle(Y, Math.atan2(-h.x, -h.z)), droite = cap.clone().multiply(qE(-.16, 0, 0)); r.q[1].slerp(droite, .92 * w); r.q[2].slerp(cap, .85 * w);
    const d = r.q[1].clone().multiply(o.invert()), p = Q().slerp(d, .45); for (const i of [3, 4, 5, 6, 13, 14]) r.q[i].premultiply(p);
  }
  joue(dt, parle = 0, now = 0) {
    const m = this.m, r = this.r; this.t += dt * this.vit; this.t0 += dt; this.f = Math.min(1, this.f + dt * (this.df || 9)); lit(this.c, this.t, A); r.p.copy(A.p); A.q.forEach((q, i) => r.q[i].copy(q)); if (this.f < 1) { const k = 1 - smooth(0, 1, this.f); lit(this.c0, this.t0, B); r.p.lerp(B.p, k); B.q.forEach((q, i) => r.q[i].slerp(q, k)); }
    this.droit(r); const e = damp(4.5, dt); this.ry = lerp(this.ry, this.ny || 0, e); this.rp = lerp(this.rp, this.np || 0, e); this.py = lerp(this.py, parle, damp(9, dt)); const hoche = this.py * (.045 * Math.sin(now * 5.3) + .035 * Math.sin(now * 8.9 + 1)), pen = this.py * .05 * Math.sin(now * 2.1);
    r.q[1].premultiply(qE(0, this.ry * .22, 0)); r.q[2].premultiply(qE(this.rp + hoche, this.ry, pen)); const [pq, to, he] = r.q, hip = r.p.clone(); hip.y += .078; const pel = hip.clone().add(v3(0, .05, 0).applyQuaternion(pq)), tor = pel.clone().add(v3(0, .09, -.015).applyQuaternion(pq)), nk = tor.clone().add(v3(0, .48, 0).applyQuaternion(to));
    this.plie?.(r); m.put('Pelvis', pel, pq); m.put('Torso', tor, to); m.put('Head', nk, he); const W = [], g = m.rig;
    ['L', 'R'].forEach((n, i) => { const s = i ? 1 : -1, sh = v3(s * .205, .355, 0).applyQuaternion(to).add(tor), u = r.q[3 + i], f = r.q[5 + i], el_ = sh.clone().add(dn(u, UA)); m.put('UpperArm' + n, sh, u); m.put('ForeArm' + n, el_, f); W.push(el_.clone().add(dn(f, FA))); const h = v3(s * .098, -.05, 0).applyQuaternion(pq).add(pel), a = r.q[7 + i], b = r.q[9 + i], kn = h.clone().add(dn(a, TH)); m.put('Thigh' + n, h, a); m.put('Shin' + n, kn, b); m.put('Foot' + n, kn.clone().add(dn(b, SH)), r.q[11 + i]); });
    // arme en bandoulière, plaquée sur le gilet, canon vers le bas
    g.position.copy(v3(...(this.o.ap || [.03, .10, -.235])).applyQuaternion(to).add(tor)); g.quaternion.copy(to).multiply(qE(...(this.o.ar || [-.95, 1.05, .15]))); const iq = g.quaternion.clone().invert();
    [[g.hl, g.wl0, g.H0], [g.hr, g.wr, this.hr0 ||= g.hr.position.clone()]].forEach(([h, w, o], i) => { const u = o.clone().sub(w).normalize(), C = Q().setFromUnitVectors(u, v3(0, -1, 0)), q = r.q[13 + i].clone().multiply(Q().setFromAxisAngle(Y, (i ? 1 : -1) * (this.o.pa ?? 1.5))).multiply(C); h.quaternion.copy(iq).multiply(q); h.position.copy(W[i]).sub(g.position).applyQuaternion(iq).sub(w.clone().sub(o).applyQuaternion(h.quaternion)); });
    if (m.anim?.length) anime(m, 0); // les accessoires suivent le geste, pas la pose de jeu
  }
}
// tenue d'une autre couleur : le camouflage devient gris puis prend la teinte ; ce qui est noir (lunettes, sangles) le reste
const HAB = {};
function habit(a, k, c, lo, hi) {
  return HAB[k + a.uuid] ||= (() => { const m = new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, metalnessMap: a.metalnessMap, metalness: a.metalnessMap ? 1 : 0, roughness: 1 }), T = new THREE.Color(...c); m.onBeforeCompile = s => { s.uniforms.uT = { value: T }; s.fragmentShader = 'uniform vec3 uT;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{float y=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(y),uT,smoothstep(${lo.toFixed(3)},${hi.toFixed(3)},y))*mix(.8,1.12,smoothstep(.04,.3,y));}`); }; m.customProgramCacheKey = () => 'habit' + k; return m; })();
}
const tenue = (m, k, ...o) => { const f = q => { if (q.isMesh && q.material.normalMap) q.material = q.userData.m = habit(q.material, k, ...o); }; for (const n in m.p) if (!n.startsWith('Team')) m.p[n].traverse(f); for (const h of [m.rig.hl, m.rig.hr]) h.traverse(q => q.userData.hand && f(q)); for (const c of ['L', 'R']) m.p['UpperArm' + c].traverse(q => { if (q.name.startsWith('Team')) q.visible = false; }); };

// ---------- le film ----------
export class Film extends Prologue {
  constructor(g, intro) {
    super(g, intro); herosCarte(g.r); const F = this.F = FILMS[g.mi.key]; this.C = F.plans; this.D = F.duree; this.nomP = Object.keys(F.plans); this.bs = sfx.piste(F.son); $('intro').classList.add('parle');
    // deux colonies : rouge et noire. Seules, elles se tueraient.
    const O = TYPES.ouvriere, N = { ...O, c: 0x4a3c3c }, S = TYPES.soldat; this.e1 = this.bug(O, 70); this.e2 = this.bug(N, 71); this.b.forEach((s, i) => { s.T = i % 5 === 4 ? S : i % 2 ? N : O; });
    const J = (x, z, y, o, hab) => { const m = moderne(g.my, g.scene, true); if (hab) tenue(m, ...hab); habille(m, hab); m.o.p0 = v3(x, 0, z); m.o.y0 = y; const a = new Acteur(m, o); m.g.visible = false; return a; };
    this.R = { vasseur: J(1.85, -7.75, -.95 + Math.PI, { c: 'debout', t: 0 }, ['noir', [.0055, .0075, .0125], .012, .06]), morel: J(-1.0, -6.55, -.62, { c: 'bras', t: 1 }), aubry: J(1.98, -1.72, Math.PI, { c: 'touche', t: 0 }, ['blanc', [.50, .53, .55], .035, .15]) };
    this.lu = intro.lu.S.map(l => ({ p: l.position.clone(), a: l.target.position.clone(), c: l.color.clone(), i: l.intensity, n: l.angle })); intro.bouts?.();
    const fa = intro.r.userData.fais || [], mf = faisceau([.50, .70, .86], .16); for (const f of fa) f.material = mf; this.dec1 = new Decor(intro.r, [...fa, this.holo].filter(Boolean));
    // poussières en suspension aussi dans les plans d'insectes, autour de ce que regarde la caméra
    this.pou = poussiere(); this.pou.scale.setScalar(.55); g.scene.add(this.pou);
  }
  troupe() { return []; } musique() { return null; }
  // couleurs réglées pour le film, sans l'effet pellicule du jeu ; il revient en douceur pendant le vol
  get image() { const u = this.u, x = u < this.C.salle || u > this.D + 10.8, q = smooth(this.D + 10.8, this.D + 12.9, u); return { ...(x ? {} : { ech: K, haze: .011, avant: this.dec1.sol.avant }), film: q, vig: lerp(.62, .42, q), halo: lerp(.13, .08, q), ray: this.ray || .015, ks: lerp(x ? .92 : 1.08, 1.06, q), kc: lerp(x ? .52 : .40, .30, q) }; }
  // les projecteurs suivent le plan : p, a en repère de la salle
  projo(i, p, a, c, k, n) { const l = this.i.lu.S[i], o = this.lu[i]; l.position.set(...(p || o.p.toArray())); l.target.position.set(...(a || o.a.toArray())); c ? l.color.set(...c) : l.color.copy(o.c); l.intensity = l.userData.i = k ?? o.i; l.angle = n ?? o.n; l.target.updateMatrixWorld(); }
  lumieres(pl) {
    for (let i = 0; i < 4; i++) this.projo(i); const R = this.R, gros = (w, c1 = [1, .86, .7], c2 = [.42, .72, 1], s = 1) => { const p = R[w].m.o.p0, y = R[w].m.o.y0, f = v3(-Math.sin(y), 0, -Math.cos(y)), d = v3(f.z, 0, -f.x).multiplyScalar(s), P = p.clone().addScaledVector(f, 2.6).addScaledVector(d, 1.9), B = p.clone().addScaledVector(f, -2.4).addScaledVector(d, -1.5); this.projo(2, [P.x, 3.0, P.z], [p.x, 1.45, p.z], c1, w === 'vasseur' ? 1.1 : 4.2, .34); this.projo(3, [B.x, 3.1, B.z], [p.x, 1.45, p.z], c2, w === 'vasseur' ? 3.4 : 7, .40); };
    if (pl === 'vasseur' || pl === 'neuf' || pl === 'ordre') gros('vasseur', [1, .92, .82], [.4, .72, 1], -1); else if (pl === 'morel' || pl === 'retour' || pl === 'va') gros('morel', [.78, .9, 1], [1, .74, .46], 1); else if (pl === 'aubry' || pl === 'silence') gros('aubry', [.62, .86, 1], [1, .8, .58], 1);
  }
  tick(dt, t) {
    this.prepare(); const u = this.u = t + this.D, C = this.C, L = this.nomP, i = Math.max(L.findLastIndex(n => u >= C[n]), 0), pl = L[i], a = C[pl], rep = pl === 'titre' && u > a + 1, b = L[i + 1] ? C[L[i + 1]] : this.D, I = this.i, lab = u >= C.salle || rep, d = this.dir, g = this.g, W = g.world, n = this.L.length - 1, side = v3(-d.z, 0, d.x); this.k = (u - a) / (b - a); this.w = u - a; this.plan = i; this.nom = rep ? 'salle' : pl; /* le laboratoire se prépare derrière l'écran noir du titre : aucun à-coup à son arrivée */ I.brume(lab); I.r.visible = lab; { const h = this.g.r.domElement.height, p = this.pou; if (lab) this.dec1.tick(u, h); p.visible = !lab && u < this.D; if (p.visible) { p.material.uniforms.t.value = u; p.material.uniforms.h.value = h * .55; const c = this.g.cam, d = c.getWorldDirection(this.dv ||= v3()).multiplyScalar(this.g.foy || 2); p.position.copy(c.position).add(d); p.position.set(Math.round(p.position.x / 3) * 3, Math.round((p.position.y - .8) / 2) * 2, Math.round(p.position.z / 3) * 3).add(v3(-.3, 0, 3)); } } this.vus = []; this.bs?.cale(u);
    this.textes(u); const dur = pl === 'eclaireuse' ? 2.4 : pl === 'titre' || pl === 'face' || pl === 'colonne' ? 0 : pl === 'salle' ? 1.2 : 0; this.noir.style.opacity = pl === 'titre' ? 1 : Math.max(dur ? 1 - smooth(a + (pl === 'eclaireuse' ? .5 : 0), a + dur, u) : 0, pl === 'marche' ? smooth(b - .35, b - .02, u) : 0);
    this.ti.style.opacity = pl === 'titre' ? smooth(a + .35, a + .5, u) * (1 - smooth(b - .8, b - .1, u)) : 0; const sa = pl === 'salle'; if (this.sa !== sa) { this.sa = sa; this.da.firstChild.textContent = sa ? 'Section 9' : this.h.quand; this.da.lastChild.textContent = sa ? _t('Laboratoire, salle de réduction') : this.h.lieu; } this.da.style.opacity = pl === 'eclaireuse' ? smooth(2.2, 3.2, u) * (1 - smooth(b - .8, b - .1, u)) : sa ? smooth(a + 1, a + 1.8, u) * (1 - smooth(b - .8, b - .1, u)) : 0;
    const pose = (s, p, dir, st, v, up) => { const h = W.ray(p.clone().add(v3(0, 1.1, 0)), v3(0, -1, 0), 2.6); s.p.copy(h ? h.p : p); s.v.copy(dir).multiplyScalar(v); this.face(s, dir, up ? Y : h ? h.n : Y); if (s.st !== st) { s.st = st; s.stT = 0; } s.stT += dt; this.vus.push(s); };
    if (pl === 'eclaireuse') { const s = this.e1, x = lerp(n * .30, n * .46, smooth(0, 1, this.k)), v = smooth(.4, 1.6, u) * (1 - smooth(b - 1.6, b - .4, u)); s.look = undefined; pose(s, this.sur(x), d, 'walk', 1.7 * v); }
    else if (pl === 'face') { const m = this.sur(n * .48), k = smooth(0, 1.3, this.w), tour = smooth(b - a - 1.75, b - a - 1.05, this.w), e = lerp(1.12, .87, k); const v1 = d.clone().applyAxisAngle(Y, tour * -1.35), v2 = d.clone().negate().applyAxisAngle(Y, tour * 1.35), mar = 1.2 * (1 - k) + (tour > 0 && tour < 1 ? 1.1 : 0); pose(this.e1, m.clone().addScaledVector(d, -e), v1, 'walk', mar); pose(this.e2, m.clone().addScaledVector(d, e), v2, 'walk', mar); const c = this.cf; if (tour > .05 && c) this.e1.look = this.e2.look = c; else { this.e1.look = this.e2.p.clone().add(v3(0, .35, 0)); this.e2.look = this.e1.p.clone().add(v3(0, .35, 0)); } }
    else if (pl === 'colonne') for (const s of this.b) { const x = s.s0 * n * .85 - 3.0 + this.w * s.vit * .60; if (x > n - .3 || x < 0) continue; pose(s, this.sur(x).addScaledVector(side, s.lat * 1.15), d, 'walk', s.vit * 1.6); }
    else if (pl === 'reine') { const s = this.B, k = this.w, av = 1.9 * (1 - smooth(0, 2.6, k)), cri = k > (this.F.cri ?? 3.6); s.look = undefined; pose(s, this.sur(n * .42).addScaledVector(d, -av * 1.6), d, cri ? 'roar' : 'walk', k < 2.4 ? 2.3 : 0, true); }
    if (lab) this.salle(dt, u, this.nom); else for (const w in this.R) this.R[w].m.g.visible = false; I.poste(dt, lab); if (lab) this.joueurs(dt, u, this.nom);
  }
  textes(u) { const q = this.F.dit.find(q => u >= q.t - .05 && u < q.t + q.d + .45 && !q.fin); if (q !== this.qd) { this.qd = q; if (q) { this.st.textContent = ''; if (this.nomme(q) && NOM[q.q]) this.st.append(el('b', q.q, NOM[q.q])); this.st.append(_t(q.x)); } } this.st.style.opacity = q ? smooth(q.t - .05, q.t + .12, u) * (1 - smooth(q.t + q.d + .25, q.t + q.d + .45, u)) : 0; }
  // les personnages du laboratoire sont préparés pour ses lampes dès la première image, pendant le noir : aucun accroc quand ils apparaissent
  prepare() { if (this.pret1) return; this.pret1 = true; const g = this.g, I = this.i; for (const o of I.L || []) if (o.m) habille(o.m, null, true); const on = I.lu.on, vi = I.r.visible, f = () => g.r.compile(g.scene, g.cam); I.brume(true); I.r.visible = true; g.im ? g.im.avant(f) : f(); I.brume(on); I.r.visible = vi; }
  nomme(q) { return q.t > this.C.salle; }
  parle(w, u) { const q = this.F.dit.find(q => q.q === w && u >= q.t && u < q.t + q.d); return q ? 1 : 0; }
  // direction du regard d'un personnage vers un point de la salle
  vers(w, x, y, z) { const R = this.R[w], p = R.m.o.p0, dx = x - p.x, dz = z - p.z, a = Math.atan2(-dx, -dz) - R.m.o.y0; R.regard(Math.atan2(Math.sin(a), Math.cos(a)), Math.atan2(y - 1.62, Math.hypot(dx, dz))); }
  salle(dt, u, pl) {
    const I = this.i, q = this.q, H = this.H, R = this.R, C = this.C; q.visible = u < this.D; const y = q.localToWorld(v3(0, .62, 0)); H.p.copy(y); this.face(H, v3(0, 0, -1).applyAxisAngle(Y, I.ry + .9 + u * .3), Y); H.v.set(0, 0, 0); H.st = Math.sin(u * .9) > .55 ? 'roar' : 'walk'; H.stT = u; if (q.visible) this.vus.push(H); I.holoTick(this.holo, u); this.lumieres(pl);
    // Vasseur : au bord de l'hologramme, elle parle à l'équipe puis se tait
    const pv = this.parle('vasseur', u), pm = this.parle('morel', u), pa = this.parle('aubry', u); R.vasseur.geste(pl === 'ordre' ? 'debout' : u > C.salle + 1.2 && u < C.neuf - .4 ? 'parle' : 'debout', .8); R.vasseur.vit = .82; R.morel.geste(u > C.silence ? 'debout' : 'bras', .7); R.morel.vit = .7; R.aubry.geste(u > C.aubry + (this.F.leve ?? 2.2) && u < this.D ? pl === 'silence' ? 'debout' : 'parle' : 'touche', .8); R.aubry.vit = .7;
    if (pl === 'salle') { this.vers('vasseur', .45, 1.0, -8.7); if (pv) this.vers('vasseur', -.2, 1.6, -6.2); } else if (pl === 'ordre') this.vers('vasseur', .45, 1.62 - .55 * (1 - smooth(.5, 1.5, this.w)), -5.75); else this.vers('vasseur', -1, 1.62, -6.55);
    if (pl === 'va') { this.vers('morel', .45, 1.62, -5.75); const x = this.w - (this.F.oui ?? .5); if (x > 0 && x < 1.1) R.morel.np += -.26 * Math.sin(x / 1.1 * Math.PI); } else if (u >= C.aubry && u < C.silence + 9) this.vers('morel', 1.98, 1.6, -1.72); else if (pl === 'salle' && u < C.vasseur - 2) this.vers('morel', .45, .9, -8.7); else this.vers('morel', 1.85, 1.62, -7.75);
    const ye = pl === 'silence' && this.w > 1 && this.w < (this.F.baisse ?? 3.2); this.vers('aubry', -1, ye ? .9 : 1.62, -6.55); if (R.aubry.c === 'touche') R.aubry.regard(0, -.32); R.aubry.m.o.y0 = lerp(Math.PI, Math.PI - .0, 0) - 0; if (R.aubry.c !== 'touche') { this.ta = lerp(this.ta ?? 0, 1, damp(3, dt)); } else this.ta = lerp(this.ta ?? 0, 0, damp(3, dt)); R.aubry.m.o.y0 = Math.PI - 2.2 * (this.ta ?? 0);
    for (const w in R) { const a = R[w], m = a.m; m.g.visible = true; m.o.vis.copy(I.r.localToWorld(m.o.p0.clone())); m.o.yaw = I.ry + m.o.y0; if (w === 'morel') { const e = pl === 'marche' ? Math.max(this.w - .9, 0) : 0; m.o.p0 = v3(-1.0 - e * .55, 0, -6.55 + e * .95); m.o.y0 = -.62 - 3.05 * smooth(.3, 1.3, pl === 'marche' ? this.w : 0); if (pl === 'marche') { a.geste('marche', .6); a.vit = .85; a.regard(0, 0); } } m.o.att = 'garde'; m.pose(dt); a.joue(dt, w === 'vasseur' ? pv : w === 'morel' ? pm : pa, u); vivant(m, dt); m.g.scale.setScalar(m.s * K); m.g.updateMatrixWorld(true); }
  }
  // au dernier plan, l'équipe se retourne et marche vers la cabine
  joueurs(dt, u, pl) {
    if (pl !== 'marche') return; const I = this.i, k = this.w, to = smooth(.1, .9, k), av = Math.max(k - .55, 0) * 1.05; for (const o of I.L) { const m = o.m, f = o.f; if (!m) continue; f.att = 'patrouille'; f.reg = [0, 0]; const x = o.k * 1.15 + .45, z = -5.75 + Math.abs(o.k) * .32 + av, y = I.ry + o.k * .16 + .02 + Math.PI * to; f.vis.copy(I.r.localToWorld(v3(x, 0, z))); I.pose(o, m, dt, y, v3(-Math.sin(y), 0, -Math.cos(y)).multiplyScalar(k > .55 ? 1.7 : .3), K); }
  }
  // pendant la conversion, Aubry reste au pupitre et les voix continuent
  suite(dt, t) { const u = this.u = t + this.D; this.bs?.cale(u); this.textes(u); this.ti.style.opacity = this.da.style.opacity = 0; this.noir.style.opacity = 1 - smooth(this.D, this.D + .35, u); this.vus = []; const on = t < 8.5, R = this.R; if (!this.fini) { this.fini = true; for (let i = 0; i < 4; i++) this.projo(i); this.q.visible = false; R.aubry.geste('touche', .01, 0); } for (const w in R) R[w].m.g.visible = false; if (on) { const a = R.aubry, m = a.m; m.g.visible = true; m.o.y0 = Math.PI; m.o.vis.copy(this.i.r.localToWorld(m.o.p0.clone())); m.o.yaw = this.i.ry + Math.PI; a.regard(0, -.3); m.pose(dt); a.joue(dt, this.parle('aubry', u), u); m.g.scale.setScalar(m.s * K); m.g.updateMatrixWorld(true); } return t < 13; }
  cam(c) {
    const u = this.u, pl = this.nom, k = this.k, w = this.w, W = this.g.world, r = this.i.r, d = this.dir, side = v3(-d.z, 0, d.x), n = this.L.length - 1, P = v3(), A = v3(), T = v3(); let fv = 40, ro = 0; this.ray = .016;
    const loc = (a, b) => { r.localToWorld(P.set(...a)); r.localToWorld(A.set(...b)); }, mix = (a, b, q) => a.map((x, i) => lerp(x, b[i], q)), libre = l => { const e = P.clone().sub(A), m = e.length(), h = W.ray(A, e.divideScalar(m), m + .4); if (h) P.copy(A).addScaledVector(e, Math.max(h.d - .35, l)); };
    // gros plan d'un acteur : à d mètres, décalé de a radians de son regard, à hauteur h ; le visage est un peu décentré
    const gros = (q, dist, a, h, dx = 0, vise = 1.6) => { const p = this.R[q].m.o.p0, y = this.R[q].m.o.y0 + a, f = v3(-Math.sin(y), 0, -Math.cos(y)), s = v3(f.z, 0, -f.x); loc([p.x + f.x * dist, h, p.z + f.z * dist], [p.x + s.x * dx, vise, p.z + s.z * dx]); };
    if (pl === 'eclaireuse') { const e = this.e1.p; A.copy(e).add(v3(0, .34, 0)).addScaledVector(d, .35); P.copy(this.sur(n * .46)).addScaledVector(d, lerp(1.9, 1.35, k)).addScaledVector(side, lerp(1.25, .75, k)).add(v3(0, lerp(.30, .42, k), 0)); libre(.7); fv = 34; }
    else if (pl === 'face') { const m = this.sur(n * .48); A.copy(m).add(v3(0, .36, 0)); P.copy(m).addScaledVector(side, lerp(2.45, 2.05, k)).add(v3(0, .46, 0)).addScaledVector(d, lerp(-.25, .1, k)); libre(1.1); this.cf = P.clone(); fv = 36; }
    else if (pl === 'colonne') { const e = this.sur(n - .4); P.copy(e).addScaledVector(side, lerp(1.7, .5, k)).add(v3(0, lerp(.35, 1.15, smooth(0, 1, k)), 0)); A.copy(this.sur(n * .45)).add(v3(0, lerp(.55, .2, k), 0)); libre(.8); fv = 44; ro = -.02; }
    else if (pl === 'reine') { const h = this.B.T.hl, m = this.sur(n * .42), z = smooth(0, 1, k); A.copy(m).add(v3(0, h * lerp(.42, .86, z), 0)); P.copy(m).addScaledVector(d.clone().applyAxisAngle(Y, lerp(.62, .30, z)), h * lerp(2.5, 2.3, z) + 1.8).add(v3(0, lerp(.5, .32, z), 0)); libre(2); const s = .06 * smooth(.0, .3, w - (this.F.cri ?? 3.6)) * (1 - smooth(1, 2.2, w - (this.F.cri ?? 3.6))); const mo = smooth(-.6, .5, w - (this.F.cri ?? 3.6)); fv = 46 + 7 * mo; A.y += h * .22 * mo; ro = .03 * z; }
    else if (pl === 'salle') { const z = smooth(0, 1, k); loc(mix([3.9, 3.4, -1.9], [2.6, 2.0, -3.4], z), mix([.2, 1.0, -8.2], [.35, 1.25, -7.9], z)); fv = 42; }
    else if (pl === 'vasseur') { gros('vasseur', lerp(1.95, 1.65, k), -.12, 1.56, .26); fv = 31; }
    else if (pl === 'morel') { gros('morel', lerp(1.75, 1.6, k), .48, 1.50, -.18); fv = 30; }
    else if (pl === 'neuf') { gros('vasseur', lerp(1.35, 1.22, k), -.30, 1.62, .10, 1.63); fv = 28; }
    else if (pl === 'aubry') { const z = smooth(0, 1, k); loc(mix([.35, 1.25, -4.3], [.75, 1.5, -3.75], z), [1.75, 1.42, -1.6]); fv = lerp(36, 31, z); }
    else if (pl === 'retour') { gros('morel', lerp(1.5, 1.38, k), -.85, 1.58, .12, 1.62); fv = 28; }
    else if (pl === 'silence') { gros('aubry', lerp(1.75, 1.35, k), -.28, 1.58, .14, 1.60); fv = 28; }
    else if (pl === 'ordre') { loc(mix([.95, 1.72, -4.55], [.80, 1.70, -4.85], k), [1.62, 1.50, -7.75]); fv = 32; }
    else if (pl === 'va') { gros('morel', lerp(1.6, 1.42, k), -1.05, 1.56, .12, 1.60); fv = 29; }
    else { const z = -5.75 + Math.max(w - .55, 0) * 1.05; loc(mix([-1.7, .45, -1.6], [-1.5, .62, -.6], k), [.35, 1.2, Math.min(z + .2, -1.6)]); fv = 42; }
    P.add(tremble(u, pl === 'reine' ? .012 : this.sa || u > this.C.salle ? .006 * K : .008, pl.length)).add(T.multiplyScalar(u > this.C.salle ? K : 1)); this.g.foy = P.distanceTo(A); c.position.copy(P); c.up.copy(Y); c.lookAt(A); c.rotateZ(ro); if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  remove() { this.dec1.remove(); this.pou.geometry.dispose(); this.pou.material.dispose(); this.pou.removeFromParent(); for (let i = 0; i < 4; i++) this.projo(i); for (const w in this.R) this.R[w].m.remove(); this.bs?.fin(this.u > this.D + 12 ? 1.5 : .5); $('intro').classList.remove('parle'); super.remove(); }
}

// ---------- fin de mission : quelqu'un touche la terre, puis l'hélicoptère ----------
export class FilmFin extends Epilogue {
  constructor(g) { super(g); this.F = FILMS[g.mi.key]; this.av = this.F.finale - 9.4; this.bs = sfx.piste(this.F.fin); this.x = 0; this.st.textContent = ''; const q = this.L[0]; if (q) this.ac = new Acteur(q.f.model, { c: 'genou', t: 0, arme: false, garde: true }); $('intro').classList.add('parle'); document.body.classList.add('film'); }
  tick(dt) {
    const x = this.x += dt; if (x > this.av + 6) document.body.classList.remove('film'); this.bs?.cale(x); if (x < this.av) { const q = this.L[0]; if (q) { const f = q.f, m = f.model; f.vis.copy(q.p); f.att = 'garde'; const y0 = f.yaw; f.yaw = q.y; m.pose(dt); this.ac.regard(.1, -.35 + .5 * smooth(this.av - 2.6, this.av - 1.6, x)); this.ac.joue(dt, 0, x); f.yaw = y0; m.g.updateMatrixWorld(true); } for (const q of this.L) q.h.g.visible = false; if (x > .05) this.degage(); } else { this.degage(true); if (this.ac) { this.ac.rend(); this.ac = null; } super.tick(dt); }
    const q = this.F.dit.find(q => q.fin && x >= q.t - .05 && x < q.t + q.d + .45); if (q !== this.qd) { this.qd = q; if (q) { this.st.textContent = ''; this.st.append(el('b', q.q, NOM[q.q]), _t(q.x)); } } this.st.style.opacity = q ? 1 : 0;
  }
  cam(c) {
    if (this.x >= this.av || !this.L[0]) { super.cam(c); return; } const k = this.x / this.av, q = this.L[0], a = q.y + Math.PI + lerp(.9, .55, k), f = v3(Math.sin(a), 0, Math.cos(a)), T = this.trapu, A = q.p.clone().add(v3(0, lerp(.55, .8, k) + T * .2, 0)), W = this.g.world, d = lerp(2.3, 1.9, k) + T * .7, e = f.clone().multiplyScalar(d).add(v3(0, -.15, 0)), l = e.length(), h = W.ray(A, e.divideScalar(l), l + .3), P = A.clone().addScaledVector(e, h ? Math.max(h.d - .3, 1) : l).add(tremble(this.x, .007)); this.g.foy = P.distanceTo(A); c.position.copy(P); c.up.copy(Y); c.lookAt(A); if (Math.abs(c.fov - 40) > .01) { c.fov = 40; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  // figurine au buste droit : on recule et on monte un peu
  get trapu() { return this.ac && this.ac.m.c !== 'soldat' ? 1 : 0; }
  // un camarade planté devant la caméra sort du champ jusqu'à la fin de la scène
  degage(fin) { const q0 = this.L[0]; if (!q0) return; const C = this.g.cam.position, d = q0.p.clone().add(v3(0, .8, 0)).sub(C), l = d.length() || 1; d.divideScalar(l); for (const q of this.L.slice(1)) { const g = q.f.model?.g; if (!g) continue; if (fin) { if (q.cache) g.visible = true; q.cache = false; continue; } const e = q.f.vis.clone().add(v3(0, .8, 0)).sub(C), k = e.dot(d); if (e.length() < 1.9 || k > 0 && k < l - .3 && e.addScaledVector(d, -k).length() < .8) q.cache = true; if (q.cache) g.visible = false; } }
  remove() { document.body.classList.remove('film'); this.degage(true); this.ac?.rend(); this.bs?.fin(.8); $('intro').classList.remove('parle'); super.remove(); }
}

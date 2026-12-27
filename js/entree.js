// Entrée en scène : un vrai soldat entre dans une cabine, devient une figurine à taille humaine, rétrécit, puis un hélicoptère jouet le dépose sur la map.
// Tout suit l'horloge du compte à rebours (g.cd) : la scène est la même au même moment chez tous les joueurs.
import * as THREE from 'three';
import { R, COLORS, v3, lerp, clamp, smooth, rnd, rad, key } from './core.js';
import { colis, tex } from './world.js'; import { mobile } from './ombres.js'; import { sfx } from './sfx.js'; import { COUPE } from './plastique.js'; import { Prologue, moderne, CINE } from './cine.js'; import { classe, filme } from './filmdata.js'; import { Lumiere, voile, solide } from './labo.js';
const $ = i => document.getElementById(i), Y = v3(0, 1, 0), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export const INTRO = 14.2, K = 21;
const PAS = 4.4, PAD = .295, HOOK = 3.7, CAP = .085, T = { in: 2, ferme: 2.05, tr0: 2.85, tr1: 4.85, rai: 6.15, fin: 8.5, macro: 8.75, pose: 9.95, vol: 10.8, sol: 13.15, saut: 13.25 };
const VAP = { c: [.75, .85, .9, .28], s0: 5, s1: 15, life: 1.3, v0: 4, v1: 16, g: 5, sp: 3 }, ETI = { c: [1.2, 5, 8, 1], s0: 1, s1: .1, life: .5, v0: 6, v1: 26, g: -10, sp: 3 }, PETIT = { c: [1, 4, 7, 1], s0: .09, s1: .02, life: .7, v0: .5, v1: 2.4, g: 1, sp: 3 }, SOUF = { c: [.62, .57, .5, .3], s0: .3, s1: 1.3, life: .8, v0: 3, v1: 7, g: .6, sp: .8 };
let G = null, M = null;
export async function loadEntree() {
  G = {}; for (const s of await Promise.all(['labo', 'helico'].map(n => colis(`assets/models/${n}.bin`)))) s.scene.traverse(o => { if (o.isMesh) G[o.name] = o.geometry; });
  const S = (q, n = 'labo') => { const orm = tex(n + '_orm.webp'); return new THREE.MeshStandardMaterial({ map: tex(n + '_albedo.webp', true), normalMap: tex(n + '_normal.webp'), roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, ...q }); }, B = q => new THREE.MeshBasicMaterial({ fog: false, ...q });
  M = { l: S(), s: S({ color: 0x6f7f88, envMapIntensity: .8 }), feu: [], h: S({ envMapIntensity: 1.1 }, 'helico'), verre: new THREE.MeshStandardMaterial({ color: 0xa8dce6, roughness: .04, metalness: 0, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }), lueur: B({ color: new THREE.Color(.5, 2.4, 3.6) }), anneau: B({ color: new THREE.Color(1.2, 6, 9) }), nappe: B({ color: new THREE.Color(.35, 1.7, 2.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), noir: B({ color: 0x040608, side: THREE.BackSide }), poutre: new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: .6, metalness: .5 }), neon: B({ color: new THREE.Color(5.5, 6.6, 7.4) }), fais: voile([.42, .60, .72], .075), holo: voile([.16, .62, 1], .55, 1), cab: voile([.30, 1.05, 1.5], 0, .7), ombre: B({ color: 0, transparent: true, depthWrite: false, opacity: .5, map: rond() }), pale: B({ color: 0x9aa4a8, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }) };
}
function rond() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
const mesh = (n, m, p) => { const q = new THREE.Mesh(typeof n === 'string' ? G[n] : n, m); if (p) p.add(q); return q; };
const disque = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);

// ---- écran des pupitres : une seule image pour toutes les cabines, redessinée dix fois par seconde ----
const Ec = { c: null, x: null, tx: null, m: null, n: 0 };
function ecran() {
  if (Ec.m) return Ec.m; const c = Ec.c = document.createElement('canvas'); c.width = 512; c.height = 364; Ec.x = c.getContext('2d'); Ec.tx = new THREE.CanvasTexture(c); Ec.tx.colorSpace = THREE.SRGBColorSpace; Ec.tx.anisotropy = 4; Ec.m = new THREE.MeshBasicMaterial({ map: Ec.tx, fog: false, color: new THREE.Color(1.55, 1.7, 1.8) }); dessine(0); return Ec.m;
}
function dessine(t) {
  const x = Ec.x, now = performance.now() / 1000; if (!x || now - Ec.n < .1) return; Ec.n = now; const C = '#7fd8f2', D = '#1f5d74', con = smooth(T.tr0, T.tr1, t), red = clamp((t - T.rai) / (T.fin - T.rai), 0, 1), etat = t < T.ferme ? 'En attente' : t < T.tr1 ? 'Conversion' : t < T.rai ? 'Matière stable' : t < T.fin ? 'Réduction' : 'Terminé', ok = t >= T.fin || t >= T.tr1 && t < T.rai;
  x.fillStyle = '#04141d'; x.fillRect(0, 0, 512, 364); x.strokeStyle = '#0b2b39'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= 512; i += 32) { x.moveTo(i, 52); x.lineTo(i, 364); } for (let i = 52; i <= 364; i += 26) { x.moveTo(0, i); x.lineTo(512, i); } x.stroke();
  x.fillStyle = '#0d3444'; x.fillRect(0, 0, 512, 46); x.fillStyle = C; x.font = '700 24px sans-serif'; x.fillText('Section 9', 16, 32); x.textAlign = 'right'; x.fillStyle = ok ? '#8df0a8' : t < T.ferme ? C : '#ffcf6b'; x.fillText(etat, 496, 32); x.textAlign = 'left';
  // le sujet : la conversion monte des pieds à la tête, puis la silhouette rapetisse
  const k = lerp(1, .34, red), sil = () => { x.save(); x.translate(92, 340); x.scale(k, k); x.beginPath(); x.arc(0, -240, 23, 0, 7); x.roundRect(-34, -210, 68, 104, 16); x.roundRect(-54, -206, 17, 96, 8); x.roundRect(37, -206, 17, 96, 8); x.roundRect(-31, -112, 28, 112, 8); x.roundRect(3, -112, 28, 112, 8); x.restore(); };
  sil(); x.fillStyle = D; x.fill(); x.save(); sil(); x.clip(); x.fillStyle = '#6fe08a'; const h = 268 * k * con; x.fillRect(0, 340 - h, 190, h); x.restore(); sil(); x.strokeStyle = C; x.lineWidth = 2; x.stroke(); if (con > 0 && con < 1) { x.fillStyle = '#ffcf6b'; x.fillRect(14, 338 - h, 160, 3); }
  // pouls : plat une fois la chair remplacée
  x.strokeStyle = con > .95 ? '#6fe08a' : C; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 290; i += 4) { const u = ((i / 290 * 2.6 - now * 1.1) % 1 + 1) % 1, y = (u < .08 ? -.18 * Math.sin(u / .08 * Math.PI) : u > .16 && u < .2 ? .25 : u >= .2 && u < .25 ? -1 : u >= .25 && u < .29 ? .4 : u > .42 && u < .56 ? -.25 * Math.sin((u - .42) / .14 * Math.PI) : 0) * (1 - con); x.lineTo(202 + i, 122 + y * 46); } x.stroke();
  x.fillStyle = C; x.font = '20px sans-serif'; const L = [['Taille', red >= 1 ? '9 mm' : red > 0 ? Math.round(1800 * Math.pow(.005, red)) + ' mm' : '1,80 m'], ['Polymère', Math.round(con * 100) + ' %'], ['Champ', t < T.tr0 - .2 ? 'coupé' : (3.1 + .06 * Math.sin(now * 5)).toFixed(2).replace('.', ',') + ' T']]; L.forEach(([a, b], i) => { const y = 206 + i * 36; x.fillStyle = '#5aa9c2'; x.fillText(a, 204, y); x.fillStyle = '#d8f4fd'; x.textAlign = 'right'; x.fillText(b, 492, y); x.textAlign = 'left'; x.fillStyle = D; x.fillRect(204, y + 9, 288, 2); });
  for (let i = 0; i < 24; i++) { const v = .25 + .75 * Math.abs(Math.sin(i * 1.7 + now * (1 + i % 3 * .6))) * (t < T.tr0 ? .35 : 1); x.fillStyle = v > .85 ? '#ffcf6b' : '#3aa3c4'; x.fillRect(204 + i * 12, 346 - v * 44, 8, v * 44); }
  Ec.tx.needsUpdate = true;
}
const EC = new THREE.PlaneGeometry(.47, .334);

const BILLE = new THREE.SphereGeometry(.07, 14, 10);
// ---- cabine et son morceau de salle ----
class Cabine {
  constructor(p, k) {
    const g = this.g = new THREE.Group(); g.position.x = k * PAS; p.add(g); mesh('Cabine', M.s, g); mesh('LueurCabine', M.lueur, g); const e = mesh(EC, ecran(), g); e.position.set(1.98, 1.4238, -.9545); e.rotation.set(rad(10), Math.PI, 0, 'YXZ'); this.a = new THREE.Group(); g.add(this.a); mesh('Anneau', M.s, this.a); mesh('LueurAnneau', M.anneau, this.a);
    this.d = ['G', 'D'].map((c, i) => { const q = new THREE.Group(); mesh('Porte' + c, M.s, q); mesh('Vitre' + c, M.verre, q).renderOrder = 4; g.add(q); return q; }); this.n = mesh(disque, M.nappe.clone(), g); this.n.scale.setScalar(1.0); this.f = mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), M.cab.clone(), g); this.f.renderOrder = 5; this.c = mesh('Plateau', M.h, g); this.c.scale.setScalar(1 / K); this.c.position.y = PAD;
    const o = this.o = mesh(disque, M.ombre, g); o.renderOrder = 1; const q = mesh(disque, M.ombre, g); q.scale.setScalar(2.3); q.position.y = .012;
  }
  tick(t) {
    dessine(t); const c = smooth(T.ferme, T.ferme + .65, t); this.d[0].rotation.y = rad(66) * (1 - c); this.d[1].rotation.y = -rad(66) * (1 - c);
    const tr = smooth(T.tr0, T.tr1, t), u = clamp((t - T.rai) / (T.fin - T.rai), 0, 1), tri = 1 - Math.abs((u * 3) % 2 - 1), y = t < T.rai ? lerp(lerp(2.86, .30, smooth(T.ferme, T.tr0, t)), 2.86, tr) : lerp(2.86, .44, u >= 1 ? 1 : smooth(0, 1, tri)), on = Math.max(smooth(T.tr0 - .2, T.tr0, t) * (1 - smooth(T.tr1, T.tr1 + .3, t)), smooth(T.rai - .25, T.rai, t) * (1 - smooth(T.fin, T.fin + .25, t))); this.y = y; this.on = on; this.a.position.y = y; this.n.position.y = y; this.n.material.opacity = on * .34; this.f.position.y = (PAD + 3.06) / 2; this.f.scale.set(.93, 3.06 - PAD, .93); this.f.material.uniforms.t.value = t * 4; this.f.material.uniforms.k.value = on * (.17 + .03 * Math.sin(t * 47)) * (t < T.rai - .3 ? .45 : 1); this.n.visible = this.f.visible = on > .01; this.c.visible = t < T.pose;
  }
}
// ---- hélicoptère jouet : le groupe est au crochet, la nacelle se balance dessous ----
export class Heli {
  constructor(g, slot) {
    const feu = M.feu[slot] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS[slot]).multiplyScalar(4), fog: false }); const G_ = this.g = new THREE.Group(), b = this.b = new THREE.Group(); G_.rotation.order = 'YXZ'; b.position.y = .1; G_.add(b); mesh('Helico', M.h, b); this.r = mesh('RotorM', M.h, b); this.r.position.set(0, 2.44, .1); this.q = mesh('RotorA', M.h, b); this.q.position.set(.24, 1.62, 3.05); for (const [x, y, z] of [[0, .40, -.35], [0, 2.60, 3.34]]) { const q = mesh(BILLE, feu, b); q.position.set(x, y, z); } const d = mesh(disque, M.pale, b); d.position.set(0, 2.45, .1); d.scale.setScalar(2.6);
    const s = this.s = new THREE.Group(); G_.add(s); this.ca = mesh('Elingues', M.h, s); this.cp = mesh('Plateau', M.h, s); this.ca.position.y = this.cp.position.y = -HOOK; G_.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; }); mobile(G_); g.scene.add(G_); G_.visible = false; this.t = rnd(6);
  }
  at(p, y, pit = 0, rol = 0, sw = 0) { this.g.visible = true; this.g.position.copy(p); this.g.rotation.set(pit, y, rol); this.s.rotation.set(-pit + sw, 0, -rol + Math.sin(this.t * 2.3) * .03); }
  tick(dt) { this.t += dt; this.r.rotation.y += dt * 31; this.q.rotation.x += dt * 44; }
  pied(o = CAP) { this.g.updateMatrixWorld(true); return this.s.localToWorld(v3(0, -HOOK + o, 0)); }
  // il repart tout seul une fois son passager posé
  part(p, y, d) { this.p0 = p.clone(); this.y0 = y; this.d0 = d; this.t0 = 0; }
  fuit(dt) { this.tick(dt); const t = this.t0 += dt, a = Math.min(t, 1); this.at(this.p0.clone().addScaledVector(this.d0, 5 * t * t).add(v3(0, 4.5 * t * t + a * .6, 0)), this.y0, -.22 * a, 0, .12 * a); return t < 4 || !!this.remove(); }
  remove() { this.g.removeFromParent(); }
}
const FAIS = new THREE.CylinderGeometry(.75, 2.1, 5.3, 32, 1, true);
function salle(n) {
  const r = new THREE.Group(); r.scale.setScalar(K); for (let k = -4; k <= 4; k++) { const q = new THREE.Group(); q.position.x = k * PAS; mesh('Salle', M.s, q); mesh('LueurSalle', M.lueur, q); r.add(q); } // l'autre moitié du hall, le plafond et ses poutres
  for (let k = -4; k <= 4; k++) { const q = new THREE.Group(); q.position.set(k * PAS, 0, -12.8); q.rotation.y = Math.PI; mesh('Salle', M.s, q); mesh('LueurSalle', M.lueur, q); r.add(q); }
  const po = new THREE.BoxGeometry(.28, .42, 20.2); for (let k = -4; k <= 4; k++) { const m = mesh(po, M.poutre, r); m.position.set((k + .5) * PAS, 6.35, -6.4); } const pl = mesh(new THREE.BoxGeometry(42, .2, 13.5), M.poutre, r); pl.position.set(0, 6.75, -10.2);
  for (const [x, z] of [[-4.4, -9.4], [.45, -9.4], [5.3, -9.4], [-2.2, -4.2], [3.1, -4.2]]) { const n = mesh(new THREE.BoxGeometry(1.5, .07, .24), M.neon, r); n.position.set(x, 6.05, z); const f = mesh(FAIS, M.fais, r); f.position.set(x, 3.4, z); f.scale.set(1, 1, .55); f.renderOrder = 6; (r.userData.fais ||= []).push(f); }
  const b = mesh(new THREE.BoxGeometry(60, 20, 26), M.noir, r); b.position.set(0, 7.8, -7.2); solide(r); return r;
}
// préparation des images et des matières pendant le chargement : aucun accroc au début de la scène
export function chauffe(g) {
  for (const m of [M.l, M.h].flatMap(m => [m.map, m.normalMap, m.roughnessMap])) g.r.initTexture(m); ecran(); g.r.initTexture(Ec.tx); const r = salle(), c = new Cabine(r, 0), h = new Heli(g, 0), my = g.my; h.g.visible = true; g.scene.add(r); let m = null; if (my) { m = moderne(my, g.scene); m.g.visible = true; }
  // les programmes de la salle éclairée, avec ses projecteurs et sans la map
  const l = new Lumiere(g, r), f = () => g.r.compile(g.scene, g.cam); l.mettre(true); g.im ? g.im.avant(f) : f(); l.mettre(false); return () => { m?.remove(); r.removeFromParent(); h.remove(); };
}

export class Intro {
  constructor(g, histoire) {
    this.g = g; this.t = 0; this.L = []; this.C = []; this.done = new Set(); const my = g.my, W = g.world, h = v3(-g.sd.x, 0, -g.sd.z); if (h.lengthSq() < .01) h.set(0, 0, -1); h.normalize(); this.ry = Math.atan2(-h.x, -h.z) + .55;
    const r = this.r = salle(); r.position.set(my.p.x, 480, my.p.z); r.rotation.y = this.ry; r.updateMatrixWorld(true); g.scene.add(r);
    const F = [...g.fighters.values()].filter(f => f.model).sort((a, c) => (c === my) - (a === my)); F.forEach((f, i) => {
      const k = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0, o = { f, k, s: f.model.s, b: f.p.clone(), y: f.yaw, c: Math.abs(k) < 3 ? new Cabine(r, k) : null, h: new Heli(g, f.slot), e: 0, m: null }; if (o.c) { o.m = moderne(f, g.scene); o.m.g.visible = false; } this.trajet(o, W); this.L.push(o); o.n = el('div', '', f.name); o.n.style.color = COLORS[f.slot]; $('intro').append(o.n);
    });
    this.sk = el('p', '', ''); $('intro').append(this.sk); this.votes(0, 1); if (my.model) my.model.ghost(false); $('hud').classList.add('ent'); this.fg = g.scene.fog ? { ...g.scene.fog } : null; this.fl = g.flash.distance; this.lu = new Lumiere(g, r); solide(r); for (const o of this.L) o.f.att = 'garde'; this.brume(true);
    this.et = el('q', 'st', ''); $('intro').append(this.et); if (histoire && g.mi) this.pro = filme(g.mi.key) ? new (classe(g.mi.key))(g, this) : new Prologue(g, this);
  }
  // faisceau de l'hologramme, au milieu de la salle
  projecteur(q) { const a = mesh('Anneau', M.s, q), b = mesh('LueurAnneau', M.anneau, q), n = mesh(new THREE.CylinderGeometry(1.45, .98, 2.5, 64, 1, true), M.holo, q), d = mesh(new THREE.CylinderGeometry(1.2, 1.35, .5, 48), M.poutre, q); d.position.y = -.17; a.position.y = b.position.y = .16; n.position.y = 1.42; n.renderOrder = 5; solide(q); return n; }
  // les deux murs du fond du hall, vus seulement dans les films
  bouts() { for (const s of [1, -1]) for (let k = -1; k <= 1; k++) { const q = new THREE.Group(); q.position.set(s * 11, 0, -6.4 + k * PAS); q.rotation.y = s * Math.PI / 2; mesh('Salle', M.s, q); mesh('LueurSalle', M.lueur, q); solide(q); this.r.add(q); } }
  holoTick(n, u) { const m = n.material.uniforms; m.t.value = u; m.k.value = .50 + .05 * Math.sin(u * 31) + .04 * Math.sin(u * 7.3); }
  // avant d'entrer : les soldats attendent devant l'hologramme
  poste(dt, lab) {
    COUPE.value = -1e6; const r = this.r; for (const o of this.L) { const m = o.m, f = o.f; o.h.g.visible = false; if (f.model) f.model.g.visible = false; o.c?.tick(0); if (!m) continue; m.g.visible = lab; if (o.c) o.c.o.visible = false; if (!lab) continue; f.att = o.k % 2 ? 'ecoute' : 'garde'; f.reg = [-.04, clamp(o.k * .16, -.5, .5)]; f.vis.copy(r.localToWorld(v3(o.k * 1.15 + .45, 0, -5.75 + Math.abs(o.k) * .32))); this.pose(o, m, dt, this.ry + o.k * .16 + .02, v3(), K); }
  }
  pose(o, m, dt, yaw, vel, big) { const f = o.f, y0 = f.yaw, v0 = f.v.clone(), p0 = f.pitch; f.yaw = yaw; f.crouch = f.prone = f.slide = 0; f.eye = R.EYE * o.s; f.pitch = 0; f.v.copy(vel).multiplyScalar(m.s); f.grounded = true; m.pose(dt); m.g.scale.setScalar(m.s * big); f.yaw = y0; f.pitch = p0; f.v.copy(v0); m.g.updateMatrixWorld(true); }
  // dans la salle, pas de brouillard de la map
  brume(on) { this.lu.mettre(on); this.lu.tick(); const f = this.g.scene.fog; if (!f || this.bon === on) return; this.bon = on; if ('density' in f) f.density = on ? 0 : this.fg.density; else { f.near = on ? 1e4 : this.fg.near; f.far = on ? 2e4 : this.fg.far; } }
  votes(n, h) { const t = document.body.classList.contains('tactile') || 'ontouchstart' in window && matchMedia('(pointer:coarse)').matches ? 'Touche l\'écran pour passer' : 'Espace pour passer'; this.sk.textContent = n ? `${n} sur ${h} veulent passer` : t; }
  // point de dépose à ciel ouvert près du départ, puis la direction d'arrivée la plus dégagée
  trajet(o, W) {
    const up = p => W.ray(p.clone().add(v3(0, .4, 0)), Y, 40)?.d ?? 40, sol = p => { const h = W.ray(p.clone().add(v3(0, 1.3, 0)), v3(0, -1, 0), 2.2); return h && Math.abs(h.p.y - o.b.y) < .5 ? h.p.clone() : null; }; let D = null; const ba = v3(Math.sin(o.y), 0, Math.cos(o.y));
    for (const [a, l] of [[0, 2.6], [.6, 2.6], [-.6, 2.6], [1.3, 2.4], [-1.3, 2.4], [2, 2.6], [-2, 2.6], [0, 0]]) { const p = sol(o.b.clone().addScaledVector(ba.clone().applyAxisAngle(Y, a), l)); if (p && up(p) > 12 && (l === 0 || W.see(p.clone().add(v3(0, 1, 0)), o.b.clone().add(v3(0, 1, 0))))) { D = p; break; } }
    if (!D) { let b = 1e9; for (const i of W.goodL) { const p = W.pos(i), d = p.distanceTo(o.b); if (d < b && d < 18 && Math.abs(p.y - o.b.y) < 4 && up(p) > 12) { b = d; D = p; } } } D ||= o.b.clone(); o.d = D;
    const H = Math.min(up(D) - 3, 17), A = D.clone().add(v3(0, Math.max(H, HOOK + 3), 0)); let best = -1e9; for (let i = 0; i < 16; i++) for (const e of [.12, .4]) { const d = ba.clone().applyAxisAngle(Y, i * Math.PI / 8).multiplyScalar(Math.cos(e)).setY(Math.sin(e)), l = Math.min((W.ray(A, d, 56)?.d ?? 56) - 5, 50), s = l + 12 * Math.cos(i * Math.PI / 8) - e * 6; if (s > best) { best = s; o.S = A.clone().addScaledVector(d, Math.max(l, 1)); o.hd = v3(-d.x, 0, -d.z).normalize(); } }
    const Z = D.clone().add(v3(0, HOOK, 0)); o.w = new THREE.CatmullRomCurve3([o.S, o.S.clone().lerp(A, .55), A.clone().lerp(Z, .28), Z.clone().add(v3(0, 1.6, 0)).addScaledVector(o.hd, -.5), Z], false, 'centripetal'); o.hy = Math.atan2(-o.hd.x, -o.hd.z); o.lt = clamp(.42 + D.distanceTo(o.b) * .022, .42, .8);
  }
  une(n, t, f) { if (this.t >= t && !this.done.has(n)) { this.done.add(n); if (this.t < t + .5) f(); } }
  tick(dt) {
    const g = this.g, t = this.t = INTRO + R.COUNTDOWN - (g.cd - performance.now()) / 1000, r = this.r, lab = t < T.vol; if (t < 0 && this.pro) { this.pro.tick(dt, t); return; } if (this.pro && !this.pro.suite?.(dt, t)) { this.pro.remove(); this.pro = null; } this.brume(lab); r.visible = lab; const at = lab ? t < T.in ? 'patrouille' : 'repos' : t < T.saut ? 'accroche' : 'patrouille'; for (const o of this.L) o.f.att = at;
    this.une('p', T.ferme, () => sfx.play('porte', -7)); this.une('q', T.tr0 - .1, () => sfx.play('scan', -7)); this.une('m', T.rai - .1, () => sfx.play('machine', -6)); this.une('h', T.macro - .1, () => sfx.play('helico', -9)); this.une('l', T.sol, () => sfx.play('land', -10)); this.une('s', T.saut, () => sfx.play('jump2', -12));
    if (this.t >= INTRO) { this.end(true); return; }
    // 1. le faisceau monte et change la chair en plastique ; 2. la figurine rétrécit
    const y0 = this.L[0].c.y, dit = this.pro || t < T.tr0 - .3 ? '' : t < T.tr1 + .7 ? 'Conversion de la matière' : t < T.rai - .3 ? '' : t < T.fin + .2 ? 'Réduction : 1,80 m vers 9 mm' : ''; COUPE.value = t < T.tr0 ? -1e6 : t < T.tr1 ? r.localToWorld(v3(0, y0, 0)).y : 1e6; if (this.et.textContent !== dit) this.et.textContent = dit; this.et.style.opacity = dit ? 1 : 0;
    this.L.forEach((o, i) => {
      const f = o.f, m = f.model; if (!m) return; const w = t + o.e, c = o.c; o.h.tick(dt); if (lab) c?.tick(w); let big = 1, yaw = 0; const vis = v3(), vel = v3();
      if (lab) {
        const x = c ? c.g.position.x : o.k * PAS, q = clamp(w / T.in, 0, 1), W = z => PAD * smooth(2.35, 1.15, Math.abs(z)), P = u => { const s = (smooth(-.25, 1.12, u) - .0873) / .8933, z = lerp(-5.1, 0, s); return v3(1.05 * (1 - smooth(0, .72, s)), W(z), z); }, p = P(q), k = clamp((w - T.rai - .1) / (T.fin - T.rai - .1), 0, 1), e = k ** 1.25 + .035 * Math.sin(k * Math.PI * 6) * Math.sin(k * Math.PI);
        big = K ** (1 - e); if (q < 1) { const n = P(Math.min(q + .02, 1)).sub(p); vel.copy(n).multiplyScalar(50 / T.in); yaw = Math.atan2(-n.x, -n.z); if (yaw > 0) yaw -= Math.PI * 2; o.yw = yaw; } else yaw = lerp(o.yw ?? -Math.PI, 0, smooth(T.in, T.in + .6, w));
        p.y += CAP / K; vis.copy(r.localToWorld(v3(p.x + x, p.y, p.z))); yaw += this.ry; vel.applyAxisAngle(Y, this.ry); if (c) { c.o.position.set(p.x, p.y + .004, p.z); c.o.scale.setScalar(.62 * big / K); }
        if (c && k > 0 && k < 1) { const u = v3(x + rnd(-1, 1), c.y, rnd(-1, 1)); g.fx.b.emit(3, r.localToWorld(u), v3(0, .4, 0), ETI); if (rnd() < .5) g.fx.a.emit(1, r.localToWorld(v3(x + rnd(-1, 1), PAD, rnd(-1, 1))), v3(0, .5, 0), VAP); }
        if (c) c.o.visible = true; if (c && !o.pf && k >= 1) { o.pf = true; for (let j = 0; j < 22; j++) { const a = j / 22 * 6.283; g.fx.a.emit(1, r.localToWorld(v3(x + Math.cos(a) * 1.05, PAD + .1, Math.sin(a) * 1.05)), v3(Math.cos(a) * .6, .8, Math.sin(a) * .6), VAP); } g.fx.b.emit(40, vis.clone().add(v3(0, 1, 0)), v3(0, .4, 0), PETIT); }
        // l'hélicoptère descend par le toit ouvert, accroche la nacelle et remonte
        const pad = r.localToWorld(v3(x, PAD, 0)), a = clamp((w - T.macro + .25) / (T.pose - .2 - T.macro + .25), 0, 1), l = Math.max(w - T.pose, 0), y = HOOK + 44 * (1 - a) ** 2.2 + 26 * l ** 2.1; if (w > T.macro - .25) { o.h.at(pad.clone().add(v3(0, y, 0)), this.ry + .5, l ? -.05 : 0, 0, Math.sin(w * 3) * .025 * (1 - a) + Math.sin(l * 6) * .05); o.h.cp.visible = w >= T.pose; if (w >= T.pose) vis.copy(o.h.pied()); else if (a > .6 && rnd() < .5) g.fx.a.emit(1, pad.clone().add(v3(rnd(-2, 2), .1, rnd(-2, 2))), v3(rnd(-1, 1), .1, rnd(-1, 1)), SOUF); }
      } else {
        const u = clamp((w - T.vol) / (T.sol - T.vol), 0, 1), s = 1 - (1 - u) ** 1.75, h = o.h; h.cp.visible = true; yaw = o.hy;
        if (w < T.saut + o.lt * .9) { const p = o.w.getPoint(s), br = smooth(.45, .8, u) * (1 - smooth(.8, 1, u)); h.at(p, o.hy, lerp(-.26, 0, smooth(.2, .6, u)) + br * .2, Math.sin(w * 2.1) * .05 * (1 - u), (lerp(.16, 0, smooth(.2, .6, u)) - br * .16) + Math.sin(w * 4) * .03 * (1 - u)); } else { if (!o.go) { o.go = true; h.part(o.w.getPoint(1), o.hy, v3(-Math.sin(o.y), 0, -Math.cos(o.y))); } h.t -= dt; h.fuit(dt); }
        if (u > .86 && w < T.saut + 1) g.fx.a.emit(1, o.d.clone().add(v3(rnd(-1, 1), .1, rnd(-1, 1))), v3(rnd(-1, 1), .12, rnd(-1, 1)), SOUF);
        const j = clamp((w - T.saut) / o.lt, 0, 1); if (j <= 0) vis.copy(h.pied()); else { const a = o.d.clone().add(v3(0, CAP, 0)); vis.copy(a).lerp(o.b, j); vis.y += Math.sin(j * Math.PI) * (1.3 + a.distanceTo(o.b) * .12); f.grounded = j >= 1; if (j >= 1 && !o.ld) { o.ld = true; if (!i) sfx.play('land', -9); } } yaw = o.hy + Math.atan2(Math.sin(o.y - o.hy), Math.cos(o.y - o.hy)) * smooth(0, .8, j);
      }
      f.vis.copy(vis); const y0 = f.yaw, v0 = f.v.clone(); f.crouch = f.prone = f.slide = 0; f.eye = R.EYE * o.s; f.yaw = yaw; f.v.copy(vel).multiplyScalar(o.s); if (lab) f.grounded = true; m.pose(dt); m.g.scale.setScalar(o.s * big); f.yaw = y0; f.v.copy(v0); m.g.visible = lab ? !!c && t > T.tr0 : true; m.g.updateMatrixWorld(true); o.v = vis;
      if (o.m) { const on = o.m.g.visible = lab && t < T.tr1, ha = y0 > PAD + 1.3; o.m.rig.visible = !ha; m.rig.visible = ha || t > T.tr1; if (on) { this.pose(o, o.m, dt, yaw, vel, K); if (t > T.tr0) { const u = v3(c.g.position.x + rnd(-.45, .45), y0, rnd(-.45, .45)); g.fx.b.emit(4, r.localToWorld(u), v3(0, .5, 0), ETI); } } }
      const q = vis.clone().add(v3(0, 2.15 * o.s * big, 0)).project(g.cam), on = c && t < T.fin && q.z < 1; o.n.style.opacity = on ? smooth(.1, .5, t) * (1 - smooth(T.ferme, T.tr0, t)) : 0; o.n.style.transform = `translate(${(q.x + 1) / 2 * innerWidth}px,${(1 - q.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
    });
    const c = this.L[0].c; if (lab && c.on > .02) { g.flash.color.set(0x7fe4ff); g.flash.distance = 120; g.flash.position.copy(r.localToWorld(v3(0, c.y, -.75))); g.flash.intensity = 5200 * c.on * (.85 + .15 * Math.sin(t * 60)); } else if (g.flash.distance !== this.fl) { g.flash.distance = this.fl; g.flash.intensity = 0; }
  }
  cam(c, dt) {
    if (this.t < 0 && this.pro) { this.pro.cam(c); return; }
    const t = this.t, o = this.L[0], my = this.g.my, r = this.r, P = v3(), A = v3(); let fv = 50, h = 0; const loc = (a, b) => { r.localToWorld(P.set(...a)); r.localToWorld(A.set(...b)); }, mix = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
    if (t < T.macro) { // 1. il entre ; 2. la porte se ferme ; 3. il rétrécit, la caméra se rapproche
      const a = smooth(.2, T.ferme + .5, t), z = smooth(T.tr0 - .2, T.tr0 + .5, t) * (1 - smooth(T.rai - .5, T.rai + .3, t)), b = smooth(T.rai + .1, T.fin - .1, t); loc(mix(mix([-2.7, 1.75, -5.6], [-2.35, 1.5, -3.95], a), [-.98, .66, -1.5], b), mix(mix([.25, 1.25, -1.2], [0, 1.45, 0], a), [0, PAD + .05, 0], b)); fv = lerp(lerp(56, 46, a), 34, b); M.verre.opacity = lerp(.16, .045, z); if (z > 0) { const Q = P.clone(), B = A.clone(), h = lerp(.55, 1.6, smooth(T.tr0, T.tr1, t)); loc([lerp(-1.5, -.75, smooth(T.tr0, T.rai, t)), lerp(.75, 1.75, smooth(T.tr0, T.tr1, t)), -2.95], [0, PAD + h * .55 + .35, 0]); P.lerpVectors(Q, P, z); A.lerpVectors(B, A, z); fv = lerp(fv, 40, z); } const s = o.c.on * .012; P.add(v3(rnd(-s, s), rnd(-s, s), rnd(-s, s)).multiplyScalar(K));
    } else if (t < T.vol) { // 4. à sa taille : l'hélicoptère vient le chercher
      const k = smooth(T.macro, T.pose, t), p = r.localToWorld(v3(0, PAD, 0)), q = v3(lerp(-3.4, -5.6, k), lerp(1.3, 1.9, k), lerp(-5.2, -9.5, k)).applyAxisAngle(Y, this.ry); P.copy(p).add(q); A.copy(p).add(v3(0, lerp(1.5, 3.1, k), 0)); if (t > T.pose) A.y += Math.min(26 * (t - T.pose) ** 2.1, 30) * .85; fv = lerp(46, 56, k);
    } else { // 5. le vol, puis la vue du joueur
      const e = o.h.g.position, W = this.g.world, k = smooth(T.vol, T.sol, t), b = o.hd.clone().negate().applyAxisAngle(Y, lerp(.55, .3, k)).multiplyScalar(lerp(9.5, 7.5, k)).add(v3(0, lerp(1.2, .6, k), 0)); this.e ||= e.clone(); if (t < T.saut + .1) this.e.copy(e); const l = b.length(), d = b.clone().divideScalar(l), hit = W.ray(this.e, d, l + .6); P.copy(this.e).addScaledVector(d, hit ? Math.max(hit.d - .6, 1.2) : l); A.copy(this.e).add(v3(0, lerp(-.7, -1.7, k), 0)); if (t > T.saut) A.lerp(o.v.clone().add(v3(0, 1.1, 0)), smooth(T.saut, T.saut + .3, t)); fv = 62;
      const eye = v3(o.b.x, o.b.y + my.C.s * R.EYE, o.b.z); h = smooth(T.saut + o.lt * .55, INTRO - .05, t); P.lerp(eye, h);
    }
    this.g.foy = P.distanceTo(A) * (1 + 30 * h); c.position.copy(P); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(P, A, Y)); if (h > 0) q.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(my.pitch || 0, my.yaw, 0, 'YXZ')), smooth(0, .85, h)); c.quaternion.copy(q); if (h > .5 && !this.gh) { this.gh = true; my.model?.ghost(true); } fv = lerp(fv, this.g.fov0(), h); if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  end(vol) {
    const g = this.g; if (g.intro !== this) return; g.intro = null; COUPE.value = 1e6; M.verre.opacity = .16; this.pro?.remove(); this.pro = null; this.brume(false); g.flash.distance = this.fl; g.flash.intensity = 0; this.r.removeFromParent(); if (!vol) g.fx?.clear();
    for (const o of this.L) { const f = o.f; o.m?.remove(); f.att = f.reg = undefined; if (f.model) f.model.rig.visible = true; if (vol && o.go) (g.vols ||= []).push(o.h); else o.h.remove(); f.grounded = true; if (f.alive) f.vis.copy(f.p); if (f.model) { f.model.g.visible = true; f.model.g.scale.setScalar(o.s); if (f === g.my) f.model.ghost(true); } } $('intro').textContent = ''; $('hud').classList.remove('ent');
  }
}

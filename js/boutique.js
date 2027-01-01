// Mode survie : argent gagné par bête tuée, boutique entre les vagues, munitions limitées lâchées par les bêtes. L'hôte tient les comptes.
import { _t } from './lang.js';
import * as THREE from 'three';
import { WEAPONS, v3, clamp, rnd, damp, lerp, tlog } from './core.js'; import { mobile } from './ombres.js'; import { tex } from './world.js';
import { fuse, bx, cy, PLAST } from './classes.js'; import { GunRig } from './actors.js'; import { atelier } from './persos.js'; import { sfx } from './sfx.js'; import { touche } from './touches.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export const DEPART = [4, 7];   // pistolet et cure-dent
// arme : [réserve maximale, balles par boîte ramassée, prix, description]
export const RAYON = {
  4: [90, 15, 0, _t('L\'arme de départ')], 5: [42, 7, 250, _t('Six coups qui comptent')], 1: [216, 32, 350, _t('Très rapide, de près')], 9: [28, 5, 300, _t('Énorme à bout portant')], 2: [36, 6, 400, _t('La valeur sûre de près')], 0: [180, 26, 700, _t('Bon partout')], 10: [48, 7, 700, _t('Précis et puissant')],
  11: [22, 4, 750, _t('Un carreau suffit')], 8: [162, 24, 850, _t('Trois balles d\'un coup')], 3: [25, 4, 900, _t('Pour toucher de loin')], 6: [300, 50, 1300, _t('Longue rafale')], 12: [600, 95, 1800, _t('Arrose tout devant toi')], 13: [18, 3, 2000, _t('Fait tout sauter')]
};
const SOIN = 100, DEG = [500, 800, 1200, 1700, 2300], VIE = 45, PORTEE = 1.7;
export const prime = T => T.boss ? 200 + Math.round(T.hp * .04 / 10) * 10 : Math.max(10, Math.round((8 + T.hp * .13) / 5) * 5);
let geo = null, vig = null; const boite = () => geo ||= fuse([bx(.46, .26, .30, 0, .13, 0, '#5d6a34', .02), bx(.48, .05, .32, 0, .255, 0, '#4a5529', .012), bx(.475, .075, .315, 0, .13, 0, '#ffc21a', .008), ...[-.14, -.07, 0, .07, .14].flatMap(x => [cy(.026, .026, .15, x, .33, 0, '#d9a23a', 'y', 12), cy(.008, .024, .06, x, .435, 0, '#b86a35', 'y', 12)])]);

export class Boutique {
  constructor(m, u = $('mi')) { this.m = m; this.g = m.g; this.b = new Map(); this.nid = 1; this.ouvert = false; this.hal = new THREE.SpriteMaterial({ map: tex('glow.png', true), color: new THREE.Color(2.6, 1.6, .25), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); const o = this.or = el('div', 'or'); o.append(el('b', '', '0 ' + this.sous), el('i')); u.append(o); }
  get sous() { return '$'; }
  // ce que porte un joueur : rien d'autre que ce qu'il a acheté
  kit(f, base) {
    if (!f.res) { f.res = WEAPONS.map(() => 0); f.res[4] = 60; f.g3 = [...DEPART]; f.or = 0; f.deg = 0; }
    return this.porte(f, base);
  }
  // chaque arme, achetée ou non, garde le skin choisi par le joueur
  porte(f, base) { return { c: base.c, x: base.x, a: base.a, g: f.g3, s: f.g3.map(i => base.a?.[i] || 'origine') }; }
  // on ne revient jamais au combat les poches vides
  secours(f) { for (const i of f.g3) if (RAYON[i]) f.res[i] = Math.max(f.res[i], RAYON[i][1] * 2); }
  // ---------- hôte ----------
  etat(f, a) { return { t: 'mb', id: f.id, g: f.g3, or: f.or, d: f.deg, a }; }
  paye(f, n) { f.or += n; return f.or; }
  bonus(n) { const l = []; for (const f of this.m.players(true)) l.push([f.id, this.paye(f, n)]); this.m.send({ t: 'mo', l, n }); }
  permis() { return this.m.state === 'pause' || this.m.state === 'marche'; }
  prix(f, a) { return a === 'soin' ? SOIN : a === 'deg' ? DEG[f.deg] ?? Infinity : a === 'mun' ? this.plein(f) : !RAYON[a] ? Infinity : f.g3.includes(+a) ? Infinity : this.tarif(a); }
  places(f) { return 2 + (f.bo?.s || 0); }   // armes portées en plus du cure-dent
  moins(g) { return [...g].sort((a, b) => RAYON[a][2] - RAYON[b][2])[0]; }   // l'arme la moins chère cède sa place
  tarif(i) { return RAYON[i][2] + (+i === 13 ? 500 : 0); }   // le lance-pétards coûte plus cher contre les bêtes
  // les munitions coûtent plus cher pour les grosses armes
  plein(f) { return 40 + Math.round(f.g3.reduce((s, i) => s + (RAYON[i]?.[2] || 0) * .11, 0) / 10) * 10; }
  achat(f, a) {
    if (!f || !this.permis() || !['soin', 'deg', 'mun'].includes(a) && !RAYON[a]) return; const p = this.prix(f, a); if (!(p <= f.or) || a === 'soin' && (!f.alive || f.hp >= f.max)) return; f.or -= p;
    if (a === 'deg') f.deg++; else if (a === 'soin') this.m.send({ t: 'mh', id: f.id, hp: f.max, a: f.max - f.hp }); else if (a !== 'mun') { a = +a; const g = f.g3.filter(i => i !== 7); if (g.length < this.places(f)) g.unshift(a); else g[g.indexOf(this.moins(g))] = a; f.g3 = [...g, 7]; }
    this.m.send(this.etat(f, a)); tlog('ACHAT', f.name, a, 'reste', f.or);
  }
  // une bête meurt : de l'argent au tireur, et parfois une boîte
  mort(b, f) { if (b.T.boss) this.bonus(prime(b.T)); else if (f) this.paye(f, prime(b.T)); const n = b.T.boss ? 3 : rnd() < (b.T.elite ? .85 : .36) ? 1 : 0; for (let i = 0; i < n; i++) this.lache(b, i ? 1.6 : 0); }
  // un boss blessé en perd aussi, sinon on finit à court
  blesse(b, hp) { if (!b.T.boss) return; const k = Math.floor(hp / b.max * 9); if (k < (b.mu ?? 8)) { b.mu = k; this.lache(b, 2.2 + b.T.rad); } }
  lache(b, r) { const W = this.g.world, a = rnd(6.28), p = b.p.clone().add(v3(Math.cos(a) * r, 1, Math.sin(a) * r)); let h = W.ray(p, v3(0, -1, 0), 16); if (!h || h.n.y < .5 || !W.inside(h.p.x, h.p.z, .5)) { const c = W.cell(b.p, true); h = { p: c < 0 ? this.m.place()[0] : W.pos(c) }; } this.m.send({ t: 'mu', id: this.nid++, p: [h.p.x, h.p.y, h.p.z].map(x => Math.round(x * 100) / 100) }); }
  hostTick() { for (const [id, q] of this.b) { if (q.t > VIE) { this.m.send({ t: 'mg', id, by: -1 }); continue; } if (q.t < .35) continue; for (const f of this.m.players()) if (Math.hypot(f.p.x - q.p.x, f.p.z - q.p.z) < PORTEE && Math.abs(f.p.y - q.p.y) < 1.9 && (f.id < 100 || this.manque(f) > .15)) { this.m.send({ t: 'mg', id, by: f.id }); break; } } }
  manque(f) { return Math.max(0, ...f.g3.filter(i => RAYON[i]).map(i => 1 - f.res[i] / RAYON[i][0])); }
  // les bots dépensent leur argent et vont chercher des munitions
  bots() { for (const f of this.m.players()) { if (f.id < 100 && !this.g.bots.has(f.id)) continue; const w = i => RAYON[i]?.[2] || 0, k = Object.keys(RAYON).map(Number).filter(i => i !== 13 && i !== 3 && !f.g3.includes(i) && w(i) <= f.or).sort((a, b) => w(b) - w(a))[0]; if (k !== undefined && f.g3.length <= this.places(f)) this.achat(f, k); else if (k !== undefined && w(k) > Math.min(...f.g3.filter(i => i !== 7).map(w)) + 150) { f.w = f.g3.filter(i => i !== 7).sort((a, b) => w(a) - w(b))[0]; this.achat(f, k); } if (this.manque(f) > .4) this.achat(f, 'mun'); } }
  job(f) { if (this.manque(f) < .7) return null; let b = null, d = 22; for (const q of this.b.values()) { const l = q.p.distanceTo(f.p); if (l < d) { d = l; b = q; } } return b ? { p: b.p } : null; }
  hello(S) { for (const f of this.m.players(true)) if (f.res) S(this.etat(f)); for (const [id, q] of this.b) S({ t: 'mu', id, p: [q.p.x, q.p.y, q.p.z] }); }
  // ---------- chez tout le monde ----------
  apply(m) {
    const g = this.g, f = g.fighters.get(m.id);
    if (m.t === 'mo') { for (const [i, o] of m.l || []) { const x = g.fighters.get(i); if (x) x.or = o; } this.gain(+m.n || 0); }
    else if (m.t === 'mb') {
      if (!f || !Array.isArray(m.g) || !m.g.every(i => WEAPONS[i])) return; f.g3 = m.g; f.or = +m.or || 0; f.deg = +m.d || 0; f.kit = this.kit(f, f.kit); f.view?.rig.setKit(f.kit); f.model?.rig.setKit(f.kit); if (f === g.my && f.model) f.model.ghost(true);
      const a = m.a; if (RAYON[a]) { f.am[a] = f.mag(a); if (f.res) f.res[a] = RAYON[a][0]; if (f.w === a || !f.g3.includes(f.lw)) f.lw = 7; if (f.kind !== 'remote') { if (f.w === a) f.w = -1; f.arm(a); } } else if (a === 'mun') for (const i of f.g3) if (RAYON[i]) { f.res[i] = RAYON[i][0]; f.am[i] = f.mag(i); }
      if (f === g.my) { if (a !== undefined) sfx.play(RAYON[a] ? 'rack' : 'mag_in', -6); g.armed(); this.dessine(); }
    }
    else if (m.t === 'mu') { const p = Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite) ? v3(...m.p) : null; if (!p || this.b.has(m.id)) return; const o = new THREE.Mesh(boite(), PLAST), s = new THREE.Sprite(this.hal); o.castShadow = o.receiveShadow = true; s.scale.setScalar(1.7); s.position.y = .25; o.add(s); mobile(o); o.position.copy(p); g.scene.add(o); this.b.set(m.id, { p, o, t: 0 }); if (this.b.size > 40) this.ote(this.b.keys().next().value); }
    else if (m.t === 'mg') { const q = this.b.get(m.id), x = g.fighters.get(m.by); if (!q) return; this.ote(m.id); if (!x) return; if (x.kind !== 'remote' && x.res) for (const i of x.g3) if (RAYON[i]) x.res[i] = Math.min(RAYON[i][0], x.res[i] + RAYON[i][1]); if (x === g.my) { sfx.play('mag_in', -6, .05); const a = $('ammo'); a.classList.remove('plus'); void a.offsetWidth; a.classList.add('plus'); } else sfx.at('mag_in', q.p, -8, 4); }
  }
  ote(id) { this.b.get(id)?.o.removeFromParent(); this.b.delete(id); }
  gain(n) { if (!n) return; const i = this.or.lastChild; i.textContent = `+${n} ${this.sous}`; i.classList.remove('on'); void i.offsetWidth; i.classList.add('on'); }
  tick(dt) { for (const [, q] of this.b) { q.t += dt; const s = Math.min(q.t / .3, 1), y = Math.max(0, 1 - q.t * 2.2); q.o.position.y = q.p.y + .10 + Math.sin(q.t * 2.4) * .06 + (s < 1 ? Math.sin(s * Math.PI) * .8 : 0) * (1 + y); q.o.rotation.y = q.t * 1.5; q.o.scale.setScalar(s * (q.t > VIE - 6 && Math.sin(q.t * 14) > .3 ? .75 : 1)); } const f = this.g.my; if (f && this.vu !== f.or) { const v = this.vu; this.vu = f.or; this.or.firstChild.textContent = `${f.or || 0} ${this.sous}`; if (f.or > v) this.gain(f.or - v); if (this.ouvert) this.dessine(); } if (this.ouvert) { const p = this.m.state === 'pause' || this.m.st === 'freeze', s = p ? this.m.repit?.() ?? Math.max(0, Math.ceil((this.m.pt - performance.now()) / 1000)) : 0; $('shopt').textContent = p ? _t`Ferme dans ${s} s` : _t('Ouverte jusqu\'à la prochaine zone'); } }
  // ---------- l'écran ----------
  bascule() { if (this.ouvert) this.ferme(true); else this.ouvre(); }
  ouvre() { if (!this.permis() || !['play', 'co'].includes(this.g.phase) || this.ouvert) return; this.ouvert = true; vig ||= photos(this.g); this.dessine(); this.g.ui.screen('shop'); document.exitPointerLock?.(); sfx.play('caisse', -10); }
  ferme(clic) { if (!this.ouvert) return; this.ouvert = false; this.g.ui.screen(null); this.g.ui.lock(clic); }
  demande(a) { if (this.g.isHost) this.achat(this.g.my, a); else this.g.net.to(0, { t: 'ach', a }); }
  dessine() {
    if (!this.ouvert) return; const f = this.g.my, foc = document.activeElement?.dataset?.a; $('shopor').textContent = `${f.or} ${this.sous}`;
    const carte = (a, img, n, d, p, etat) => { const b = el('button'), ok = p <= f.or && !etat; b.dataset.a = a; b.disabled = !ok; if (etat) b.classList.add('a'); if (img) { const i = el('img'); i.src = img; i.alt = ''; b.append(i); } b.append(el('b', '', n), el('span', '', d), el('em', '', etat || `${p} ${this.sous}`)); b.onclick = () => this.demande(a); return b; };
    $('shopg').replaceChildren(...Object.keys(RAYON).map(Number).sort((a, b) => this.tarif(a) - this.tarif(b)).filter(i => i !== 4).map(i => carte(i, vig[i], WEAPONS[i].n, RAYON[i][3], this.tarif(i), f.g3.includes(i) ? _t('À toi') : '')));
    $('shopx').replaceChildren(...this.extra(f, carte));
    const g = f.g3.filter(i => i !== 7); const N = this.places(f), NB = ['', '', _t('deux'), _t('trois'), _t('quatre'), _t('cinq'), _t('six')][N] || N; $('shopi').textContent = g.length < N ? _t`Tu peux porter ${NB} armes, plus le cure-dent.` : _t`${N === 2 ? _t('Deux') : N} armes au maximum : la prochaine remplace ${WEAPONS[this.moins(g)].n}.`; if (foc) document.querySelector(`#shop [data-a="${foc}"]`)?.focus();
  }
  extra(f, carte) { return [carte('mun', 0, _t('Munitions'), _t('Remplit toutes tes armes'), this.plein(f), this.manque(f) < .02 ? _t('Plein') : ''), carte('soin', 0, _t('Soin'), _t('Toute ta vie'), SOIN, !f.alive || f.hp >= f.max ? _t('Pas besoin') : ''), carte('deg', 0, _t('Balles renforcées'), _t`Dégâts +15 %, niveau ${f.deg} sur ${DEG.length}`, DEG[f.deg] ?? 0, f.deg >= DEG.length ? _t('Au maximum') : '')]; }
  remove() { if (this.ouvert) { this.ouvert = false; this.g.ui.screen(null); } for (const id of [...this.b.keys()]) this.ote(id); this.hal.dispose(); this.or.remove(); }
}
// Recherche et destruction : on achète au début de chaque manche. Une arme gardée jusqu'au bout reste au joueur, une arme perdue est perdue.
export const SOLDE = { depart: 500, tue: 150, pose: 150, gagne: 600, perd: 400, max: 5000 };
export class Armurerie extends Boutique {
  constructor(m) { super(m, $('rd')); }
  kit(f, base) { if (!f.g3) { f.g3 = [...DEPART]; f.or = SOLDE.depart; f.deg = 0; } return this.porte(f, base); }
  secours() {}
  tarif(i) { return RAYON[i][2]; }
  paye(f, n) { return f.or = Math.min((f.or || 0) + n, SOLDE.max); }
  verse(L) { const l = []; for (const [f, n] of L) if (f.g3) l.push([f.id, this.paye(f, n)]); if (l.length) this.m.send({ t: 'mo', l }); }
  permis() { return this.m.st === 'freeze'; }
  prix(f, a) { return RAYON[a] ? super.prix(f, a) : Infinity; }
  manque() { return 0; }
  extra() { return []; }
}
// Mission « Dans le sang » : ouverte à tout moment, munitions sans limite, bouteille d'oxygène à agrandir.
export const BOUTEILLE = [350, 800];
export class Officine extends Boutique {
  get sous() { return _t('golds'); }
  kit(f, base) { if (!f.g3) { f.g3 = [...DEPART]; f.or = 350; f.deg = 0; f.air = 0; } return this.porte(f, base); }
  secours() {}
  permis() { return this.m.state === 'libre'; }
  manque() { return 0; }
  etat(f, a) { return { ...super.etat(f, a), r: f.air || 0 }; }
  prix(f, a) { return a === 'air' ? BOUTEILLE[f.air || 0] ?? Infinity : a === 'mun' ? Infinity : super.prix(f, a); }
  achat(f, a) { if (a !== 'air') { super.achat(f, a); return; } const p = f && this.permis() ? this.prix(f, a) : Infinity; if (!(p <= f?.or)) return; f.or -= p; f.air = (f.air || 0) + 1; this.m.send(this.etat(f, a)); }
  apply(m) { const f = this.g.fighters.get(m.id); if (m.t === 'mb' && f) f.air = clamp(+m.r || 0, 0, BOUTEILLE.length); super.apply(m); }
  tick(dt) { super.tick(dt); if (this.ouvert) $('shopt').textContent = this.g.lob?.code ? _t('Les bactéries continuent') : _t('Partie en pause'); }
  extra(f, carte) { const L = super.extra(f, carte).slice(1), n = f.air || 0; return [...L, carte('air', 0, _t('Grande bouteille'), _t`Oxygène +40 %, niveau ${n} sur ${BOUTEILLE.length}`, BOUTEILLE[n] ?? 0, n >= BOUTEILLE.length ? _t('Au maximum') : '')]; }
}
// une image de chaque arme, prise une seule fois
function photos(g) { const A = atelier(g, 560, 210), rig = new GunRig(true, 0), out = {}; A.sc.add(rig); A.sc.environmentIntensity = 1.5; for (const h of [rig.hl, rig.hr]) h.visible = false; for (const i of Object.keys(RAYON).map(Number)) { rig.setW(i); rig.glass.visible = false; const len = rig.sets[i].muzzle.z, c = v3(0, -.01, (len + .28) / 2), w = Math.max(.62, Math.abs(len) + .30); A.cam.fov = 20; A.cam.updateProjectionMatrix(); A.cam.position.copy(c).add(v3(w / 2 / Math.tan(.176) / A.cam.aspect * 1.07, w * .22, -w * .30)); A.cam.lookAt(c); out[i] = A.photo(); } A.fin(); return out; }

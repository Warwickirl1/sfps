// Mode infini : toutes les trois vagues, une des créatures, prise au hasard, est dorée. Quand elle tombe, chaque joueur garde une amélioration parmi trois tirées au sort. L'hôte décide, les autres affichent.
import { _t, VIRG } from './lang.js';
import * as THREE from 'three';
import { WEAPONS, v3, rnd, pick, clamp, damp, lerp, UP, tlog } from './core.js'; import { RAYON, reserve } from './boutique.js'; import { touche } from './touches.js'; import { MOBILE } from './ombres.js'; import { Fighter } from './fighter.js'; import { TYPES } from './mission.js'; import { tex } from './world.js'; import { sfx } from './sfx.js';
const DESC = v3(0, -1, 0), $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const TOUS = 3;   // une créature dorée toutes les trois vagues
export const DUREE = 5;   // la vie supplémentaire dure cinq vagues
const DELAI = 15, SOUFFLE = 3, ARMES = Object.keys(RAYON).length;   // secondes pour choisir en ligne, puis à l'abri après le choix
const n2 = x => (Math.round(x * 100) / 100).toString().replace('.', VIRG);
// ange gardien, niveau n : manches d'attente et vie rendue
const SEUIL = 20, ANGES = 5, ANGE = n => [Math.max(6 - n, 1), Math.round(30 * 1.1 ** (n - 1))];
// chaque arme portée, avec son temps de rechargement actuel puis le prochain
const temps = f => f.kit.g.filter(i => WEAPONS[i] && !WEAPONS[i].melee).map(i => { const t = WEAPONS[i].rl, n = f.bo.r || 0; return _t`${WEAPONS[i].n} : ${n2(t * Fighter.recharge(n))} s, puis ${n2(t * Fighter.recharge(n + 1))} s`; }).join('\n');
const n1 = x => (Math.round(x * 10) / 10).toString().replace('.', VIRG), arme = f => f.W.melee ? f.kit.g.find(i => !WEAPONS[i].melee) ?? 4 : f.w;
// lettre : [titre, phrase pour le joueur f, dessin]
export const AM = {
  v: [_t('+10 % de vitesse'), (f, m, n = 1) => _t`En tout : +${10 * ((f.bo.v || 0) + n)} % de ta vitesse de base`, '<path d="M8 12l12 12L8 36M22 12l12 12-12 12"/><path d="M38 12v24" opacity=".45"/>'],
  d: [_t('+10 % de dégâts'), (f, m, n = 1) => _t`En tout : +${10 * ((f.bo.d || 0) + n)} % des dégâts de base`, '<path d="M17 40V20c0-7 3-12 7-15 4 3 7 8 7 15v20zM17 32h14M17 21h14"/>'],
  h: [_t('+10 % de vie'), (f, m, n = 1) => _t`${f.pv()} points de vie, puis ${f.pv(n)}`, '<path d="M24 40C10 30 6 23 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-4 13-18 23z"/>'],
  c: [_t('+10 % de munitions par chargeur'), (f, m, n = 1) => { const i = arme(f); return _t`${WEAPONS[i].n} : ${f.mag(i)} balle${f.mag(i) > 1 ? 's' : ''}, puis ${f.mag(i, n)}`; }, '<path d="M15 6h16l3 34H18zM17 14h14M17 22h15M18 30h15"/>'],
  b: [_t('+50 % de balles en réserve'), (f, m, n = 1) => { const i = arme(f); return _t`${WEAPONS[i].n} : ${reserve(f, i)} balles en réserve au maximum, puis ${reserve(f, i, n)}`; }, '<path d="M6 20h36v20H6zM6 27h36M13 20v-7c0-3 1-5 3-7 2 2 3 4 3 7v7M21 20v-7c0-3 1-5 3-7 2 2 3 4 3 7v7M29 20v-7c0-3 1-5 3-7 2 2 3 4 3 7v7"/>'],
  l: [_t('+2 % de vol de vie'), (f, m, n = 1) => _t`${2 * ((f.bo.l || 0) + n)} % des dégâts que tu fais te rendent de la vie`, '<path d="M24 5c8 11 13 17 13 25a13 13 0 0 1-26 0c0-8 5-14 13-25z"/><path d="M24 23v14M17 30h14"/>'],
  s: [_t('+1 emplacement d\'arme'), f => _t`Tu portes ${2 + (f.bo.s || 0)} armes, puis ${3 + (f.bo.s || 0)}. À remplir à la boutique.`, '<path d="M6 12h36v24H6zM24 18v12M18 24h12"/>'],
  t: [_t('+10 % de cadence de tir'), (f, m, n = 1) => { const W = WEAPONS[arme(f)], c = f.bo.t || 0, q = x => Math.round(W.rpm * (1 + .1 * x)); return _t`${W.n} : ${q(c)} coups par minute, puis ${q(c + n)}`; }, '<path d="M8 40V22c0-5 2-9 5-12 3 3 5 7 5 12v18zM30 14h12M30 24h12M30 34h12M8 33h10"/>'],
  g: [_t('Ange gardien'), () => _t`Sous ${SEUIL} points de vie, il t'en rend ${ANGE(1)[1]}. Il revient ${ANGE(1)[0]} manches plus tard.`, '<ellipse cx="24" cy="7" rx="9" ry="3"/><path d="M24 15l14 5v8c0 8-6 13-14 16-8-3-14-8-14-16v-8zM24 23v12M18 29h12"/>'],
  r: [_t('Rechargement 40 % plus court'), f => temps(f), '<path d="M39 24a15 15 0 1 1-5-11M35 4v10H25"/>'],
  e: [_t('+1 vie'), (f, m) => _t`Elle te relève sur place, jusqu'à la vague ${m.wv + DUREE + 1}`, '<path d="M18 6h12v12h12v12H30v12H18V30H6V18h12z"/>'],
  j: [_t('Super saut'), f => _t`Des ressorts sous les pieds : ton deuxième saut monte ${haut(f, 1)} fois plus haut et te porte où tu vas`, '<path d="M14 6h20M14 42h20M15 10l18 5-18 6 18 6-18 6 18 5"/>'],
  w: ['Dash', f => _t`Appuie deux fois très vite sur ${touche('av')} pour foncer. Délai : ${n1(Fighter.DELAI[1])} s`, '<path d="M22 10l14 14-14 14M10 10l14 14-14 14"/><path d="M4 17h7M2 24h12M4 31h7" opacity=".45"/>']
};
const haut = (f, n) => 1 + 2 * n, MAXI = 4, NIV = new Set('jwrgxb');   // niveau maximal du dash, en attente (w) comme en distance (x) ; ceux-là se prennent une fois, puis montent d'un niveau à la fois
// améliorer ce qu'on a déjà, carte « a » + lettre : un pourcentage compte double, le saut et le dash montent d'un niveau, la vie en réserve dure plus longtemps
const PLUS = {
  v: _t('Vitesse améliorée'), d: _t('Dégâts améliorés'), h: _t('Vie améliorée'), c: _t('Chargeur amélioré'), t: _t('Cadence améliorée'), l: _t('Vol de vie amélioré'),
  r: [_t('Rechargement encore 20 % plus court'), f => temps(f)],
  b: [_t('Encore +50 % de balles en réserve'), f => AM.b[1](f)],
  g: [_t('Ange gardien amélioré'), f => { const [a, b] = ANGE(f.bo.g), [c, d] = ANGE(f.bo.g + 1); return _t`Attente : ${a} manches, puis ${c}\nVie rendue : ${b}, puis ${d}`; }],
  e: [_t('Vie supplémentaire prolongée'), f => _t`Gardée jusqu'à la vague ${Math.min(...f.vies) + 1}, puis ${Math.min(...f.vies) + 1 + DUREE}`],
  j: [_t('Super saut amélioré'), f => _t`${haut(f, f.bo.j)} fois plus haut qu'un saut normal, puis ${haut(f, f.bo.j + 1)} fois`],
  x: [_t('Dash plus long'), f => _t`Distance : ${8 + 2 * (f.bo.x || 0)} pas, puis ${10 + 2 * (f.bo.x || 0)}`],
  w: [_t('Dash plus fréquent'), f => _t`Délai : ${n1(Fighter.DELAI[f.bo.w])} s, puis ${n1(Fighter.DELAI[f.bo.w + 1])} s`]
};
const carte = k => { if (typeof k !== 'string') return null; if (Object.hasOwn(AM, k)) return AM[k]; const x = k[1]; if (k.length !== 2 || k[0] !== 'a' || !Object.hasOwn(PLUS, x)) return null; const p = PLUS[x], d = `<g transform="translate(0 9) scale(.8)">${AM[x === 'x' ? 'w' : x][2]}</g><path d="M41 3v12M35 9h12"/>`; return Array.isArray(p) ? [p[0], p[1], d] : [p, (f, m) => _t('Compte double. ') + AM[x][1](f, m, 2), d]; };
const COURT = { v: _t('Vitesse'), d: _t('Dégâts'), h: _t('Vie'), c: _t('Chargeur'), t: _t('Cadence'), l: _t('Vol de vie') }, trace = k => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${carte(k)[2]}</svg>`, svg = k => { const d = el('i'); d.innerHTML = trace(k); return d; };
const ECLAT = { c: [7, 4.1, .8, 1], s0: .13, s1: .02, life: 1.1, v0: .4, v1: 1.6, g: .8, sp: 2 }, GERBE = { c: [8, 4.6, .9, 1], s0: .30, s1: .04, life: 1.3, v0: 4, v1: 12, g: -7, sp: 1.6 };

export class Dorees {
  constructor(m) {
    this.m = m; this.g = m.g; this.att = new Map(); this.t = 0; this.ouvert = false; this.k = 0; this.qui = new Set(); $('mi').append(this.u = el('div', 'bon'), this.at = el('div', 'att')); this.at.hidden = true; $('hp').append(this.cs = el('span', 'caps')); sfx.charge(['doree', 'tinte_0', 'tinte_1', 'ressort', 'elan']);
    // lumière : halo, colonne visible de loin et tache d'or sur le sol, sans lampe de plus (une vraie lampe ralentirait tout le décor)
    const G = this.o = new THREE.Group(), A = o => ({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, ...o }), glow = tex('glow.png', true);
    this.hal = new THREE.Sprite(new THREE.SpriteMaterial(A({ map: glow, color: new THREE.Color(1.5, .82, .16) })));
    this.sol = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(A({ map: glow, color: new THREE.Color(1.5, .78, .14), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })));
    this.col = new THREE.Mesh(new THREE.CylinderGeometry(.55, .34, 1, 32, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float h;varying vec3 n,p;void main(){h=uv.y;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float o;varying float h;varying vec3 n,p;void main(){float f=abs(dot(normalize(n),normalize(p))),a=pow(1.-h,1.5)*f*f*o;gl_FragColor=vec4(vec3(1.5,.86,.20)*a,a);}' }));
    for (const q of [this.sol, this.col, this.hal]) { q.renderOrder = 4; G.add(q); } G.visible = false; m.g.scene.add(G); this.res = new Ressorts(m.g);
  }
  // ---------- hôte ----------
  // toutes les trois vagues : une créature de la file, prise au hasard, sera dorée (pas une explosive, qui se tuerait toute seule)
  vague(i) { const Q = this.m.queue, L = [...Q.keys()].filter(k => !TYPES[Q[k]].boum && !TYPES[Q[k]].boss); const S = this.m.vague(i)?.boss && L.length > 2 ? L.slice(2, 6) : L; this.t = (i + 1) % TOUS ? 0 : pick(S.length ? S : [0]) + 1; // avec un chef, elle sort parmi les premières : la vague s'arrête à la mort du chef
    for (const f of this.m.players(true)) { const v = f.vies.filter(x => x >= i); if (v.length !== f.vies.length) this.etat(f, f.bo, v, ''); } }
  bete() { for (const b of this.m.bugs.values()) if (b.dor) return b; return null; }
  // appelé à chaque créature qui sort de la file
  tour() { return this.t > 0 && --this.t === 0; }
  // le jeu est arrêté pour tout le monde tant qu'un joueur choisit ; chacun le sait par les messages « mq » et « ma »
  get gel() { return this.qui.size > 0; }
  // à la place du jeu, à chaque image de l'arrêt
  arret(dt) {
    if (this.m.host) this.hostTick(dt); for (const id of this.qui) if (!this.g.fighters.has(id)) this.qui.delete(id); if (this.ouvert) this.temps(); this.reprend();
    const L = [...this.qui].filter(id => id !== this.g.my?.id).map(id => this.g.fighters.get(id).name), t = this.gel && !this.ouvert && L.length ? _t`Partie en pause : ${L.join(', ')} ${L.length > 1 ? _t('choisissent') : _t('choisit')} une amélioration` : ''; if (this.at.textContent !== t) this.at.textContent = t; this.at.hidden = !t;
  }
  // tout le monde a choisi : on repart, à l'abri un instant, et le compteur des invités rattrape l'arrêt
  reprend() { if (this.gel || !this.tg) return; const n = performance.now(); if (!this.m.host && this.m.pt) this.m.pt += n - Math.max(this.tg, this.m.pt0 || 0); this.tg = 0; this.at.hidden = true; this.at.textContent = ''; for (const f of this.m.players()) if (f.kind !== 'bot') f.imu = f.imc = n + SOUFFLE * 1000; }
  hostTick(dt) {
    if (!this.gel) this.rend(dt); if (!this.gel) for (const f of this.m.players()) if (f.bo.g && f.hp < SEUIL && !(f.gcd > 0)) this.ange(f);
    for (const [id, q] of [...this.att]) { const f = this.g.fighters.get(id); if (!f) this.att.delete(id); else if (this.g.lob?.code && (q.t -= dt) <= 0) this.prend(f, pick(q.c)); }
  }
  // en train de choisir : intouchable, même s'il vient d'être relevé
  abri(f) { return !!this.g.lob?.code && this.att.has(f.id); }
  // trois améliorations différentes au hasard
  // le super saut et le dash ne se prennent qu'une fois, ensuite ils s'améliorent ; les bots ne sauraient pas s'en servir
  tire(f) {
    const b = f.bo, bot = f.kind === 'bot', L = Object.keys(AM).filter(k => k === 's' ? 2 + (b.s || 0) < ARMES : !NIV.has(k) || !b[k] && !(bot && (k === 'j' || k === 'w'))), c = [];
    // une carte d'amélioration au plus ; le saut et le dash, qui ne reviennent pas autrement, ont trois fois plus de chances d'être choisis
    const P = Object.keys(PLUS).flatMap(k => k === 'e' ? f.vies.length ? [k] : [] : k === 'w' || k === 'x' ? b.w && (b[k] || 0) < MAXI ? [k, k] : [] : NIV.has(k) ? b[k] && (k !== 'g' || b[k] < ANGES) ? [k, k, k] : [] : b[k] ? [k] : []); if (P.length) L.push('a');
    while (c.length < 3) { const k = L.splice(Math.floor(rnd(L.length)), 1)[0]; if (k !== 'a') { c.push(k); continue; } const Q = P.filter(x => !c.includes(x)); if (!Q.length) continue; const x = pick(Q), i = L.indexOf(x); if (i >= 0) L.splice(i, 1); c.push('a' + x); }
    return c;
  }
  // chacun a son propre tirage, même celui qui est à terre
  offre() {
    if (this.m.state === 'end') return; const l = [];
    for (const f of this.m.players(true)) { const c = this.tire(f), a = this.att.get(f.id); if (a) this.prend(f, pick(a.c)); this.att.set(f.id, { c, t: DELAI }); if (f.kind === 'bot' || this.g.bots.has(f.id)) this.prend(f, pick(c)); else l.push([f.id, c]); }
    if (l.length) this.m.send({ t: 'mq', l, s: DELAI });
  }
  etat(f, b, v, a) { this.m.send({ t: 'ma', id: f.id, b, v, a }); }
  prend(f, k) {
    const q = f && this.att.get(f.id); if (!q?.c.includes(k)) return; this.att.delete(f.id); tlog('AMELIORATION', f.name, k);
    if (k === 'ae') { this.etat(f, f.bo, f.vies.map(x => x + DUREE), k); return; }
    const x = k[1] || k, n = k[1] && !NIV.has(x) ? 2 : 1; if (x !== 'e') { this.etat(f, { ...f.bo, [x]: (f.bo[x] || 0) + n }, f.vies, k); return; }
    this.etat(f, f.bo, [...f.vies, this.m.wv + DUREE], k); if (!f.alive) this.sauve(f, this.m.graves.get(f.id)?.p);
  }
  // vol de vie : une part des dégâts vraiment faits, rendue par petites sommes
  vole(f, a) { if (f?.bo.l && a > 0) f.vl = (f.vl || 0) + a * .02 * f.bo.l; }
  rend(dt) { if ((this.vt = (this.vt || 0) - dt) > 0) return; this.vt = .5; for (const f of this.m.players(true)) { const n = Math.floor(f.vl || 0); if (n < 1) continue; if (!f.alive || f.hp >= f.max) { f.vl = 0; continue; } f.vl -= n; const a = Math.min(n, f.max - f.hp); this.m.send({ t: 'mh', id: f.id, hp: f.hp + a, a, v: 1 }); } }
  // ange gardien : sous le seuil, même sur un coup mortel, il rend de la vie puis se repose
  ange(f, hp = f.hp) {
    const n = f.bo.g; if (!n || f.gcd > 0 || !f.alive || this.m.state === 'end') return false; const [cd, v] = ANGE(n), h = Math.min(Math.max(hp, 0) + v, f.max);
    this.m.send({ t: 'ma', id: f.id, b: f.bo, v: f.vies, a: 'ange', hp: h, gc: cd }); return true;
  }
  // une vie en réserve : le joueur est relevé sur place, à l'abri un instant
  sauve(f, p) { if (!f.vies.length || !p || this.m.state !== 'fight') return false; const v = [...f.vies].sort((a, b) => a - b).slice(1); f.back = 0; this.m.send({ t: 'spawn', id: f.id, p: [p.x, p.y, p.z].map(x => Math.round(x * 100) / 100), y: f.yaw, hp: f.nextMax(), im: 3 }); this.etat(f, f.bo, v, 'x'); return true; }
  hello(S) { if (this.att.size) S({ t: 'mq', l: [...this.att].map(([i, q]) => [i, q.c]), s: DELAI }); for (const f of this.m.players(true)) if (f.vies.length || Object.keys(f.bo).length) S({ t: 'ma', id: f.id, b: f.bo, v: f.vies, a: '', gc: f.gcd || 0 }); }
  // ---------- chez tout le monde ----------
  apply(m) {
    const g = this.g, my = g.my, now = performance.now();
    if (m.t === 'mq') { if (this.m.state === 'end') return; this.tg ||= now; for (const [id, c] of m.l || []) { const f = g.fighters.get(id); if (!f || !Array.isArray(c)) continue; this.qui.add(id); if (g.lob?.code) f.imu = now + (+m.s || DELAI) * 1000; if (f === my) this.ouvre(c.filter(carte), +m.s || DELAI); } return; }
    if (carte(m.a)) this.qui.delete(m.id); const f = g.fighters.get(m.id); if (!f || !m.b || !Array.isArray(m.v)) return; const p0 = f.pv(), g0 = f.bo.g || 0, r0 = f.res && f.g3.filter(i => RAYON[i]).map(i => [i, reserve(f, i)]); f.bo = {}; for (const k of [...Object.keys(AM), 'x']) if (Number.isInteger(m.b[k]) && m.b[k] > 0) f.bo[k] = Math.min(m.b[k], 999); f.vies = m.v.filter(Number.isInteger); if (f.alive) f.hp = Math.min(f.hp + Math.max(f.pv() - p0, 0), f.max);
    if (r0 && carte(m.a)) for (const [i, r] of r0) f.res[i] += Math.max(reserve(f, i) - r, 0); // la place gagnée arrive pleine
    if (f.bo.g) f.gct = ANGE(f.bo.g)[0]; if (Number.isFinite(m.gc)) f.gcd = m.gc; else if (g0 && f.bo.g > g0) f.gcd = Math.max((f.gcd || 0) - (f.bo.g - g0), 0);
    if (m.a === 'ange' && m.hp > 0) { f.hp = m.hp; const p = f.vis.clone().add(v3(0, .9, 0)); if (f === my) { sfx.play('b_heal', -6); sfx.play('doree', -14); g.ui.msg(_t('Ange gardien'), _t`Il te rend ${ANGE(f.bo.g)[1]} points de vie`, true); setTimeout(() => g.phase === 'play' && !this.ouvert && g.ui.msg(), 2000); } else { g.fx.b.emit(40, p, v3(0, .8, 0), GERBE); sfx.at('b_heal', f.vis, -2, 6); } g.fx.ring(p, 2.4, 3, true, .5); }
    if (carte(m.a) && f.kind !== 'bot') f.imu = f.imc = now + SOUFFLE * 1000;
    if (f === my) { if (m.a === 'x') { g.ui.msg(_t('Vie utilisée'), _t('Ta vie supplémentaire t\'a relevé'), true); setTimeout(() => g.phase === 'play' && !this.ouvert && g.ui.msg(), 2400); sfx.play('win', -14); } else if (carte(m.a)) { if (this.ouvert) this.ferme(); sfx.play('b_heal', -8); if (m.a === 'j' || m.a === 'w') { f.dcd = 0; g.ui.msg(AM[m.a][0], m.a === 'j' ? _t`Saute, puis appuie encore sur ${touche('saut')} en l'air` : _t`Appuie deux fois très vite sur ${touche('av')}`, true); setTimeout(() => g.phase === 'play' && !this.ouvert && g.ui.msg(), 3600); } } this.liste(); g.armed(); } this.reprend();
  }
  // elle entre en scène sans annonce ni barre de vie, juste un tintement ; puis elle tombe
  arrive() { sfx.play('doree', -6); }
  tombe(b) { const g = this.g, p = b.c; g.fx.b.emit(90, p, v3(0, .8, 0), GERBE); g.fx.ring(p, 4.5, 3, true, .5); g.flash.color.set(0xffb030); g.flash.position.copy(p).addScaledVector(UP, .6); g.flash.intensity = 80; sfx.at('doree', p, 2, 14); this.m.hud(); }
  tick(dt) {
    const b = this.bete(), o = this.o; this.k = lerp(this.k, b ? 1 : 0, damp(b ? 2.5 : 6, dt)); o.visible = this.k > .02; if (this.ouvert) this.temps(); this.res.tick(dt); this.pret(); if (!o.visible) return;
    if (b) { this.p = b.p; this.c = b.c; this.n = b.n; this.b = b; if ((this.et = (this.et || 0) - dt) <= 0) { this.et = .05; this.g.fx.b.emit(1, b.c.add(v3(rnd(-.9, .9), rnd(-.2, .5), rnd(-.9, .9))), UP, ECLAT); } if ((this.ti = (this.ti || 0) - dt) <= 0) { this.ti = rnd(1.1, 1.9); sfx.at('tinte', b.p, -7, 6, .06); } }
    const s = this.s = (this.s || 0) + dt, r = this.k * (this.b.k ?? 1), v = 1 + .06 * Math.sin(s * 2.1); this.hal.position.copy(this.c); this.hal.scale.setScalar(4.6 * v * r + .01); this.hal.material.opacity = .55 * r; { const h = this.b.T.fly && this.g.world.ray(this.p, DESC, 14); this.sol.position.copy(h ? h.p : this.p).addScaledVector(UP, .05); } this.sol.scale.setScalar(10 * v * r + .01); this.sol.material.opacity = Math.min(r, 1); this.col.position.copy(this.p); this.col.scale.set(1.5, 26, 1.5); this.col.material.uniforms.o.value = 1.1 * r * v;
  }
  // ---------- l'écran ----------
  ouvre(c, s) { if (c.length < 3 || this.ouvert) return; const g = this.g, n = performance.now(); this.ouvert = true; this.c0 = c; this.t0 = n; this.fin = n + s * 1000; g.keys.clear(); g.ui.msg(); $('choixg').replaceChildren(...c.map((k, i) => { const b = el('button'); b.append(svg(k), el('b', '', carte(k)[0]), el('span', '', carte(k)[1](g.my, this.m)), el('kbd', '', i + 1)); b.dataset.k = k; b.onclick = () => this.choisit(k); return b; })); this.temps(); g.ui.screen('choix'); document.exitPointerLock?.(); if (!this.ec) addEventListener('keydown', this.ec = e => { if (!this.ouvert) return; e.stopImmediatePropagation(); const i = /^(?:Digit|Numpad)([123])$/.exec(e.code); if (i && !e.repeat) this.choisit(this.c0[i[1] - 1]); }, true); }
  temps() { const t = this.g.lob?.code ? _t`Choix au hasard dans ${Math.max(0, Math.ceil((this.fin - performance.now()) / 1000))} s. La partie est en pause.` : _t('La partie est en pause.'), q = $('choixt'); if (q.textContent !== t) q.textContent = t; }
  // un clic de tir encore en cours ne doit pas choisir à la place du joueur
  choisit(k) { if (!this.ouvert || performance.now() - this.t0 < 700) return; this.ferme(true); if (this.g.isHost) this.prend(this.g.my, k); else this.g.net.to(0, { t: 'am', k }); }
  ferme(clic) { if (!this.ouvert) return; this.ouvert = false; this.g.ui.screen(null); this.g.ui.lock(clic); }
  // ce qu'on a déjà gagné
  liste() {
    const f = this.g.my, b = f.bo, L = []; const un = (k, t) => { const d = el('span'); d.append(svg(k), t); L.push(d); };
    for (const k in COURT) if (b[k]) un(k, `${COURT[k]} ${k === 'l' ? '' : '+'}${(k === 'l' ? 2 : 10) * b[k]} %`); if (b.r) un('r', _t`Recharge -${Math.round(100 * (1 - Fighter.recharge(b.r)))} %`); if (b.b) un('b', _t`Réserve +${50 * b.b} %`); if (b.s) un('s', _t`${2 + b.s} armes`); for (const v of f.vies) un('e', _t`1 vie, jusqu'à la vague ${v + 1}`); this.u.replaceChildren(...L); this.capacites();
  }
  // capacités à droite de la barre de vie : l'icône s'assombrit quand la capacité a servi, puis se redécouvre en tournant
  capacites() {
    const b = this.g.my.bo, N = { g: b.g || 0, w: b.w ? b.w + (b.x || 0) : 0, j: b.j || 0 }; this.cp = {};
    this.cs.replaceChildren(...['g', 'w', 'j'].filter(k => N[k]).map(k => { const c = el('span', 'cap'), t = el('em'); c.innerHTML = trace(k); c.append(el('u'), t); if (N[k] > 1) c.append(el('small', '', N[k])); c.title = carte(k)[0]; this.cp[k] = { c, t, r: null, x: '' }; return c; })); this.pret();
  }
  pret() {
    const f = this.g.my; if (!f || !this.cp) return;
    for (const k in this.cp) {
      const q = this.cp[k], n = k === 'g' ? f.gcd || 0 : k === 'w' ? f.dcd || 0 : 0, r = k === 'g' ? n / (f.gct || 1) : k === 'w' ? n / f.pause : f.alive && !f.dj && !f.grounded ? 1 : 0, x = n > 0 ? String(Math.ceil(n)) : '', v = clamp(r, 0, 1);
      if (q.x !== x) q.t.textContent = q.x = x; if (q.r === v) continue; q.c.style.setProperty('--k', v.toFixed(3)); q.c.classList.toggle('non', v > 0);
      if (q.r > 0 && !v) { q.c.classList.remove('pret'); void q.c.offsetWidth; q.c.classList.add('pret'); if (k !== 'j') sfx.play('tinte', k === 'g' ? -9 : -16); } q.r = v;
    }
  }
  // une nouvelle manche commence : l'attente des anges gardiens baisse d'une manche
  manche() { for (const f of this.g.fighters.values()) if (f.gcd > 0) f.gcd--; }
  remove() { this.res.remove(); if (this.ouvert) { this.ouvert = false; this.g.ui.screen(null); } if (this.ec) removeEventListener('keydown', this.ec, true); this.qui.clear(); this.at.remove(); this.cs.remove(); this.o.removeFromParent(); for (const q of [this.sol, this.col]) { q.geometry.dispose(); q.material.dispose(); } this.hal.material.dispose(); this.u.remove(); }
}

// Ressorts sous les pieds de ceux qui ont le super saut : tassés au sol, détendus en l'air. Traînée et souffle du dash.
const TRAIT = { c: [5, 3.2, 1, .8], s0: .16, s1: .02, life: .4, v0: .2, v1: 1, g: 0, sp: 2 }, O = new THREE.Object3D(), V = v3();
class Ressorts {
  constructor(g) {
    this.g = g; const P = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 8; P.push(v3(Math.cos(a) * .075, -i / 72, Math.sin(a) * .075)); }
    const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 110, .013, 6); this.m = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .28 }); this.o = new THREE.InstancedMesh(t, this.m, 16); this.d = new THREE.InstancedMesh(new THREE.CylinderGeometry(.095, .095, .022, 20), this.m, 16);
    for (const q of [this.o, this.d]) { q.castShadow = true; q.frustumCulled = false; q.count = 0; q.layers.enable(MOBILE); g.scene.add(q); } this.e = new Map();
  }
  tick(dt) {
    const g = this.g; let n = 0;
    for (const f of g.fighters.values()) {
      if (!f.alive || !f.bo.j && !f.bo.w) { this.e.delete(f.id); continue; } let q = this.e.get(f.id); if (!q) this.e.set(f.id, q = { l: .03, v: 0, vy: 0, da: false }); const moi = f === g.my, son = (s, a, b) => moi ? sfx.play(s, a, .04) : sfx.at(s, f.vis, b, 5);
      if (f.dash > 0) { if (!q.da) { son('elan', -8, -2); g.fx.ring(f.vis, 1.6); } V.set(f.vis.x, f.vis.y + .8, f.vis.z); if (!moi) g.fx.b.emit(3, V, UP, TRAIT); if (f.grounded) g.fx.skid(f.vis); } q.da = f.dash > 0; if (!f.bo.j) continue;
      if (f.v.y > 8 && q.vy <= 8) { q.v = 13; q.vu = 1; son('ressort', -8, -2); g.fx.ring(f.vis, 2.2); for (let i = 0; i < 4; i++) g.fx.skid(f.vis); } q.vy = f.v.y; q.vu = Math.max((q.vu || 0) - dt, 0);
      // longueur du ressort : lui-même un ressort amorti
      const but = f.grounded ? .03 : .3, h = Math.min(dt, .03); q.v += ((but - q.l) * 260 - q.v * 11) * h; q.l = clamp(q.l + q.v * h, .025, .8); if (f.grounded) q.l = Math.min(q.l, .05);
      const M = f.model; if (!M?.p) continue; if (moi && !q.vu) continue;
      for (const c of ['FootL', 'FootR']) { const p = M.p[c]; if (!p || n >= 16) continue; p.updateWorldMatrix(true, false); V.set(0, -.07, -.03).applyMatrix4(p.matrixWorld); O.position.copy(V); O.rotation.set(0, f.yaw, 0); O.scale.set(1, q.l, 1); O.updateMatrix(); this.o.setMatrixAt(n, O.matrix); O.position.y -= q.l; O.scale.set(1, 1, 1); O.updateMatrix(); this.d.setMatrixAt(n++, O.matrix); }
    }
    for (const q of [this.o, this.d]) { q.count = n; q.visible = n > 0; if (n) q.instanceMatrix.needsUpdate = true; }
  }
  remove() { for (const q of [this.o, this.d]) { q.removeFromParent(); q.geometry.dispose(); q.dispose(); } this.m.dispose(); }
}

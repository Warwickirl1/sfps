// Mode infini : la créature dorée, une toutes les cinq vagues. Quand elle tombe, chaque joueur garde une amélioration parmi trois tirées au sort. L'hôte décide, les autres affichent.
import * as THREE from 'three';
import { WEAPONS, v3, rnd, pick, clamp, damp, lerp, UP, tlog } from './core.js'; import { RAYON } from './boutique.js'; import { tex } from './world.js'; import { sfx } from './sfx.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export const TOUTES = 5, DUREE = 5;   // une créature toutes les cinq vagues ; la vie supplémentaire dure cinq vagues
const ATTENTE = 8, DELAI = 15, SOUFFLE = 2, ARMES = Object.keys(RAYON).length;   // secondes avant son arrivée, pour choisir en ligne, puis à l'abri après le choix
const n1 = x => (Math.round(x * 10) / 10).toString().replace('.', ','), arme = f => f.W.melee ? f.kit.g.find(i => !WEAPONS[i].melee) ?? 4 : f.w;
// lettre : [titre, phrase pour le joueur f, dessin]
export const AM = {
  v: ['+5 % de vitesse', f => `En tout : +${5 * ((f.bo.v || 0) + 1)} % de ta vitesse de base`, '<path d="M8 12l12 12L8 36M22 12l12 12-12 12"/><path d="M38 12v24" opacity=".45"/>'],
  d: ['+5 % de dégâts', f => `En tout : +${5 * ((f.bo.d || 0) + 1)} % des dégâts de base`, '<path d="M17 40V20c0-7 3-12 7-15 4 3 7 8 7 15v20zM17 32h14M17 21h14"/>'],
  h: ['+5 % de vie', f => `${f.pv()} points de vie, puis ${f.pv(1)}`, '<path d="M24 40C10 30 6 23 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-4 13-18 23z"/>'],
  c: ['+5 % de munitions par chargeur', f => { const i = arme(f); return `${WEAPONS[i].n} : ${f.mag(i)} balle${f.mag(i) > 1 ? 's' : ''}, puis ${f.mag(i, 1)}`; }, '<path d="M15 6h16l3 34H18zM17 14h14M17 22h15M18 30h15"/>'],
  s: ['+1 emplacement d\'arme', f => `Tu portes ${2 + (f.bo.s || 0)} armes, puis ${3 + (f.bo.s || 0)}. À remplir à la boutique.`, '<path d="M6 12h36v24H6zM24 18v12M18 24h12"/>'],
  r: ['Rechargement 50 % plus rapide', f => { const t = WEAPONS[arme(f)].rl; return `${WEAPONS[arme(f)].n} : ${n1(t / f.rv)} s, puis ${n1(t / (f.rv + .5))} s`; }, '<path d="M39 24a15 15 0 1 1-5-11M35 4v10H25"/>'],
  e: ['+1 vie', (f, m) => `Elle te relève sur place, jusqu'à la vague ${m.wv + DUREE + 1}`, '<path d="M18 6h12v12h12v12H30v12H18V30H6V18h12z"/>']
};
const COURT = { v: 'Vitesse', d: 'Dégâts', h: 'Vie', c: 'Chargeur' }, svg = k => { const d = el('i'); d.innerHTML = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${AM[k][2]}</svg>`; return d; };
const ECLAT = { c: [7, 4.1, .8, 1], s0: .13, s1: .02, life: 1.1, v0: .4, v1: 1.6, g: .8, sp: 2 }, GERBE = { c: [8, 4.6, .9, 1], s0: .30, s1: .04, life: 1.3, v0: 4, v1: 12, g: -7, sp: 1.6 };

export class Dorees {
  constructor(m) {
    this.m = m; this.g = m.g; this.att = new Map(); this.t = 0; this.ouvert = false; this.k = 0; $('mi').append(this.u = el('div', 'bon')); sfx.charge(['doree', 'tinte_0', 'tinte_1']);
    // lumière : halo, colonne visible de loin et tache d'or sur le sol, sans lampe de plus (une vraie lampe ralentirait tout le décor)
    const G = this.o = new THREE.Group(), A = o => ({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, ...o }), glow = tex('glow.png', true);
    this.hal = new THREE.Sprite(new THREE.SpriteMaterial(A({ map: glow, color: new THREE.Color(1.5, .82, .16) })));
    this.sol = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(A({ map: glow, color: new THREE.Color(1.5, .78, .14), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })));
    this.col = new THREE.Mesh(new THREE.CylinderGeometry(.55, .34, 1, 32, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float h;varying vec3 n,p;void main(){h=uv.y;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float o;varying float h;varying vec3 n,p;void main(){float f=abs(dot(normalize(n),normalize(p))),a=pow(1.-h,1.5)*f*f*o;gl_FragColor=vec4(vec3(1.5,.86,.20)*a,a);}' }));
    for (const q of [this.sol, this.col, this.hal]) { q.renderOrder = 4; G.add(q); } G.visible = false; m.g.scene.add(G);
  }
  // ---------- hôte ----------
  // elle arrive un peu après le chef, à chaque cinquième vague
  vague(i) { this.t = (i + 1) % TOUTES ? 0 : ATTENTE; for (const f of this.m.players(true)) { const v = f.vies.filter(x => x >= i); if (v.length !== f.vies.length) this.etat(f, f.bo, v, ''); } }
  bete() { for (const b of this.m.bugs.values()) if (b.T.dor) return b; return null; }
  get reste() { return this.t > 0 || !!this.bete(); }
  hostTick(dt, T) {
    if (this.t > 0 && this.m.state === 'fight' && (this.t -= dt) <= 0) { this.t = 0; this.m.add('doree', this.m.cachette(T, 14)); }
    for (const [id, q] of [...this.att]) { const f = this.g.fighters.get(id); if (!f) this.att.delete(id); else if (this.g.lob?.code && (q.t -= dt) <= 0) this.prend(f, pick(q.c)); }
  }
  // en train de choisir : intouchable, même s'il vient d'être relevé
  abri(f) { return !!this.g.lob?.code && this.att.has(f.id); }
  // trois améliorations différentes au hasard
  tire(f) { const L = Object.keys(AM).filter(k => k !== 's' || 2 + (f.bo.s || 0) < ARMES), c = []; while (c.length < 3) c.push(L.splice(Math.floor(rnd(L.length)), 1)[0]); return c; }
  // chacun a son propre tirage, même celui qui est à terre
  offre() {
    if (this.m.state === 'end') return; const l = [];
    for (const f of this.m.players(true)) { const c = this.tire(f), a = this.att.get(f.id); if (a) this.prend(f, pick(a.c)); this.att.set(f.id, { c, t: DELAI }); if (f.kind === 'bot' || this.g.bots.has(f.id)) this.prend(f, pick(c)); else l.push([f.id, c]); }
    if (l.length) this.m.send({ t: 'mq', l, s: DELAI });
  }
  etat(f, b, v, a) { this.m.send({ t: 'ma', id: f.id, b, v, a }); }
  prend(f, k) {
    const q = f && this.att.get(f.id); if (!q?.c.includes(k)) return; this.att.delete(f.id); tlog('AMELIORATION', f.name, k);
    if (k !== 'e') { this.etat(f, { ...f.bo, [k]: (f.bo[k] || 0) + 1 }, f.vies, k); return; }
    this.etat(f, f.bo, [...f.vies, this.m.wv + DUREE], k); if (!f.alive) this.sauve(f, this.m.graves.get(f.id)?.p);
  }
  // une vie en réserve : le joueur est relevé sur place, à l'abri un instant
  sauve(f, p) { if (!f.vies.length || !p || this.m.state !== 'fight') return false; const v = [...f.vies].sort((a, b) => a - b).slice(1); f.back = 0; this.m.send({ t: 'spawn', id: f.id, p: [p.x, p.y, p.z].map(x => Math.round(x * 100) / 100), y: f.yaw, hp: f.nextMax(), im: 3 }); this.etat(f, f.bo, v, 'x'); return true; }
  hello(S) { for (const f of this.m.players(true)) if (f.vies.length || Object.keys(f.bo).length) S({ t: 'ma', id: f.id, b: f.bo, v: f.vies, a: '' }); }
  // ---------- chez tout le monde ----------
  apply(m) {
    const g = this.g, my = g.my, now = performance.now();
    if (m.t === 'mq') { for (const [id, c] of m.l || []) { const f = g.fighters.get(id); if (!f || !Array.isArray(c)) continue; if (g.lob?.code) f.imu = now + (+m.s || DELAI) * 1000; if (f === my) this.ouvre(c.filter(k => Object.hasOwn(AM, k)), +m.s || DELAI); } return; }
    const f = g.fighters.get(m.id); if (!f || !m.b || !Array.isArray(m.v)) return; const p0 = f.pv(); f.bo = {}; for (const k in AM) if (Number.isInteger(m.b[k]) && m.b[k] > 0) f.bo[k] = Math.min(m.b[k], 999); f.vies = m.v.filter(Number.isInteger); if (f.alive) f.hp = Math.min(f.hp + Math.max(f.pv() - p0, 0), f.max);
    if (Object.hasOwn(AM, m.a) && f.kind !== 'bot') f.imu = now + SOUFFLE * 1000;
    if (f === my) { if (m.a === 'x') { g.ui.msg('Vie utilisée', 'Ta vie supplémentaire t\'a relevé', true); setTimeout(() => g.phase === 'play' && !this.ouvert && g.ui.msg(), 2400); sfx.play('win', -14); } else if (Object.hasOwn(AM, m.a)) { if (this.ouvert) this.ferme(); sfx.play('b_heal', -8); } this.liste(); g.armed(); }
  }
  // elle entre en scène, puis elle tombe
  arrive(b) { const H = this.g.ui; H.msg('Créature dorée', 'Abats-la pour choisir une amélioration', true); setTimeout(() => this.g.phase === 'play' && !this.ouvert && H.msg(), 3400); sfx.play('doree', -6); this.m.hud(); }
  tombe(b) { const g = this.g, p = b.c; g.fx.b.emit(90, p, v3(0, .8, 0), GERBE); g.fx.ring(p, 4.5, 3, true, .5); g.flash.color.set(0xffb030); g.flash.position.copy(p).addScaledVector(UP, .6); g.flash.intensity = 80; sfx.at('doree', p, 2, 14); this.m.hud(); }
  tick(dt) {
    const b = this.bete(), o = this.o; this.k = lerp(this.k, b ? 1 : 0, damp(b ? 2.5 : 6, dt)); o.visible = this.k > .02; if (this.ouvert) this.temps(); if (!o.visible) return;
    if (b) { this.p = b.p; this.c = b.c; this.n = b.n; this.b = b; if ((this.et = (this.et || 0) - dt) <= 0) { this.et = .05; this.g.fx.b.emit(1, b.c.add(v3(rnd(-.9, .9), rnd(-.2, .5), rnd(-.9, .9))), UP, ECLAT); } if ((this.ti = (this.ti || 0) - dt) <= 0) { this.ti = rnd(1.1, 1.9); sfx.at('tinte', b.p, -7, 6, .06); } }
    const s = this.s = (this.s || 0) + dt, r = this.k * (this.b.k ?? 1), v = 1 + .06 * Math.sin(s * 2.1); this.hal.position.copy(this.c); this.hal.scale.setScalar(4.6 * v * r + .01); this.hal.material.opacity = .55 * r; this.sol.position.copy(this.p).addScaledVector(UP, .05); this.sol.scale.setScalar(10 * v * r + .01); this.sol.material.opacity = Math.min(r, 1); this.col.position.copy(this.p); this.col.scale.set(1.5, 26, 1.5); this.col.material.uniforms.o.value = 1.1 * r * v;
  }
  // ---------- l'écran ----------
  ouvre(c, s) { if (c.length < 3 || this.ouvert) return; const g = this.g, n = performance.now(); this.ouvert = true; this.c0 = c; this.t0 = n; this.fin = n + s * 1000; g.keys.clear(); g.ui.msg(); $('choixg').replaceChildren(...c.map((k, i) => { const b = el('button'); b.append(svg(k), el('b', '', AM[k][0]), el('span', '', AM[k][1](g.my, this.m)), el('kbd', '', i + 1)); b.dataset.k = k; b.onclick = () => this.choisit(k); return b; })); this.temps(); g.ui.screen('choix'); document.exitPointerLock?.(); if (!this.ec) addEventListener('keydown', this.ec = e => { if (!this.ouvert) return; e.stopImmediatePropagation(); const i = /^(?:Digit|Numpad)([123])$/.exec(e.code); if (i && !e.repeat) this.choisit(this.c0[i[1] - 1]); }, true); }
  temps() { const t = this.g.lob?.code ? `Choix au hasard dans ${Math.max(0, Math.ceil((this.fin - performance.now()) / 1000))} s. Rien ne peut te blesser.` : 'La partie est en pause.', q = $('choixt'); if (q.textContent !== t) q.textContent = t; }
  // un clic de tir encore en cours ne doit pas choisir à la place du joueur
  choisit(k) { if (!this.ouvert || performance.now() - this.t0 < 700) return; this.ferme(true); if (this.g.isHost) this.prend(this.g.my, k); else this.g.net.to(0, { t: 'am', k }); }
  ferme(clic) { if (!this.ouvert) return; this.ouvert = false; if (!this.g.lob?.code && this.m.pt) this.m.pt += performance.now() - Math.max(this.t0, this.m.pt0 || 0); this.g.ui.screen(null); this.g.ui.lock(clic); }
  // ce qu'on a déjà gagné
  liste() {
    const f = this.g.my, b = f.bo, L = []; const un = (k, t) => { const d = el('span'); d.append(svg(k), t); L.push(d); };
    for (const k in COURT) if (b[k]) un(k, `${COURT[k]} +${5 * b[k]} %`); if (b.r) un('r', `Recharge +${50 * b.r} %`); if (b.s) un('s', `${2 + b.s} armes`); for (const v of f.vies) un('e', `1 vie, jusqu'à la vague ${v + 1}`); this.u.replaceChildren(...L);
  }
  remove() { if (this.ouvert) { this.ouvert = false; this.g.ui.screen(null); } if (this.ec) removeEventListener('keydown', this.ec, true); this.o.removeFromParent(); for (const q of [this.sol, this.col]) { q.geometry.dispose(); q.material.dispose(); } this.hal.material.dispose(); this.u.remove(); }
}

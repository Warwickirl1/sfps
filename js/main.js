// Partie, règles de l'hôte, écran et commandes.
import * as THREE from 'three';
import { R, WEAPONS, LADDER, GG_K, GG_END, ggGun, Q, TEST, COLORS, ARENAS, damage, clamp, lerp, damp, v3, rnd, pick, rad, fwd, wrap, store, tlog } from './core.js';
import { World } from './world.js'; import { ombres } from './ombres.js'; import { held, action, touche, initTouches, cancelTouches } from './touches.js'; import { loadActors, ViewModel } from './actors.js'; import { Fighter, Bot } from './fighter.js'; import { Fx } from './fx.js'; import { sfx } from './sfx.js'; import { Net, cleanCode } from './net.js'; import { okKit, myKit, botKit } from './skins.js'; import { Mission, MISSIONS, LEVELS, loadBugs } from './mission.js'; import { initKits, showKits, drawPreview } from './kits.js'; import { Intro, INTRO, RD } from './modes.js'; import { CLASSES, FIGS, okClass } from './classes.js'; import { portraits } from './persos.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const LOOK = { bureau: { bg: 2.6, ex: .95, env: .9, lm: 1.9 }, assiette: { ex: .95, env: .8, lm: 1.35 }, pot: { ex: .85, env: .8, lm: 1.1 }, cuisine: { bg: .8, ex: .98, env: .55, lm: .52 }, jouets: { bg: .8, ex: .98, env: .55, lm: .52 } };
const set = { sens: store.get('sens', 1), fov: store.get('fov', 65), vol: store.get('vol', .6), qual: store.get('qual', 1) };
if (Q.has('q')) set.qual = +Q.get('q');
const okName = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 14) || 'Joueur';
const vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? v3(...a) : null, arr = v => [v.x, v.y, v.z].map(x => Math.round(x * 1000) / 1000);

const ends = e => { if (!Array.isArray(e) || !e.length || e.length > 12) return null; const o = e.map(x => Array.isArray(x) ? [vec(x[0]), vec(x[1]), String(x[2])] : [null]); return o.every(x => x[0] && x[1]) ? o : null; };

const MI = new Set('bn bs bh bk mf bp bx br mw mp ml mi me'.split(' ')), RDM = new Set('rr rg rp rx rb rw'.split(' '));
export const MODES = { duel: ['Duel', 'Chacun pour soi, premier à 10 éliminations. Toucher rend de la vie.'], gg: ['Gun Game', 'Deux éliminations pour passer à l\'arme suivante. Le dernier coup se fait au cure-dent.'], rd: ['Recherche et destruction', 'Deux équipes, sans retour en jeu. Les uns posent un pétard, les autres l\'en empêchent.'], mi: ['Histoire', 'En équipe contre les insectes.'] }, BIG = ['cuisine', 'jouets'];
class Game {
  constructor() {
    this.fighters = new Map(); this.dead = []; this.bots = new Map(); this.net = new Net(); this.phase = 'home'; this.me = 0; this.acc = 0; this.frozen = false; this.lob = null; this.keys = new Set(); this.loading = null;
    const r = this.r = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); r.autoClear = false; r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(set.fov, 1, .06, 900); this.vcam = new THREE.PerspectiveCamera(58, 1, .01, 8);
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 5); s.castShadow = true; s.shadow.bias = -.0004; s.shadow.normalBias = .035; s.shadow.radius = 2.2; this.scene.add(s, s.target); this.refait = Q.has('vieux') || Q.has('simple') ? () => {} : ombres(r, this.scene, s); this.flash = new THREE.PointLight(0xffb060, 0, 9); this.scene.add(this.flash);
    this.pr = 1; this.ft = 16.7; this.quality(); addEventListener('resize', () => this.size()); this.size();
  }
  quality() { this.maxPr = Math.min(devicePixelRatio, [1, 1.25, 2][set.qual]) * (set.qual ? 1 : .85); this.pr = this.maxPr; this.shadowSize(); this.size(); }
  // carte d'ombre : même finesse dans les deux sens, plus de points pour la grande table
  shadowSize() { const s = this.sun.shadow, k = s.camera, w = k.right - k.left, h = k.top - k.bottom, m = (+Q.get('om') || [1280, 2048, 3584][set.qual]) * (w * h > 9000 ? 1.4 : 1), a = Math.sqrt(w / h), x = Math.round(m * a / 8) * 8, y = Math.round(m / a / 8) * 8; if (s.mapSize.x !== x || s.mapSize.y !== y) { s.mapSize.set(x, y); s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null; } }
  // cadre du soleil : ajusté au plateau pour la table, large marge pour les autres
  sunBox(n) {
    const s = this.sun, k = s.shadow.camera, G = BIG.includes(n), D = G ? 140 : 90; s.position.copy(this.sd).multiplyScalar(-D); s.target.position.set(0, 0, 0); let e = n === 'bureau' ? 44 : 36, b = [-e, e, -e, e]; k.near = 5; k.far = D + 100;
    if (G) { const X = n === 'jouets' ? 85 : 79, Y = n === 'jouets' ? 20 : 16, Z = n === 'jouets' ? 61 : 54, m = new THREE.Matrix4().lookAt(s.position, s.target.position, v3(0, 1, 0)).transpose(), p = v3(); b = [1e9, -1e9, 1e9, -1e9]; for (const x of [-X, X]) for (const y of [-3, Y]) for (const z of [-Z, Z]) { p.set(x, y, z).applyMatrix4(m); b = [Math.min(b[0], p.x), Math.max(b[1], p.x), Math.min(b[2], p.y), Math.max(b[3], p.y)]; } }
    [k.left, k.right, k.bottom, k.top] = b; k.updateProjectionMatrix(); s.shadow.bias = -.074 / (k.far - k.near); this.shadowSize(); this.refait();
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); for (const c of [this.cam, this.vcam]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
  async arena(n) {
    if (this.world?.name === n) return; if (this.loading?.n === n) return this.loading.p; const prev = this.loading?.p; const p = (async () => {
      await prev; if (this.world?.name === n) return; const w = await new World().load(n, this.r, k => bar(.15 + k * .8)); if (this.world) { this.scene.remove(this.world.group); this.world.dispose(); } for (const d of this.dead) d.remove(); this.dead = [];
      this.world = w; const c = w.cfg, L = LOOK[n]; this.scene.add(w.group); this.scene.environment = this.scene.background = w.hdr; this.scene.environmentIntensity = c.sky * L.env; this.scene.backgroundIntensity = c.sky * (L.bg || 1); this.scene.backgroundBlurriness = .11; this.r.toneMappingExposure = L.ex; for (const m of w.mats) if (m.lightMap) m.lightMapIntensity = Math.PI * c.lm * L.lm;
      const d = this.sd = v3(...c.sun_dir).normalize(), s = this.sun; s.color.setRGB(...c.sun_color); s.intensity = c.sun; this.sunBox(n); this.fx?.clear();
      const vm = this.view; if (vm) this.lightView(); this.orbit = 0;
    })(); this.loading = { n, p }; await p; if (this.loading?.p === p) this.loading = null;
  }
  lightView() { const c = this.world.cfg, s = this.view.scene; s.environment = this.world.hdr; s.environmentIntensity = c.sky * LOOK[this.world.name].env; this.view.sun.color.setRGB(...c.sun_color); }

  // ---------- lobby ----------
  get isHost() { return this.net.role !== 'client'; }
  openLobby(code) { this.phase = 'lobby'; this.me = 0; this.lob = { code, md: 'duel', ar: this.world?.name || 'bureau', bots: code ? 0 : 1, lvl: 1, mi: null, pl: [{ id: 0, n: okName(store.get('name', 'Joueur')), s: 0, k: myKit() }] }; this.net.on = { msg: (f, m) => this.hostMsg(f, m), gone: id => this.gone(id) }; showLobby(); }
  pushLobby() { this.net.all({ t: 'lobby', l: this.lob }); showLobby(); }
  slot() { const u = new Set(this.lob.pl.map(p => p.s)); for (let i = 0; i < R.MAX; i++) if (!u.has(i)) return i; return -1; }
  setBots() { const L = this.lob, hu = L.pl.filter(p => p.id < 100); L.bots = clamp(L.bots | 0, 0, R.MAX - hu.length); L.pl = hu; hu.forEach((p, i) => { if (hu.findIndex(q => q.s === p.s) !== i) p.s = this.slot(); }); const N = ['Recrue', 'Vétéran', 'Élite'][L.lvl]; for (let i = 0; i < L.bots; i++) L.pl.push({ id: 100 + i, n: L.bots > 1 ? `${N} ${i + 1}` : N, s: this.slot(), k: (this.bk ||= [])[i] ||= botKit() }); if (L.md === 'rd') { const n = [0, 0]; for (const p of hu) if (p.tm === 0 || p.tm === 1) n[p.tm]++; for (const p of L.pl) if (!hu.includes(p) || p.tm !== 0 && p.tm !== 1) { p.tm = n[0] <= n[1] ? 0 : 1; n[p.tm]++; } } }
  // en équipes, la couleur est celle de l'équipe
  cast() { return this.lob.pl.map(p => this.lob.md === 'rd' && !this.lob.mi ? { ...p, s: p.tm } : p); }
  only(f) { return this.gg ? ggGun(f.kills || 0) : undefined; }
  job(f) { return this.rd?.job(f) || this.mi?.job(f); }
  key(id) { return touche(id); }
  fov0() { return set.fov; }
  hostMsg(from, m) {
    const L = this.lob; if (!L) return;
    if (m.t === 'hello') { if (L.pl.some(p => p.id === from)) return; if (L.pl.length >= R.MAX && L.bots) { L.bots--; const b = L.pl.pop(); if (this.phase !== 'lobby') this.removeFighter(b.id, true); } if (L.pl.length >= R.MAX) { this.net.to(from, { t: 'full' }); setTimeout(() => this.net.drop(from), 500); return; } let nm = okName(m.n); for (let i = 2; L.pl.some(p => p.n === nm); i++) nm = okName(m.n).slice(0, 12) + ' ' + i; L.pl.push({ id: from, n: nm, s: this.slot(), k: okKit(m.k) }); L.pl.sort((a, b) => a.id - b.id); this.net.to(from, { t: 'welcome', id: from, l: L }); this.pushLobby(); if (this.phase !== 'lobby') { this.setTeam(from); const q = this.cast().find(p => p.id === from); this.addFighter(q); this.net.all({ t: 'add', p: q }, false, from); this.net.to(from, this.startMsg()); } return; }
    if (m.t === 'kit') { this.newKit(from, m.k); return; }
    const f = this.fighters.get(from); if (!f) return;
    if (m.t === 'ready') { this.ready.add(from); this.mi?.hello(from); this.rd?.hello(from); if (this.phase === 'play' && !this.rd && !(this.mi && this.mi.state === 'fight' && f.died)) this.spawn(f); for (const o of this.fighters.values()) if (o.alive && o !== f) this.net.to(from, { t: 'spawn', id: o.id, p: arr(o.p), y: o.yaw, hp: o.hp }); }
    else if (m.t === 's') { if (Array.isArray(m.s)) { f.push(m.s); this.net.all({ t: 's', id: from, s: m.s }, true, from); } }
    else if (m.t === 'fire') { if (f.alive) { const e = ends(m.e); if (e) { this.net.all({ t: 'fire', id: from, w: m.w, e: m.e }, false, from); this.showShot(f, e, m.w); } } }
    else if (m.t === 'hit') this.claim(f, m); else if (m.t === 'fell' && f.alive) this.kill(f, null, 'chute', v3(0, -1, 0));
  }
  // changement de set : montré au lobby tout de suite, pris en main à la prochaine apparition
  newKit(id, k) { const p = this.lob?.pl.find(p => p.id === id); if (!p) return; p.k = okKit(k); if (this.phase === 'lobby') this.pushLobby(); else this.send({ t: 'kit', id, k: p.k }); }
  equip() { if (!this.lob) return; if (this.isHost) this.newKit(this.me, myKit()); else this.net.to(0, { t: 'kit', k: myKit() }); }
  setTeam(id) { const L = this.lob, p = L.pl.find(p => p.id === id); if (L.md === 'rd' && p) { const n = [0, 1].map(t => L.pl.filter(q => q !== p && q.tm === t).length); p.tm = n[0] <= n[1] ? 0 : 1; } }
  startMsg() { return { t: 'start', md: this.lob.md, mi: this.lob.mi, lvl: this.lob.lvl, ar: this.lob.ar, pl: this.cast(), sc: [...this.fighters.values()].map(f => [f.id, f.kills]), ph: this.phase }; }
  gone(id) { if (!this.isHost) { leave('L\'hôte a quitté la partie.'); return; } const L = this.lob; if (!L) return; const p = L.pl.find(p => p.id === id); L.pl = L.pl.filter(p => p.id !== id); if (this.phase !== 'lobby') { this.removeFighter(id, true); if (p) feed(`${p.n} a quitté la partie`); } this.pushLobby(); }
  removeFighter(id, tell) { this.fighters.get(id)?.remove(); this.fighters.delete(id); this.bots.delete(id); if (tell) this.net.all({ t: 'del', id }); drawScore(); }
  addFighter(p) { if (this.fighters.has(p.id) || !Number.isInteger(p.s) || p.s < 0 || p.s >= R.MAX) return; const k = p.id === this.me ? 'local' : p.id >= 100 && this.isHost ? 'bot' : 'remote', f = new Fighter(this, p.id, p.s, okName(p.n), k); f.team = this.rd ? p.tm : -1; f.setKit(p.k); this.fighters.set(p.id, f); if (k === 'local') { this.my = f; f.view = this.view = new ViewModel(f); this.lightView(); } if (k === 'bot') this.bots.set(p.id, new Bot(f, this.lob.lvl)); if (TEST && k === 'local' && Q.has('auto')) this.bots.set(p.id, new Bot(f, +Q.get('auto'))); drawScore(); }
  async start(m) {
    this.stop(); this.phase = 'load'; bar(.1, ARENAS[m.ar]); await this.arena(m.ar); if (Object.hasOwn(MISSIONS, m.mi)) await loadBugs(); this.fx ||= new Fx(this.scene); this.fx.clear(); if (Object.hasOwn(MISSIONS, m.mi)) this.mi = new Mission(this, m.mi, clamp(m.lvl | 0, 0, 2)); this.gg = !this.mi && m.md === 'gg'; this.rd = !this.mi && m.md === 'rd' ? new RD(this) : null; if (!this.isHost) this.lob.pl = m.pl; for (const p of m.pl) this.addFighter(p); for (const [id, k] of m.sc || []) { const f = this.fighters.get(id); if (f && Number.isInteger(k)) f.kills = k; } bar(1);
    this.r.compile(this.scene, this.cam); screen(null); $('hud').hidden = false; msg(); $('feed').textContent = ''; drawScore(); drawArms(); this.frozen = true; this.phase = this.isHost ? 'wait' : m.ph === 'play' ? 'play' : 'wait'; if (this.phase === 'play') this.frozen = false; if (!TEST) lock();
    if (this.isHost) { this.ready = this.ready || new Set(); this.ready.add(0); this.t0 = performance.now(); } else { msg('En attente des autres joueurs'); this.net.to(0, { t: 'ready' }); }
  }
  launch() { this.setBots(); this.ready = new Set(); const mi = this.lob.mi, lvl = this.lob.lvl; if (mi) this.lob.ar = MISSIONS[mi].ar; const m = { t: 'start', md: this.lob.md, mi, lvl, ar: this.lob.ar, pl: this.cast(), sc: [], ph: 'wait' }; this.net.all(m); return this.start(m); }
  stop() { this.intro?.end(); this.rd?.remove(); this.rd = null; this.gg = false; this.mi?.remove(); this.mi = null; for (const f of this.fighters.values()) f.remove(); this.fighters.clear(); this.bots.clear(); for (const d of this.dead) d.remove(); this.dead = []; this.my = this.view = null; this.kc = null; }
  toLobby() { this.stop(); this.phase = 'lobby'; $('hud').hidden = true; document.exitPointerLock?.(); this.setBots(); this.pushLobby(); }

  // ---------- règles, chez l'hôte ----------
  hostTick() {
    const now = performance.now();
    if (this.phase === 'wait') { const hu = [...this.fighters.keys()].filter(i => i < 100); if (hu.every(i => this.ready.has(i)) || now - this.t0 > 25000) { this.phase = 'count'; const n = R.COUNTDOWN + INTRO; this.t1 = now + n * 1000; const o = [...this.fighters.values()], N = o.length > 4 ? 8 : 4, q = Math.floor(rnd(N)); o.forEach((f, i) => this.spawn(f, (q + (o.length === 2 ? i * SPAWN2 : i)) % N)); this.send({ t: 'count', s: n }); } }
    else if (this.phase === 'count' && now > this.t1) { this.phase = 'play'; this.send({ t: 'go' }); this.mi?.begin(); this.rd?.begin(); }
    else if (this.phase === 'play') { if (!this.rd) for (const f of this.fighters.values()) if (!f.alive && f.back && now > f.back) this.spawn(f); }
    else if (this.phase === 'end' && now > this.t1) this.toLobby();
  }
  send(m, fast) { this.net.all(m, fast); this.apply(m); }
  // en mission, les cibles sont les insectes ; un insecte peut aussi être l'auteur d'un coup
  foes() { return this.mi ? this.mi.bugs.values() : this.fighters.values(); }
  who(id) { return this.fighters.get(id) || this.mi?.bugs.get(id); }
  spawn(f, k) { if (this.mi) { const [p, y] = this.mi.place(); f.back = 0; this.send({ t: 'spawn', id: f.id, p: arr(p), y, hp: f.nextMax() }); return; } const S = this.world.spawns; let i = k; if (i === undefined) { let b = -1e9; S.forEach(([p], j) => { let d = 40 + rnd(6); for (const o of this.fighters.values()) if (o !== f && o.alive) { d = Math.min(d, o.p.distanceTo(p)); if (this.world.see(v3(p.x, p.y + 1.6, p.z), o.eyePos())) d -= 14; } if (d > b) { b = d; i = j; } }); } f.back = 0; this.send({ t: 'spawn', id: f.id, p: arr(S[i][0]), y: S[i][1], hp: f.nextMax() }); }
  // m.h : [victime, {partie: nombre de balles}, direction] ; l'hôte vérifie puis calcule les dégâts
  claim(f, m) {
    if (this.mi) { this.mi.claim(f, m); return; }
    const o = vec(m.o), W = WEAPONS[m.w]; if (!o || !W || !(this.gg ? LADDER : f.kit.g).includes(m.w) || !Array.isArray(m.h) || this.phase !== 'play') return; if (!f.alive && performance.now() - (f.died || 0) > 150) return;
    if (f.kind === 'remote') { const now = performance.now(), gap = 60000 / W.rpm; f.tok = Math.min((f.tok ?? 1500) + now - (f.tt ?? now), 1500); f.tt = now; if (f.tok < gap * .8 || o.distanceTo(f.eyePos()) > 4) return; f.tok -= gap; }
    let left = W.pel || 1;
    for (const h of m.h.slice(0, 3)) {
      if (!Array.isArray(h)) continue; const v = this.fighters.get(h[0]), d = vec(h[2]); if (!v || !v.alive || v === f || f.team >= 0 && v.team === f.team || !d || v.protect > 0 || !h[1]) continue; d.normalize();
      if (f.kind === 'remote') { const l = v3(v.p.x, v.p.y + .9, v.p.z).sub(o); if (W.melee && l.length() > W.melee + 1.6 || l.dot(d) < 0 || l.clone().cross(d).length() > 2.6 || this.world.ray(o, d, l.length() - 1.3)) { tlog('refus'); continue; } }
      const ds = o.distanceTo(v.p); let a = 0, k = 'torso'; for (const q in W.dmg) { const n = clamp(Math.floor(+h[1][q]) || 0, 0, left); left -= n; if (n) { a += n * damage(m.w, q, ds); if (q === 'head' && (!W.pel || n > 3)) k = 'head'; else if (k !== 'head') k = q; } } if (this.gg && W.melee) a *= 2.5; a = Math.round(a); if (!a) continue;
      const hp = v.hp - a; this.steal(f, Math.min(a, v.hp) * R.STEAL + (hp <= 0 ? R.STEAL_K : 0)); this.send({ t: 'hp', id: v.id, hp: Math.max(hp, 0), by: f.id, k, a }); if (hp <= 0) this.kill(v, f, k, d, m.w); if (this.phase !== 'play') return;
    }
  }
  // vol de vie en duel et en Gun Game
  steal(f, n) { if (this.rd || !f.alive || f.hp >= f.max) return; const a = Math.min(Math.round(n), f.max - f.hp); if (a > 0) this.send({ t: 'mh', id: f.id, hp: f.hp + a, a }); }
  kill(v, by, part, d, w) { if (this.mi) { this.mi.down(v, by, part, d); return; } v.back = this.rd ? 0 : performance.now() + R.RESPAWN * 1000; if (by) by.kills++; else v.kills = Math.max(v.kills - 1, 0); this.send({ t: 'kill', id: v.id, by: by ? by.id : -1, k: part, w, d: arr(d), sc: [...this.fighters.values()].map(f => [f.id, f.kills]) }); this.rd?.down(); if (!this.rd && by && by.kills >= (this.gg ? GG_END : R.SCORE)) { this.phase = 'end'; this.t1 = performance.now() + R.END * 1000; this.send({ t: 'end', w: by.id }); } }

  // ---------- événements, chez tout le monde ----------
  clientMsg(m) {
    if (m.t === 'welcome') { this.me = m.id; this.lob = m.l; this.phase = 'lobby'; showLobby(); this.arena(m.l.ar).then(() => bar(1)); }
    else if (m.t === 'lobby') { this.lob = m.l; if (!(m.l.ar in ARENAS)) return; if (this.phase === 'end') { this.stop(); $('hud').hidden = true; document.exitPointerLock?.(); this.phase = 'lobby'; } if (this.phase === 'lobby') { showLobby(); this.arena(m.l.ar).then(() => bar(1)); } }
    else if (m.t === 'full') leave('Cette partie est déjà complète (8 joueurs).'); else if (m.t === 'start') { if (m.ar in ARENAS && Array.isArray(m.pl)) this.start(m); } else if (m.t === 'add') { if (this.phase !== 'lobby') this.addFighter(m.p); } else if (m.t === 'del') this.removeFighter(m.id); else this.apply(m);
  }
  apply(m) {
    if (MI.has(m.t)) { this.mi?.apply(m); return; } if (RDM.has(m.t)) { this.rd?.apply(m); return; }
    const f = this.fighters.get(m.id);
    if (m.t === 's') { if (f && f !== this.my) f.push(m.s); return; }
    if (m.t === 'kit') { f?.setKit(m.k); return; }
    if (m.t === 'mh') { if (!f) return; f.hp = m.hp; if (f === this.my) { healed(m.a); sfx.play('b_heal', -15, .05); } else this.fx.b.emit(10, f.vis.clone().add(v3(0, .9, 0)), v3(0, .6, 0), HEAL); return; }
    if (m.t === 'fire') { const e = ends(m.e); if (f && e) this.showShot(f, e, m.w); return; }
    if (m.t === 'spawn') { const p = vec(m.p); if (!f || !p) return; f.place(p, +m.y || 0); f.hp = m.hp; this.mi?.up(f); if (this.mi) f.protect = 2.5; if (f === this.my) { this.kc = null; if (this.phase !== 'count') msg(); } drawScore(); }
    else if (m.t === 'count') { this.phase = 'count'; this.frozen = true; this.cd = performance.now() + m.s * 1000; if (m.s > R.COUNTDOWN + 1 && this.my?.alive && !FREE) { this.intro = new Intro(this); msg(); } }
    else if (m.t === 'go') { this.intro?.end(); this.phase = 'play'; this.frozen = false; if (this.rd) return; msg(this.mi ? this.mi.M.n : this.gg ? 'Gun Game !' : 'Duel !', this.mi ? this.mi.M.d : '', true); sfx.play('go', -12); setTimeout(() => this.phase === 'play' && msg(), this.mi ? 2400 : 800); }
    else if (m.t === 'hp') { if (!f) return; const by = this.who(m.by); f.hp = m.hp; if (f.model) f.model.fl = 1; const hp = v3(f.vis.x, f.vis.y + f.eye * (m.k === 'head' ? 1 : m.k === 'leg' ? .3 : .73), f.vis.z); this.fx.blood(hp); if (f !== this.my) this.fx.hit(hp, f.slot, m.k === 'head'); sfx.at(m.k === 'head' ? 'headshot' : 'flesh', f.vis, -6, 5); if (f === this.my && by) { hurt(by, f); this.shake(.5); } if (by === this.my && by) { hitmark(m.hp <= 0, m.k === 'head'); number(hp, m.a, m.k === 'head', m.hp <= 0); this.shake(m.k === 'head' ? .35 : .12); sfx.play(m.hp <= 0 ? 'kill' : m.k === 'head' ? 'headshot' : 'hitmarker', m.hp <= 0 ? -7 : -11, .04); } }
    else if (m.t === 'kill') {
      if (!f) return; const by = this.who(m.by); f.deaths++; f.died = performance.now(); for (const [i, k] of m.sc) { const o = this.fighters.get(i); if (o) o.kills = k; } if (this.gg) for (const o of this.fighters.values()) if (o.alive && o.kind !== 'remote' && ggGun(o.kills) !== o.w) { o.arm(ggGun(o.kills)); if (o === this.my) { sfx.play('rack', -10); drawArms(); } } this.fx.boom(f.vis, f.slot, m.k === 'head'); this.flash.color.set(COLORS[f.slot]); this.flash.position.copy(f.vis).add(v3(0, 1.2, 0)); this.flash.intensity = 60; if (by === this.my && by) medal(f, m.k === 'head'); if (f === this.my) streak = 0; if (f.alive) f.die(vec(m.d) || v3(0, -1, 0), m.k);
      const T = { head: 'tête', chute: 'chute' }[m.k], X = m.k === 'souffle'; feed(by ? by.name : f.name, by ? (WEAPONS[m.w]?.n || '') + (m.k === 'head' ? ', tête' : '') : X ? 'a sauté avec le pétard' : 'est tombé dans le vide', by ? f.name : '', by?.slot ?? f.slot, f.slot); if (f === this.my) { this.kc = { by, t: 0, p: f.eyePos(), q: this.cam.quaternion.clone() }; msg(by ? `Éliminé par ${by.name}` : X ? 'Emporté par l\'explosion' : 'Tu es tombé dans le vide', this.mi ? this.mi.players().length ? 'Un ami peut te réanimer en restant 3 secondes à côté de toi. Sinon, tu reviens à la prochaine vague.' : '' : this.rd ? 'Tu reviens à la prochaine manche' : T && by ? 'Tir à la tête' : ''); } drawScore();
    } else if (m.t === 'end' && m.tm !== undefined) { this.phase = 'end'; this.frozen = true; const w = this.my?.team === m.tm; msg(w ? 'Victoire' : 'Défaite', `Les ${m.tm ? 'Rouges' : 'Bleus'} l'emportent ${this.rd.sc[m.tm]} à ${this.rd.sc[1 - m.tm]}. Retour au lobby dans un instant.`, true); sfx.play(w ? 'win' : 'lose', -10); tlog('FIN', 'équipe ' + m.tm, this.rd.sc); }
    else if (m.t === 'end') { this.phase = 'end'; const w = this.fighters.get(m.w); this.frozen = true; msg(w === this.my ? 'Victoire' : 'Défaite', w ? `${w.name} remporte la partie. Retour au lobby dans un instant.` : '', true); sfx.play(w === this.my ? 'win' : 'lose', -10); tlog('FIN', w?.name, [...this.fighters.values()].map(f => f.name + ' ' + f.kills)); }
  }
  sendState(id, s) { const m = { t: 's', id, s }; if (this.isHost) this.net.all(m, true); else this.net.to(0, m, true); }
  fell(f) { if (!f.alive || f.fellT > performance.now() - 1000) return; f.fellT = performance.now(); if (this.isHost) { if (this.phase === 'play') this.kill(f, null, 'chute', v3(0, -1, 0)); else if (!this.rd) this.spawn(f); } else this.net.to(0, { t: 'fell' }); }
  shot(f, o, ds) {
    const e = [], hs = new Map(), RG = f.W.melee || 260; for (const d of ds) {
      const w = this.world.ray(o, d, RG), far = w ? w.d : RG; let best = null; for (const v of this.foes()) if (v !== f && v.alive && v.model) { const h = v.model.hit(o, d, best ? best.d : far); if (h) best = { ...h, v }; }
      e.push([o.clone().addScaledVector(d, best ? best.d : far), best ? d.clone().negate() : w ? w.n : v3(0, 1, 0), best ? 'flesh' : w ? w.surf : 'none']); if (best && f === this.my) { this.hitP = e[e.length - 1][0]; this.hitT = performance.now(); } if (best) { const h = hs.get(best.v.id) || [best.v.id, {}, [d.x, d.y, d.z]]; h[1][best.part] = (h[1][best.part] || 0) + 1; hs.set(best.v.id, h); }
    }
    this.showShot(f, e, f.w); const m = { t: 'fire', id: f.id, w: f.w, e: e.map(([p, n, s]) => [arr(p), arr(n), s]) }; if (this.isHost) this.net.all(m); else this.net.to(0, m);
    if (hs.size) { const h = { t: 'hit', w: f.w, o: arr(o), h: [...hs.values()] }; if (this.isHost) this.claim(f, h); else this.net.to(0, h); }
  }
  showShot(f, e, w) {
    if (!WEAPONS[w]) return; if (w !== f.w && f.kind === 'remote') f.arm(w); const W = WEAPONS[w], L = f === this.my, m = v3(), q = new THREE.Quaternion(), ej = v3(), p = e[0][0]; if (f.kind === 'remote') f.cd = Math.max(f.cd, .1); f.model?.shot();
    if (L && this.view) { this.view.fired(); const k = Math.tan(rad(this.cam.fov / 2)) / Math.tan(rad(this.vcam.fov / 2)), g = this.view.rig; g.updateMatrix(); for (const [s, t] of [[g.muzzle, m], [g.eject, ej]]) { t.copy(s).applyMatrix4(g.matrix); t.x *= k; t.y *= k; t.applyMatrix4(this.cam.matrixWorld); } this.cam.getWorldQuaternion(q); this.shake(W.sh * lerp(1, .55, f.ads)); } else if (f.model) { f.model.rig.updateWorldMatrix(true, false); m.copy(f.model.rig.muzzle).applyMatrix4(f.model.rig.matrixWorld); ej.copy(f.model.rig.eject).applyMatrix4(f.model.rig.matrixWorld); f.model.rig.getWorldQuaternion(q); } else return;
    if (W.melee) { for (const [a, n, s] of e) this.fx.impact(a, n, s); if (L) sfx.play('swap', -9, .12); else sfx.at('swap', f.vis, -4, 5, .1); return; }
    const d = p.clone().sub(m).normalize(); for (const [a, n, s] of e) { this.fx.tracer(m, a, L); this.fx.impact(a, n, s); } if (W.scope) this.fx.beam(m, p, f.slot); this.fx.puff(m, d); this.fx.casing(ej, q, f.v, L); this.flash.color.set(0xffb060); this.flash.position.copy(m).addScaledVector(d, .3); this.flash.intensity = W.sh > 1 ? 38 : 16;
    if (L) { sfx.play(W.snd, W.sh > 1 ? -9 : -13, .03); if (W.cyc) setTimeout(() => sfx.play('rack', -13, .04), W.cyc[0] * 1000); } else { const me = this.my, ds = me ? me.vis.distanceTo(f.vis) : 20; sfx.at(ds > 26 && w === 0 ? 'shot_far' : W.snd, m, W.sh > 1 ? -3 : -7, 7, .03); if (me?.alive) { const y = me.eyePos(), t = clamp(y.clone().sub(m).dot(d), 0, m.distanceTo(p)), c = m.clone().addScaledVector(d, t); if (t > 3 && c.distanceTo(y) < 1.6) sfx.at('whiz', c, -8, 2, .1); } }
  }
  shake(k) { this.shk = Math.min((this.shk || 0) + k * .4, 1.3); }
  armed() { drawArms(); }

  // ---------- boucle ----------
  input() { const f = this.my, k = this.keys; if (!f || this.bots.has(f.id)) return; const on = document.pointerLockElement === $('c') || TEST; const h = i => held(k, i); f.ix = on ? h('dr') - h('ga') : 0; f.iz = on ? h('re') - h('av') : 0; f.icrouch = on && h('acc'); f.isprint = on && h('course'); f.ihold = on && h('saut'); f.iuse = on && !!this.rd && h('use'); f.ifire = on && h('tir'); f.iads = on && h('vise'); if (!on) f.jump = false; }
  frame(now) {
    requestAnimationFrame(t => this.frame(t)); const dt = Math.min((now - (this.last ?? now)) / 1000, .1); this.last = now; if (!this.world) return; if (dt) this.adapt(dt * 1000); const play = this.my && !['home', 'lobby', 'load'].includes(this.phase);
    const halt = cur && this.lob && !this.lob.code; // seul contre des bots, la pause arrête vraiment le jeu
    if (play && !halt) { this.input(); this.acc += dt; const h = 1 / 120; let n = 0; while (this.acc >= h && n++ < 14) { this.acc -= h; for (const b of this.bots.values()) b.tick(h); for (const f of this.fighters.values()) f.tick(h); if (!this.my) return; } if (n >= 14) this.acc = 0; for (const f of this.fighters.values()) f.frame(dt, this.acc / h); this.dead = this.dead.filter(d => d.rag(dt) || d.remove()); this.mi?.tick(dt); this.rd?.tick(dt); this.intro?.tick(dt); this.fx.tick(dt, this.world, this.r.domElement.height / 2 / Math.tan(rad(this.cam.fov / 2)), this.cam); }
    this.flash.intensity = Math.max(this.flash.intensity - dt * 260, 0); this.shk = Math.max((this.shk || 0) - dt * 3.6, 0) * Math.exp(-3 * dt); if (this.intro) this.intro.cam(this.cam, dt); else this.camera(dt, play); const r = this.r; r.clear(); r.render(this.scene, this.cam);
    if (play && this.my?.alive && this.view && !FREE && !this.intro) { const v = this.view; v.update(dt, now / 1000); const e = this.my.eyePos(), lit = this.world.ray(e.clone().add(v3(0, -.15, 0)), this.sd.clone().negate(), 90) ? 0 : 1; v.lit = lerp(v.lit, lit, damp(12, dt)); v.sun.intensity = this.world.cfg.sun * v.lit; v.sun.position.copy(this.sd).negate().applyQuaternion(this.cam.quaternion.clone().invert()); v.scene.environmentRotation.setFromQuaternion(this.cam.quaternion.clone().invert()); if (!this.scoped()) { r.clearDepth(); r.render(v.scene, this.vcam); } }
    if (cur === 'kits') drawPreview(this, dt); if (play) hudTick(dt);
  }
  scoped() { return this.my?.W.scope && this.my.ads > .82; }
  camera(dt, play) {
    const c = this.cam; if (FREE) { c.position.set(...FREE.slice(0, 3)); c.lookAt(...FREE.slice(3)); return; }
    if (!play) { this.orbit = (this.orbit || 0) + dt * .05; const a = this.orbit + .75, w = innerWidth > 900; const K = this.world.name === 'cuisine' ? 2.1 : 1; c.position.set(Math.sin(a) * 40 * K, 19 * K, Math.cos(a) * 40 * K); c.lookAt(0, 0, 0); if (w) { c.setViewOffset(innerWidth, innerHeight, -innerWidth * .14, 0, innerWidth, innerHeight); } if (c.fov !== 42) { c.fov = 42; } c.updateProjectionMatrix(); return; } if (c.view?.enabled) c.clearViewOffset();
    const f = this.my, az = f.alive ? f.ads * f.ads * (3 - 2 * f.ads) : 0, zt = f.W.scope ? (f.ads > .82 ? 1 : az * .25) : az; this.fk = lerp(this.fk || 0, f.alive ? f.slide > 0 ? 13 : f.sprint * 7 : 0, damp(9, dt)); this.pk = (this.pk || 0) * Math.exp(-7 * dt); const fv = lerp(set.fov + this.fk, set.fov * f.W.zoom, zt) - this.pk * (1 - zt); if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); }
    if (f.alive) { c.position.copy(f.eyePos()); if (this.view) c.position.y += this.view.dip * .5; c.quaternion.setFromEuler(new THREE.Euler(f.aimPitch(), f.aimYaw(), 0, 'YXZ')); const lv = f.v.clone().applyAxisAngle(v3(0, 1, 0), -f.yaw).x; this.rl = lerp(this.rl || 0, f.slide > 0 ? .075 : -lv * .0035, damp(9, dt)); const s = this.shk * this.shk * .045, t = performance.now() * .001; c.rotateZ(this.rl * (1 - zt) + s * Math.sin(t * 71)); c.rotateX(s * .7 * Math.sin(t * 83)); c.rotateY(s * .7 * Math.sin(t * 67)); }
    else if (this.kc && this.kc.t > 2.6 && this.mate(c, dt)) ;
    else if (this.kc) { const k = this.kc; k.t += dt; const back = fwd(f.yaw, 0).multiplyScalar(-1.8 * Math.min(k.t * 1.5, 1)), p = k.p.clone().add(back).add(v3(0, 1.2 * Math.min(k.t * 1.5, 1), 0)), q = this.world.ray(k.p, p.clone().sub(k.p).normalize(), p.distanceTo(k.p) + .3); c.position.copy(q ? k.p.clone().lerp(p, Math.max(0, (q.d - .3) / p.distanceTo(k.p))) : p); const t = k.by?.alive ? k.by.eyePos() : k.p.clone().add(fwd(f.yaw, -.5)), m = new THREE.Matrix4().lookAt(c.position, t, v3(0, 1, 0)); c.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), damp(5, dt)); }
    c.updateMatrixWorld(); sfx.ear(c.position, fwd(f.aimYaw(), f.aimPitch()));
  }
  // éliminé pour un moment : on suit un allié encore en jeu
  mate(c, dt) { if (!this.rd && !this.mi) return false; const f = this.my, L = [...this.fighters.values()].filter(o => o !== f && o.alive && (f.team < 0 || o.team === f.team)); if (!L.length) return false; const t = L.includes(this.sp) ? this.sp : this.sp = L[0], e = t.eyePos().add(v3(0, .35, 0)), d = fwd(t.aimYaw(), t.aimPitch() * .5).negate(), h = this.world.ray(e, d, 3.6), p = e.clone().addScaledVector(d, h ? Math.max(h.d - .25, .2) : 3.4); c.position.lerp(p, damp(14, dt)); if (c.position.distanceTo(p) > 8) c.position.copy(p); const m = new THREE.Matrix4().lookAt(c.position, e.addScaledVector(d, -4), v3(0, 1, 0)); c.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), damp(12, dt)); return true; }
  // la définition baisse d'elle-même si l'ordinateur ne suit pas ; la cible est la cadence de l'écran (60, 100, 120 Hz…)
  adapt(ms) {
    if (ms > 90 || document.hidden) return; (this.fts ||= []).push(ms); this.ft = lerp(this.ft, ms, .03); this.at = (this.at || 0) + ms;
    if (this.fts.length >= 90) { const q = this.fts.sort((a, b) => a - b)[9]; this.hz = clamp(Math.min(q, (this.hz || q) * 1.02), 6.9, 16.7); this.fts = []; }
    if (this.at < 1500 || !this.hz) return; const t = this.hz, now = performance.now();
    if (this.ft > t * 1.17 && this.pr > .6) { this.pr = Math.max(this.pr * .88, .6); this.at = 0; this.fail = now; this.size(); }
    else if (this.ft < t * 1.04 && this.pr < this.maxPr && now - (this.fail || -1e9) > 45000 && this.at > 8000) { this.pr = Math.min(this.pr * 1.1, this.maxPr); this.at = 0; this.fail = now - 30000; this.size(); }
  }
}
const HEAL = { c: [.35, 2.6, .7, .9], s0: .13, s1: .03, life: .8, v0: .5, v1: 2, g: 2.4, sp: 2 };
const FREE = Q.has('cam') ? Q.get('cam').split(',').map(Number) : null, SPAWN2 = 1;

// ---------- affichage en jeu ----------
let dmT = 0, huT = 0, dmBy = null; const cr = $('cross').children;
// touches : croix animée, dégâts qui s'envolent, médaille d'élimination
const again = (e, c) => { e.className = ''; void e.offsetWidth; e.className = c; };
const hitmark = (k, h) => { again($('hit'), k ? 'on k' : h ? 'on h' : 'on'); if (k) again($('pulse'), 'on'); };
let nums = [], streak = 0, stT = 0;
function number(p, a, head, dead) { const e = el('div', head ? 'h' : dead ? 'k' : '', a); $('nums').append(e); nums.push({ e, p: p.clone().add(v3(rnd(-.25, .25), .35, rnd(-.25, .25))), t: 0, x: (nums.length % 2 ? 1 : -1) * rnd(18, 62), s: (head ? 1.5 : 1) * clamp(.8 + a / 90, .9, 1.7) }); if (nums.length > 14) nums.shift().e.remove(); }
function medal(f, head, small) { const now = performance.now(); streak = now - stT < (G.mi ? 3500 : 5000) ? streak + 1 : 1; stT = now; if (small && streak !== 3 && (streak % 5 || !streak)) return; const m = $('medal'); m.children[0].textContent = small ? `Série de ${streak}` : streak > 1 && !G.mi ? ['', '', 'Doublé', 'Triplé', 'Quadruplé'][streak] || 'Carnage' : head ? 'Pleine tête' : 'Éliminé'; m.children[1].textContent = small ? '' : f.name; m.style.setProperty('--c', COLORS[f.slot]); $('pulse').style.setProperty('--c', COLORS[f.slot]); again(m, streak > 1 ? 'on x' : 'on'); if (streak > 1) sfx.play('combo', -9); G.pk = 9; G.shake(.9); }
function healed(a) { const e = $('heal'); e.firstChild.textContent = '+' + a; again(e, 'on'); again($('hp'), 'up'); }
function drawArms() { const f = G.my, a = $('arms'); if (!f) return; a.textContent = ''; if (G.gg) { const n = LADDER.indexOf(f.w), d = el('div', 'on'); d.append(el('b', '', `${n + 1} / ${LADDER.length}`), el('span', '', f.W.n)); a.append(d); return; } f.kit.g.forEach((i, j) => { const d = el('div', i === f.w ? 'on' : ''); d.append(el('b', '', j + 1), el('span', '', WEAPONS[i].n)); a.append(d); }); } function hurt(by) { dmT = 1.1; huT = Math.min(huT + .5, 1); dmBy = by.vis.clone(); }
function msg(a = '', b = '', top) { const m = $('msg'); m.className = top ? 'top' : ''; m.children[0].textContent = a; m.children[1].textContent = b; }
function feed(a, how, b, sa, sb) { const d = el('div'), x = el('span', '', a); if (sa !== undefined) x.style.color = COLORS[sa]; d.append(x); if (how) d.append(el('small', '', how)); if (b) { const y = el('span', '', b); y.style.color = COLORS[sb]; d.append(y); } $('feed').append(d); setTimeout(() => d.remove(), 5000); while ($('feed').children.length > 5) $('feed').firstChild.remove(); }
function drawScore() { const s = $('score'); s.textContent = ''; for (const f of [...G.fighters.values()].sort((a, b) => (b === G.my) - (a === G.my) || b.kills - a.kills)) { const d = el('div'); d.style.borderColor = COLORS[f.slot]; d.append(el('span', '', f.name), el('b', '', f.kills)); if (G.gg) d.title = WEAPONS[ggGun(f.kills)].n; s.append(d); } $('clock').textContent = G.gg ? 'Gun Game : premier à réussir au cure-dent' : `Premier à ${R.SCORE}`; }
let fpsN = 0, fpsT = 0, lastCd = 0;
function hudTick(dt) {
  const f = G.my; dmT -= dt; huT = Math.max(huT - dt * 1.4, 0); $('dmg').style.opacity = clamp(dmT * 1.6, 0, 1); if (dmT > 0 && dmBy) { const d = dmBy.clone().sub(f.vis), a = wrap(f.yaw - Math.atan2(-d.x, -d.z)); $('dmg').style.transform = `rotate(${a}rad)`; } $('hurt').style.opacity = Math.max(huT * .8, f.alive ? clamp((40 - f.hp / f.max * 100) / 40, 0, 1) * .55 : 0);
  const h = $('hp'), a = $('ammo'); h.children[0].textContent = f.alive ? f.hp : 0; h.children[1].firstChild.style.width = (f.alive ? f.hp / f.max * 100 : 0) + '%'; h.classList.toggle('low', f.hp < f.max * .35); a.children[0].textContent = f.W.melee ? '' : f.ammo; a.className = f.ammo <= f.W.mag * .25 ? 'low' : ''; a.children[1].textContent = f.W.melee ? 'au contact' : f.reload >= 0 ? 'recharge' : '/ ' + f.W.mag; const sc = G.scoped() && f.alive; $('scope').hidden = !sc; $('speed').style.opacity = f.alive ? clamp((f.speed() - 7) / 6, 0, .75) * (1 - f.ads) : 0;
  for (const n of nums) { n.t += dt; const v = n.p.clone().project(G.cam), k = n.t / .85, o = v.z < 1 && k < 1; n.e.style.opacity = o ? clamp((1 - k) * 2.5, 0, 1) : 0; const z = n.s * (n.t < .09 ? lerp(2.2, 1, n.t / .09) : 1); n.e.style.transform = `translate(${(v.x + 1) / 2 * innerWidth + n.x * Math.min(.45 + k * 1.6, 1.3)}px,${(1 - v.y) / 2 * innerHeight - 70 * (1 - (1 - Math.min(k, 1)) ** 2)}px) translate(-50%,-50%) scale(${z})`; if (k >= 1) n.e.remove(); } nums = nums.filter(n => n.t < .85);
  const g = clamp(Math.tan(rad(f.spread() + (f.W.pel ? f.W.cone * .8 : 0))) / Math.tan(rad(G.cam.fov / 2)) * innerHeight / 2, 3, 90), v = f.alive && f.ads < .6 && G.phase !== 'end' ? 1 : 0; $('cross').style.opacity = v * (1 - f.ads); [[-g - 8, -1, 8, 2], [g, -1, 8, 2], [-1, -g - 8, 2, 8], [-1, g, 2, 8]].forEach(([x, y, w, q], i) => { cr[i].style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${q}px`; });
  if (G.phase === 'count') { const s = Math.ceil((G.cd - performance.now()) / 1000); if (s > 0 && s <= R.COUNTDOWN && s !== lastCd) { lastCd = s; msg(String(s), 'Prépare-toi', true); sfx.play('tick', -14); } } else lastCd = 0;
  fpsN++; fpsT += dt; if (fpsT > .5) { const ms = G.net.role === 'client' ? Math.round(G.net.ping) : 0; G.fps = Math.round(fpsN / fpsT); $('perf').textContent = `${G.fps} i/s` + (ms ? `, ${ms} ms` : ''); fpsN = fpsT = 0; }
}
// ---------- menus ----------
function bar(k, t) { const l = $('load'); if (k >= 1) { l.classList.add('off'); return; } if (G.phase === 'home' && G.world || G.phase === 'lobby') return; l.classList.remove('off'); l.querySelector('i').style.width = k * 100 + '%'; if (t) l.querySelector('span').textContent = t; }
let cur = 'home', prev = 'home'; function screen(n) { prev = cur; cur = n; for (const s of ['home', 'lobby', 'pause', 'settings', 'kits', 'touches']) $(s).hidden = s !== n; $('ui').hidden = !n; $('ui').className = n === 'kits' ? 'kits' : G.my && n ? 'mid' : ''; }
function err(t) { $('err').textContent = t || ''; }
function showLobby() {
  const L = G.lob, H = G.isHost; if (G.phase !== 'lobby') return; if (cur !== 'settings' && cur !== 'kits' && cur !== 'touches') screen('lobby'); $('codebox').hidden = !L.code; $('bigcode').textContent = L.code || ''; const u = $('players'); u.textContent = ''; if (H) G.setBots();
  for (const p of L.pl) { const li = el('li'), i = el('i'); i.style.background = COLORS[p.s] || '#888'; li.append(i, el('span', '', okName(p.n))); if (L.md === 'rd' && !L.mi) { i.style.background = COLORS[p.tm]; li.classList.add('eq2'); if (H) { li.tabIndex = 0; li.setAttribute('role', 'button'); li.title = 'Changer d\'équipe'; li.onclick = () => { p.tm = 1 - p.tm; G.pushLobby(); }; } } li.append(el('em', '', p.id === G.me ? 'toi' : p.id === 0 ? 'hôte' : p.id >= 100 ? 'bot' : 'connecté')); u.append(li); } if (L.code && L.pl.length < R.MAX) u.append(el('li', 'no', R.MAX - L.pl.length > 1 ? `${R.MAX - L.pl.length} places libres` : '1 place libre'));
  // duel ou mission
  $('modes').replaceChildren(...Object.entries(MODES).map(([k, [n]]) => { const on = k === 'mi' ? !!L.mi : !L.mi && L.md === k, b = el('button', on ? 'on' : '', n); b.setAttribute('aria-pressed', on); b.disabled = !H; b.onclick = () => setMode(k); return b; })); $('mdesc').textContent = MODES[L.mi ? 'mi' : L.md][1] + (L.md === 'rd' && !L.mi && H ? ' Clique sur un joueur pour le changer d\'équipe.' : ''); drawPersos($('persos'));
  $('ah').textContent = L.mi ? 'Mission' : 'Arène'; $('arenas').hidden = !!L.mi; $('missions').hidden = !L.mi; $('lvlt').textContent = L.mi ? 'Difficulté' : 'Niveau des bots'; $('botst').textContent = L.mi ? 'Bots alliés' : 'Bots'; [...$('lvl').options].forEach((o, i) => o.textContent = (L.mi ? LEVELS : ['Recrue', 'Vétéran', 'Élite'])[i]);
  const done = store.get('mis', {}); $('missions').replaceChildren(...Object.entries(MISSIONS).map(([k, m]) => { const b = el('button', k === L.mi ? 'on' : ''), i = el('img'), t = el('div'); i.src = `assets/ui/mission_${k}.webp`; i.alt = ''; t.append(el('b', '', m.n), el('span', '', m.d)); if (done[k] >= 0) t.append(el('em', '', 'Réussie en ' + LEVELS[done[k]].toLowerCase())); b.append(i, t); b.disabled = !H; b.onclick = () => setMission(k); return b; }));
  const A = $('arenas'); A.textContent = ''; for (const k in ARENAS) { if (k === 'jardin' || L.md === 'rd' && !BIG.includes(k)) continue; const b = el('button', k === L.ar ? 'on' : ''); const m = el('img'); m.src = `assets/ui/${k}.webp`; m.alt = ''; b.append(m, el('span', '', ARENAS[k])); b.disabled = !H; b.onclick = () => { L.ar = k; G.pushLobby(); G.arena(k).then(() => bar(1)); }; A.append(b); }
  $('hostopt').hidden = !H; $('bots').value = L.bots; $('lvl').value = L.lvl; $('go').hidden = !H; $('go').disabled = L.pl.length < 2 && !L.mi; $('go').textContent = L.mi ? 'Lancer la mission' : 'Lancer la partie'; $('wait').textContent = !H ? 'L\'hôte va lancer la partie.' : L.mi ? (L.code && L.pl.length < 2 ? 'Donne le code à tes amis, ou pars seul.' : '') : L.pl.length < 2 ? 'Donne le code à tes amis, ou ajoute un bot.' : '';
}
function setMode(k) { const L = G.lob; if (!L || !G.isHost) return; if (k === 'mi') { setMission(L.mi || 'fourmis'); return; } L.md = k; if (k === 'rd') { if (!BIG.includes(L.ar)) L.ar = BIG[0]; if (L.pl.length < 4) L.bots = Math.max(L.bots, 4 - L.pl.filter(p => p.id < 100).length); } if (L.mi) { L.mi = null; if (!L.bots && !L.code) L.bots = 1; if (L.ar === 'jardin') L.ar = 'bureau'; } G.pushLobby(); G.arena(L.ar).then(() => bar(1)); }
// choix du personnage, avec son portrait
let faces = null; function drawPersos(box) { const c = okClass(store.get('classe', 'soldat')); faces ||= portraits(G); box.replaceChildren(...FIGS.map(k => { const C = CLASSES[k], b = el('button', k === c ? 'on' : ''), i = el('img'); i.src = faces[k]; i.alt = ''; b.append(i, el('b', '', C.n), el('span', '', `${C.hp} vie, ${C.mv > 1 ? 'rapide' : C.mv < 1 ? 'lent' : 'normal'}`)); b.setAttribute('aria-pressed', k === c); b.onclick = () => { store.set('classe', k); G.equip(); document.querySelectorAll('.persos').forEach(drawPersos); }; return b; })); const d = box.parentElement.querySelector('.pdesc'); if (d) d.textContent = CLASSES[c].d + (G.my ? ' Ton choix s\'applique à ta prochaine apparition.' : ''); }
function setMission(k) { const L = G.lob; if (!L || !G.isHost) return; if (!k !== !L.mi) L.bots = k ? 0 : L.code ? 0 : 1; L.mi = k; if (k) L.ar = MISSIONS[k].ar; G.pushLobby(); G.arena(L.ar).then(() => bar(1)); }
function leave(t) { G.stop(); G.net.close(); G.net = new Net(); G.phase = 'home'; G.lob = null; $('hud').hidden = true; document.exitPointerLock?.(); screen('home'); bar(1); err(t); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
async function create(code) { err(); sfx.start(); saveName(); $('create').disabled = true; $('create').textContent = 'Création du lobby…'; try { const c = await G.net.host(code); G.openLobby(c); tlog('LOBBY', c); } catch (e) { G.net.close(); G.net = new Net(); err('Impossible de créer la partie en ligne. Vérifie ta connexion Internet, puis réessaie.'); } $('create').disabled = false; $('create').textContent = 'Créer une partie en ligne'; }
async function join(c) { c = cleanCode(c); err(); if (c.length !== 4) { err('Le code contient 4 caractères.'); return; } sfx.start(); saveName(); const b = $('joinf').querySelector('button'); b.disabled = true; b.textContent = 'Connexion…'; G.net.on = { msg: (f, m) => G.clientMsg(m), gone: () => G.gone(0) }; try { await G.net.join(c); G.net.to(0, { t: 'hello', n: store.get('name', 'Joueur'), k: myKit() }); tlog('REJOINT', c); } catch (e) { G.net.close(); G.net = new Net(); err(e.type === 'peer-unavailable' ? `Aucune partie avec le code ${c}.` : 'La connexion à l\'hôte a échoué. Réessaie, ou change de réseau.'); } b.disabled = false; b.textContent = 'Rejoindre'; }
function saveName() { store.set('name', okName($('name').value)); }
async function lock() { try { await $('c').requestPointerLock({ unadjustedMovement: true }); } catch { try { await $('c').requestPointerLock(); } catch { pause(true); } } }
function pause(start) { if (!G.my || TEST) return; $('pause').querySelector('h2').textContent = start === true ? 'La partie commence' : 'Pause'; $('resume').textContent = start === true ? 'Entrer dans l\'arène' : 'Reprendre'; $('ptxt').textContent = start === true ? 'Clique pour prendre le contrôle de ton personnage.' : G.lob?.code ? 'La partie continue pendant ce temps.' : ''; $('ptxt').hidden = !$('ptxt').textContent; screen('pause'); }

const G = window.G = new Game(); G.ui = { msg, hitmark, number, medal, healed };
$('name').value = store.get('name', ''); $('name').placeholder = 'Joueur'; $('create').onclick = () => create(); $('joinf').onsubmit = e => { e.preventDefault(); join($('code').value); }; $('solo').onclick = () => { err(); sfx.start(); saveName(); G.openLobby(null); }; $('miss').onclick = () => { $('solo').onclick(); setMission('fourmis'); }; $('leave').onclick = () => leave(); $('quit').onclick = () => leave(); $('go').onclick = () => { sfx.start(); G.launch(); };
$('copy').onclick = async () => { let o = location.origin; if (/^(localhost|127\.)/.test(location.hostname)) try { const t = await (await fetch('ip')).text(); if (/^[\d.]+$/.test(t)) o = `http://${t}:${location.port}`; } catch {} const u = o + location.pathname + '#' + G.lob.code; try { await navigator.clipboard.writeText(u); $('copy').textContent = 'Lien copié'; } catch { $('copy').textContent = u; } setTimeout(() => $('copy').textContent = 'Copier le lien', 2500); };
$('bots').onchange = e => { G.lob.bots = +e.target.value; G.setBots(); G.pushLobby(); }; $('lvl').onchange = e => { G.lob.lvl = +e.target.value; G.setBots(); G.pushLobby(); }; let from = 'home'; for (const b of ['opt', 'opt2']) $(b).onclick = () => { from = cur; screen('settings'); }; $('back').onclick = () => screen(from); initTouches(); $('tbtn').onclick = () => screen('touches'); $('tback').onclick = () => { cancelTouches(); screen('settings'); }; initKits(G); for (const b of ['kitb', 'kitb2', 'kitb3']) $(b).onclick = () => { from = cur; screen('kits'); showKits(); drawPersos($('persos2')); }; $('kback').onclick = () => { G.equip(); screen(from); }; $('resume').onclick = () => { screen(null); lock(); };
for (const k of ['sens', 'fov', 'vol', 'qual']) { const i = $(k), o = i.closest('label').querySelector('output'), f = () => { if (o) o.textContent = k === 'vol' ? Math.round(set.vol * 100) + ' %' : k === 'fov' ? set.fov + '°' : set[k].toFixed(2); }; i.value = set[k]; f(); i.oninput = () => { set[k] = +i.value; store.set(k, set[k]); f(); if (k === 'vol') { sfx.start(); sfx.volume(set.vol); } if (k === 'qual') G.quality(); }; }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== $('c')) { G.keys.clear(); if (G.my && !['lobby', 'home', 'load'].includes(G.phase)) pause(); } else if (cur) screen(null); });
document.addEventListener('mousemove', e => { if (document.pointerLockElement === $('c') && G.my?.alive) { const k = .00061 * set.sens * lerp(1, G.my.W.scope ? (G.scoped() ? .3 : 1) : .72, G.my.ads); G.my.look(clamp(e.movementX, -400, 400) * k, clamp(e.movementY, -400, 400) * k); } });
addEventListener('mousedown', e => { if (document.pointerLockElement === $('c')) { G.keys.add('m' + e.button); press('m' + e.button); e.preventDefault(); } }); addEventListener('mouseup', e => G.keys.delete('m' + e.button)); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => G.keys.clear());
function press(code) { const f = G.my, a = action(code); if (!f || !a) return; if (a === 'saut') f.jump = true; if (a === 'rech') f.ireload = true; if (!f.alive) return; if (a === 'all' && (document.pointerLockElement === $('c') || TEST)) f.iprone = !f.iprone; if (G.gg) return; if (a === 'a1') f.arm(f.kit.g[0]); if (a === 'a2') f.arm(f.kit.g[1]); if (a === 'prec') f.arm(f.lw); }
addEventListener('keydown', e => { if (e.target.matches?.('input,select') || !G.my) return; if (['Space', 'Tab', 'ControlLeft'].includes(e.code) || e.ctrlKey || document.pointerLockElement === $('c') && action(e.code)) e.preventDefault(); if (e.repeat) return; G.keys.add(e.code); press(e.code); });
let whT = 0; addEventListener('wheel', e => { if (document.pointerLockElement !== $('c') || !G.my?.alive || Math.abs(e.deltaY) < 4 || performance.now() - whT < 160) return; whT = performance.now(); if (!G.gg) G.my.arm(G.my.kit.g.find(i => i !== G.my.w)); }, { passive: true }); addEventListener('keyup', e => G.keys.delete(e.code));
addEventListener('beforeunload', () => G.net.close()); setInterval(() => { if (G.isHost && G.lob) G.hostTick(); }, 50);
(async () => {
  bar(.05, 'Chargement'); await loadActors(); bar(.15); const a = Q.get('arena'); await G.arena(a in ARENAS ? a : pick(Object.keys(ARENAS))); bar(1); requestAnimationFrame(t => G.frame(t)); const h = cleanCode(location.hash.slice(1)); if (h.length === 4) { $('code').value = h; $('name').focus(); }
  if (TEST) await (await import('./test.js')).run(G, { create, join, showLobby });
})();

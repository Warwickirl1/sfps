// Entrée en scène (les géants rétrécissent) et mode Recherche et destruction.
import * as THREE from 'three';
import { R, TEST, COLORS, v3, lerp, clamp, damp, smooth, rnd, pick, fwd, tlog } from './core.js';
import { bx, cy, tor, fuse, PLAST } from './classes.js'; import { sfx } from './sfx.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? v3(...a) : null, arr = v => [v.x, v.y, v.z].map(x => Math.round(x * 100) / 100);

// ---------- entrée : chacun est un géant debout près de la map, saute dedans et rétrécit en vol ----------
export const INTRO = 3.6, BIGK = 21;
export class Intro {
  constructor(g) {
    this.g = g; this.t = 0; const W = g.world, b = W.b, X = b.r || Math.max(Math.abs(b.x0), b.x1), Z = b.r || Math.max(Math.abs(b.z0), b.z1), my = g.my; this.L = []; this.lab = [];
    const m = my.p, l = Math.hypot(m.x, m.z) || 1, ex = Math.min(X / Math.max(Math.abs(m.x / l), .01), Z / Math.max(Math.abs(m.z / l), .01)); this.out = v3(m.x / l, 0, m.z / l); this.edge = Math.min(ex, l + 26); const side = v3(-this.out.z, 0, this.out.x);
    // rangés devant la caméra, moi au milieu
    const F = [...g.fighters.values()].filter(f => f.model).sort((a, c) => (c === my) - (a === my)); F.forEach((f, i) => { const k = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0; this.L.push({ f, a: this.out.clone().multiplyScalar(this.edge + 13 + Math.abs(k) * 3).addScaledVector(side, k * 17).setY(-17), d: i * .1, b: f.p.clone(), s: f.model.s, land: false }); const n = el('div', '', f.name); n.style.color = COLORS[f.slot]; $('intro').append(n); this.lab.push(n); });
    if (my.model) my.model.ghost(false); $('hud').classList.add('ent'); this.yaw = my.yaw; this.side = side;
  }
  tick(dt) {
    this.t += dt; const g = this.g, back = v3(-this.out.x, 0, -this.out.z), face = Math.atan2(-back.x, -back.z);
    this.L.forEach((o, i) => {
      const f = o.f, m = f.model; if (!m) return; const t = this.t - o.d, k = clamp((t - 1.05) / 1.25, 0, 1), q = smooth(0, 1, k), cr = t < 1.05 ? smooth(.45, 1, t) : 0, big = o.s * BIGK ** (1 - Math.pow(k, .8));
      f.crouch = cr * .9; f.grounded = k <= 0 || k >= 1; f.eye = lerp(R.EYE, R.EYE_C, f.crouch) * o.s; const p = o.a.clone().lerp(o.b, q); p.y = lerp(o.a.y, o.b.y, k) + Math.sin(k * Math.PI) * 24; f.vis.copy(p); const y0 = f.yaw; f.yaw = k < 1 ? face : y0; m.pose(dt); m.g.scale.setScalar(big * (1 + (k > 0 && k < 1 ? .1 * Math.sin(t * 42) * (1 - k) : 0))); if (k > 0 && k < 1) { m.g.rotation.x = -k * Math.PI * 2; m.g.position.y += Math.sin(k * Math.PI) * big * .9; } f.yaw = y0; m.g.updateMatrixWorld(true);
      if (k > .02 && k < .98) g.fx.b.emit(2, p.clone().add(v3(rnd(-1, 1) * big * .3, rnd(0, 1.6) * big, rnd(-1, 1) * big * .3)), v3(0, .2, 0), { c: [.6, 1.5, 2.6, .8], s0: .1 * big, s1: .02 * big, life: .5, v0: .2, v1: 1, g: 0, sp: 2 });
      if (k > 0 && !o.up) { o.up = true; if (!i) sfx.play('jump2', -8); } if (k >= 1 && !o.land) { o.land = true; f.crouch = 0; f.vis.copy(o.b); g.fx.ring(o.b, 2.6, f.slot, false, .5); g.fx.boom(o.b, f.slot, false); if (!i) sfx.play('land', -8); }
      const n = this.lab[i], v = p.clone().add(v3(0, 2.15 * big, 0)).project(g.cam), on = v.z < 1 && k < .55; n.style.opacity = on ? 1 - k / .55 : 0; n.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
    });
    if (this.t >= INTRO) this.end();
  }
  cam(c, dt) {
    const o = this.L[0], my = this.g.my, k = clamp((this.t - 1.05) / 1.25, 0, 1), h = smooth(2.35, INTRO - .1, this.t), eye = v3(o.b.x, o.b.y + my.C.s * R.EYE, o.b.z), W = this.g.world;
    const A = this.out.clone().multiplyScalar(this.edge - 17).setY(17).addScaledVector(this.side, 5), tg = o.f.vis.clone(); { const g = BIGK ** (1 - Math.pow(k, .8)); tg.y += g * (1.35 - .5 * k) + Math.sin(k * Math.PI) * g * .2; } const B = o.b.clone().addScaledVector(this.out, -4.5).add(v3(0, 3.2, 0)); if (!W.see(eye, B)) B.copy(o.b).add(v3(0, 5, 0)).addScaledVector(this.out, -.8);
    const P = A.lerp(B, smooth(.3, 1, k)); P.lerp(eye, h); c.position.copy(P); if (h > .55 && !this.gh) { this.gh = true; my.model?.ghost(true); } const m = new THREE.Matrix4().lookAt(P, tg, v3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(m); q.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.yaw, 0, 'YXZ')), smooth(.15, .9, h)); c.quaternion.copy(q); const fv = lerp(58, this.g.fov0(), h); if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  end() { const g = this.g; for (const o of this.L) { const f = o.f; f.crouch = 0; f.grounded = true; f.eye = R.EYE * o.s; if (f.alive) f.vis.copy(f.p); if (f.model) { f.model.g.scale.setScalar(o.s); f.model.g.rotation.x = 0; if (f === g.my) f.model.ghost(true); } } $('intro').textContent = ''; $('hud').classList.remove('ent'); g.intro = null; }
}

// ---------- Recherche et destruction : un pétard à poser sur A ou B ----------
const RT = { freeze: 4, time: 110, fuse: 38, plant: 3, defuse: 4.5, win: 4, half: 3, post: 5, rad: 3.4 };
const NAMES = ['Bleus', 'Rouges'];
function disc(l) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#ffd23c'; g.lineWidth = 12; g.setLineDash([34, 20]); g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke(); g.fillStyle = '#ffd23c'; g.font = '800 130px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l, 128, 136); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.scale.setScalar(RT.rad); return m; }
export class RD {
  constructor(g) {
    Object.assign(this, { g, n: 0, sc: [0, 0], atk: 0, st: 'wait', t: 0, bomb: null, pr: new Map(), sites: [], obj: [], mk: [] });
    const u = $('rd'); u.hidden = false; u.replaceChildren(el('div', 'top'), el('div', 'use'), el('div', 'a site', 'A'), el('div', 'b site', 'B')); u.children[1].append(el('span'), el('div')); u.children[1].lastChild.append(el('i')); $('score').hidden = $('clock').hidden = true;
    this.pet = new THREE.Mesh(fuse([cy(.16, .16, .62, 0, .33, 0, '#d8342a', 'y', 20), cy(.165, .165, .05, 0, .06, 0, '#f3e9d2', 'y', 20), cy(.165, .165, .05, 0, .6, 0, '#f3e9d2', 'y', 20), cy(.02, .02, .26, .03, .76, 0, '#c9b27a', 'y', 8), tor(.17, .012, 0, .33, 0, '#ffc62e')]), PLAST); this.pet.castShadow = true; this.pet.visible = false; g.scene.add(this.pet);
  }
  remove() { this.pet.removeFromParent(); for (const m of this.mk) { m.material.map.dispose(); m.removeFromParent(); } $('rd').hidden = true; $('score').hidden = $('clock').hidden = false; }
  get host() { return this.g.isHost; }
  // camps et sites : tirés du plan de la map, les défenseurs partent plus près
  plan() {
    const W = this.g.world, S = W.spawns.slice(0, 4), a = S[0], d = S.slice(1).sort((x, y) => y[0].distanceTo(a[0]) - x[0].distanceTo(a[0]))[0]; this.home = [a, d]; const D = a[0].distanceTo(d[0]), C = [];
    const given = W.cfg.sites; if (given) { this.sites = given.map(p => W.pos(W.cell(v3(...p), true))); return; }
    for (let i = 0; i < W.goodL.length; i += 3) { const p = W.pos(W.goodL[i]); if (p.y > 3 || !W.inside(p.x, p.z, 6)) continue; const x = p.distanceTo(a[0]), y = p.distanceTo(d[0]); if (x < D * .5 || y < 16) continue; let fl = 0; for (let k = 0; k < 8; k++) { const h = W.ray(v3(p.x + Math.cos(k * .785) * 2.6, p.y + 2, p.z + Math.sin(k * .785) * 2.6), v3(0, -1, 0), 4); if (h && Math.abs(h.p.y - p.y) < .3) fl++; } if (fl < 7) continue; C.push([p, -Math.abs(x - D * .72) * .12 - Math.abs(y - D * .42) * .1]); }
    let best = null, bs = -1e9; for (let i = 0; i < 900 && C.length > 1; i++) { const p = pick(C), q = pick(C), s = p[1] + q[1] + Math.min(p[0].distanceTo(q[0]), D * .75) * .35; if (s > bs) { bs = s; best = [p[0], q[0]]; } } this.sites = best || [W.pos(pick(W.goodL)), W.pos(pick(W.goodL))]; if (this.sites[0].x > this.sites[1].x) this.sites.reverse(); tlog('SITES', this.sites.map(arr));
  }
  team(t, all) { return [...this.g.fighters.values()].filter(f => f.team === t && (all || f.alive)); }
  begin() { this.plan(); this.round(); }
  round() {
    this.n++; if (this.n > 1 && (this.n - 1) % RT.half === 0) this.atk = 1 - this.atk; this.st = 'freeze'; this.t = RT.freeze; this.bomb = null; this.pr.clear(); this.g.send({ t: 'rr', n: this.n, a: this.atk, sc: this.sc, si: this.sites.map(arr), s: RT.freeze });
    const W = this.g.world, near = [0, 1].map(k => { const h = this.home[k]; return W.goodL.map(i => W.pos(i)).filter(p => p.distanceTo(h[0]) < 9 && Math.abs(p.y - h[0].y) < 1.5); }); for (const t of [0, 1]) { const k = t === this.atk ? 0 : 1, used = []; for (const f of this.team(t, true)) { let p = this.home[k][0]; for (let i = 0; i < 40; i++) { const q = pick(near[k]); if (q && used.every(u => u.distanceTo(q) > 2)) { p = q; break; } } used.push(p); f.back = 0; this.g.send({ t: 'spawn', id: f.id, p: arr(p), y: this.home[k][1], hp: f.nextMax() }); } }
  }
  win(t, why) { if (this.st === 'post') return; this.st = 'post'; this.t = RT.post; this.sc[t]++; this.g.send({ t: 'rw', w: t, y: why, sc: this.sc }); if (this.sc[t] >= RT.win) { this.st = 'fin'; this.g.phase = 'end'; this.g.t1 = performance.now() + R.END * 1000; this.g.send({ t: 'end', tm: t }); } }
  down() { if (this.st !== 'live') return; const a = this.team(this.atk).length, d = this.team(1 - this.atk).length; if (!d) this.win(this.atk, 'Défense éliminée'); else if (!a && !this.bomb) this.win(1 - this.atk, 'Attaque éliminée'); }
  hostTick(dt) {
    if (this.g.phase !== 'play') return; this.t -= dt;
    if (this.st === 'freeze' && this.t <= 0) { this.st = 'live'; this.t = RT.time; this.g.send({ t: 'rg', s: RT.time }); this.down(); }
    else if (this.st === 'post' && this.t <= 0) this.round();
    else if (this.st === 'live') {
      for (const f of this.g.fighters.values()) { const q = f.alive && f.iuse ? this.can(f) : null, k = q ? (this.pr.get(f.id) || 0) + dt : 0; this.pr.set(f.id, k); if (q && k > (q.def ? RT.defuse : RT.plant)) { this.pr.set(f.id, 0); if (q.def) { this.g.send({ t: 'rx', id: f.id }); this.win(1 - this.atk, 'Pétard désamorcé'); } else { this.t = RT.fuse; this.g.send({ t: 'rp', id: f.id, i: q.i, p: arr(f.p), s: RT.fuse }); } } }
      if (this.t <= 0) { if (this.bomb) { this.g.send({ t: 'rb' }); for (const f of this.g.fighters.values()) if (f.alive && f.p.distanceTo(this.bomb.p) < 13) this.g.kill(f, null, 'souffle', f.p.clone().sub(this.bomb.p).normalize()); this.win(this.atk, 'Le pétard a explosé'); } else this.win(1 - this.atk, 'Temps écoulé'); }
    }
  }
  // action possible ici : poser (attaque) ou désamorcer (défense)
  can(f) { if (f.team === this.atk) { if (this.bomb || !f.grounded) return null; const i = this.sites.findIndex(s => Math.hypot(s.x - f.p.x, s.z - f.p.z) < RT.rad && Math.abs(s.y - f.p.y) < 1.5); return i < 0 ? null : { i }; } return this.bomb && this.bomb.p.distanceTo(f.p) < 1.8 ? { def: true } : null; }
  // tâche des bots
  job(f) {
    if (this.st !== 'live') return null; const o = this.g.fighters, mates = this.team(f.team).filter(x => x.id >= 100).sort((a, b) => a.id - b.id), k = mates.indexOf(f);
    if (f.team === this.atk) { if (this.bomb) return null; const i = (this.n + (k > 1 ? 1 : 0)) % 2; return k === 0 || k === 2 ? { p: this.sites[i], use: !!this.can(f) } : f.p.distanceTo(this.sites[i]) > 9 ? { p: this.sites[i] } : null; }
    if (this.bomb) return k <= 1 ? { p: this.bomb.p, use: k === 0 && !!this.can(f) } : null; const s = this.sites[(k + this.n) % 2]; return f.p.distanceTo(s) > 8 ? { p: s } : null;
  }
  apply(m) {
    const g = this.g, H = g.ui, my = g.my;
    if (TEST) tlog('RD', JSON.stringify(m).slice(0, 160)); if (m.t === 'rr') { this.n = m.n; this.atk = m.a; this.sc = m.sc; this.st = 'freeze'; this.t = m.s; this.bomb = null; this.pet.visible = false; g.frozen = true; for (const d of g.dead) d.remove(); g.dead = []; const S = (m.si || []).map(vec); if (S.length === 2 && S.every(Boolean)) { this.sites = S; if (!this.mk.length) this.mk = ['A', 'B'].map(disc); this.mk.forEach((d, i) => { d.position.copy(S[i]).add(v3(0, .06, 0)); g.scene.add(d); }); } const a = my?.team === this.atk; H.msg(`Manche ${m.n}`, a ? 'Tu attaques : pose le pétard sur A ou B' : 'Tu défends : empêche-les de poser le pétard', true); }
    else if (m.t === 'rg') { this.st = 'live'; this.t = m.s; g.frozen = false; H.msg(); sfx.play('go', -12); }
    else if (m.t === 'rp') { const p = vec(m.p); if (!p) return; this.bomb = { p, i: m.i }; this.t = m.s; this.tk = 0; this.pet.position.copy(p); this.pet.visible = true; H.msg('Pétard posé', `Sur le site ${'AB'[m.i]}`, true); setTimeout(() => this.st === 'live' && H.msg(), 2200); sfx.play('b_wave', -12); }
    else if (m.t === 'rx') { this.bomb = null; this.pet.visible = false; }
    else if (m.t === 'rb') { const b = this.bomb; if (!b) return; this.pet.visible = false; for (let i = 0; i < 4; i++) g.fx.boom(b.p.clone().add(v3(rnd(-1, 1), i * .8, rnd(-1, 1))), i % 2 ? 1 : 3, true); g.fx.ring(b.p, 13, 3, false, .7); g.flash.color.set(0xffa040); g.flash.position.copy(b.p).add(v3(0, 2, 0)); g.flash.intensity = 300; sfx.at('b_slam', b.p, 8, 16); sfx.at('pump', b.p, 4, 14); g.shake(clamp(3 - (my?.p.distanceTo(b.p) || 0) / 14, .3, 2)); this.bomb = null; }
    else if (m.t === 'rw') { this.sc = m.sc; this.st = 'post'; this.t = RT.post; const w = my?.team === m.w; H.msg(w ? 'Manche gagnée' : 'Manche perdue', m.y, true); sfx.play(w ? 'win' : 'lose', -14); }
  }
  hello(id) { this.g.net.to(id, { t: 'rr', n: this.n, a: this.atk, sc: this.sc, si: this.sites.map(arr), s: 0 }); if (this.st === 'live') this.g.net.to(id, { t: 'rg', s: this.t }); if (this.bomb) this.g.net.to(id, { t: 'rp', i: this.bomb.i, p: arr(this.bomb.p), s: this.t }); }
  tick(dt) {
    const g = this.g, my = g.my; if (this.host) this.hostTick(dt); else this.t -= dt; const [top, use, ...S] = $('rd').children;
    if (this.bomb && this.pet.visible) { const p = this.bomb.p.clone().add(v3(.03, .9, 0)); if (rnd() < .6) g.fx.b.emit(1, p, v3(0, .8, 0), { c: [9, 5, 1.5, 1], s0: .07, s1: .02, life: .3, v0: 1, v1: 3, g: -6, sp: 1.2 }); if ((this.tk -= dt) <= 0) { this.tk = clamp(this.t / 34, .12, 1); sfx.at('tick', this.bomb.p, 2, 7); } }
    if ((this.ht = (this.ht || 0) - dt) <= 0) { this.ht = .2; const s = Math.max(0, Math.ceil(this.t)), me = my?.team ?? 0, al = t => this.team(t).length; top.replaceChildren(el('b', '', this.sc[0]), el('span', '', `${NAMES[0]} (${al(0)})`), el('em', this.bomb ? 'z' : '', this.st === 'live' ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `Manche ${this.n}`), el('span', '', `${NAMES[1]} (${al(1)})`), el('b', '', this.sc[1])); top.firstChild.style.color = COLORS[0]; top.lastChild.style.color = COLORS[1]; }
    this.sites.forEach((p, i) => { const v = (this.bomb && this.bomb.i === i ? this.bomb.p : p).clone().add(v3(0, 2.6, 0)).project(g.cam), o = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; S[i].style.opacity = o && !g.scoped() ? .85 : 0; S[i].className = 'site' + (this.bomb?.i === i ? ' z' : ''); S[i].style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-50%)`; });
    const q = this.st === 'live' && my?.alive ? this.can(my) : null; use.hidden = !q; if (q) { this.up = my.iuse ? (this.up || 0) + dt : 0; const n = q.def ? RT.defuse : RT.plant; use.firstChild.textContent = q.def ? `Maintiens ${g.key('use')} pour désamorcer` : `Maintiens ${g.key('use')} pour poser le pétard`; use.lastChild.firstChild.style.width = clamp(this.up / n, 0, 1) * 100 + '%'; } else this.up = 0;
  }
}

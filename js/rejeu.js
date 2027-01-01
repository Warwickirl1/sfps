// Kill cam des modes PVP : chaque navigateur garde les six dernières secondes, puis les rejoue avec les yeux de celui qui t'a eu.
import { _t } from './lang.js';
import * as THREE from 'three';
import { WEAPONS, v3, lerp, clamp, wrap, rnd, tlog } from './core.js';
import { Fighter } from './fighter.js'; import { Soldier, ViewModel } from './actors.js'; import { sfx } from './sfx.js';
const GARDE = 6, PAS = 1 / 45, AVANT = 2.3, APRES = .4, CHUTE = .8, $ = i => document.getElementById(i);
const LIN = ['eye', 'crouch', 'prone', 'ads', 'sprint', 'sw', 'spin'], SEC = ['w', 'slide', 'grounded', 'glide', 'ifire'];
const copie = f => { const o = { p: f.vis.clone(), v: f.v.clone(), y: f.aimYaw(), x: f.aimPitch(), n: f.deaths, r: f.reload }; for (const k of LIN) o[k] = f[k] || 0; for (const k of SEC) o[k] = f[k]; o.eye += f.sm; return o; };
export class Rejeu {
  constructor(g) { this.g = g; this.t = this.ac = 0; this.S = []; this.E = []; this.on = false; this.att = null; this.vit = 1; this.nu = []; }
  // ---------- enregistrement ----------
  tick(dt) {
    this.t += dt; this.ac += dt; if (this.ac >= PAS) { this.ac %= PAS; const m = new Map(); for (const f of this.g.fighters.values()) if (f.alive) m.set(f.id, copie(f)); this.S.push({ t: this.t, m }); while (this.S[0].t < this.t - GARDE) this.S.shift(); while (this.E.length && this.E[0].t < this.t - GARDE) this.E.shift(); }
    if (this.att && (this.att.d -= dt) <= 0) { const a = this.att; this.att = null; this.debut(a); } if (this.on) this.joue(dt);
  }
  tir(f, e, w) { this.E.push({ t: this.t, id: f.id, e, w }); }
  boum(f, p) { this.E.push({ t: this.t, id: f?.id, b: p }); }
  // mort du joueur : on regarde la chute, puis on rejoue
  mort(by, v, dir, part, w) { this.stop(); if (by) this.att = { d: CHUTE, by, v, dir, part, w, T: this.t }; }
  // ---------- lecture ----------
  etat(id, t, n) { const S = this.sn; let i = S.length - 1; while (i > 0 && S[i].t > t) i--; const a = S[i]?.m.get(id), b = S[i + 1]?.m.get(id); if (!a || n !== undefined && a.n !== n) return null; if (!b || b.n !== a.n || a.p.distanceTo(b.p) > 3) return [a, a, 0]; return [a, b, clamp((t - S[i].t) / (S[i + 1].t - S[i].t), 0, 1)]; }
  debut({ by, v, dir, part, w, T }) {
    const g = this.g, S = this.sn = this.S.slice(); if (g.phase !== 'play' || g.my?.alive || g.my !== v) return; let i = S.length - 1; while (i >= 0 && S[i].t > T) i--; const last = S[i]?.m.get(by.id); if (!last) return; const n = last.n; while (i > 0 && S[i - 1].m.get(by.id)?.n === n) i--; const t0 = Math.max(S[i].t + .05, T - AVANT); if (T - t0 < .35) return;
    // les autres joueurs s'affichent avec un léger retard sur leurs tirs : on recale la visée du tireur, puis la victime, sur le tir qui a tué
    let ep = by.kind === 'remote' ? .1 : 0, de = 0; const k = this.E.filter(e => e.id === by.id && e.e && e.t > T - .6 && e.t <= T + .02).pop();
    if (k && by.kind === 'remote') { const q = k.e[0][0]; let m = 1e9; for (let u = 0; u <= .32; u += .016) { const s = this.etat(by.id, k.t + u, n); if (!s) continue; const a = s[0], d = q.clone().sub(v3(a.p.x, a.p.y + a.eye, a.p.z)).normalize(), c = 1 - d.dot(v3(-Math.sin(a.y) * Math.cos(a.x), Math.sin(a.x), -Math.cos(a.y) * Math.cos(a.x))) + u * 2e-5; if (c < m) { m = c; ep = u; } } m = 1e9; for (let u = 0; u <= .4; u += .02) { const s = this.etat(v.id, k.t - u); if (!s) continue; const p = s[0].p, c = Math.hypot(p.x - q.x, p.z - q.z) + u * .05; if (c < m) { m = c; de = u; } } }
    this.n = n; this.ep = ep; this.dv = ep + de; this.td = (k ? k.t : T) + ep + .03; this.tau = t0; this.fin = this.td + APRES; this.by = by.id; this.v = v; this.mo = { dir, part }; this.ev = this.E.filter(e => e.t + (e.id === by.id ? ep : 0) >= t0); this.D = new Map(); this.morts = [];
    for (const f of g.fighters.values()) { const s = this.trouve(f); if (!s) continue; const d = Object.create(Fighter.prototype); Object.assign(d, { g, id: f.id, slot: f.slot, name: f.name, team: f.team, kit: f.kit, bo: f.bo, cl: f.cl, deaths: f.deaths, fige: f.fige, kind: f === by ? 'local' : 'remote', vis: v3(), p: v3(), v: v3(), rx: 0, ry: 0, sm: 0, cd: 0, alive: true, ax: 0, ay: 0 }); d.w = s.w; d.model = new Soldier(d, g.scene); this.D.set(f.id, d); }
    const me = this.me = this.D.get(by.id); if (!me) { this.vide(); return; } if (!this.view) this.view = new ViewModel(me); const V = this.view, o = g.view.scene; V.f = me; V.body(me.cl); V.rig.setKit(me.kit); V.rig.setW(me.w); V.reset(); V.scene.environment = o.environment; V.scene.environmentIntensity = o.environmentIntensity; V.sun.color.copy(g.view.sun.color); V.lit = g.view.lit; this.py = undefined;
    this.on = true; this.vit = 1; sfx.muet = true; const K = $('kcam'); K.hidden = false; K.querySelector('b').textContent = by.name; K.querySelector('i').textContent = (WEAPONS[w]?.n || '') + (part === 'head' ? _t(', tir à la tête') : ''); tlog('KILLCAM', by.name, 'recalage', ep.toFixed(2), de.toFixed(2)); this.joue(0);
  }
  trouve(f) { for (let t = this.tau; t < this.fin; t += .2) { const s = this.etat(f.id, t); if (s) return s[0]; } return null; }
  joue(dt) {
    const g = this.g, r = this.td - this.tau; this.vit = r < .30 ? .32 : 1; const h = dt * this.vit; this.tau += h; if (this.tau >= this.fin) { this.stop(); return; }
    for (const [id, d] of this.D) {
      const V = id === this.v.id, s = V && this.tau >= this.td ? null : this.etat(id, this.tau - (V ? this.dv : 0), id === this.by ? this.n : undefined);
      if (V && this.tau >= this.td) { if (!d.vu) continue; if (!d.mort) { d.mort = true; d.alive = false; g.fx.boom(d.vis, d.slot, this.mo.part === 'head'); d.model.ragdoll(this.mo.dir.clone(), this.mo.part, d.v, g.world); this.vrai(() => sfx.at('body', d.vis, -6, 5)); } d.model.rag(h); continue; }
      if (!s) { if (id !== this.by && !(V && d.vu)) { d.model.g.visible = false; if (d.model.toile) d.model.toile.visible = false; d.alive = false; } continue; }
      const [a, b, k] = s; d.alive = d.vu = true; d.model.g.visible = true; d.vis.lerpVectors(a.p, b.p, k); d.p.copy(d.vis); d.v.lerpVectors(a.v, b.v, k); d.yaw = a.y + wrap(b.y - a.y) * k; d.pitch = lerp(a.x, b.x, k); d.reload = a.r < 0 || b.r < 0 ? a.r : lerp(a.r, b.r, k); for (const q of LIN) d[q] = lerp(a[q], b[q], k); for (const q of SEC) if (q !== 'w') d[q] = a[q]; if (a.w !== d.w) { d.w = a.w; d.model.rig.setW(a.w); if (id === this.by) this.view.rig.setW(a.w); } d.model.pose(h);
    }
    const m = this.me; if (this.py !== undefined) this.view.look(-wrap(m.yaw - this.py), -(m.pitch - this.px)); this.py = m.yaw; this.px = m.pitch;
    while (this.ev.length && this.ev[0].t + (this.ev[0].id === this.by ? this.ep : 0) <= this.tau) { const e = this.ev.shift(), d = this.D.get(e.id); if (e.b) this.vrai(() => { const u = e.b.clone().add(v3(0, .2, 0)); g.pet.eclat(u, e.b); }); else if (d?.alive) this.vrai(() => g.showShot(d, e.e, e.w)); }
    this.cache();
  }
  // le vrai monde continue, sans se montrer ni se faire entendre
  cache() { for (const f of this.g.fighters.values()) if (f.model) { f.model.g.visible = false; if (f.model.toile) f.model.toile.visible = false; this.nu.includes(f.model) || this.nu.push(f.model); } for (const d of this.g.dead) { for (const o of [d.g, d.rig, ...(d.bits || []), ...Object.values(d.p)]) if (o) o.visible = false; this.nu.includes(d) || this.nu.push(d); } }
  // les fonctions du jeu croient un instant que le joueur est le tireur
  vrai(f) { const g = this.g, m = g.my, v = g.view, u = sfx.muet; g.my = this.me; g.view = this.view; sfx.muet = false; this.joueTir = true; try { f(); } finally { g.my = m; g.view = v; sfx.muet = u; this.joueTir = false; } }
  vide() { for (const d of this.D?.values() || []) d.model.remove(); this.D = null; }
  stop() {
    this.att = null; if (!this.on) return; this.on = false; this.vit = 1; sfx.muet = false; this.vide(); this.me = null; $('kcam').hidden = true; for (const m of this.nu) { m.g.visible = true; for (const o of [m.rig, ...(m.bits || []), ...Object.values(m.p)]) if (o) o.visible = true; } this.nu = []; if (this.g.kc) this.g.kc.t = 9;
  }
}

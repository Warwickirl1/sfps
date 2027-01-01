// Les épreuves de la bombe : lettres à la suite, aiguille à arrêter, levier à tirer, fiche à garder droite, ressort à relâcher, et les étincelles à esquiver au milieu.
import { _t } from './lang.js';
import { v3, clamp, lerp, smooth, rnd, toward } from './core.js'; import { action, touche } from './touches.js'; import { sfx } from './sfx.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, NS = 'http://www.w3.org/2000/svg', svg = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const TIENS = { suite: _t('Appuie sur les lettres, vite'), juste: _t('Arrête l\'aiguille dans le vert'), force: _t('Appuie sans t\'arrêter'), stable: _t('Garde la fiche au milieu'), lache: _t('Maintiens, puis relâche dans le vert') }, ESQ = { ga: [_t('Penche-toi à gauche'), '←'], dr: [_t('Penche-toi à droite'), '→'], re: [_t('Baisse-toi'), '↓'] };
export const CSS = `#qte{position:absolute;left:0;right:0;bottom:13%;text-align:center;text-shadow:0 1px 6px #000d}#qte .aide{font-size:18px;font-weight:600;margin-bottom:14px}#qte .pas{font-size:14px;font-weight:500;opacity:.8;margin-top:12px;font-variant-numeric:tabular-nums}
#qte .rang{display:flex;justify-content:center;align-items:center;gap:12px;height:112px}#qte .t{width:52px;height:52px;border-radius:10px;background:#11161acc;border:2px solid #ffffff38;font-size:24px;font-weight:700;line-height:48px;color:#fff;opacity:.55;flex:none}#qte .t.fait{opacity:.28;border-color:#5fe08a;color:#5fe08a}#qte .t.la{position:relative;width:88px;height:88px;border-radius:14px;font-size:46px;line-height:84px;opacity:1;background:#f3f1ea;color:#14181b;border-color:#fff;text-shadow:none;box-shadow:0 4px 24px #000a}#qte .t.la svg{position:absolute;left:-14px;top:-14px;overflow:visible}#qte .t.ok{animation:qok .16s}@keyframes qok{50%{transform:scale(1.16);background:#7df0a5}}
#qte .t.es{background:#ff5a2e;border-color:#ffd2b8;color:#fff;box-shadow:0 0 42px #ff5a2ecc}#qte .t.file{border-color:#ff7a4a;color:#ff9a70}#qte.err{animation:qer .24s}#qte.err .t.la{background:#ff3b24;color:#fff}@keyframes qer{0%,100%{opacity:1}40%{opacity:.35}}
#qte .cad{display:block;margin:0 auto;overflow:visible}#qte kbd.gr{display:inline-block;min-width:88px;padding:0 20px;height:54px;line-height:50px;border-radius:12px;background:#f3f1ea;color:#14181b;border:2px solid #fff;font:700 24px/50px inherit;font-family:inherit;text-shadow:none;box-shadow:0 4px 20px #0009}#qte kbd.gr.p{background:#7df0a5}#qte .bat{animation:qba .22s infinite alternate}@keyframes qba{to{transform:scale(.90)}}
#qte .jau{position:relative;width:min(460px,72vw);height:26px;margin:0 auto 16px;background:#0b0f12cc;border:2px solid #ffffff40;border-radius:6px;overflow:hidden}#qte .jau i{position:absolute;top:0;bottom:0;left:0;background:#ffb43a}#qte .jau u{position:absolute;top:0;bottom:0;background:#3ecf73}#qte .jau b{position:absolute;top:-2px;bottom:-2px;width:7px;margin-left:-3.5px;background:#fff;box-shadow:0 0 8px #000}#qte .deux{display:flex;justify-content:center;gap:min(300px,46vw)}`;
// lettres loin des touches de déplacement
const lettres = () => { const pris = new Set(['av', 're', 'ga', 'dr', 'acc', 'saut', 'course'].map(touche)); return [...'AERFTGVXWBYH'].filter(c => !pris.has(c)); };
export class Qte {
  // m : la mission ; p : le boîtier ; r : reprise après une erreur
  constructor(m, p) { this.m = m; this.p = p; this.lvl = m.lvl; this.i = 0; this.w = [1.35, 1, .82][m.lvl]; this.v = [.82, 1, 1.18][m.lvl]; this.h = el('div'); this.h.id = 'qte'; document.getElementById('hud').append(this.h); this.er = 0; this.x = 0; this.phase(); }
  get L() { return this.p.L; }
  phase() {
    const q = this.q = this.L[this.i], h = this.h; h.textContent = ''; h.className = ''; h.append(this.aide = el('div', 'aide', TIENS[q.t])); this.tm = 0; this.att = .35; const t = this['d_' + q.t](q); if (this.L.length > 1) h.append(el('div', 'pas', _t`Étape ${this.i + 1} sur ${this.L.length}`)); return t;
  }
  // avancement du boîtier entier
  va(k) { this.p.k = clamp((this.i + clamp(k, 0, 1)) / this.L.length, 0, 1); }
  gagne() { this.va(1); sfx.play('bombe_cran', -6, .04); if (++this.i >= this.L.length) { this.fin = true; this.m.reussi(this.p); } else this.phase(); }
  rate(a = 1) { this.er++; this.h.classList.remove('err'); void this.h.offsetWidth; this.h.classList.add('err'); this.m.court(this.p, a); }
  remove() { this.h.remove(); }
  // ---------- lettres à la suite, avec des esquives ----------
  d_suite(q) {
    const P = lettres(); let a = ''; this.S = Array.from({ length: q.n }, () => { let c; do c = P[Math.random() * P.length | 0]; while (c === a); a = c; return { c }; }); const D = ['ga', 'dr', 're']; let av = ''; for (let i = 0; i < q.e; i++) { const k = Math.round((i + 1) * q.n / (q.e + 1)) + i; let d; do d = D[Math.random() * 3 | 0]; while (d === av); av = d; this.S.splice(k, 0, { es: d }); }
    this.n = 0; this.h.append(this.ra = el('div', 'rang')); this.peint();
  }
  peint() {
    const L = this.S, n = this.n, ra = this.ra; ra.textContent = ''; for (let i = Math.max(0, n - 2); i < Math.min(L.length, n + 4); i++) { const s = L[i], d = el('div', 't', s.es ? '!' : s.c); if (i < n) d.classList.add('fait'); else if (s.es) d.classList.add('file'); if (i === n) { d.classList.add('la'); if (s.es) { d.classList.add('es'); d.textContent = touche(s.es); } const g = svg('svg', { width: 112, height: 112, viewBox: '0 0 112 112' }), c = this.ar = svg('rect', { x: 4, y: 4, width: 104, height: 104, rx: 22, fill: 'none', stroke: s.es ? '#ffb08a' : '#ffcf4a', 'stroke-width': 6, pathLength: 1, 'stroke-dasharray': 1 }); g.append(c); d.append(g); } ra.append(d); }
    const s = L[n]; if (!s) return; this.tm = this.T = (this.q.w * (s.es ? 1.0 : 1)) * this.w; this.aide.textContent = s.es ? _t`${ESQ[s.es][1]} ${ESQ[s.es][0]} !` : TIENS.suite; this.aide.style.color = s.es ? '#ff9a6a' : ''; if (s.es) this.m.lanceEtincelle(s.es, this.T);
  }
  juste1() { this.n++; sfx.play('bombe_touche', -9, .06); this.va(this.n / this.S.length); if (this.n >= this.S.length) this.gagne(); else this.peint(); }
  k_suite(e, l) { const s = this.S[this.n], a = action(e.code); if (s.es) { if (a === s.es || s.es === 're' && a === 'acc') { this.m.esquive(s.es, this.tm); this.juste1(); } else if (['ga', 'dr', 're', 'acc'].includes(a)) this.touche1(); return; } if (l.length !== 1 || !/[A-Z]/.test(l)) return; if (l === s.c) this.juste1(); else if (!['ga', 'dr', 'av', 're', 'acc'].includes(a)) this.recule(); }
  touche1() { this.m.lanceEtincelle(null); this.rate(1.5); this.n++; this.va(this.n / this.S.length); if (this.n >= this.S.length) this.gagne(); else { this.att = .35; this.peint(); } }
  recule() { this.rate(); this.n = Math.max(0, this.n - 1); while (this.S[this.n].es && this.n) this.n--; this.att = .3; this.va(this.n / this.S.length); this.peint(); }
  t_suite(dt) { if ((this.tm -= dt) <= 0) { this.S[this.n].es ? this.touche1() : this.recule(); return; } this.ar.setAttribute('stroke-dashoffset', 1 - this.tm / this.T); }
  // ---------- aiguille à arrêter ----------
  d_juste(q) {
    this.n = 0; this.a = 0; this.se = 1; const s = this.s = svg('svg', { class: 'cad', width: 190, height: 190, viewBox: '-100 -100 200 200' }); s.append(svg('circle', { r: 84, fill: '#0b0f12cc', stroke: '#ffffff40', 'stroke-width': 3 })); this.zo = svg('path', { fill: 'none', stroke: '#3ecf73', 'stroke-width': 20 }); this.ai = svg('path', { d: 'M0 16L-5 -50L0 -88L5 -50Z', fill: '#fff' }); s.append(this.zo, this.ai, svg('circle', { r: 8, fill: '#fff' })); this.h.append(s, this.kb = el('kbd', 'gr', touche('saut'))); this.kb.style.marginTop = '14px'; this.zone();
  }
  zone() { this.l = lerp(.62, .40, this.n / this.q.n) * Math.sqrt(this.w); let c; do c = rnd(6.283); while (Math.cos(c - this.a) > .1); this.c = c; const p = a => `${(74 * Math.sin(a)).toFixed(1)} ${(-74 * Math.cos(a)).toFixed(1)}`; this.zo.setAttribute('d', `M${p(c - this.l / 2)}A74 74 0 0 1 ${p(c + this.l / 2)}`); }
  k_juste(e) { if (action(e.code) !== 'saut') return; const d = Math.atan2(Math.sin(this.a - this.c), Math.cos(this.a - this.c)); if (Math.abs(d) < this.l / 2 + .07) { this.n++; this.se *= -1; sfx.play('bombe_touche', -7, .06); this.va(this.n / this.q.n); this.kb.classList.add('p'); if (this.n >= this.q.n) this.gagne(); else this.zone(); } else { this.rate(); this.n = Math.max(0, this.n - 1); this.va(this.n / this.q.n); this.att = .3; this.zone(); } }
  t_juste(dt) { this.a += this.se * dt * 6.283 * this.q.v * this.v * (1 + .16 * this.n); this.ai.setAttribute('transform', `rotate(${this.a * 57.2958})`); this.kb.classList.remove('p'); this.x = -this.a; }
  // ---------- levier à tirer ----------
  d_force() { this.f = .12; this.tt = 0; this.h.append(this.ja = el('div', 'jau')); this.ja.append(this.ba = el('i')); this.h.append(this.kb = el('kbd', 'gr bat', touche('saut'))); }
  k_force(e) { if (action(e.code) !== 'saut') return; this.f = Math.min(this.f + .086 / this.q.d, 1); sfx.play('bombe_effort', -13, .12); this.m.effort?.(); }
  t_force(dt) { this.tt += dt; this.f = Math.max(this.f - dt * lerp(.20, .35, this.f) * Math.sqrt(this.v), 0); this.ba.style.width = this.f * 100 + '%'; this.x = this.f; this.va(this.f * .96); if (this.f >= .985) { this.x = 1; this.gagne(); } else if (this.tt > 7.5 * this.w) { this.tt = 0; this.f *= .5; this.rate(); } }
  // ---------- fiche à sortir bien droit ----------
  d_stable() { this.px = 0; this.pv = 0; this.pr = 0; this.po = 0; this.pt = 0; this.dg = 0; this.h.append(this.ja = el('div', 'jau')); this.zl = .30 * Math.sqrt(this.w); const u = el('u'); u.style.left = (50 - this.zl * 50) + '%'; u.style.width = this.zl * 100 + '%'; this.ja.append(u, this.cu = el('b')); const d = el('div', 'deux'); d.append(this.kg = el('kbd', 'gr', touche('ga')), this.kd = el('kbd', 'gr', touche('dr'))); this.h.append(d); }
  k_stable() {}
  t_stable(dt) {
    const i = this.m.dir(); if ((this.pt -= dt) < 0) { this.pt = rnd(.45, 1.05); this.po = rnd(1.3, 2.4) * (Math.random() < .5 ? -1 : 1) * this.v; } this.pv += (this.po * .62 + this.px * 1.1 + i * 3.4) * dt; this.pv *= Math.exp(-2.2 * dt); this.px += this.pv * dt; this.x = this.px; this.kg.classList.toggle('p', i < 0); this.kd.classList.toggle('p', i > 0); const ok = Math.abs(this.px) < this.zl; if (ok) this.pr += dt / this.q.d; else { this.pr = Math.max(this.pr - dt * .10, 0); if ((this.dg -= dt) < 0) { this.dg = .16; this.m.crepite(); } }
    this.cu.style.left = 50 + clamp(this.px, -1, 1) * 49 + '%'; this.cu.style.background = ok ? '#fff' : '#ff6a3a'; this.va(this.pr); if (Math.abs(this.px) >= 1) { this.rate(); this.px = this.pv = 0; this.po = 0; this.pt = .6; this.pr = Math.max(this.pr - .15, 0); } if (this.pr >= 1) this.gagne();
  }
  // ---------- ressort à relâcher au bon moment ----------
  d_lache(q) { this.n = 0; const P = lettres(); this.c = P[Math.random() * P.length | 0]; this.h.append(this.ja = el('div', 'jau')); this.ja.append(this.zo = el('u'), this.ba = el('i')); this.ba.style.background = '#ffffffd0'; this.h.append(this.kb = el('kbd', 'gr', this.c)); this.f = 0; this.on = false; this.cible(); }
  cible() { this.l = lerp(.20, .13, this.n / this.q.n) * Math.sqrt(this.w); this.z = rnd(.45, .96 - this.l); this.zo.style.left = this.z * 100 + '%'; this.zo.style.width = this.l * 100 + '%'; }
  k_lache(e, l) { if (l === this.c) { this.on = true; this.ph ||= sfx.play('bombe_tend', -14, .05) || 1; } }
  u_lache(e, l) { if (l !== this.c || !this.on) return; this.on = false; this.ph = 0; const f = this.f; if (f < .12) return; if (f > this.z - .015 && f < this.z + this.l + .015) { this.n++; sfx.play('bombe_touche', -6, .06); this.va(this.n / this.q.n); this.m.effort?.(); this.f = 0; if (this.n >= this.q.n) this.gagne(); else this.cible(); } else this.loupe(); }
  loupe() { this.rate(); this.on = false; this.ph = 0; this.f = 0; this.n = Math.max(0, this.n - 1); this.va(this.n / this.q.n); this.cible(); }
  t_lache(dt) { this.kb.classList.toggle('p', this.on); if (this.on) { this.f += dt * .78 * this.v * (.55 + this.f * .9); if (this.f >= 1) this.loupe(); } else this.f = Math.max(this.f - dt * 3, 0); this.ba.style.width = this.f * 100 + '%'; this.x = this.f; }
  // ---------- commun ----------
  bas(e) { if (this.fin || e.repeat || this.att > 0 && this.q.t !== 'lache') return; this['k_' + this.q.t](e, (e.key || '').toUpperCase()); }
  haut(e) { if (!this.fin) this['u_' + this.q.t]?.(e, (e.key || '').toUpperCase()); }
  tick(dt) { if (this.fin) return; if (this.att > 0) { this.att -= dt; if (this.att > 0) return; } this['t_' + this.q.t](dt); }
}

// Mission « Course à dos de fourmi » : la fourmi galope toute seule, le joueur la dirige à gauche, à droite, saute, glisse, et le fourmilier le poursuit.
// Chaque joueur calcule sa propre course ; l'hôte conduit le fourmilier et décide de ses attaques.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { R, COLORS, TEST, Q, v3, clamp, lerp, smooth, damp, rnd, wrap, rad, fwd, toward, store, tlog } from './core.js';
import { encore } from './world.js'; import { armes, ViewModel } from './actors.js'; import { loadBugs, Zoo } from './bugs.js'; import { Fighter } from './fighter.js'; import { Fx } from './fx.js'; import { sfx } from './sfx.js'; import { held, touche } from './touches.js';
import * as F from './foret.js'; import { Fourmilier, chargeFourmilier, NEZ } from './fourmilier.js'; import { temps } from './missions.js'; import { Corde, Mains, attache, desarme } from './renes.js'; import { Panneaux, Vent } from './panneaux.js';
// vitesses de la fourmi : au galop, avec l'élan ; COUP : temps entre deux coups de langue d'une même salve
const VJ = 40, VE = 58, VB = [36, 38.4, 41], CADENCE = [4.6, 3.4, 2.6], PREVIENT = [1.35, 1.12, .95], COUP = .36, DEGATS = [9, 18, 24], DEPART = 60, MONTE = 3.6, SELLE = 1.86, GLISSE = .62, INTRO = 5.2, ARRIVEE = F.FIN + 14;
const cm = u => u * .5, eul = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), arr = v => [v.x, v.y, v.z].map(x => Math.round(x * 1000) / 1000), vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? v3(...a) : null;
const TERRE = { c: [.16, .11, .07, .5], s0: .3, s1: 1.5, life: .7, v0: 1.5, v1: 4, g: -3, sp: .9 }, GROS = { c: [.20, .15, .10, .5], s0: 1.2, s1: 6, life: 1.1, v0: 3, v1: 9, g: -2, sp: 1.4 }, POLLEN = { c: [1.5, 1.25, .6, .5], s0: .10, s1: .06, life: 4, v0: .2, v1: .8, g: .1, sp: 3 }, MIEL = { c: [5, 2.4, .3, .9], s0: .25, s1: .04, life: .6, v0: 2, v1: 6, g: -8, sp: 2 }, BRUME = { c: [1.1, .95, .55, .55], s0: .07, s1: .05, life: 1.6, v0: .1, v1: .6, g: 0, sp: 3 }, EAUX = { c: [.6, .68, .62, .5], s0: .3, s1: 1.1, life: .6, v0: 3, v1: 7, g: -14, sp: .8 };
const CSS = `#co{position:absolute;inset:0;pointer-events:none}#co .route{position:absolute;left:50%;top:26px;width:min(520px,52vw);height:3px;margin-left:calc(min(520px,52vw)/-2);background:#efeadd40}#co .route i{position:absolute;top:50%;width:11px;height:11px;margin:-5.5px;border-radius:50%;background:var(--c1,#fff);box-shadow:0 0 0 2px #0b0d0c90}#co .route i.f{width:17px;height:17px;margin:-8.5px;border-radius:3px;background:#c8402c;transform:rotate(45deg)}#co .route u{position:absolute;right:-7px;top:-7px;width:14px;height:17px;border-radius:8px 8px 0 0;background:var(--or)}
#co .dist{position:absolute;left:0;right:0;top:44px;text-align:center;font-size:17px;font-variant-numeric:tabular-nums;text-shadow:0 1px 4px #000a}#co .dist.p{color:#ff8a6b;font-weight:700}
#co .elan{position:absolute;left:30px;bottom:92px;width:190px}#co .elan span{font-size:13px;color:var(--ink);text-shadow:0 1px 3px #000a}#co .elan div{height:4px;background:#0007;margin-top:3px}#co .elan i{display:block;height:100%;background:var(--or)}
#co .al{position:absolute;left:0;right:0;top:25%;text-align:center;font-size:40px;font-weight:750;color:#fff;text-shadow:0 2px 14px #000c;opacity:0;transition:opacity .12s}#co .al.on{opacity:1}#co .al small{display:block;font-size:16px;font-weight:500}#co .bord{position:absolute;inset:0;box-shadow:inset 0 0 160px 30px #7a1206;opacity:0}#co .nom{position:absolute;left:0;top:0;font-size:14px;font-weight:650;text-shadow:0 1px 3px #000c}
#hud.co #score,#hud.co #clock,#hud.co #ammo,#hud.co #arms,#hud.co #cross{display:none}`;
let HDR = null;
export class Course {
  constructor(G, m) {
    this.G = G; this.lvl = clamp(m.lvl | 0, 0, 2); this.key = m.co; this.sc = new THREE.Scene(); this.P = new Map(); this.etat = 'charge'; this.t = 0; this.acc = 0; this.net = 0; this.vue3 = false; this.arriere = false; this.dyaw = 0; this.gagne = false;
    const moi = this; this.px = { scene: this.sc, frozen: true, mi: null, rd: null, dead: [], only() {}, armed() { G.ui.drawArms(); }, world: { eau: null, ray: (o, d, far) => moi.rayon(o, d, far) }, shot() {}, lance() {} };
  }
  async charge(pl) {
    const G = this.G, qual = this.qual = clamp(+Q.get('q') || store.get('qual', 1), 0, 2); const [hdr] = await Promise.all([HDR ||= encore(() => new HDRLoader().loadAsync('assets/garden_nook.hdr'), 'garden_nook').then(h => { h.mapping = THREE.EquirectangularReflectionMapping; return h; }), F.charge(), chargeFourmilier(), armes(), loadBugs(['fourmi'])]); if (this.mort) return;
    this.hdr = hdr; this.jour = new F.Jour(this.sc, hdr, qual); this.foret = new F.Foret(this.sc, this.lvl); this.bete = new Fourmilier(this.sc, qual); this.zoo = new Zoo(this.sc); this.pan = new Panneaux(this.sc); this.air = new Vent(this.sc); this.fx = new Fx(this.sc); this.flash = new THREE.PointLight(0xffb060, 0, 12); this.sc.add(this.flash);
    this.old = { fx: G.fx, flash: G.flash, ex: G.r.toneMappingExposure, rj: G.rj }; G.fx = this.fx; G.flash = this.flash; G.r.toneMappingExposure = .95; for (const p of pl) this.ajoute(p);
    this.B = { s: DEPART - 88, x: 0, v: 0, tx: 0, ty: 14, lent: 0, att: 4, bite: 0, haut: 0 };
    this.st = document.createElement('style'); this.st.textContent = CSS; document.head.append(this.st); const h = this.h = document.createElement('div'); h.id = 'co'; h.innerHTML = '<div class="bord"></div><div class="route"><u></u><i class="f"></i></div><div class="dist"></div><div class="elan"><span></span><div><i></i></div></div><div class="al"></div>'; document.getElementById('hud').append(h); document.getElementById('hud').classList.add('co'); this.e = Object.fromEntries(['bord', 'route', 'dist', 'elan', 'al'].map(k => [k, h.querySelector('.' + k)])); this.e.f = h.querySelector('.f'); this.e.elan.firstChild.textContent = `Élan (${touche('course')})`;
    this.pts = new Map(); for (const p of this.P.values()) { const i = document.createElement('i'); i.style.setProperty('--c1', COLORS[p.f.slot]); this.e.route.append(i); this.pts.set(p.id, i); if (p !== this.moi) { p.nom = document.createElement('div'); p.nom.className = 'nom'; p.nom.style.color = COLORS[p.f.slot]; p.nom.textContent = p.f.name; h.append(p.nom); } }
    this.ku = e => { if (e.code === 'KeyV' && !e.repeat && !e.target.matches?.('input,select')) this.vue(!this.vue3); }; addEventListener('keydown', this.ku);
    // préparation des programmes et premières images sous l'écran de chargement
    this.foret.avance(DEPART, true, qual); this.tableau(.016); this.mains.pose(.016, { tour: 0, elan: 0, pas: 0, choc: 0, vu: true }, G.cam, G.vcam, this.moi.b); this.pan.barre.visible = true; for (const q of this.pan.L) q.g.visible = true; const go = () => { this.pc = G.r.compileAsync(this.sc, G.cam); }; G.im ? G.im.avant(go) : go(); await this.pc.catch(() => {}); if (this.mort) return; for (const y of [0, Math.PI]) { G.cam.position.copy(F.point(DEPART, 0, 5)); G.cam.rotation.set(0, F.cap(DEPART) + y, 0, 'YXZ'); G.cam.updateMatrixWorld(); this.jour.suit(G.cam.position, fwd(y, 0)); this.image(); }
    this.moi.f.view.rig.updateMatrix(); this.etat = 'attente';
  }
  ajoute(p) {
    if (this.P.has(p.id) || !Number.isInteger(p.s) || p.s < 0 || p.s >= R.MAX) return; const G = this.G, k = p.id === G.me ? 'local' : 'remote', f = new Fighter(this.px, p.id, p.s, String(p.n).slice(0, 14), k), n = this.P.size, q = { id: p.id, f, s: DEPART - Math.floor(n / 4) * 7, x: [0, -5.5, 5.5, -10.5][n % 4], y: 0, vy: 0, vs: 0, vx: 0, h: 0, gl: 0, gk: 0, sol: true, elan: .5, choc: 0, im: 0, dir: 0, mort: 0, arrive: 0, b: { T: { sp: 'fourmi', s: MONTE }, p: v3(), q: new THREE.Quaternion(), v: v3(), id: n, st: 'marche', stT: 0, ph: n * .37 } };
    f.setKit(p.k); f.renes = true; if (f.model) { desarme(f.model.rig); q.c = [0, 1].map(() => new Corde(this.sc, .045, .3)); } G.fighters.set(p.id, f); if (k === 'local') { this.moi = q; G.my = f; f.view = G.view = new ViewModel(f); const V = f.view; V.scene.environment = this.hdr; V.scene.environmentIntensity = .55; V.sun.color.setHex(0xffd9a0); V.sun.intensity = 5; this.mains = new Mains(V); } q.y = F.sol(q.s, q.x); f.place(F.point(q.s, q.x, q.y + SELLE), F.cap(q.s)); f.protect = 0; this.P.set(p.id, q);
  }
  // ---------- sol ----------
  rayon(o, d, far = 260) {
    const s0 = this.moi?.s || 0; let [s, x] = F.versSX(o, s0); if (d.y < -.95) { const y = F.sol(s, x), l = (o.y - y) / -d.y; return l > 0 && l < far ? { d: l, p: o.clone().addScaledVector(d, l), n: v3(0, 1, 0), surf: 'dirt' } : null; }
    const p = v3(); let a = 0; const M = Math.min(far, 240); for (let t = 1.5; t <= M; t += Math.max(1.5, t * .06)) { p.copy(o).addScaledVector(d, t); if (p.y > 40 && d.y > 0) return null; [s, x] = F.versSX(p, s); if (p.y < F.sol(s, x)) { let b = t; for (let i = 0; i < 6; i++) { const c = (a + b) / 2; p.copy(o).addScaledVector(d, c); const [u, w] = F.versSX(p, s); p.y < F.sol(u, w) ? b = c : a = c; } p.copy(o).addScaledVector(d, b); return { d: b, p, n: v3(0, 1, 0), surf: 'dirt' }; } a = t; } return null;
  }
  // ---------- réseau ----------
  envoie(m, vite) { m.t = 'co'; const n = this.G.net; this.G.isHost ? n.all(m, vite) : n.to(0, m, vite); }
  tous(m) { this.envoie(m); this.applique(m); }
  hello(id) { if (this.etat === 'jeu' || this.etat === 'intro') this.G.net.to(id, { t: 'co', k: 'c', s: Math.max(INTRO - this.ti, .1) }); }
  recu(de, m) {
    if (this.G.isHost) { if (!['e', 'm', 'w'].includes(m.k)) return; if ((m.k === 'e' ? m.d?.[0] : m.id) !== de) return; this.G.net.all(m, m.k === 'e', de); }
    this.applique(m);
  }
  applique(m) {
    if (!this.B) return; const G = this.G, p = this.P.get(m.id), B = this.B;
    if (m.k === 'e') { const d = m.d, q = Array.isArray(d) && d.length === 11 && d.every(Number.isFinite) && this.P.get(d[0]); if (q && q !== this.moi) { if (q.r) q.r.d = d; else { q.r = { d }; q.s = d[1]; q.x = d[2]; } q.r.s = d[1]; q.r.x = d[2]; q.f.hp = d[9]; } }
    else if (m.k === 'b') { const d = m.d; if (!G.isHost && Array.isArray(d) && d.every(Number.isFinite)) { this.r = d; } }
    else if (m.k === 'c') { this.etat = 'intro'; this.ti = INTRO - m.s; this.px.frozen = true; G.ui.msg(); sfx.at('b_roar', this.bete.nez, 2, 30, .02); }
    else if (m.k === 'a') { if (!Array.isArray(m.T) || !m.T.length || !m.T.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite))) return; this.A = { ty: m.y, id: m.id, sg: m.g, w: m.w, h: !!m.h, T: m.T.slice(0, 5), i: -1, t: 0, a: v3(), k: 0 }; sfx.at('b_hiss', this.bete.nez, -1, 22, .05); }
    else if (m.k === 'm') { if (!p || p.mort) return; p.mort = 1e-6; p.f.alive = false; this.A = { ty: 3, id: m.id, t: 0, a: v3(), k: 1, w: 0 }; p.de = p.b.p.clone(); sfx.at('b_bite', p.b.p, 2, 14, .05); sfx.at('b_splat', this.bete.nez, 0, 18, .05); if (p === this.moi) { G.ui.msg(); document.getElementById('hurt').style.opacity = 0; G.shake(1); } }
    else if (m.k === 'w') { if (!p || p.arrive) return; p.arrive = this.t; if (p !== this.moi) this.dit(`${p.f.name} est au nid !`, '', 1.6); }
    else if (m.k === 'z') this.finit(!!m.g, m.s);
  }
  part(id) { const p = this.P.get(id); if (!p) return; p.f.remove(); p.c?.forEach(c => c.remove()); p.nom?.remove(); this.pts?.get(id)?.remove(); this.P.delete(id); }
  finit(g, s) { if (this.etat === 'fin') return; const G = this.G; this.etat = 'fin'; this.gagne = g; G.phase = 'end'; this.px.frozen = true; this.mus?.fin(1.5); this.souffle?.fin(1); this.e.al.className = 'al'; if (g) { const D = store.get('cou', {}), a = D[this.key]; if (this.moi.arrive && (!a || this.lvl > a[0] || this.lvl === a[0] && s < a[1])) { D[this.key] = [this.lvl, s]; store.set('cou', D); } } G.ui.fin(g ? 5200 : 2600); G.ui.msg(g ? 'Sain et sauf' : 'Avalé tout cru', g ? `Tu es au nid en ${temps(s)}.`.replace('Tu es', this.moi.arrive ? 'Tu es' : 'L\'équipe est') : `Le fourmilier t'a rattrapé à ${Math.max(0, Math.round(cm(F.FIN - this.moi.s) / 100 * 10) / 10).toLocaleString('fr')} m du nid.`, true); sfx.play(g ? 'win' : 'lose', -10); tlog('FIN COURSE', g, s); }
  dit(a, b = '', d = 1) { this.e.al.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; this.e.al.append(s); } this.e.al.className = 'al on'; this.alT = d; }
  // ---------- ma fourmi ----------
  galope(p, dt) {
    const G = this.G, f = p.f, K = G.keys; let ix = f.ix, bas = f.iz > .3 || f.icrouch, ht = f.iz < -.3, el = f.isprint; if (p.auto) { ix = p.auto.x; bas = p.auto.bas; ht = false; el = p.auto.el; if (p.auto.saut) f.jump = true; } const sec = !p.arrive;
    // haut : saute, bas : glisse, à chaque nouvel appui
    if (ht && !p.ht) f.jump = true; p.ht = ht; if (bas && !p.bas) p.gi = .2; p.bas = bas;
    if (p.arrive) { ix = clamp(-p.x * .4, -1, 1); el = false; p.gi = 0; f.jump = false; }
    p.im = Math.max(p.im - dt, 0); p.choc = Math.max(p.choc - dt, 0); const fond = F.sol(p.s, p.x), eau = fond < F.EAU - .8, gr = Math.max(fond, F.EAU - 1.1); let V = VJ; p.el = el && p.elan > .01 && !p.choc; if (p.el) { V = VE; p.elan = Math.max(p.elan - .27 * dt, 0); } else p.elan = Math.min(p.elan + .028 * dt, 1); if (p.gl > 0) V += 5; if (eau) V = 22; if (p.choc) V *= .5; if (p.arrive) V = p.s > F.FIN + 34 ? 0 : 26;
    p.vs = lerp(p.vs, V, damp(p.vs > V ? 5 : 2.4, dt)); p.vx = lerp(p.vx, ix * (eau ? 13 : p.gl > 0 ? 19 : 25), damp(p.sol ? 12 : 4, dt)); const D = F.demi(p.s) - 1.2, c0 = F.cap(p.s); p.s += p.vs * dt; p.x += p.vx * dt; const pv = F.pont(p.s); if (Math.abs(p.x) > D) { p.x = clamp(p.x, -D, D); if (Math.abs(p.vx) > 9 && p.sol) p.vs *= 1 - .8 * dt; p.vx *= .5; }
    // la vue tourne avec le chemin
    f.yaw = wrap(f.yaw + F.cap(p.s) - c0);
    if (f.jump) { p.js = .14; f.jump = false; } p.js = (p.js || 0) - dt; if (p.js > 0 && p.sol && !p.choc && sec) { p.js = 0; p.gl = 0; p.vy = eau ? 13 : 18; p.sol = false; p.saut = this.t; sfx.play('b_leap', -16, .08); f.view.jump(); }
    if (p.sol) { p.y = lerp(p.y, gr, damp(26, dt)); if (gr < p.y - 1.4) { p.sol = false; p.vy = 0; } } else { p.vy -= 62 * dt; p.y += p.vy * dt; if (p.y <= gr && p.vy < 0) { p.y = gr; p.sol = true; f.view.land(-p.vy * .5); sfx.play(eau ? 'plouf' : 'land', eau ? -8 : -15, .08); this.fx.a.emit(10, F.point(p.s, p.x, gr + .2), v3(0, 1, 0), eau ? EAUX : TERRE); p.vy = 0; } }
    // glissade : ventre à terre ; en l'air, la fourmi plonge d'abord vers le sol
    p.gi = Math.max((p.gi || 0) - dt, 0); if (p.gi && !p.sol) { p.gi = .2; p.vy = Math.min(p.vy, -36); } if (p.gi && p.sol && !p.choc && !(p.gl > 0) && sec) { p.gi = 0; p.gl = GLISSE; p.gt = 0; f.view.slid(); sfx.play('slide', -9, .06); }
    if (p.gl > 0) { p.gt += dt; p.gl -= dt; if (bas && p.gt < 1.15) p.gl = Math.max(p.gl, .04); if (!p.sol || p.choc) p.gl = 0; if (Math.random() < dt * 60) this.fx.a.emit(1, F.point(p.s - 1.5, p.x + rnd(-1.2, 1.2), gr + .2), v3(0, .7, 0), eau ? EAUX : TERRE); }
    if (eau && p.sol && Math.random() < dt * 22) this.fx.a.emit(2, F.point(p.s, p.x, F.EAU + .3), v3(0, 1, 0), EAUX); p.h = p.y - gr;
    // sans coup reçu depuis un moment, la vie remonte doucement
    p.calme = (p.calme || 0) + dt; if (p.calme > 5 && f.hp < f.max && (p.soin = (p.soin || 0) + dt * [5, 2.8, 1.8][this.lvl]) > 1) { f.hp = Math.min(f.hp + 1, f.max); p.soin = 0; }
    if (!p.im && sec) this.foret.obstacles(p.s, o => {
      if (p.im || Math.abs(o.s - p.s) > 9) return; const dx = p.x - o.x; let ds = p.s - o.s, haut = o.h;
      if (o.t === 'basse') { if (Math.abs(ds) < 1.1 && !(p.gl > 0)) this.trebuche(p, 6); return; }
      if (o.t === 'racine') { if (Math.abs(ds) < 1.3 && p.y < F.haut(o.s, 0) + o.h - .35) this.trebuche(p, 5); return; }
      if (o.plat) { if (Math.abs(dx) > o.r) return; ds -= Math.tan(o.a) * dx; if (Math.abs(ds) < 1.2 && p.y < F.haut(o.s, o.x) + haut - .3) this.trebuche(p, 4); return; }
      const l = Math.hypot(dx, ds), r = o.r + 1; if (l > r || p.y > F.haut(o.s, o.x) + haut - .2) return; if (Math.abs(dx) < r * .62 && ds < 0) { this.trebuche(p, 7); p.vx = (dx >= 0 ? 1 : -1) * 20; p.sx = Math.sign(dx) || 1; } else { p.x += Math.sign(dx) * (r - l) * .7; p.vx = Math.sign(dx) * Math.max(Math.abs(p.vx), 5); p.vs *= 1 - 2 * dt; }
    });
    if (p.sx) { p.x = clamp(p.x + p.sx * 14 * dt, -D, D); if (p.im < .75) p.sx = 0; }
    this.foret.prend(p.s, p.x, p.h, g => { p.elan = Math.min(p.elan + .13, 1); if (f.hp < f.max) { f.hp = Math.min(f.hp + 5, f.max); G.ui.healed(5); } sfx.play('b_heal', -17, .08); this.fx.b.emit(12, F.point(g.s, g.x, F.sol(g.s, g.x) + 1.2), v3(0, 1, 0), MIEL); });
    if (p.s >= ARRIVEE && !p.arrive) { this.envoie({ k: 'w', id: p.id }); this.applique({ k: 'w', id: p.id }); }
  }
  trebuche(p, a) { p.im = 1.15; p.choc = .5; p.vs *= .45; p.vy = 7; p.gl = p.gi = 0; p.sol = false; p.fl = 1; this.G.shake(.9); a = Math.round(a * [.7, .85, 1][this.lvl]); p.f.view.land(9); sfx.play('body', -8, .08); this.fx.a.emit(16, F.point(p.s, p.x, p.y + .4), v3(0, 1, 0), TERRE); this.blesse(p, a); }
  blesse(p, a) { const f = p.f; if (p.mort || p.arrive || this.etat !== 'jeu' || this.dieu) return; p.calme = 0; f.hp = Math.max(f.hp - a, 0); this.G.ui.hurt({ vis: this.bete.nez }); if (!f.hp) { const m = { k: 'm', id: p.id }; this.envoie(m); this.applique(m); } }
  // ---------- le fourmilier ----------
  conduit(dt) {
    const B = this.B, V = [...this.P.values()].filter(p => !p.mort && !p.arrive), G = this.G; if (!V.length) { const fin = Math.min(F.FIN + 8, this.gagne || [...this.P.values()].some(p => p.arrive) ? 1e9 : B.s + 1); B.v = lerp(B.v, B.s < fin - 1 ? 40 : 0, damp(3, dt)); B.s = Math.min(B.s + B.v * dt, F.FIN + 8); return; }
    const c = V.reduce((a, b) => b.s < a.s ? b : a), e = c.s - B.s, pr = clamp(c.s / F.FIN, 0, 1); let v = VB[this.lvl] + 1.6 * pr + (e > 62 ? Math.min((e - 62) * .45, 18) : 0) - (e < 16 ? 2 : 0); if ((B.lent = Math.max(B.lent - dt, 0)) > 0) v -= 9; if (this.A && this.A.ty < 3) v -= 2; v -= [9, 7, 4][this.lvl] * (1 - smooth(4, 18, this.t)); /* il se met en jambes */ B.v = lerp(B.v, v, damp(2.4, dt)); B.s = Math.min(B.s + B.v * dt, F.FIN + 8); const cote = B.s > F.CREUX[0] - 75 && B.s - NEZ < F.CREUX[1] - 25; /* il contourne le rondin creux */ B.x = lerp(B.x, cote ? 40 : clamp(c.x * .55, -6, 6) * (B.s > F.FIN - 70 ? 0 : 1), damp(cote ? 1.8 : 1.4, dt)); B.ci = c.id;
    B.att -= dt; const libre = !cote && !this.A && this.etat === 'jeu'; if (libre && B.att <= 0 && e < 78 && e > 8) {
      const L = V.filter(p => p.s - B.s < 78), q = L[Math.floor(Math.random() * L.length)], w = PREVIENT[this.lvl], v = Math.max(q.vs, VJ * .8), s0 = q.s + v * (w + .13), bal = pr > .12 && Math.random() < .34 + .12 * this.lvl && !F.pont(s0) && (s0 < F.CREUX[0] - 40 || s0 > F.CREUX[1] + 40), m = { k: 'a', id: q.id, y: bal ? 2 : 1, g: Math.random() < .5 ? 1 : -1, w, h: +(Math.random() < .5) }, ar = x => Math.round(x * 100) / 100;
      // les panneaux sont posés tout de suite, là où le joueur sera quand la langue tombera
      if (bal) { let s = s0; this.foret.obstacles(s, o => { if ((o.t === 'racine' || o.t === 'basse' || o.plat) && Math.abs(o.s - s) < 13) s = o.s + 13; }); m.T = [[ar(s), 0]]; } else { const n = 1 + (Math.random() < .25 + .5 * pr + .1 * this.lvl) + (Math.random() < .6 * pr * this.lvl / 2 + .1); let x = q.x + q.vx * .12; m.T = []; for (let i = 0; i < n; i++) { const s = s0 + v * COUP * i, D = F.demi(s) - 2; x = clamp(x, -D, D); m.T.push([ar(s), ar(x)]); x += (x > D * .4 ? -1 : x < -D * .4 ? 1 : Math.random() < .5 ? -1 : 1) * rnd(4.5, 8); } }
      B.att = CADENCE[this.lvl] * (1.12 - .34 * pr) * rnd(.8, 1.25) + 1; this.tous(m);
    }
    B.bite -= dt;
  }
  // la langue, jouée chez tout le monde ; chacun juge s'il est touché
  langue(dt) {
    const A = this.A; if (!A) return null; A.t += dt; const p = this.P.get(A.id), M = this.moi, n = this.bete.nez; if (!p) { this.A = null; return null; }
    if (A.ty === 3) { const k = smooth(.25, 1.15, A.t); A.k = 1; p.mort += dt; A.a.copy(p.de).lerp(n, k); A.a.y += 3 * Math.sin(k * Math.PI); p.b.p.copy(A.a); if (A.t > 1.2) { p.parti = true; this.A = null; this.bete.flash = 0; return null; } return { a: A.a, k: 1 }; }
    const n1 = A.T.length, bal = A.ty === 2, u0 = A.t - A.w, i = bal ? 0 : clamp(Math.floor(u0 / COUP), 0, n1 - 1), u = u0 - i * COUP, [s, x0] = A.T[i];
    if (u0 < 0) { F.point(this.B.s + 9, this.B.x, 5 + 2 * Math.sin(A.t * 30), A.a); return { a: A.a, k: .5 + .5 * Math.sin(A.t * 22) }; }
    if (A.i !== i) { A.i = i; A.poc = false; sfx.at('b_spit', n, 3, 30, .08); this.G.shake(.3); }
    const D = Math.min(F.demi(s), 14), x = bal ? -A.sg * D + A.sg * 2 * D * smooth(.02, .27, u) : x0, h = bal ? A.h ? 3 : .7 : 1.2; A.k = u < .07 ? .4 + u / .07 * .6 : u < (bal ? .30 : .21) ? 1 : Math.max(1 - (u - (bal ? .30 : .21)) / (i < n1 - 1 ? .26 : .3), 0); const fr = bal ? u < .30 : u > .05 && u < .21; F.point(s, x, F.sol(s, x) + h, A.a);
    if (!bal && u > .06 && !A.poc) { A.poc = true; this.fx.a.emit(16, A.a, v3(0, 1, 0), TERRE); this.fx.a.emit(4, A.a, v3(0, 1, 0), GROS); sfx.at('b_splat', A.a, 0, 12, .08); this.G.shake(clamp(12 / A.a.distanceTo(this.G.cam.position), 0, .5)); } if (bal && fr && Math.random() < dt * 60) this.fx.a.emit(2, A.a, v3(0, 1, 0), TERRE);
    // en l'air on passe au-dessus du coup bas, ventre à terre on passe sous le coup haut
    const pris = bal ? A.h ? !(M.gl > 0) : M.h < 1 : Math.abs(M.x - x) < 2.5 && M.h < 2.9; if (fr && A.fait !== i && !M.mort && !M.arrive && this.etat === 'jeu' && pris && Math.abs(M.s - s) < 3) { A.fait = i; M.choc = .6; M.vs *= .5; M.gl = 0; M.im = Math.max(M.im, .5); M.fl = 1; this.G.shake(1.1); sfx.play('b_bite', -4, .06); this.blesse(M, DEGATS[this.lvl]); }
    if (i === n1 - 1 && A.k <= 0) { this.A = null; this.B.lent = .8; } return { a: A.a, k: A.k };
  }
  // ---------- boucle ----------
  frame(dt, now) {
    const G = this.G; if (this.etat === 'charge' || !this.moi) return; if (dt) G.adapt(dt * 1000); dt = Math.min(dt, .05); const M = this.moi, f = M.f, halte = G.ui.halte(); if (!halte) {
      if (this.etat === 'attente') { this.att = (this.att || 0) + dt; if (G.isHost && ([...this.P.keys()].every(i => G.ready.has(i)) || this.att > 25)) this.tous({ k: 'c', s: INTRO }); else if (!G.isHost || this.P.size > 1) G.ui.msg('En attente des autres joueurs'); }
      if (this.etat === 'intro') { const a = this.ti; this.ti += dt; const n = Math.ceil(INTRO - this.ti); if (n !== Math.ceil(INTRO - a) && n > 0 && n <= 3) { G.ui.msg(String(n), n > 1 ? 'Accroche-toi' : 'Fonce !', true); sfx.play('tick', -12); } if (this.ti >= INTRO) { this.etat = 'jeu'; this.px.frozen = false; this.t = 0; G.ui.msg('Fuis !', 'Rejoins le nid avant qu\'il ne t\'attrape', true); setTimeout(() => this.etat === 'jeu' && !this.mort && G.ui.msg(), 2200); sfx.play('go', -10); this.mus = sfx.nappe('h_traque', -11, 1.5, true); this.amb = sfx.nappe('ambience', -20, 2, true); this.souffle = sfx.vent(); } }
      G.input(); const jeu = this.etat === 'jeu'; if (jeu) this.t += dt; if (!jeu) { f.jump = false; f.ifire = false; }
      const ar = jeu && !M.mort && !M.arrive && held(G.keys, 'use'); if (ar !== this.arriere) { this.arriere = ar; f.yaw = wrap(f.yaw + Math.PI); f.pitch *= -.3; this.dyaw = wrap(this.dyaw + Math.PI); } this.dyaw *= Math.exp(-13 * dt); if (Math.abs(this.dyaw) < .002) this.dyaw = 0;
      this.pilote?.(M, dt); if ((jeu || this.etat === 'fin') && !M.mort) for (let i = 0, n = Math.ceil(dt / .012); i < n; i++) this.galope(M, dt / n);
      f.iads = f.ifire = false; if (!M.mort && !M.arrive) { f.v.copy(M.b.v); f.slide = 1; f.crouch = 1; f.sprint = 0; f.iprone = false; f.grounded = true; f.eye = 1.02; f.p.copy(f.vis); }
      for (const p of this.P.values()) if (p !== M && p.r && !p.mort) { const d = p.r.d; p.r.s += d[4] * dt; p.r.x += d[5] * dt; const k = damp(11, dt); if (Math.abs(p.r.s - p.s) > 25) p.s = p.r.s; p.s = lerp(p.s + d[4] * dt, p.r.s, k); p.x = lerp(p.x, p.r.x, k); p.vs = d[4]; p.vx = d[5]; p.h = lerp(p.h, d[3], k); p.y = Math.max(F.sol(p.s, p.x), F.EAU - 1.1) + p.h; p.sol = p.h < .2; p.f.yaw = wrap(p.f.yaw + wrap(d[6] - p.f.yaw) * k); p.f.pitch = lerp(p.f.pitch, d[7], k); p.choc = d[10] & 1 ? .2 : 0; p.gl = d[10] & 2 ? .1 : 0; }
      if (M.arrive && !this.retour && M.s > F.FIN + 28) this.retour = this.t || 1;
      if (jeu && G.isHost) { this.conduit(dt); if (!this.zt && this.P.size && [...this.P.values()].every(p => p.arrive && this.t - p.arrive > 1.2 || p.mort > 0 && p.parti && (p.mt = (p.mt || 0) + dt) > 1)) { this.zt = 1; this.tous({ k: 'z', g: [...this.P.values()].some(p => p.arrive), s: Math.max(...[...this.P.values()].map(p => p.arrive), 0) || this.t }); } }
      else if (this.etat === 'fin' && G.isHost) this.conduit(dt); else if (this.r) { const B = this.B; B.v = this.r[2]; this.r[0] += this.r[2] * dt; B.s = lerp(B.s + B.v * dt, this.r[0], damp(6, dt)); B.x = lerp(B.x, this.r[1], damp(6, dt)); }
      this.net -= dt; if (this.net <= 0 && G.lob?.code) { this.net = 1 / 25; const r = x => Math.round(x * 1000) / 1000; if (!M.mort) this.envoie({ k: 'e', d: [M.id, r(M.s), r(M.x), r(M.h), r(M.vs), r(M.vx), r(f.aimYaw()), r(f.aimPitch()), f.w, f.hp, (M.choc > 0 ? 1 : 0) | (M.gl > 0 ? 2 : 0)] }, true); if (G.isHost) this.envoie({ k: 'b', d: [this.B.s, this.B.x, this.B.v].map(r) }, true); }
      this.tableau(dt);
    }
    this.camera(halte ? 0 : dt); this.image(); if (!M.mort && !this.retour && !this.vue3 && this.etat !== 'attente' && !(this.etat === 'intro' && this.ti < 3) ) { const V = f.view, v = f.v.clone(), r = G.r; f.v.copy(fwd(f.yaw, 0)).multiplyScalar(M.sol ? 5 : 1); f.slide = 0; f.crouch = 0; V.update(halte ? 0 : dt, now / 1000); f.v.copy(v); f.slide = 1; this.mains.pose(halte ? 0 : dt, { tour: M.vx / 22, saut: !M.sol, glisse: M.gl > 0, elan: M.el ? 1 : 0, pas: M.b.ph || 0, choc: M.choc > 0 ? 1 : 0, vu: true }, G.cam, G.vcam, M.b); const q = G.cam.quaternion.clone().invert(); V.sun.position.copy(this.jour.d).applyQuaternion(q); V.scene.environmentRotation.setFromQuaternion(q); r.clearDepth(); r.render(V.scene, G.vcam); }
    G.ui.hudTick(dt); this.hud(dt); document.getElementById('hud').classList.toggle('intro', this.etat === 'attente' || this.etat === 'intro');
  }
  // pose tout le monde : fourmis, cavaliers, fourmilier, effets
  tableau(dt) {
    const G = this.G, B = this.B, M = this.moi, T = this.t; F.VOILE.h.value += dt; this.zoo.begin();
    for (const p of this.P.values()) {
      const b = p.b, f = p.f, a = F.cap(p.s); p.dir = lerp(p.dir, clamp(-p.vx * .021, -.5, .5), damp(12, dt)); p.gk = lerp(p.gk, p.gl > 0 ? 1 : 0, damp(16, dt)); if (!p.mort) { const y = p.y; F.point(p.s, p.x, y, b.p); const pe = p.sol ? Math.atan2(F.sol(p.s + 1.6, p.x) - F.sol(p.s - 1.6, p.x), 3.2) : clamp(p.vy * .020, -.38, .38), ro = p.sol ? Math.atan2(F.sol(p.s, p.x + 1.2) - F.sol(p.s, p.x - 1.2), 2.4) : 0; b.q.slerp(eul(pe, a + p.dir, ro * .7 + p.dir * .5), damp(14, dt)); const d = fwd(a, 0); b.v.copy(d).multiplyScalar(p.vs).add(v3(Math.cos(a) * p.vx, 0, -Math.sin(a) * p.vx)); }
      p.fl = b.fl = Math.max((p.fl || 0) - dt * 4, 0) * .15; b.st = p.mort ? 'stun' : p.gl > 0 ? 'glisse' : 'marche'; if (!p.parti) this.zoo.draw(b, dt, this.px.world, false); else if (f.model) f.model.g.visible = false;
      const g = Math.sin((b.ph || 0) * 12.57) * .09 * clamp(p.vs / 20, 0, 1); f.vis.copy(b.p).addScaledVector(v3(0, 1, 0).applyQuaternion(b.q), SELLE - .85 * p.gk + (p.sol ? g : .1)).addScaledVector(fwd(a + p.dir, 0), -.1); f.grounded = true; f.crouch = 1; f.slide = 1; f.eye = 1.02 - .40 * p.gk; if (f.model && !p.parti) { const v = f.v.clone(); f.v.set(0, 0, 0); f.model.pose(dt); f.v.copy(v); } this.cordes(p);
      if (!p.mort && p.sol && p.vs > 12 && Math.random() < dt * 60) this.fx.a.emit(1, b.p.clone().addScaledVector(b.v, -.06).add(v3(rnd(-.8, .8), .2, rnd(-.8, .8))), v3(0, .8, 0), TERRE); if (!p.mort && p.sol && p.vs > 5 && (p.gal = (p.gal || 0) + p.vs * dt) > 4.6) { p.gal = 0; sfx.at('b_step', b.p, p === M ? -20 : -10, 5, .12); }
    }
    this.zoo.end();
    const L = this.langue(dt), A = this.A, c = this.P.get(B.ci) || M, intro = this.etat === 'intro' || this.etat === 'attente', fin = this.etat === 'fin' || M.arrive && B.s > F.FIN - 10; let tx = c.x, ty = 5 + 1.5 * Math.sin(T * .8), vif = 2.6, fixe = 0; if (A) { tx = A.ty === 2 ? A.sg * 9 * (smooth(.02, .27, A.t - A.w) - .5) * 2 : A.T ? A.T[Math.max(A.i, 0)][1] : c.x; ty = 4; vif = 7; fixe = 1; } if (intro) { ty = 26 - 20 * smooth(1.2, 3.4, this.ti || 0); tx = 0; } if (fin) { tx = 0; ty = 4.2; }
    if (this.etat === 'intro') B.v = 0, B.s = lerp(DEPART - 88, DEPART - 46, smooth(.6, INTRO, this.ti)); const by = this.bete, vb = this.etat === 'intro' ? 12 : B.v; by.s = B.s; by.x = B.x; let lg = L; if (fin && !L && this.retour) { const k = .5 + .5 * Math.sin(T * 5 + this.F0); this.ft = (this.ft || 0) + dt; lg = { a: F.point(F.FIN + 19 + 2 * Math.sin(this.ft * 1.7), 1.8 * Math.sin(this.ft * 2.3), 1.6 + Math.sin(this.ft * 3)), k: clamp(.55 + .5 * Math.sin(this.ft * 4), 0, 1) }; }
    by.tick(dt, { v: vb, tx, ty, vif, fixe, recul: 0, secoue: B.lent > .3 ? .4 : 0, langue: lg });
    // il fracasse les branches basses que l'on a passées en glissant
    if (this.bs0 !== undefined) this.foret.obstacles(B.s, o => { if ((o.t === 'basse' || o.t === 'arche') && o.s > this.bs0 && o.s <= B.s) { const q = F.point(o.s, 0, 6); this.fx.a.emit(26, q, v3(0, .6, 0), GROS); sfx.at('b_slam', q, 2, 22, .15); sfx.at('body', q, 2, 22, .2); G.shake(clamp(26 / q.distanceTo(G.cam.position), 0, .7)); } }); this.bs0 = B.s;
    // panneaux là où la langue va tomber ; ils bipent pour celui qui est visé
    if (this.pan.tick(dt, this.etat === 'jeu' ? this.A : null, i => this.A.w + i * COUP + .06, G.cam) && this.A?.id === M.id) sfx.play('tick', -13, .02);
    this.air.tick(dt, M.s, M.mort || this.vue3 && 0 ? 0 : M.vs, M.y + 1.5); this.souffle?.cale(this.etat === 'jeu' && !M.mort ? clamp(M.vs / VE, 0, 1.1) : 0);
    if (M.vs > 20 && !M.mort) for (let i = Math.random() < dt * 80 ? 2 : 1; i > 0; i--) this.fx.b.emit(1, F.point(M.s + rnd(18, 70), M.x + rnd(-14, 14), M.y + rnd(.6, 9)), v3(0, .2, 0), BRUME);
    if (by.pas) for (const q of by.pas) { const d = q.distanceTo(G.cam.position); sfx.at('b_slam', q, -5, 16, .12); G.shake(clamp(14 / d, 0, .42)); this.fx.a.emit(9, q, v3(0, .8, 0), GROS); }
    if (Math.random() < dt * 14) this.fx.b.emit(1, G.cam.position.clone().add(fwd(rnd(6.28), 0).multiplyScalar(rnd(4, 26))).add(v3(0, rnd(-2, 9), 0)), v3(.2, .2, 0), POLLEN);
    this.foret.avance(M.mort && this.suivi ? this.suivi.s : M.s, false, this.qual); this.foret.gouttes(F.VOILE.h.value); this.flash.intensity = Math.max(this.flash.intensity - dt * 260, 0); this.fx.tick(dt, this.px.world, G.r.domElement.height / 2 / Math.tan(rad(G.cam.fov / 2)), G.cam);
  }
  // cordes vues de l'extérieur, des poings du cavalier à la tête de la fourmi
  cordes(p) {
    const m = p.f.model; if (!p.c || !m) return; const v = !m.isGhost && !p.parti && p.b.mb; for (const c of p.c) c.o.visible = !!v; if (!v) return; desarme(m.rig); [-1, 1].forEach((s, i) => { const h = s > 0 ? m.rig.hr : m.rig.hl, a = h.getWorldPosition(v3()), b = attache(p.b, s); p.c[i].tend(a, b, a.distanceTo(b) * .07, .02 + (p.el ? .03 : 0), this.t + i); });
  }
  vue(t) { this.vue3 = t; const m = this.moi.f.model; m?.ghost(!t); }
  camera(dt) {
    const G = this.G, c = G.cam, M = this.moi, f = M.f; G.shk = Math.max((G.shk || 0) - dt * 3.6, 0) * Math.exp(-3 * dt); if (c.view?.enabled) c.clearViewOffset(); if (c.far !== 1100) { c.far = 1100; c.near = .12; c.updateProjectionMatrix(); }
    const champ = v => { if (Math.abs(c.fov - v) > .01) { c.fov = v; c.updateProjectionMatrix(); } }, regarde = (p, t, k = 1) => { c.position.lerp(p, k); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(c.position, t, v3(0, 1, 0))); c.quaternion.slerp(q, k); }, dehors = o => { if (f.model && f.model.isGhost === o) f.model.ghost(!o); };
    if (this.etat === 'attente' || this.etat === 'intro' && this.ti < 3) { dehors(true); champ(46); const u = smooth(0, 3, this.ti || 0), p = F.point(M.s + lerp(13, 8, u), M.x + lerp(6, 4.4, u), 0); p.y = F.sol(M.s + 9, M.x + 5) + lerp(2.2, 3.4, u); regarde(p, F.point(M.s - 20, M.x - 2, 7.5)); }
    else if (M.mort) {
      dehors(true); champ(56); if (M.parti && M.mort) { const L = [...this.P.values()].filter(p => !p.mort && !p.arrive); this.suivi = L[0]; if (this.suivi && (this.sT = (this.sT || 0) + dt) > .8) { const p = this.suivi; regarde(F.point(p.s - 11, p.x, p.y + 6), F.point(p.s + 8, p.x, p.y + 2), damp(6, dt)); c.updateMatrixWorld(); this.suite(); return; } }
      if (!this.cm) { this.cm = F.point(M.s + 2, M.x + (M.x > 0 ? -13 : 13), F.sol(M.s, M.x) + 8.5); c.position.copy(this.cm); } regarde(this.cm, (this.A?.ty === 3 ? this.A.a : this.bete.nez).clone().lerp(this.bete.nez, .4), this.cm.ok ? damp(9, dt) : 1); this.cm.ok = true;
    } else if (this.retour) { champ(58); const p = F.point(F.FIN + 34, .6, F.haut(F.FIN + 30, 0) + 2.9); dehors(false); regarde(p, F.point(F.FIN + 8, 0, 4.2), damp(4.5, dt)); }
    else {
      dehors(this.vue3); if (this.etat === 'intro' && this.ti < 3.1) { f.yaw = F.cap(M.s); f.pitch = 0; } /* plus on va vite, plus le champ s'ouvre */ const vk = clamp(M.vs / VJ, 0, 1.5); this.fk = lerp(this.fk || 0, 14 * Math.min(vk, 1) + 30 * Math.max(vk - 1, 0) * 2, damp(M.el ? 7 : 4, dt)); champ(Math.min(G.fov0() + this.fk, 122)); const y = f.aimYaw() + this.dyaw, e = f.eyePos(); if (this.vue3) { e.add(fwd(y, f.aimPitch() * .6).multiplyScalar(-8)).add(v3(0, 2.4, 0)); const [s, x] = F.versSX(e, M.s); e.y = Math.max(e.y, F.sol(s, x) + 1); } c.position.copy(e); if (!this.vue3) c.position.y += f.view.dip * .6; c.quaternion.setFromEuler(new THREE.Euler(f.aimPitch(), y, 0, 'YXZ')); this.rl = lerp(this.rl || 0, -M.vx * .0062 * Math.cos(wrap(y - F.cap(M.s))), damp(8, dt)); c.rotateZ(this.rl); /* le galop secoue la vue */ { const t = performance.now() * .001, a = .0011 * vk * vk * (M.sol ? 1 : .3) * (M.el ? 1.8 : 1), g = (M.b.ph || 0) * 12.57; c.rotateX(a * (Math.sin(t * 61) + Math.sin(t * 97)) + .0035 * vk * Math.sin(g) * (M.sol ? 1 : 0)); c.rotateZ(a * Math.sin(t * 73) + .003 * vk * Math.sin(g * .5)); c.position.y += .035 * vk * Math.sin(g + 1) * (M.sol ? 1 : 0); }
    }
    const s = G.shk * G.shk * .045, t = performance.now() * .001; c.rotateZ(s * Math.sin(t * 71)); c.rotateX(s * .7 * Math.sin(t * 83)); c.updateMatrixWorld(); this.suite();
  }
  suite() { const c = this.G.cam, d = c.getWorldDirection(v3()); this.jour.suit(c.position, d.clone().setY(0).normalize()); sfx.ear(c.position, d); }
  image() { const G = this.G, r = G.r; if (!G.im) { r.setRenderTarget(null); r.clear(); r.render(this.sc, G.cam); return; } // le flou file depuis le point vers lequel on court
    const M = this.moi, jeu = M && !M.mort && !this.retour && this.etat !== 'attente' && !(this.etat === 'intro' && this.ti < 3), L = G.cam.position.clone(), a = F.cap(M?.s || 0), d = fwd(a, 0); if (d.dot(G.cam.getWorldDirection(v3())) < 0) d.negate(); L.addScaledVector(d, 100).project(G.cam); const foyer = { x: clamp(L.x * .5 + .5, -2, 3), y: clamp(L.y * .5 + .5, -2, 3) }, vite = jeu ? Math.max(M.vs - 8, 0) * .026 * (1 + .5 * clamp((M.vs - VJ) / 18, 0, 1)) : 0;
    G.im.render(this.sc, G.cam, { vite, foyer, net: this.vue3 ? 11 : 3.4, air: .22, flou: .5, loin: [95, 280], halo: .3 }); }
  hud(dt) {
    const e = this.e, M = this.moi, B = this.B, pos = s => clamp(s / F.FIN, 0, 1) * 100 + '%'; for (const p of this.P.values()) { this.pts.get(p.id).style.left = pos(p.s); if (p.nom) { const v = p.f.vis.clone().add(v3(0, 2.6, 0)).project(this.G.cam), o = v.z < 1 && !p.mort && !p.arrive; p.nom.style.opacity = o ? 1 : 0; if (o) p.nom.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`; } } e.f.style.left = pos(B.s);
    const d = M.s - B.s, vif = this.etat === 'jeu' && !M.mort && !M.arrive, q = Math.max(Math.round(cm(d)), 0); if (this.dq !== q + '' + vif) { this.dq = q + '' + vif; e.dist.textContent = vif ? `Fourmilier à ${q} cm` : ''; e.dist.className = d < 26 ? 'dist p' : 'dist'; } e.elan.lastChild.firstChild.style.width = M.elan * 100 + '%'; e.elan.hidden = M.mort || M.arrive; e.bord.style.opacity = vif ? clamp((30 - d) / 26, 0, .75) * (.8 + .2 * Math.sin(this.t * 7)) : 0;
    if (this.alT > 0 && (this.alT -= dt) <= 0) e.al.className = 'al'; if (vif && B.bite <= 0 && d < 7 && Math.abs(B.x - M.x) < 16) { this.B.bite = 1.1; sfx.play('b_bite', -2, .06); M.vs = 54; M.fl = 1; this.G.shake(1); this.blesse(M, DEGATS[this.lvl] + 8); }
  }
  remove() { document.getElementById('hud').classList.remove('intro');
    this.mort = true; this.mus?.fin(.6); this.amb?.fin(.6); this.souffle?.fin(.5); this.mains?.remove(); for (const p of this.P.values()) p.c?.forEach(c => c.remove()); this.pan?.remove(); this.air?.remove(); removeEventListener('keydown', this.ku); const G = this.G, o = this.old; if (o) { G.fx = o.fx; G.flash = o.flash; G.r.toneMappingExposure = o.ex; } this.h?.remove(); this.st?.remove(); document.getElementById('hud').classList.remove('co'); for (const p of this.P.values()) { p.f.remove(); p.f.model = null; } this.P.clear();
    G.cam.near = .06; G.cam.far = 900; G.cam.updateProjectionMatrix(); this.zoo?.remove(); this.bete?.remove(); this.foret?.remove(); this.jour?.remove(); this.fx?.sang?.clear?.(); this.sc.traverse(m => { if (m.isPoints || m.isInstancedMesh && !m.userData.n) m.geometry?.dispose?.(); }); this.sc.clear();
  }
}

// Mission « Course à dos de fourmi » : la fourmi galope vers là où le joueur regarde, dans toute la forêt ; il saute, glisse, et le fourmilier le poursuit.
// Chaque joueur calcule sa propre course ; l'hôte conduit le fourmilier et décide de ses attaques.
import * as THREE from 'three';
import { SOLEIL } from './soleil.js';
import { R, COLORS, TEST, Q, v3, clamp, lerp, smooth, damp, rnd, wrap, rad, fwd, toward, store, tlog } from './core.js';
import { ciels } from './world.js'; import { armes, ViewModel } from './actors.js'; import { loadBugs, Zoo } from './bugs.js'; import { Fighter } from './fighter.js'; import { Fx } from './fx.js'; import { sfx } from './sfx.js'; import { held, touche } from './touches.js';
import * as F from './foret.js'; import { Fourmilier, chargeFourmilier, NEZ } from './fourmilier.js'; import { temps } from './missions.js'; import { Corde, Mains, attache, desarme } from './renes.js'; import { Panneaux, Vent } from './panneaux.js'; import { Vie } from './vie.js'; import { Ouverture, DUREE, prepare } from './ouverture.js'; import { Epique, PASSAGES, voie } from './epique.js'; import { Proies, FINI } from './proies.js';
// vitesses de la fourmi : au galop, avec l'élan ; COUP : temps entre deux coups de langue d'une même salve
const VJ = 40, VE = 58, VB = [35, 37.4, 40.2], CADENCE = [4.6, 3.4, 2.6], PREVIENT = [1.35, 1.12, .95], COUP = .36, DEGATS = [9, 18, 24], DEPART = 60, MONTE = 3.6, SELLE = 1.86, GLISSE = .62, INTRO = 5.2, ARRIVEE = F.FIN + 14;
const cm = u => u * .5, eul = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), arr = v => [v.x, v.y, v.z].map(x => Math.round(x * 1000) / 1000), vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? v3(...a) : null;
const TERRE = { c: [.16, .11, .07, .5], s0: .3, s1: 1.5, life: .7, v0: 1.5, v1: 4, g: -3, sp: .9 }, GROS = { c: [.20, .15, .10, .5], s0: 1.2, s1: 6, life: 1.1, v0: 3, v1: 9, g: -2, sp: 1.4 }, POLLEN = { c: [1.5, 1.25, .6, .5], s0: .10, s1: .06, life: 4, v0: .2, v1: .8, g: .1, sp: 3 }, MIEL = { c: [5, 2.4, .3, .9], s0: .25, s1: .04, life: .6, v0: 2, v1: 6, g: -8, sp: 2 }, BRUME = { c: [1.1, .95, .55, .55], s0: .07, s1: .05, life: 1.6, v0: .1, v1: .6, g: 0, sp: 3 }, EAUX = { c: [.6, .68, .62, .5], s0: .3, s1: 1.1, life: .6, v0: 3, v1: 7, g: -14, sp: .8 };
const CSS = `#co{position:absolute;inset:0;pointer-events:none}#co .route{position:absolute;left:50%;top:26px;width:min(520px,52vw);height:3px;margin-left:calc(min(520px,52vw)/-2);background:#efeadd40}#co .route i{position:absolute;top:50%;width:11px;height:11px;margin:-5.5px;border-radius:50%;background:var(--c1,#fff);box-shadow:0 0 0 2px #0b0d0c90}#co .route i.f{width:17px;height:17px;margin:-8.5px;border-radius:3px;background:#c8402c;transform:rotate(45deg)}#co .route u{position:absolute;right:-7px;top:-7px;width:14px;height:17px;border-radius:8px 8px 0 0;background:var(--or)}
#co .dist{position:absolute;left:0;right:0;top:44px;text-align:center;font-size:17px;font-variant-numeric:tabular-nums;text-shadow:0 1px 4px #000a}#co .dist.p{color:#ff8a6b;font-weight:700}
#co .elan{position:absolute;left:30px;bottom:92px;width:190px}#co .elan span{font-size:13px;color:var(--ink);text-shadow:0 1px 3px #000a}#co .elan div{height:4px;background:#0007;margin-top:3px}#co .elan i{display:block;height:100%;background:var(--or)}
#co .al{position:absolute;left:0;right:0;top:25%;text-align:center;font-size:40px;font-weight:750;color:#fff;text-shadow:0 2px 14px #000c;opacity:0;transition:opacity .12s}#co .al.on{opacity:1}#co .al small{display:block;font-size:16px;font-weight:500}#co .bord{position:absolute;inset:0;box-shadow:inset 0 0 160px 30px #7a1206;opacity:0}#co .nom{position:absolute;left:0;top:0;font-size:14px;font-weight:650;text-shadow:0 1px 3px #000c}
#hud.ral>:not(#epb):not(#msg):not(#ui){opacity:0;transition:opacity .15s}#hud.ral #dmg,#hud.ral #hurt{visibility:hidden}#epb{position:absolute;inset:0;border:solid #000;border-width:8vh 0;box-sizing:border-box;animation:epb .22s ease-out}#epb.va{border-width:0;transition:border-width .24s}@keyframes epb{from{border-width:0}}
#hud.co #score,#hud.co #clock,#hud.co #ammo,#hud.co #arms,#hud.co #cross{display:none}`;
let HDR = null;
export class Course {
  constructor(G, m) {
    this.G = G; this.lvl = clamp(m.lvl | 0, 0, 2); this.key = m.co; this.sc = new THREE.Scene(); this.P = new Map(); this.etat = 'charge'; this.t = 0; this.acc = 0; this.net = 0; this.vue3 = false; this.arriere = false; this.dyaw = 0; this.gagne = false;
    const moi = this; this.px = { scene: this.sc, frozen: true, mi: null, rd: null, dead: [], only() {}, armed() { G.ui.drawArms(); }, world: { eau: null, ray: (o, d, far) => moi.rayon(o, d, far) }, shot() {}, lance() {} };
  }
  async charge(pl) {
    prepare(); const G = this.G, qual = this.qual = clamp(+Q.get('q') || store.get('qual', 1), 0, 2); const [hdr] = await Promise.all([HDR ||= ciels('assets/garden_nook.webp', SOLEIL), F.charge(), chargeFourmilier(), armes(), loadBugs(['fourmi'])]); if (this.mort) return;
    this.hdr = hdr; this.jour = new F.Jour(this.sc, hdr, qual); this.foret = new F.Foret(this.sc, this.lvl); this.bete = new Fourmilier(this.sc, qual); this.zoo = new Zoo(this.sc); this.pan = new Panneaux(this.sc); this.air = new Vent(this.sc); this.vie = new Vie(this.sc, qual); this.pro = new Proies(this); this.fx = new Fx(this.sc); { const o = this.tronc = new THREE.InstancedMesh(F.formes.tronc1, F.matieres.ecorce, 1); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3).fill(.95), 3); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; o.userData.n = 'arbre'; this.sc.add(o); } this.flash = new THREE.PointLight(0xffb060, 0, 12); this.sc.add(this.flash);
    this.old = { fx: G.fx, flash: G.flash, ex: G.r.toneMappingExposure, rj: G.rj }; G.fx = this.fx; G.flash = this.flash; G.r.toneMappingExposure = .95; for (const p of pl) this.ajoute(p);
    this.B = { s: DEPART - 88, x: 0, vx: 0, v: 0, tx: 0, ty: 14, lent: 0, att: 4, bite: 0, haut: 0 };
    this.st = document.createElement('style'); this.st.textContent = CSS; document.head.append(this.st); const h = this.h = document.createElement('div'); h.id = 'co'; h.innerHTML = '<div class="bord"></div><div class="route"><u></u><i class="f"></i></div><div class="dist"></div><div class="elan"><span></span><div><i></i></div></div><div class="al"></div>'; document.getElementById('hud').append(h); document.getElementById('hud').classList.add('co'); this.e = Object.fromEntries(['bord', 'route', 'dist', 'elan', 'al'].map(k => [k, h.querySelector('.' + k)])); this.e.f = h.querySelector('.f'); this.e.elan.firstChild.textContent = `Élan (${touche('course')})`;
    this.pts = new Map(); for (const p of this.P.values()) { const i = document.createElement('i'); i.style.setProperty('--c1', COLORS[p.f.slot]); this.e.route.append(i); this.pts.set(p.id, i); if (p !== this.moi) { p.nom = document.createElement('div'); p.nom.className = 'nom'; p.nom.style.color = COLORS[p.f.slot]; p.nom.textContent = p.f.name; h.append(p.nom); } }
    this.ku = e => { if (e.code === 'KeyV' && !e.repeat && !this.moi?.mort && !e.target.matches?.('input,select')) this.vue(!this.vue3); }; addEventListener('keydown', this.ku);
    // préparation des programmes et premières images sous l'écran de chargement
    this.foret.avance(DEPART, true, qual); this.tableau(.016); this.mains.pose(.016, { tour: 0, elan: 0, pas: 0, choc: 0, vu: true }, G.cam, G.vcam, this.moi.b); this.pan.barre.visible = true; for (const q of this.pan.L) q.g.visible = true; this.bete.l.visible = true; for (const k in this.pan.T) G.r.initTexture(this.pan.T[k]); const froid = this.foret.chauffe(F.point(DEPART + 6, 0, 3)); this.vie.lib.a.visible = this.vie.lib.c.visible = true; this.vie.lib.a.count = this.vie.lib.c.count = 1; const go = () => { this.pc = G.r.compileAsync(this.sc, G.cam); }; G.im ? G.im.avant(go) : go(); await this.pc.catch(() => {}); if (this.mort) return; for (const y of [0, Math.PI]) { G.cam.position.copy(F.point(DEPART, 0, 5)); G.cam.rotation.set(0, F.cap(DEPART) + y, 0, 'YXZ'); G.cam.updateMatrixWorld(); this.jour.suit(G.cam.position, fwd(y, 0)); this.image(); } froid();
    this.moi.f.view.rig.updateMatrix(); this.etat = 'attente';
  }
  ajoute(p) {
    if (this.P.has(p.id) || !Number.isInteger(p.s) || p.s < 0 || p.s >= R.MAX) return; const G = this.G, k = p.id === G.me ? 'local' : 'remote', f = new Fighter(this.px, p.id, p.s, String(p.n).slice(0, 14), k), n = this.P.size, q = { id: p.id, f, s: DEPART - Math.floor(n / 4) * 7, x: [0, -5.5, 5.5, -10.5][n % 4], y: 0, vy: 0, vs: 0, vx: 0, v: 0, cp: 0, h: 0, gl: 0, gk: 0, sol: true, elan: .5, choc: 0, im: 0, dir: 0, mort: 0, arrive: 0, b: { T: { sp: 'fourmi', s: MONTE }, p: v3(), q: new THREE.Quaternion(), v: v3(), id: n, st: 'marche', stT: 0, ph: n * .37 } };
    f.setKit(p.k); f.renes = true; q.c = [0, 1].map(() => new Corde(this.sc, .045, .3)); G.fighters.set(p.id, f); if (k === 'local') { this.moi = q; G.my = f; f.view = G.view = new ViewModel(f); const V = f.view; V.scene.environment = this.hdr; V.scene.environmentIntensity = .55; V.sun.color.setHex(0xffd9a0); V.sun.intensity = 5; this.mains = new Mains(V); } q.y = F.sol(q.s, q.x); f.place(F.point(q.s, q.x, q.y + SELLE), F.cap(q.s)); f.protect = 0; this.P.set(p.id, q);
  }
  // ---------- sol ----------
  rayon(o, d, far = 260) {
    const s0 = this.moi?.s || 0; let [s, x] = F.versSX(o, s0); if (d.y < -.95) { const y = F.sol(s, x), l = (o.y - y) / -d.y; return l > 0 && l < far ? { d: l, p: o.clone().addScaledVector(d, l), n: v3(0, 1, 0), surf: 'dirt' } : null; }
    const p = v3(); let a = 0; const M = Math.min(far, 240); for (let t = 1.5; t <= M; t += Math.max(1.5, t * .06)) { p.copy(o).addScaledVector(d, t); if (p.y > 40 && d.y > 0) return null; [s, x] = F.versSX(p, s); if (p.y < F.sol(s, x)) { let b = t; for (let i = 0; i < 6; i++) { const c = (a + b) / 2; p.copy(o).addScaledVector(d, c); const [u, w] = F.versSX(p, s); p.y < F.sol(u, w) ? b = c : a = c; } p.copy(o).addScaledVector(d, b); return { d: b, p, n: v3(0, 1, 0), surf: 'dirt' }; } a = t; } return null;
  }
  // ---------- réseau ----------
  unite = ['m', cm(1) / 100]; sansArme = 'distance';
  ici(f, o) { const p = this.P.get(f.id); return p && !p.mort && !p.arrive && o.set(p.s, 0, p.x); }
  envoie(m, vite) { m.t = 'co'; const n = this.G.net; this.G.isHost ? n.all(m, vite) : n.to(0, m, vite); }
  tous(m) { this.envoie(m); this.applique(m); }
  hello(id) { if (this.film) { this.G.net.to(id, { t: 'co', k: 'f', s: Math.max(DUREE - this.film.u, .1) }); this.G.passe(-1); return; } if (this.etat === 'jeu' || this.etat === 'intro') this.G.net.to(id, { t: 'co', k: 'c', s: Math.max(INTRO - this.ti, .1) }); }
  recu(de, m) {
    if (this.G.isHost) { if (!['e', 'm', 'w'].includes(m.k)) return; if ((m.k === 'e' ? m.d?.[0] : m.id) !== de) return; this.G.net.all(m, m.k === 'e', de); }
    this.applique(m);
  }
  applique(m) {
    if (!this.B) return; const G = this.G, p = this.P.get(m.id), B = this.B;
    if (m.k === 'e') { const d = m.d, q = Array.isArray(d) && d.length === 11 && d.every(Number.isFinite) && this.P.get(d[0]); if (q && q !== this.moi) { if (q.r) q.r.d = d; else { q.r = { d }; q.s = d[1]; q.x = d[2]; } q.r.s = d[1]; q.r.x = d[2]; q.f.hp = d[9]; } }
    else if (m.k === 'b') { const d = m.d; if (!G.isHost && Array.isArray(d) && d.every(Number.isFinite)) { this.r = d; } }
    else if (m.k === 'f') { if (!Number.isFinite(m.s) || this.etat !== 'attente') return; this.etat = 'film'; this.px.frozen = true; G.ui.msg(); this.film = new Ouverture(this, clamp(m.s, 0, DUREE)); document.getElementById('passer').hidden = false; G.vp = new Set(); G.votes([], [...this.P.keys()]); }
    else if (m.k === 'c') { this.coupe(); this.etat = 'intro'; this.ti = INTRO - m.s; this.px.frozen = true; G.ui.msg(); sfx.at('b_roar', this.bete.nez, 2, 30, .02); }
    else if (m.k === 'a') { if (!Array.isArray(m.T) || !m.T.length || !m.T.every(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite))) return; this.pro?.lache(); this.A = { ty: m.y, id: m.id, sg: m.g, w: m.w, h: !!m.h, T: m.T.slice(0, 5), i: -1, t: 0, a: v3(), k: 0 }; sfx.at('b_hiss', this.bete.nez, -1, 22, .05); }
    else if (m.k === 'm') { if (!p || p.mort) return; p.mort = 1e-6; p.f.alive = false; this.pro?.lache(); this.A = { ty: 3, id: m.id, t: 0, a: v3(), k: 1, w: 0 }; p.de = p.b.p.clone(); sfx.at('b_bite', p.b.p, 2, 14, .05); sfx.at('b_splat', this.bete.nez, 0, 18, .05); if (p === this.moi) { G.ui.msg(); document.getElementById('hurt').style.opacity = 0; } }
    else if (m.k === 'w') { if (!p || p.arrive) return; p.arrive = this.t; if (p !== this.moi) this.dit(`${p.f.name} est au nid !`, '', 1.6); }
    else if (m.k === 'x') { const c = PASSAGES[m.n]; if (!c || !p || p.mort || p.arrive || this.etat !== 'jeu' || !Number.isFinite(m.s) || !Number.isFinite(m.x)) return; this.finPassage(); if (this.moi.arrive || this.retour) return; this.arriere = false; this.dyaw = 0; this.ecart = clamp(this.dernier() - this.B.s, 34, 66); this.ep = new Epique(this, m.n, p, m.s, m.x); }
    else if (m.k === 'g') { if (!p || p.mort || p.arrive || this.etat !== 'jeu' || !Number.isInteger(m.n) || !Number.isFinite(m.s) || !Number.isFinite(m.x)) return; this.pro?.lance(p, m.n, m.s, m.x); }
    else if (m.k === 'z') this.finit(!!m.g, m.s);
  }
  // fin de la cinématique, jouée jusqu'au bout ou passée par tous
  coupe() { if (!this.film) return; this.film.remove(); this.film = null; this.b0 = DEPART - 60; this.B.x = 0; this.bete.xc = 0; }
  // ---------- passages épiques ----------
  declenche(V) {
    if (this.ep || this.etat !== 'jeu' || this.A?.ty === 3 || !V.length) return; const p = V.reduce((a, b) => b.s > a.s ? b : a); this.np ??= 0; while (PASSAGES[this.np] && p.s > PASSAGES[this.np].s + (PASSAGES[this.np].fixe ? 12 : 300)) this.np++; const c = PASSAGES[this.np]; if (!c || p.s < c.s) return;
    const x = voie(this.foret, c, p.s, p.x); if (x === null) return; const r = q => Math.round(q * 1000) / 1000; this.tous({ k: 'x', n: this.np++, id: p.id, s: r(p.s), x: r(x) });
  }
  // l'écart avec le fourmilier est le même avant et après : le passage n'aide ni ne pénalise
  dernier() { return Math.min(1e9, ...[...this.P.values()].filter(p => !p.mort && !p.arrive).map(p => p.s)); }
  finPassage() {
    const e = this.ep; if (!e) return; this.ep = null; e.remove(); this.bs0 = undefined; const M = this.moi, B = this.B; if (!M.mort) { M.auto = null; M.im = 1; M.f.yaw = F.cap(M.s); M.f.pitch = 0; } this.grace = this.t + 1.1; B.att = Math.max(B.att, 1.4); B.bite = 1; if (this.G.isHost && this.dernier() < 1e9) B.s = this.dernier() - this.ecart; }
  // un arbre mort qui tombe en travers du chemin ; il reste là jusqu'à ce que le fourmilier le brise
  arbre(s, x, cote) { const o = this.tronc; o.count = 1; Object.assign(o.userData, { s, x, cote, y: F.sol(s, x) }); this.chute(0); }
  chute(u) { const o = this.tronc, d = o.userData, a = Math.PI / 2 * u ** 2.3 * .985, k = .30; const q = eul(0, F.cap(d.s), 0).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), a * d.cote)); o.setMatrixAt(0, new THREE.Matrix4().compose(F.point(d.s, d.x, d.y - 1 + 5 * u), q, v3(k, k, k))); o.instanceMatrix.needsUpdate = true; }
  passe() { if (this.film) this.tous({ k: 'c', s: 3.2 }); }
  part(id) { const p = this.P.get(id); if (!p) return; p.f.remove(); p.c?.forEach(c => c.remove()); p.nom?.remove(); this.pts?.get(id)?.remove(); this.P.delete(id); }
  finit(g, s) { if (this.etat === 'fin') return; const G = this.G; this.etat = 'fin'; this.gagne = g; G.phase = 'end'; this.px.frozen = true; this.mus?.fin(1.5); this.souffle?.fin(1); this.e.al.className = 'al'; if (g) { const D = store.get('cou', {}), a = D[this.key]; if (this.moi.arrive && (!a || this.lvl > a[0] || this.lvl === a[0] && s < a[1])) { D[this.key] = [this.lvl, s]; store.set('cou', D); } } G.ui.fin(g ? 5200 : 2600); G.ui.msg(g ? 'Sain et sauf' : 'Avalé tout cru', g ? `Tu es au nid en ${temps(s)}.`.replace('Tu es', this.moi.arrive ? 'Tu es' : 'L\'équipe est') : `Le fourmilier t'a rattrapé à ${Math.max(0, Math.round(cm(F.FIN - this.moi.s) / 100 * 10) / 10).toLocaleString('fr')} m du nid.`, true); sfx.play(g ? 'win' : 'lose', -10); tlog('FIN COURSE', g, s); }
  dit(a, b = '', d = 1) { this.e.al.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; this.e.al.append(s); } this.e.al.className = 'al on'; this.alT = d; }
  // ---------- ma fourmi ----------
  galope(p, dt) {
    const G = this.G, f = p.f, K = G.keys; let ix = f.ix, bas = f.iz > .3 || f.icrouch, ht = f.iz < -.3, el = f.isprint; if (p.auto) { ix = p.auto.x; bas = p.auto.bas; ht = false; el = p.auto.el; if (p.auto.saut) f.jump = true; } const sec = !p.arrive;
    // haut : saute, bas : glisse, à chaque nouvel appui
    if (ht && !p.ht) f.jump = true; p.ht = ht; if (bas && !p.bas) p.gi = .2; p.bas = bas;
    if (p.arrive) { ix = 0; el = false; p.gi = 0; f.jump = false; }
    p.im = Math.max(p.im - dt, 0); p.choc = Math.max(p.choc - dt, 0); const fond = F.doux(p.s, p.x), eau = fond < F.EAU - .8, gr = Math.max(fond, F.EAU - 1.1); let V = VJ; p.el = el && p.elan > .01 && !p.choc; if (p.el) { V = VE; p.elan = Math.max(p.elan - .27 * dt, 0); } else p.elan = Math.min(p.elan + .028 * dt, 1); if (p.gl > 0) V += 5; if (eau) V = 26; if (p.choc) V *= .5; if (p.arrive) V = p.s > F.FIN + 34 ? 0 : 26;
    p.v = lerp(p.v, V, damp(p.v > V ? 4 : 2.4, dt));
    // la fourmi va où l'on regarde ; Q et D la font pencher tout de suite puis tournent la vue
    const c0 = F.cap(p.s), D = F.demi(p.s) - 1.2, vue = wrap(f.yaw - (this.arriere ? Math.PI : 0) - c0); let but = -vue + ix * .62; if (!p.auto) { p.tr = lerp(p.tr || 0, ix * 1.15, damp(6, dt)); f.yaw = wrap(f.yaw - p.tr * dt); } if (p.arrive) { but = clamp(-p.x * .14, -.6, .6); f.yaw = wrap(f.yaw - wrap(f.yaw - c0) * damp(3, dt)); }
    // la lisière n'est pas un mur : plus on s'en approche, plus la fourmi la longe, et la vue suit
    but = wrap(but); const bord = smooth(D - 13, D - 1, Math.abs(p.x)), dehors = Math.sign(p.x) * Math.sin(but) > 0; if (bord && dehors && !p.arrive) { const long = Math.abs(but) > Math.PI / 2 ? Math.sign(but) * Math.PI : 0, e = wrap(long - but) * bord; but += e; if (!p.auto) f.yaw = wrap(f.yaw - e * damp(2.2, dt)); }
    p.cp = wrap(p.cp + wrap(but - p.cp) * damp(p.sol ? p.gl > 0 ? 6 : 8.5 : 3.5, dt));
    p.vs = p.v * Math.cos(p.cp) / Math.max(1 + (F.cap(p.s + 2) - F.cap(p.s - 2)) * .25 * p.x, .5); p.vx = p.v * Math.sin(p.cp) + (p.px || 0); p.px = (p.px || 0) * Math.exp(-6 * dt); p.s = Math.max(p.s + p.vs * dt, 24); p.x += p.vx * dt; if (Math.abs(p.x) > D) p.x = lerp(p.x, clamp(p.x, -D, D), damp(14, dt));
    // le rondin creux : dedans ou dehors, jamais à travers l'écorce
    { const u = Math.max(F.CREUX[0] - 6 - p.s, p.s - F.CREUX[1] - 6), a = Math.abs(p.x); if (u < 26 && a > 6.4 && a < 19.5) { const t = Math.sign(p.x) * (a < 12 ? 6.4 : 19.5), k = u < 0 ? 16 : 5 * (1 - u / 26); p.x = lerp(p.x, t, damp(k, dt)); } }
    // la vue tourne avec la vallée
    f.yaw = wrap(f.yaw + F.cap(p.s) - c0);
    if (f.jump) { p.js = .14; f.jump = false; } p.js = (p.js || 0) - dt; if (p.js > 0 && p.sol && !p.choc && sec) { p.js = 0; p.gl = 0; p.vy = eau ? 13 : 18; p.sol = false; p.saut = this.t; sfx.play('b_leap', -16, .08); f.view.jump(); }
    if (p.sol) { p.y = lerp(p.y, gr, damp(20, dt)); if (gr < p.y - 1.6) { p.sol = false; p.vy = 0; } } else { p.vy -= 62 * dt; p.y += p.vy * dt; if (p.y <= gr && p.vy < 0) { p.y = gr; p.sol = true; f.view.land(-p.vy * .5); sfx.play(eau ? 'plouf' : 'land', eau ? -8 : -15, .08); this.fx.a.emit(10, F.point(p.s, p.x, gr + .2), v3(0, 1, 0), eau ? EAUX : TERRE); p.vy = 0; } }
    // glissade : ventre à terre ; en l'air, la fourmi plonge d'abord vers le sol
    p.gi = Math.max((p.gi || 0) - dt, 0); if (p.gi && !p.sol) { p.gi = .2; p.vy = Math.min(p.vy, -36); } if (p.gi && p.sol && !p.choc && !(p.gl > 0) && sec) { p.gi = 0; p.gl = GLISSE; p.gt = 0; f.view.slid(); sfx.play('slide', -9, .06); }
    if (p.gl > 0) { p.gt += dt; p.gl -= dt; if (bas && p.gt < 1.15) p.gl = Math.max(p.gl, .04); if (!p.sol || p.choc) p.gl = 0; if (Math.random() < dt * 60) this.fx.a.emit(1, F.point(p.s - 1.5, p.x + rnd(-1.2, 1.2), gr + .2), v3(0, .7, 0), eau ? EAUX : TERRE); }
    if (eau && p.sol && Math.random() < dt * 22) this.fx.a.emit(2, F.point(p.s, p.x, F.EAU + .3), v3(0, 1, 0), EAUX); p.h = p.y - gr;
    // sans coup reçu depuis un moment, la vie remonte doucement
    p.calme = (p.calme || 0) + dt; if (p.calme > 5 && f.hp < f.max && (p.soin = (p.soin || 0) + dt * [5, 2.8, 1.8][this.lvl]) > 1) { f.hp = Math.min(f.hp + 1, f.max); p.soin = 0; }
    if (!p.im && sec) this.foret.obstacles(p.s, o => {
      if (p.im || Math.abs(o.s - p.s) > 9) return; const dx = p.x - o.x; let ds = p.s - o.s, haut = o.h;
      if (o.vide) return; if (o.t === 'basse') { const a = Math.abs(dx); if (Math.abs(ds) < 1.1 && a < o.l && (a > F.PORTEE ? p.h < (o.l - a) * .5 : !(p.gl > 0))) this.trebuche(p, 6); return; }
      if (o.t === 'racine') { if (Math.abs(ds) < 1.3 && Math.abs(dx) < o.l && p.h < 1.2) this.trebuche(p, 5); return; }
      if (o.plat) { if (Math.abs(dx) > o.r) return; ds -= Math.tan(o.a) * dx; if (Math.abs(ds) < 1.2 && p.h < haut - .3) this.trebuche(p, 4); return; }
      // de face on trébuche, de côté on glisse le long
      const l = Math.hypot(dx, ds) || .01, r = o.r + 1; if (l > r || p.h > haut - .2) return; const nx = dx / l, ns = ds / l, fr = -(nx * Math.sin(p.cp) + ns * Math.cos(p.cp)), t = Math.sign(nx * Math.cos(p.cp) - ns * Math.sin(p.cp)) || 1; if (fr > .74) { this.trebuche(p, o.t === 'tronc' ? 9 : 7); p.px = t * Math.cos(p.cp) * 26; p.s -= t * Math.sin(p.cp) * .6; if (o.t === 'tronc') { p.s += ns * (r - l); p.x += nx * (r - l); if (!p.auto) p.dv = -t * .9; else p.px = t * 34; } } else { p.x += nx * (r - l) * .8; p.s += ns * (r - l) * .8; if (!p.auto && fr > 0) f.yaw = wrap(f.yaw - t * fr * 2.2 * dt); }
    });
    // après un choc de face contre un arbre, la fourmi se détourne d'elle-même
    if (p.dv) { const e = p.dv * damp(5, dt); f.yaw = wrap(f.yaw + e); p.dv -= e; if (Math.abs(p.dv) < .01) p.dv = 0; }
    this.foret.prend(p.s, p.x, p.h, g => { p.elan = Math.min(p.elan + .13, 1); if (f.hp < f.max) { f.hp = Math.min(f.hp + 5, f.max); G.ui.healed(5); } sfx.play('b_heal', -17, .08); this.fx.b.emit(12, F.point(g.s, g.x, F.sol(g.s, g.x) + 1.2), v3(0, 1, 0), MIEL); });
    if (p.s >= ARRIVEE && !p.arrive) { this.envoie({ k: 'w', id: p.id }); this.applique({ k: 'w', id: p.id }); }
  }
  trebuche(p, a) { p.im = 1.15; p.choc = .5; p.v *= .45; p.vy = 7; p.gl = p.gi = 0; p.sol = false; p.fl = 1; a = Math.round(a * [.7, .85, 1][this.lvl]); p.f.view.land(6); sfx.play('body', -8, .08); this.fx.a.emit(16, F.point(p.s, p.x, p.y + .4), v3(0, 1, 0), TERRE); this.blesse(p, a); }
  blesse(p, a) { const f = p.f; if (p.mort || p.arrive || this.etat !== 'jeu' || this.dieu || this.ep || this.t < this.grace) return; p.calme = 0; f.hp = Math.max(f.hp - a, 0); this.G.ui.hurt({ vis: this.bete.nez }); if (!f.hp) { const m = { k: 'm', id: p.id }; this.envoie(m); this.applique(m); } }
  // ---------- le fourmilier ----------
  conduit(dt) {
    const B = this.B, V = [...this.P.values()].filter(p => !p.mort && !p.arrive), G = this.G; if (!V.length) { const fin = Math.min(F.FIN + 8, this.gagne || [...this.P.values()].some(p => p.arrive) ? 1e9 : B.s + 1); B.v = lerp(B.v, B.s < fin - 1 ? 40 : 0, damp(3, dt)); B.s = Math.min(B.s + B.v * dt, F.FIN + 8); return; }
    const c = V.reduce((a, b) => b.s < a.s ? b : a), e = c.s - B.s, pr = clamp(c.s / F.FIN, 0, 1); let v = VB[this.lvl] + 1.6 * pr + (e > 62 ? Math.min((e - 62) * .45, 18) : 0) - (e < 16 ? 2 : 0); if ((B.lent = Math.max(B.lent - dt, 0)) > 0) v -= 9; if (this.A && this.A.ty < 3) v -= 2; v -= [9, 7, 4][this.lvl] * (1 - smooth(4, 18, this.t)); /* il se met en jambes */ B.v = lerp(B.v, v, damp(2.4, dt)); B.s = Math.min(B.s + B.v * dt, F.FIN + 8); const cote = B.s > F.CREUX[0] - 75 && B.s - NEZ < F.CREUX[1] - 25; /* il contourne le rondin creux */ let tx = cote ? (B.cx ||= B.x < 0 ? -40 : 40) : c.x * (1 - smooth(F.FIN - 170, F.FIN - 70, B.s)); if (!cote) B.cx = 0;
    // il suit sa proie partout et passe à côté des arbres
    if (!cote) for (let k = 0; k < 2; k++) this.foret.obstacles(B.s + 30 + k * 70, o => { if (o.t !== 'tronc') return; const u = o.s - B.s, l = o.r + 17; if (u > -NEZ * .8 && u < 75 && Math.abs(tx - o.x) < l) tx = o.x + Math.sign(B.x - o.x || 1) * l; }); B.vx = lerp(B.vx, clamp((tx - B.x) * 1.7, -30, 30), damp(3.2, dt)); B.x += B.vx * dt; B.ci = c.id;
    this.declenche(V); this.pro?.choisit(dt, V); if (this.pro?.v && !this.pro.v.g.lent) B.att = Math.max(B.att, FINI - this.pro.v.t + .15); else if (this.pro?.v?.etat) B.att = Math.max(B.att, 1.2); if (this.ep) B.att = Math.max(B.att, 1.4); B.att -= dt; const libre = !this.ep && !this.A && this.etat === 'jeu'; if (libre && B.att <= 0 && e < 78 && e > 8) {
      const L = V.filter(p => p.s - B.s < 78), q = L[Math.floor(Math.random() * L.length)], w = PREVIENT[this.lvl], v = Math.max(q.vs, 9), s0 = q.s + v * (w + .13), xp = clamp(q.x + q.vx * (w + .13) * .9, 3 - F.demi(s0), F.demi(s0) - 3), bal = pr > .12 && Math.random() < .34 + .12 * this.lvl && !F.pont(s0) && Math.abs(q.vx) < 20 && (s0 < F.CREUX[0] - 40 || s0 > F.CREUX[1] + 40), m = { k: 'a', id: q.id, y: bal ? 2 : 1, g: Math.random() < .5 ? 1 : -1, w, h: +(Math.random() < .5) }, ar = x => Math.round(x * 100) / 100;
      // les panneaux sont posés tout de suite, là où le joueur sera quand la langue tombera
      if (bal) { let s = s0; this.foret.obstacles(s, o => { if ((o.t === 'racine' || o.t === 'basse' || o.plat) && Math.abs(o.x - xp) < o.l + 6 && Math.abs(o.s - s) < 13) s = o.s + 13; }); m.T = [[ar(s), ar(xp)]]; } else { const n = 1 + (Math.random() < .25 + .5 * pr + .1 * this.lvl) + (Math.random() < .6 * pr * this.lvl / 2 + .1); let x = xp; m.T = []; for (let i = 0; i < n; i++) { const s = s0 + v * COUP * i, D = F.demi(s) - 2; x = clamp(x, -D, D); m.T.push([ar(s), ar(x)]); x += q.vx * COUP * .8 + (x > D * .7 ? -1 : x < -D * .7 ? 1 : Math.random() < .5 ? -1 : 1) * rnd(4.5, 8); } }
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
    if (A.i !== i) { A.i = i; A.poc = false; sfx.at('b_spit', n, 3, 30, .08); }
    const D = 14, x = bal ? x0 - A.sg * D + A.sg * 2 * D * smooth(.02, .27, u) : x0, h = bal ? A.h ? 3 : .7 : 1.2; A.k = u < .07 ? .4 + u / .07 * .6 : u < (bal ? .30 : .21) ? 1 : Math.max(1 - (u - (bal ? .30 : .21)) / (i < n1 - 1 ? .26 : .3), 0); const fr = bal ? u < .30 : u > .05 && u < .21; F.point(s, x, F.sol(s, x) + h, A.a);
    if (!bal && u > .06 && !A.poc) { A.poc = true; this.fx.a.emit(16, A.a, v3(0, 1, 0), TERRE); this.fx.a.emit(4, A.a, v3(0, 1, 0), GROS); sfx.at('b_splat', A.a, 0, 12, .08); } if (bal && fr && Math.random() < dt * 60) this.fx.a.emit(2, A.a, v3(0, 1, 0), TERRE);
    // en l'air on passe au-dessus du coup bas, ventre à terre on passe sous le coup haut
    const pris = bal ? Math.abs(M.x - x0) < D + 1 && (A.h ? !(M.gl > 0) : M.h < 1) : Math.abs(M.x - x) < 2.5 && M.h < 2.9; if (fr && A.fait !== i && !M.mort && !M.arrive && this.etat === 'jeu' && pris && Math.abs(M.s - s) < 3) { A.fait = i; M.choc = .6; M.v *= .5; M.gl = 0; M.im = Math.max(M.im, .5); M.fl = 1; sfx.play('b_bite', -4, .06); this.blesse(M, DEGATS[this.lvl]); }
    if (i === n1 - 1 && A.k <= 0) { this.A = null; this.B.lent = .8; } return { a: A.a, k: A.k };
  }
  // ---------- boucle ----------
  frame(dt, now) {
    const G = this.G; if (this.etat === 'charge' || !this.moi) return; if (dt) G.adapt(dt * 1000); dt = Math.min(dt, .05); const reel = dt; const M = this.moi, f = M.f, halte = G.ui.halte() && !this.film; if (!halte) {
      if (this.ep) { dt = this.ep.temps(dt); if (this.ep.fini || this.etat !== 'jeu') this.finPassage(); }
      if (this.etat === 'attente') { this.att = (this.att || 0) + dt; if (G.isHost && ([...this.P.keys()].every(i => G.ready.has(i)) || this.att > 25)) this.tous(!TEST || Q.has('film') ? { k: 'f', s: DUREE } : { k: 'c', s: INTRO }); else if (!G.isHost || this.P.size > 1) G.ui.msg('En attente des autres joueurs'); }
      if (this.film) { this.film.tick(dt); if (G.isHost && this.film.fini) this.passe(); }
      if (this.etat === 'intro') { const a = this.ti; this.ti += dt; const n = Math.ceil(INTRO - this.ti); if (n !== Math.ceil(INTRO - a) && n > 0 && n <= 3) { G.ui.msg(String(n), n > 1 ? 'Accroche-toi' : 'Fonce !', true); sfx.play('tick', -12); } if (this.ti >= INTRO) { this.etat = 'jeu'; this.px.frozen = false; this.t = 0; G.ui.msg('Fuis !', 'Rejoins le nid avant qu\'il ne t\'attrape', true); setTimeout(() => this.etat === 'jeu' && !this.mort && G.ui.msg(), 2200); sfx.play('go', -10); this.mus = sfx.nappe('h_traque', -11, 1.5, true); this.amb = sfx.nappe('ambience', -20, 2, true); this.souffle = sfx.vent(); } }
      if (!this.film) G.input(); const jeu = this.etat === 'jeu'; if (jeu) this.t += dt; if (!jeu) { f.jump = false; f.ifire = false; }
      const ar = jeu && !this.ep && !M.mort && !M.arrive && held(G.keys, 'use'); if (ar !== this.arriere) { this.arriere = ar; f.yaw = wrap(f.yaw + Math.PI); f.pitch *= -.3; this.dyaw = wrap(this.dyaw + Math.PI); } this.dyaw *= Math.exp(-13 * dt); if (Math.abs(this.dyaw) < .002) this.dyaw = 0;
      this.pilote?.(M, dt); if (this.ep && !M.mort && !M.arrive) { f.yaw = F.cap(M.s); f.pitch = 0; f.jump = false; if (this.ep.p === M) this.ep.mene(M, dt); else { M.im = .4; M.auto = { x: 0, bas: false, el: false, saut: false }; } } if ((jeu || this.etat === 'fin') && !M.mort && this.ep?.p !== M) for (let i = 0, n = Math.ceil(dt / .012); i < n; i++) this.galope(M, dt / n);
      f.iads = f.ifire = false; if (!M.mort && !M.arrive) { f.v.copy(M.b.v); f.slide = 1; f.crouch = 1; f.sprint = 0; f.iprone = false; f.grounded = true; f.eye = 1.02; f.p.copy(f.vis); }
      for (const p of this.P.values()) if (p !== M && p.r && !p.mort) { const d = p.r.d; p.r.s += d[4] * dt; p.r.x += d[5] * dt; const k = damp(11, dt); if (Math.abs(p.r.s - p.s) > 25) p.s = p.r.s; p.s = lerp(p.s + d[4] * dt, p.r.s, k); p.x = lerp(p.x, p.r.x, k); p.vs = d[4]; p.vx = d[5]; p.h = lerp(p.h, d[3], k); p.y = Math.max(F.doux(p.s, p.x), F.EAU - 1.1) + p.h; p.v = Math.hypot(p.vs, p.vx); p.cp = Math.atan2(p.vx, p.vs); p.sol = p.h < .2; p.f.yaw = wrap(p.f.yaw + wrap(d[6] - p.f.yaw) * k); p.f.pitch = lerp(p.f.pitch, d[7], k); p.choc = d[10] & 1 ? .2 : 0; p.gl = d[10] & 2 ? .1 : 0; }
      if (M.arrive && !this.retour && M.s > F.FIN + 28) this.retour = this.t || 1;
      if (jeu && G.isHost) { this.conduit(dt); if (!this.zt && this.P.size && [...this.P.values()].every(p => p.arrive && this.t - p.arrive > 1.2 || p.mort > 0 && p.parti && (p.mt = (p.mt || 0) + dt) > 1)) { this.zt = 1; this.tous({ k: 'z', g: [...this.P.values()].some(p => p.arrive), s: Math.max(...[...this.P.values()].map(p => p.arrive), 0) || this.t }); } }
      else if (this.etat === 'fin' && G.isHost) this.conduit(dt); else if (this.r) { const B = this.B; B.v = this.r[2]; this.r[0] += this.r[2] * dt; B.s = lerp(B.s + B.v * dt, this.r[0], damp(6, dt)); B.x = lerp(B.x, this.r[1], damp(6, dt)); }
      this.net -= dt; if (this.net <= 0 && G.lob?.code) { this.net = 1 / 25; const r = x => Math.round(x * 1000) / 1000; if (!M.mort) this.envoie({ k: 'e', d: [M.id, r(M.s), r(M.x), r(M.h), r(M.vs), r(M.vx), r(f.aimYaw()), r(f.aimPitch()), f.w, f.hp, (M.choc > 0 ? 1 : 0) | (M.gl > 0 ? 2 : 0)] }, true); if (G.isHost) this.envoie({ k: 'b', d: [this.B.s, this.B.x, this.B.v].map(r) }, true); }
      this.tableau(dt);
    }
    this.regardeur(halte ? 0 : dt); this.camera(halte ? 0 : this.ep ? reel : dt); let W = null; if (G.spc.on) W = this.brasDe(this.suivi, halte ? 0 : dt, now); else if (!M.mort && !this.retour && !this.vue3 && !this.film && !(this.ep && this.ep.rac < 1) && this.etat !== 'attente' && !(this.etat === 'intro' && this.ti < 3) ) { const V = f.view, v = f.v.clone(), r = G.r; f.v.copy(fwd(f.yaw, 0)).multiplyScalar(M.sol ? 5 : 1); f.slide = 0; f.crouch = 0; V.update(halte ? 0 : dt, now / 1000); f.v.copy(v); f.slide = 1; this.mains.pose(halte ? 0 : dt, { tour: this.rl0 || 0, saut: !M.sol, glisse: M.gl > 0, elan: M.el ? 1 : 0, pas: M.b.ph || 0, choc: M.choc > 0 ? 1 : 0, vu: true }, G.cam, G.vcam, M.b); const q = G.cam.quaternion.clone().invert(); V.sun.position.copy(this.jour.d).applyQuaternion(q); V.scene.environmentRotation.setFromQuaternion(q); W = V; } G.tire(W, () => this.image());
    G.ui.hudTick(dt); this.hud(dt); document.getElementById('hud').classList.toggle('intro', this.etat === 'attente' || this.etat === 'intro');
  }
  // pose tout le monde : fourmis, cavaliers, fourmilier, effets
  tableau(dt) {
    const G = this.G, B = this.B, M = this.moi, T = this.t; F.VOILE.h.value += dt; this.zoo.begin();
    for (const p of this.P.values()) {
      const b = p.b, f = p.f, a = F.cap(p.s); p.dir = wrap(p.dir + wrap(-p.cp - p.dir) * damp(12, dt)); p.gk = lerp(p.gk, p.gl > 0 ? 1 : 0, damp(16, dt)); if (!p.mort) { const y = p.y; F.point(p.s, p.x, y, b.p); const cs = Math.cos(p.cp), sn = Math.sin(p.cp), pe = p.sol ? Math.atan2(F.doux(p.s + 3 * cs, p.x + 3 * sn) - F.doux(p.s - 3 * cs, p.x - 3 * sn), 6) : clamp(p.vy * .018, -.32, .32), ro = p.sol ? Math.atan2(F.doux(p.s - 2 * sn, p.x + 2 * cs) - F.doux(p.s + 2 * sn, p.x - 2 * cs), 4) : 0; p.pe = lerp(p.pe || 0, pe, damp(8, dt)); p.ro = lerp(p.ro || 0, ro * .7 + clamp(-(p.tr || 0) * .10, -.2, .2), damp(7, dt)); b.q.copy(eul(p.pe + (p.cab || 0), a + p.dir, p.ro)); if (p.cab) b.p.y += p.cab * 2.4; const d = fwd(a, 0); b.v.copy(d).multiplyScalar(p.vs).add(v3(Math.cos(a) * p.vx, 0, -Math.sin(a) * p.vx)); }
      p.fl = b.fl = Math.max((p.fl || 0) - dt * 4, 0) * .15; b.st = p.mort ? 'stun' : p.gl > 0 ? 'glisse' : 'marche'; if (!p.parti) this.zoo.draw(b, dt, this.px.world, false); else if (f.model) f.model.g.visible = false;
      const g = Math.sin((b.ph || 0) * 12.57) * .09 * clamp(p.v / 20, 0, 1); f.vis.copy(b.p).addScaledVector(v3(0, 1, 0).applyQuaternion(b.q), SELLE - .85 * p.gk + (p.sol ? g : .1)).addScaledVector(fwd(a + p.dir, 0), -.1); f.grounded = true; f.crouch = 1; f.slide = 1; f.eye = 1.02 - .40 * p.gk; if (f.model && !p.parti) { const v = f.v.clone(); f.v.set(0, 0, 0); f.model.pose(dt); f.v.copy(v); } this.cordes(p);
      if (!p.mort && p.sol && p.v > 12 && Math.random() < dt * 60) this.fx.a.emit(1, b.p.clone().addScaledVector(b.v, -.06).add(v3(rnd(-.8, .8), .2, rnd(-.8, .8))), v3(0, .8, 0), TERRE); if (!p.mort && p.sol && p.v > 5 && (p.gal = (p.gal || 0) + p.v * dt) > 4.6) { p.gal = 0; sfx.at('b_step', b.p, p === M ? -20 : -10, 5, .12); }
    }
    if (this.film) this.film.fourmis(dt, this.zoo, this.px.world); else if (this.vie) this.vie.soeurs(dt, this.zoo, this.px.world, M, B, this.etat, this.foret); const pr = this.film ? null : this.pro?.tick(dt, this.zoo); if (this.ep) this.ep.dessine(dt, this.zoo); this.zoo.end();
    const film = this.film, L = film ? film.lg : this.langue(dt), A = this.A, c = this.P.get(B.ci) || M, intro = this.etat === 'intro' || this.etat === 'attente', fin = this.etat === 'fin' || M.arrive && B.s > F.FIN - 10; let tx = c.x, ty = 5 + 1.5 * Math.sin(T * .8), vif = 2.6, fixe = 0; if (A) { tx = A.ty === 2 ? A.T[0][1] + A.sg * 9 * (smooth(.02, .27, A.t - A.w) - .5) * 2 : A.T ? A.T[Math.max(A.i, 0)][1] : c.x; ty = 4; vif = 7; fixe = 1; } else if (pr) { tx = pr.tx; ty = pr.ty; vif = 8; fixe = 1; } if (intro) { ty = 26 - 20 * smooth(1.2, 3.4, this.ti || 0); tx = 0; } if (fin) { tx = 0; ty = 4.2; }
    if (this.etat === 'intro') B.v = 0, B.s = lerp(this.b0 ?? DEPART - 88, DEPART - 46, smooth(.6, INTRO, this.ti)); const by = this.bete, vb = this.etat === 'intro' ? 12 : B.v; if (film) ({ tx, ty, vif } = film.tete); by.s = B.s; by.x = B.x; let lg = L || pr, vv = vb, haut = 0; const E = this.ep?.tick(dt); if (E) { by.s = E.s; by.x = E.x; ({ tx, ty, vif, fixe = 0 } = E); lg = E.lg || null; vv = E.v; } if (fin && !L && this.retour && !E) { const k = .5 + .5 * Math.sin(T * 5 + this.F0); this.ft = (this.ft || 0) + dt; lg = { a: F.point(F.FIN + 19 + 2 * Math.sin(this.ft * 1.7), 1.8 * Math.sin(this.ft * 2.3), 1.6 + Math.sin(this.ft * 3)), k: clamp(.55 + .5 * Math.sin(this.ft * 4), 0, 1) }; }
    by.tick(dt, { v: vv, tx, ty, vif, fixe, recul: 0, secoue: 0, langue: lg });
    // il fracasse les branches basses que l'on a passées en glissant
    if (this.bs0 !== undefined && !E) this.foret.obstacles(B.s, o => { if ((o.t === 'basse' || o.t === 'arche') && Math.abs(o.x - B.x) < 40 && o.s > this.bs0 && o.s <= B.s) { const q = F.point(o.s, clamp(B.x, o.x - 26, o.x + 26), 6); this.fx.a.emit(26, q, v3(0, .6, 0), GROS); sfx.at('b_slam', q, 2, 22, .15); sfx.at('body', q, 2, 22, .2); this.vie.tombe(q, 14); } }); this.bs0 = B.s;
    // panneaux là où la langue va tomber ; ils bipent pour celui qui est visé
    if (this.pan.tick(dt, this.etat === 'jeu' ? this.A : null, i => this.A.w + i * COUP + .06, G.cam) && this.A?.id === M.id) sfx.play('tick', -13, .02);
    this.air.tick(dt, M.s, M.mort || Math.abs(M.cp) > .8 ? 0 : M.v, M.y + 1.5, M.x, Math.tan(clamp(M.cp, -.8, .8))); this.souffle?.cale(this.etat === 'jeu' && !M.mort ? clamp(M.v / VE, 0, 1.1) : 0);
    if (M.v > 20 && !M.mort) for (let i = Math.random() < dt * 42 ? 1 : 0; i > 0; i--) this.fx.b.emit(1, F.point(M.s + rnd(18, 70), M.x + rnd(-14, 14), M.y + rnd(.6, 9)), v3(0, .2, 0), BRUME);
    if (by.pas) for (const q of by.pas) { const d = q.distanceTo(G.cam.position); sfx.at('b_slam', q, -5, 16, .12); this.fx.a.emit(9, q, v3(0, .8, 0), GROS); if (d < 160) this.vie.tombe(q, 3); }
    if (Math.random() < dt * 14) this.fx.b.emit(1, G.cam.position.clone().add(fwd(rnd(6.28), 0).multiplyScalar(rnd(4, 26))).add(v3(0, rnd(-2, 9), 0)), v3(.2, .2, 0), POLLEN);
    // les herbes s'écartent devant la fourmi et devant le fourmilier ; la forêt vit autour
    { const b = G.spc.on && this.suivi ? this.suivi.b : M.b; F.VOILE.p.value.set(b.p.x, b.p.z, M.mort && b === M.b ? 0 : 7.5, 0); } { const q = F.point(by.s - 48, by.x, 0); F.VOILE.f.value.set(q.x, q.z, film?.nom === 'patte' || this.ep?.c.n === 'pattes' ? 0 : 40, 0); } { const o = this.tronc, d = o.userData; if (o.count && !this.ep && (B.s > d.s - 14 || M.s > d.s + 260)) { if (B.s < d.s + 20) for (let i = -28; i <= 28; i += 4) this.fx.a.emit(8, F.point(d.s, clamp(d.x - d.cote * 36 + i, -70, 70), 5), v3(0, .7, 0), GROS); sfx.at('b_slam', F.point(d.s, d.x, 4), 2, 22, .1); o.count = 0; } } this.vie.tick(dt, { M, B, zoo: null, foret: this.foret, cam: G.cam, jour: this.jour });
    this.foret.avance(M.mort && this.suivi ? this.suivi.s : M.s, false, this.qual); this.foret.gouttes(F.VOILE.h.value); this.flash.intensity = Math.max(this.flash.intensity - dt * 260, 0); this.fx.tick(dt, this.px.world, G.r.domElement.height / 2 / Math.tan(rad(G.cam.fov / 2)), G.cam);
  }
  // cordes vues de l'extérieur, des poings du cavalier à la tête de la fourmi
  cordes(p) {
    const m = p.f.model; if (!p.c || !m) return; const v = !m.isGhost && !p.parti && p.b.mb; for (const c of p.c) c.o.visible = !!v; if (!v) return; desarme(m.rig); [-1, 1].forEach((s, i) => { const h = s > 0 ? m.rig.hr : m.rig.hl, a = h.getWorldPosition(v3()), b = attache(p.b, s); p.c[i].tend(a, b, a.distanceTo(b) * .07, .02 + (p.el ? .03 : 0), this.t + i); });
  }
  // avalé : on suit un autre cavalier, de derrière ou par ses yeux (js/spectateur.js)
  regardeur(dt) {
    const M = this.moi, L = M.parti && M.mort && !this.film && !this.retour ? [...this.P.values()].filter(p => !p.mort && !p.arrive) : []; this.suivi = L[0]; const p = this.suivi; this.sT = p ? (this.sT || 0) + dt : 0; if (!p || this.sT < .8 || this.ep && this.ep.rac < 1) { this.G.spc.suit(null, dt); return; }
    const g = F.doux(p.s + 2, p.x), gl = this.sgl = lerp(this.sgl || 0, p.gl > 0 ? 1 : 0, damp(9, dt)); this.G.spc.suit(p.f, dt, { net: 1, oeil: F.point(p.s, p.x, Math.max(g, F.EAU - 1.1) + p.h + SELLE + 1.06 - 1.2 * gl) });
  }
  brasDe(p, dt, now) {
    const G = this.G, V = G.spc.view, f = p.f; if (this.msv !== V) { this.ms?.remove(); this.msv = V; this.ms = new Mains(V); } const v = f.v.clone(), s = f.slide, a = f.crouch; f.v.copy(fwd(f.yaw, 0)).multiplyScalar(p.sol ? 5 : 1); f.slide = f.crouch = 0; V.update(dt, now / 1000); f.v.copy(v); f.slide = s; f.crouch = a;
    this.ms.pose(dt, { tour: this.rl0 || 0, saut: !p.sol, glisse: p.gl > 0, elan: p.v > VJ + 6 ? 1 : 0, pas: p.b.ph || 0, choc: p.choc > 0 ? 1 : 0, vu: true }, G.cam, G.vcam, p.b); const q = G.cam.quaternion.clone().invert(); V.sun.position.copy(this.jour.d).applyQuaternion(q); V.scene.environmentRotation.setFromQuaternion(q); return V;
  }
  vue(t) { this.vue3 = t; const m = this.moi.f.model; m?.ghost(!t); }
  camera(dt) {
    const G = this.G, c = G.cam, M = this.moi, f = M.f; G.shk = 0; if (c.view?.enabled) c.clearViewOffset(); if (c.far !== 1100) { c.far = 1100; c.near = .12; c.updateProjectionMatrix(); }
    const champ = v => { if (Math.abs(c.fov - v) > .01) { c.fov = v; c.updateProjectionMatrix(); } }, regarde = (p, t, k = 1) => { c.position.lerp(p, k); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(c.position, t, v3(0, 1, 0))); c.quaternion.slerp(q, k); }, montre = o => { if (f.model && f.model.isGhost === o) f.model.ghost(!o); }, ep = !this.film && !this.retour && this.ep, dehors = ep ? () => {} : montre;
    if (this.film) { dehors(true); this.film.cam(c, champ); }
    else if (this.etat === 'attente' || this.etat === 'intro' && this.ti < 3) { dehors(true); champ(46); const u = smooth(0, 3, this.ti || 0), p = F.point(M.s + lerp(13, 8, u), M.x + lerp(6, 4.4, u), 0); p.y = F.sol(M.s + 9, M.x + 5) + lerp(2.2, 3.4, u); regarde(p, F.point(M.s - 20, M.x - 2, 7.5)); }
    else if (G.spc.on) { const p = this.suivi, S = G.spc, vk = clamp(p.v / VJ, 0, 1.5); this.fk = lerp(this.fk || 0, 14 * Math.min(vk, 1) + 30 * Math.max(vk - 1, 0) * 2, damp(3, dt)); champ(Math.min(G.fov0() + this.fk, 122)); c.position.copy(S.p); c.quaternion.setFromEuler(new THREE.Euler(S.x, S.y, 0, 'YXZ')); this.rl0 = lerp(this.rl0 || 0, clamp(Math.sin(wrap(p.cp + wrap(S.y - F.cap(p.s)))) * .7, -1, 1), damp(5, dt)); c.rotateZ(-this.rl0 * .085); }
    else if (M.mort) {
      dehors(true); champ(56); if (M.parti && M.mort) { if (this.suivi && this.sT > .8) { const p = this.suivi; regarde(F.point(p.s - 11, p.x, p.y + 6), F.point(p.s + 8, p.x, p.y + 2), damp(6, dt)); c.updateMatrixWorld(); this.suite(); return; } }
      if (!this.cm) { this.cm = F.point(M.s + 2, M.x + (M.x > 0 ? -13 : 13), F.sol(M.s, M.x) + 8.5); c.position.copy(this.cm); } regarde(this.cm, (this.A?.ty === 3 ? this.A.a : this.bete.nez).clone().lerp(this.bete.nez, .4), this.cm.ok ? damp(9, dt) : 1); this.cm.ok = true;
    } else if (this.retour) { champ(58); const p = F.point(F.FIN + 34, .6, F.haut(F.FIN + 30, 0) + 2.9); dehors(false); regarde(p, F.point(F.FIN + 8, 0, 4.2), damp(4.5, dt)); }
    else {
      dehors(this.vue3); if (this.etat === 'intro' && this.ti < 3.1) { f.yaw = F.cap(M.s); f.pitch = 0; } /* plus on va vite, plus le champ s'ouvre */ const vk = clamp(M.v / VJ, 0, 1.5); this.fk = lerp(this.fk || 0, 14 * Math.min(vk, 1) + 30 * Math.max(vk - 1, 0) * 2, damp(3, dt)); champ(Math.min(G.fov0() + this.fk, 122)); const y = f.aimYaw() + this.dyaw, pi = f.aimPitch();
      // la vue glisse : elle suit un relief adouci et les sauts, jamais les foulées ni les chocs
      const cs = Math.cos(M.cp), sn = Math.sin(M.cp); let g = 0; for (const k of [-4, 0, 4, 9]) g += Math.max(F.doux(M.s + k * cs, clamp(M.x + k * sn, -70, 70)), F.EAU - 1.1) * .25; if (this.yg === undefined || !dt && !this.yv) { this.yg = g; this.yv = 0; this.yh = 0; } if (dt) { const w = 9, n = 3; for (let i = 0; i < n; i++) { const h = dt / n; this.yv += ((g - this.yg) * w * w - 2 * w * this.yv) * h; this.yg += this.yv * h; } this.yh = lerp(this.yh, M.sol ? 0 : Math.max(M.h, 0), damp(M.sol ? 11 : 20, dt)); this.yl = lerp(this.yl || 0, M.gl > 0 ? 1 : 0, damp(9, dt)); }
      const bas = Math.max(F.doux(M.s, M.x), F.EAU - 1.1), e = F.point(M.s, M.x, Math.max(this.yg, bas - .5) + this.yh + SELLE + 1.06 - 1.2 * (this.yl || 0)); if (this.vue3) { e.add(fwd(y, pi * .6).multiplyScalar(-8)).add(v3(0, 2.4, 0)); const [s, x] = F.versSX(e, M.s); this.y3 = lerp(this.y3 ?? 0, Math.max(F.doux(s, x) + 1 - e.y, 0), damp(8, dt)); e.y += this.y3; } c.position.copy(e); c.quaternion.setFromEuler(new THREE.Euler(pi, y, 0, 'YXZ'));
      this.rl0 = lerp(this.rl0 || 0, clamp(Math.sin(wrap(M.cp + wrap(y - F.cap(M.s)))) * .7 + (M.tr || 0) * .5, -1, 1), damp(5, dt)); c.rotateZ(-this.rl0 * .085 * (this.arriere ? -1 : 1));
    }
    if (ep) { ep.cam(c, dt); montre(ep.rac < .8 || this.vue3); }
    c.updateMatrixWorld(); this.suite();
  }
  suite() { const c = this.G.cam, d = c.getWorldDirection(v3()); this.jour.suit(c.position, d.clone().setY(0).normalize()); sfx.ear(c.position, d); }
  image() { const G = this.G, r = G.r; if (!G.im) { r.setRenderTarget(null); r.clear(); r.render(this.sc, G.cam); return; } // le flou file depuis le point vers lequel on court
    const M = this.moi, jeu = M && !this.film && !this.ep && !M.mort && !this.retour && this.etat !== 'attente' && !(this.etat === 'intro' && this.ti < 3), L = G.cam.position.clone(), a = F.cap(M?.s || 0) - (M?.cp || 0), d = fwd(a, 0); if (d.dot(G.cam.getWorldDirection(v3())) < 0) d.negate(); L.addScaledVector(d, 100).project(G.cam); const foyer = { x: clamp(L.x * .5 + .5, -2, 3), y: clamp(L.y * .5 + .5, -2, 3) }, vite = jeu ? (this.arriere ? .3 : 1) * Math.max(M.v - 8, 0) * .026 * (1 + .5 * clamp((M.v - VJ) / 18, 0, 1)) : 0;
    G.im.render(this.sc, G.cam, { ...(this.film?.net || this.ep ? { objectif: 1, ray: .010 * (1 - (this.ep?.rac || 0)) } : {}), vite, foyer, net: this.vue3 ? 11 : 3.4, air: .22, flou: .5, loin: this.film?.net || this.ep ? [(this.film || this.ep).d * 1.7 + 6, (this.film || this.ep).d * 7 + 60] : [95, 280], halo: .3 }); }
  hud(dt) {
    const e = this.e, M = this.moi, B = this.B, pos = s => clamp(s / F.FIN, 0, 1) * 100 + '%'; for (const p of this.P.values()) { this.pts.get(p.id).style.left = pos(p.s); if (p.nom) { const v = p.f.vis.clone().add(v3(0, 2.6, 0)).project(this.G.cam), o = v.z < 1 && !p.mort && !p.arrive; p.nom.style.opacity = o ? 1 : 0; if (o) p.nom.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`; } } e.f.style.left = pos(B.s);
    const d = M.s - B.s, vif = this.etat === 'jeu' && !M.mort && !M.arrive && !this.ep, q = Math.max(Math.round(cm(d)), 0); if (this.dq !== q + '' + vif) { this.dq = q + '' + vif; e.dist.textContent = vif ? `Fourmilier à ${q} cm` : ''; e.dist.className = d < 26 ? 'dist p' : 'dist'; } e.elan.lastChild.firstChild.style.width = M.elan * 100 + '%'; e.elan.hidden = M.mort || M.arrive; e.bord.style.opacity = vif ? clamp((30 - d) / 26, 0, .75) * (.8 + .2 * Math.sin(this.t * 7)) : 0;
    // le cœur s'emballe quand il approche, ou quand il vient d'en avaler un autre
    if (vif) { const k = Math.max(1 - smooth(18, 74, d), .75 * (this.pro?.peur || 0)); this.ba = (this.ba ?? .5) - dt; if (this.ba <= 0) { this.ba = lerp(1.0, .40, k); sfx.play('h_coeur', lerp(-15, 0, k), .02); } }
    if (this.alT > 0 && (this.alT -= dt) <= 0) e.al.className = 'al'; if (vif && B.bite <= 0 && d < 7 && Math.abs(B.x - M.x) < (d < 0 ? 60 : 17)) { this.B.bite = 1.1; sfx.play('b_bite', -2, .06); M.v = 54; M.fl = 1; this.blesse(M, DEGATS[this.lvl] + 8); }
  }
  remove() { document.getElementById('hud').classList.remove('intro');
    this.film?.remove(); this.film = null; this.finPassage(); this.mort = true; this.mus?.fin(.6); this.amb?.fin(.6); this.souffle?.fin(.5); this.mains?.remove(); this.ms?.remove(); this.ms = this.msv = null; for (const p of this.P.values()) p.c?.forEach(c => c.remove()); this.pan?.remove(); this.air?.remove(); this.vie?.remove(); this.pro?.remove(); removeEventListener('keydown', this.ku); const G = this.G, o = this.old; if (o) { G.fx = o.fx; G.flash = o.flash; G.r.toneMappingExposure = o.ex; } this.h?.remove(); this.st?.remove(); document.getElementById('hud').classList.remove('co'); for (const p of this.P.values()) { p.f.remove(); p.f.model = null; } this.P.clear();
    G.cam.near = .06; G.cam.far = 900; G.cam.updateProjectionMatrix(); this.zoo?.remove(); this.bete?.remove(); this.foret?.remove(); this.jour?.remove(); this.fx?.sang?.clear?.(); this.sc.traverse(m => { if (m.isPoints || m.isInstancedMesh && !m.userData.n) m.geometry?.dispose?.(); }); this.sc.clear();
  }
}

// Un combattant (joueur local, bot ou joueur distant) et l'intelligence des bots.
import { R, WEAPONS, ALLURE, v3, lerp, clamp, smooth, toward, wrap, rnd, damp, rad, fwd, pick, UP } from './core.js';
import { TEST } from './core.js'; import { CLASSES } from './classes.js';
import { Soldier } from './actors.js'; import { okKit } from './skins.js'; import { sfx } from './sfx.js';
const w0 = f => f.g.world?.eau && f.vis.y < -.3;   // dans l'eau : js/eau.js fait les bruits
export class Fighter {
  constructor(g, id, slot, name, kind) { Object.assign(this, { g, id, slot, name, kind, hp: 100, alive: false, protect: 0, ix: 0, iz: 0, jump: false, icrouch: false, iwalk: false, ifire: false, iads: false, ireload: false, yaw: 0, pitch: 0, rx: 0, ry: 0, tx: 0, ty: 0, eye: R.EYE, crouch: 0, ads: 0, grounded: true, p: v3(), pp: v3(), vis: v3(), v: v3(), step: 0, fall: 0, sm: 0, iprone: false, prone: 0, pp0: false, ps0: false, kit: okKit(), next: null, w: 0, lw: 1, am: WEAPONS.map(w => w.mag), sw: 0, isprint: false, sprint: 0, slide: 0, slcd: 0, cp: false, dj: true, jb: 0, cd: 0, reload: -1, spray: 0, bloom: 0, held: false, buf: [], off: null, kills: 0, deaths: 0, model: null, view: null, sendT: 0, lastFire: -9, cl: 'soldat', team: -1, glide: false, mant: null, ihold: false, iuse: false, bo: {}, vies: [], dash: 0, dcd: 0, idash: false }); }
  get C() { return CLASSES[this.cl]; }
  // améliorations du mode infini (js/doree.js) : f.bo compte celles qu'on a prises, toujours calculées sur les valeurs de base
  pv(n = 0, c = this.cl) { return Math.round(CLASSES[c].hp * (100 + 10 * ((this.bo.h || 0) + n)) / 100); }
  mag(i = this.w, n = 0) { const W = WEAPONS[i], k = (this.bo.c || 0) + n; return k && !W.melee ? Math.ceil(W.mag * (100 + 10 * k) / 100 - 1e-6) : W.mag; }
  // deuxième saut à ressorts et dash : le niveau 1 donne la capacité, les suivants l'améliorent
  static DELAI = [0, 10, 7, 5, 3.5];
  // durée du dash selon ses améliorations de distance : 8, 10, 12, 14 puis 16 unités
  static elan(n) { return .2 + .055 * Math.min(n || 0, 4); }
  get bond() { return R.JUMP2 * Math.sqrt(1 + 2 * (this.bo.j || 0)); }   // 3, 5, 7, 9 fois la hauteur d'un saut normal, et ainsi de suite
  get pause() { return Fighter.DELAI[Math.min(this.bo.w || 0, 4)]; }
  // touche avancer : deux appuis très rapprochés lancent le dash
  tape() { const t = performance.now(), ok = t - (this.av0 || -1e9) < 280; this.av0 = ok ? -1e9 : t; if (ok) this.idash = true; }
  get rv() { return 1 / Fighter.recharge(this.bo.r || 0); }
  // part du temps de rechargement qui reste : 40 % de moins au premier bonus, puis 20 % de moins sur ce qui reste
  static recharge(n) { return n > 0 ? .6 * .8 ** (n - 1) : 1; }
  get cad() { return 1 + .1 * (this.bo.t || 0); }   // cadence de tir
  get force() { return 1 + .15 * (this.deg || 0) + .1 * (this.bo.d || 0); }
  get max() { return this.pv(); }
  nextMax() { return this.pv(0, (this.next || this.kit).c); }
  get W() { return WEAPONS[this.w]; }
  // vitesse selon l'arme en main et le poids de l'autre (la moyenne des autres s'il y en a plusieurs) ; en Gun Game il n'y a qu'une arme
  get mv() { let s = 0, n = 0; if (this.g.only?.(this) === undefined) for (const i of this.kit.g) if (i !== this.w && WEAPONS[i]) { s += WEAPONS[i].pds; n++; } return this.W.mv * (ALLURE - (n ? s / n / 100 : 0)); }
  get ammo() { return this.am?.[this.w] ?? 0; }
  set ammo(v) { this.am[this.w] = v; }
  // changement d'arme : la recharge en cours est perdue
  arm(i) { if (i === this.w || !WEAPONS[i]) return; const o = this.kind === 'remote' ? undefined : this.g.only?.(this); if (o !== undefined && o !== i) return; const lent = WEAPONS[i].lourd || WEAPONS[this.w]?.lourd; this.lw = this.w; this.w = i; this.sw = Math.max(lent ? R.SWAP_L : R.SWAP, this.sw); this.sw0 = this.sw; this.tard = !!lent; this.reload = -1; this.spray = 0; this.cd = Math.max(this.cd, 0); this.ads = Math.min(this.ads, .3); this.model?.rig.setW(i); if (!lent) this.view?.rig.setW(i); if (this.kind === 'local') { sfx.play('swap', -12, .05); this.g.armed?.(); } }
  // set choisi : pris en main à la prochaine apparition
  setKit(k) { this.next = okKit(k); if (!this.alive) this.takeKit(); }
  takeKit() { if (this.next) { this.kit = this.next; this.next = null; } const eco = this.g.eco; if (eco) { this.kit = eco.kit(this, this.kit); eco.secours(this); } this.cl = this.kit.c; this.gun0(); this.view?.body(this.cl); this.view?.rig.setKit(this.kit); this.view?.rig.setW(this.w); }
  // arme en main au départ : celle du set, ou celle du palier en Gun Game
  gun0() { const o = this.g.only?.(this); if (o === undefined && this.g.eco && this.kit.g.includes(this.w) && !this.W.melee) { this.lw = this.kit.g.find(i => i !== this.w) ?? 7; return; } this.w = o ?? this.kit.g[0]; this.lw = o ?? this.kit.g[1]; }
  place(p, yaw) {
    this.takeKit();
    for (const k of ['p', 'pp', 'vis']) this[k].copy(p); this.v.set(0, 0, 0); this.yaw = yaw; Object.assign(this, { pitch: 0, rx: 0, ry: 0, tx: 0, ty: 0, buf: [], hp: this.max, alive: true, glide: false, mant: null, cv: null, protect: R.PROTECT, am: this.res ? this.am : WEAPONS.map(w => w.mag), sw: 0, tard: false, sprint: 0, slide: 0, slcd: 0, dj: true, jb: 0, dash: 0, idash: false, reload: -1, spray: 0, bloom: 0, cd: 0, crouch: 0, eye: R.EYE, ads: 0, step: 0, sm: 0, ix: 0, iz: 0, ifire: false, fall: 0, grounded: true, iprone: false, prone: 0, pp0: false });
    this.model?.remove(); this.model = new Soldier(this, this.g.scene); this.view?.reset(); if (this.kind === 'local') this.g.armed?.(); this.model.pose(0);
  }
  die(dir, part) { this.alive = false; this.imu = 0; this.model?.bleu(false); this.reload = -1; if (this.model) { this.model.ragdoll(dir, part, this.v, this.g.world); this.g.dead.push(this.model); this.model = null; } sfx.at('body', this.vis, -6, 5); }
  remove() { this.model?.remove(); this.model = null; this.alive = false; }
  eyePos() { return v3(this.vis.x, this.vis.y + this.eye + this.sm, this.vis.z); }
  aimYaw() { return this.yaw + this.ry; }
  aimPitch() { return clamp(this.pitch + this.rx, -1.54, 1.54); }
  speed() { return Math.hypot(this.v.x, this.v.z); }
  // tirer la souris vers le bas compense le recul avant de baisser la visée de base
  look(dx, dy) { this.yaw = wrap(this.yaw - dx); let d = -dy; if (d < 0 && this.rx > 0) { const u = Math.min(-d, this.rx); this.rx -= u; this.tx = Math.max(this.tx - u, 0); d += u; } this.pitch = clamp(this.pitch + d, -1.54, 1.54); this.view?.look(dx, dy); }
  frame(dt, a) { if (this.kind === 'remote') this.interp(dt); else this.vis.lerpVectors(this.pp, this.p, a); this.sm *= Math.exp(-16 * dt); if (this.model && this.alive && !this.g.intro && !this.g.epi) { this.model.pose(dt); const r = (this.imu || 0) - performance.now(); this.model.bleu(r > 0 && r % 360 > 150); } }
  tick(dt) {
    this.protect = Math.max(this.protect - dt, 0); if (!this.alive) return;
    if (this.kind === 'remote') { this.slidefx(dt); this.cd = Math.max(this.cd - dt, 0); if (this.reload >= 0 && (this.reload += dt * this.rv) > this.W.rl) this.reload = -1; this.steps(dt); return; }
    this.pp.copy(this.p); this.move(dt); this.weapon(dt); this.steps(dt); this.sendT -= dt;
    if (this.sendT <= 0) { this.sendT = Math.max(this.sendT + 1 / 50, 0); const f = (this.crouch > .5 ? 1 : 0) | (this.iads && this.reload < 0 ? 2 : 0) | (this.grounded ? 4 : 0) | (this.reload >= 0 ? 8 : 0) | (this.iwalk ? 16 : 0) | (this.slide > 0 ? 32 : 0) | (this.sprint > .5 ? 64 : 0) | (this.pp0 ? 128 : 0) | (this.glide ? 256 : 0) | (this.mant ? 512 : 0) | (this.iuse ? 1024 : 0) | (this.dash > 0 ? 2048 : 0), r = x => Math.round(x * 1000) / 1000; this.g.sendState(this.id, [Math.round(performance.now()), r(this.p.x), r(this.p.y), r(this.p.z), r(this.v.x), r(this.v.y), r(this.v.z), r(this.aimYaw()), r(this.aimPitch()), f, this.w]); }
    if (this.p.y < this.g.world.cfg.kill) this.g.fell(this);
  }
  move(dt) {
    const g = this.g, w = g.world, fr = g.frozen, v = this.v, p = this.p, C = this.C, S = C.s, HS = Math.min(1.8, 1.8 * S); this.dcd = Math.max(this.dcd - dt, 0); const go = this.idash && this.bo.w && this.dcd <= 0 && !fr && !this.pp0; this.idash = false; if (this.mant) { this.climb(dt); return; } const nage = this.nage = !!w.eau && this.grounded && this.surf === 'eau'; if (nage) this.iprone = false; const press = this.icrouch && !this.cp && !nage; this.cp = this.icrouch; this.slcd -= dt; this.jb -= dt;
    // allongé : bascule ; en pleine course on plonge ; sauter, courir ou s'accroupir relève
    const sp0 = this.isprint && !this.ps0; this.ps0 = this.isprint;
    if (this.pp0 && this.iprone && (this.jump || press || sp0 && this.iz < -.3)) { this.iprone = false; this.jump = false; }
    if (this.iprone && !this.pp0) { const s = this.speed(); if (this.grounded && !fr && s > R.RUN * 1.08) { const k = Math.max(s, 9.6) / s; v.x *= k; v.z *= k; v.y = 3.3; this.grounded = false; this.dive = true; sfx.at('jump2', p, this.kind === 'local' ? -18 : -9, 5); this.view?.jump(); } this.slide = 0; this.pp0 = true; this.view?.slid(); }
    else if (!this.iprone && this.pp0 && w.push(p.clone(), 1.28, R.STEP + .1) < .03) this.pp0 = false;
    this.prone = toward(this.prone, this.pp0 ? 1 : 0, dt * (this.dive ? 4.5 : 3)); if (this.grounded) this.dive = false; const pr = smooth(0, 1, this.prone);
    if (go) { this.dash = Fighter.elan(this.bo.x); this.dcd = this.pause; this.dd = fwd(this.yaw, 0); this.slide = 0; this.iprone = false; this.view?.slid(); }
    // course : vers l'avant, sans viser ni tirer ; glissade : s'accroupir en courant
    const spr = this.isprint && this.iz < -.3 && !this.iads && !this.ifire && !this.icrouch && !fr && !this.pp0 && !nage; this.sprint = toward(this.sprint, spr && this.speed() > 3 ? 1 : 0, dt * 7);
    if ((press || this.icrouch && this.land0) && this.grounded && !nage && !fr && !this.pp0 && this.slcd <= 0 && this.speed() > R.RUN * .97) { const s = this.speed(), k = Math.min(Math.max(s + 3.6, R.SLIDE - 1.5), Math.max(R.SLIDE, s)) / s; v.x *= k; v.z *= k; this.slide = .95; this.slcd = 1.25; sfx.at('slide', p, this.kind === 'local' ? -14 : -5, 5); this.view?.slid(); } this.land0 = false;
    if (nage) this.slide = 0; if (this.slide > 0) { this.slide -= dt; if (!this.icrouch && this.slide < .75 || this.speed() < 4.2 || fr) this.slide = 0; }
    let wc = this.icrouch || this.slide > 0 || this.prone > .35; if (!wc && this.crouch > .01 && w.push(p.clone(), HS, R.STEP + .1) > .03) wc = true;
    this.crouch = toward(this.crouch, wc ? 1 : 0, dt * (this.slide > 0 ? 10 : 6.5)); this.eye = lerp(R.EYE, this.el = lerp(this.el || R.EYE_C, this.slide > 0 ? R.EYE_S : R.EYE_C, damp(12, dt)), smooth(0, 1, this.crouch)); this.eye = lerp(this.eye, R.EYE_P, pr) * S; const H = lerp(lerp(HS, Math.min(1.28, 1.35 * S), this.crouch), R.H_P, pr);
    let mx = (this.iwalk ? R.WALK : spr ? R.SPRINT : R.RUN) * this.mv * C.mv * (1 + .1 * (this.bo.v || 0)); if (nage) mx *= .68; mx *= lerp(1, R.ADS_K, this.ads); if (this.slowT > 0) { this.slowT -= dt; mx *= .45; } mx = lerp(mx, Math.min(mx, R.CROUCH), this.crouch); mx = lerp(mx, Math.min(mx, R.PRONE), pr);
    const wi = v3(this.ix, 0, this.iz); if (fr) wi.set(0, 0, 0); if (wi.lengthSq() > 1) wi.normalize(); wi.applyAxisAngle(UP, this.yaw);
    if (this.grounded) {
      const s = Math.hypot(v.x, v.z); if (s > 0) { const k = Math.max(s - Math.max(s, R.STOP) * (this.slide > 0 ? .75 : this.pp0 && s > 2.4 ? 2.6 : R.FRICTION) * dt, 0) / s; v.x *= k; v.z *= k; } if (this.slide > 0) this.accel(wi, 2.5, 5, 2.5, dt); else this.accel(wi, mx, R.ACCEL, Math.max(mx, 2.7), dt); v.y = 0; this.dj = true; this.sj = 0;
      if ((this.jump || this.jb > 0) && !fr) { this.slide = 0; this.jb = 0; if (this.ledge(wi, 1.05)) return; v.y = R.JUMP * C.jp; this.grounded = false; this.view?.jump(); sfx.at('step_concrete', p, -14, 4); }
      this.glide = false;
    } else {
      // rebord à portée de main : on grimpe si on pousse vers lui
      if (!fr && !this.pp0 && this.iz < -.3 && (this.ck = (this.ck || 0) + 1) % 4 === 0 && this.ledge(wi, R.CLIMB0, v.y > 0 ? p.y + v.y * v.y / (2 * R.GRAVITY) - .05 : -1e9)) return;
      this.fall = -v.y; this.accel(wi, R.AIR_CAP, R.AIR_ACCEL, mx, dt);
      // super saut : on file dans la direction voulue, et on peut en changer jusqu'à la chute
      if (this.sj && !(this.dash > 0) && !fr && wi.lengthSq() > .01) { const l = wi.length(), k = damp(5, dt); v.x = lerp(v.x, wi.x / l * this.sj, k); v.z = lerp(v.z, wi.z / l * this.sj, k); } v.y -= R.GRAVITY * dt;
      // parachute : touche de saut maintenue pendant la descente
      const gl = !!C.glide && this.ihold && !this.pp0 && !fr && v.y < -1.2 && !this.jump && (this.glide || !w.ground(p, 0, 1.3)); if (gl && !this.glide) { sfx.at('jump2', p, this.kind === 'local' ? -15 : -8, 5); this.view?.jump(); } this.glide = gl;
      if (gl) { v.y = Math.max(v.y, lerp(v.y, -R.FALL, damp(9, dt))); this.fall = 0; const k = damp(2.4, dt), s = R.RUN * 1.18; v.x = lerp(v.x, wi.x * s, k); v.z = lerp(v.z, wi.z * s, k); }
      // deuxième saut en l'air ; tout près du sol, l'appui est gardé pour rebondir
      if (this.jump && !fr && !this.pp0) { if (v.y < 0 && w.ground(p, 0, .5)) this.jb = .15; else if (this.dj) { this.dj = false; v.y = this.bond; this.sj = this.bo.j ? R.SPRINT * 1.15 * C.mv * (1 + .1 * (this.bo.v || 0)) : 0; const l = wi.length(); if (l > .1) { const s = Math.max(this.speed(), this.bo.j ? this.sj : R.RUN); v.x = lerp(v.x, wi.x / l * s, .65); v.z = lerp(v.z, wi.z / l * s, .65); } this.view?.jump(); sfx.at('jump2', p, this.kind === 'local' ? -16 : -8, 5); this.g.fx?.ring(p, .9); } } }
    // dash : tout droit, sans tomber, puis retour à la vitesse de course
    if (this.dash > 0) { this.dash -= dt; const k = this.dash > 0 && !fr ? 36 : Math.min(mx, R.SPRINT * 1.3); v.x = this.dd.x * k; v.z = this.dd.z * k; if (!this.grounded) { v.y = Math.max(v.y, 0); this.fall = 0; } }
    this.jump = false; p.addScaledVector(v, dt); g.mi?.block(this); const y0 = p.y, vy = v.y; w.push(p, H, this.grounded ? lerp(R.STEP, R.STEP_P, pr) : .04, v); if (this.grounded) { p.y = y0; v.y = 0; }
    w.bound(p, v); const gr = w.ground(p, .75, this.grounded ? .42 : .02);
    if (gr && (this.grounded || vy <= 0) && gr.p.y - p.y < (this.grounded ? .5 : .74)) {
      if (!this.grounded) { if (this.fall > 3 && gr.surf !== 'eau') { sfx.at('land', p, lerp(-18, -6, clamp(this.fall / 9, 0, 1)), 5); this.view?.land(this.fall); } this.grounded = true; this.land0 = true; } else { const d = p.y - gr.p.y; if (Math.abs(d) > .03) this.sm = clamp(this.sm + d, -.5, .5); }
      p.y = gr.p.y; v.y = 0; this.surf = gr.surf;
    } else if (this.grounded) { this.grounded = false; this.fall = 0; }
  }
  // cherche un rebord devant : assez haut pour être grimpé, moins de 2 m à notre échelle, avec la place de s'y tenir
  ledge(wi, min, above = -1e9) {
    const l = Math.hypot(wi.x, wi.z); if (l < .3) return false; const w = this.g.world, p = this.p, d = v3(wi.x / l, 0, wi.z / l);
    if (fwd(this.yaw, 0).dot(d) < .3) return false;
    for (const r of [.55, .85]) {
      const h = w.ray(v3(p.x + d.x * r, p.y + R.CLIMB + .05, p.z + d.z * r), v3(0, -1, 0), R.CLIMB + .05 - min, w.W); if (!h || h.back || h.n.y < .75 || h.p.y < above) continue; const y = h.p.y, H = Math.min(1.2, 1.35 * this.C.s);
      if (!w.inside(h.p.x, h.p.z, .1) || !w.fits(h.p.x, y, h.p.z, H) || w.ray(v3(p.x, p.y + .6, p.z), v3(0, 1, 0), y - p.y + .5, w.W)) continue;
      this.mant = { a: p.clone(), b: v3(h.p.x, y, h.p.z), t: 0, d: .16 + .15 * (y - p.y), o: d }; this.slide = 0; this.jump = false; this.glide = false; this.grounded = false; this.view?.climb(); sfx.at('step_concrete', p, this.kind === 'local' ? -14 : -6, 5); return true;
    }
    return false;
  }
  climb(dt) {
    const m = this.mant, p = this.p; m.t += dt; const k = Math.min(m.t / m.d, 1); p.y = lerp(m.a.y, m.b.y, smooth(0, .72, k)); const q = smooth(.4, 1, k); p.x = lerp(m.a.x, m.b.x, q); p.z = lerp(m.a.z, m.b.z, q); this.v.set(0, 0, 0); this.sw = Math.max(this.sw, .14); this.jump = false; this.sprint = toward(this.sprint, 0, dt * 7);
    if (k >= 1) { this.mant = null; p.copy(m.b); this.v.copy(m.o).multiplyScalar(this.isprint ? 6 : 3.2); this.grounded = true; this.dj = true; this.fall = 0; this.crouch = Math.max(this.crouch, .35); sfx.at('land', p, -18, 5); }
  }
  slidefx(dt) { if ((this.slide > 0 || this.prone > .5 && this.speed() > 2.6) && this.grounded && (this.sfT = (this.sfT || 0) - dt) <= 0) { this.sfT = .03; this.g.fx?.skid(this.vis); } }
  accel(w, cap, a, mx, dt) { const l = w.length(); if (l < .01) return; const x = w.x / l, z = w.z / l, ad = cap * l - this.v.x * x - this.v.z * z; if (ad <= 0) return; const k = Math.min(a * mx * dt, ad); this.v.x += x * k; this.v.z += z * k; }
  steps(dt) {
    if (this.kind !== 'remote') this.slidefx(dt); const s = this.speed(); if (!this.grounded || s < .6 || this.slide > 0 || this.prone > .5) { this.step = Math.min(this.step, .6); return; } this.step += s * dt;
    if (w0(this)) { this.step = 0; return; } if (this.step >= lerp(1.35, 2.6, clamp(s / R.SPRINT, 0, 1))) { this.step = 0; let db = s < 3.1 ? -26 : -9; if (this.kind === 'local') db -= 10; sfx.at(this.surf === 'metal' ? 'step_metal' : 'step_concrete', this.vis, db, 6, .07); }
  }
  spread() { const W = this.W, m = clamp((this.speed() - 1.2) / (R.RUN - 1.2), 0, 1) * (this.slide > 0 ? .3 : 1) * (1 - .4 * this.prone), z = W.pel ? .4 : 1; return lerp(W.hip * (1 - .35 * this.prone) + (m * 1.9 - this.crouch * .2) * z, W.aim + m * .85 * z, smooth(0, 1, this.ads)) + (this.grounded ? 0 : 1.8 * z) + this.bloom; }
  weapon(dt) {
    const W = this.W, rs = W.rl / 2.15; this.cd -= dt; this.sw = Math.max(this.sw - dt, 0); this.ads = toward(this.ads, this.iads && this.reload < 0 && this.sw <= 0 && !(W.scope && this.cd > .25) ? 1 : 0, dt / W.ads);
    if (this.reload >= 0) { const a = this.reload; this.reload += dt * this.rv; for (const [t, n] of [[.32, 'mag_out'], [1.02, 'mag_in'], [1.62, 'bolt']]) if (a < t * rs && this.reload >= t * rs) this.kind === 'local' ? sfx.play(n, -11, .03) : sfx.at(n, this.vis, -8, 3.5); if (this.reload >= W.rl) { this.reload = -1; if (this.res) { const n = Math.min(this.mag() - this.ammo, this.res[this.w]); this.ammo += n; this.res[this.w] -= n; } else this.ammo = W.mag; } }
    else if (this.sw > 0) ; else if (this.res && !this.res[this.w] && !W.melee) { if (!this.ammo && this.cd < -.12 && (this.ifire || this.kind === 'bot')) { this.arm(this.kit.g.find(i => WEAPONS[i].melee || this.am[i] + this.res[i] > 0) ?? 7); if (this.kind === 'local') sfx.play('dry', -8); } } else if (this.ireload && this.ammo < this.mag() && this.cd < .1 || this.ammo === 0 && this.cd < -.12) { this.reload = 0; this.spray = 0; }
    if (!(this.sw > 0 || this.cd >= .1) || this.ammo >= this.mag()) this.ireload = false;
    const pr = this.reload < 0 && this.sw <= 0 && this.sprint < .45 && !this.g.frozen; if (!pr) this.bq = 0; const sp0 = this.spin || 0; this.spin = W.spin ? toward(sp0, pr && (this.ifire || this.iads && this.ammo) ? 1 : 0, dt / (pr && this.ifire ? W.spin : .9)) : 0; if (W.spin && !sp0 && this.spin) this.kind === 'local' ? sfx.play('tourne', -12) : sfx.at('tourne', this.vis, -8, 5);
    if ((this.ifire || this.bq > 0) && pr && !(W.spin && this.spin < 1)) { if (this.ammo > 0 || W.melee) { if (this.cd <= 0) { if (this.cd < -dt) this.cd = 0; if (W.burst) { this.bq = (this.bq > 0 ? this.bq : Math.min(W.burst, this.ammo)) - 1; this.cd += (this.bq > 0 ? 60 / W.rpm : W.gap) / this.cad; } else this.cd += 60 / W.rpm / this.cad; this.shoot(); } } else if (!this.held) sfx.at('dry', this.vis, -10); }
    this.held = this.ifire; const k = damp(38, dt); this.rx = lerp(this.rx, this.tx, k); this.ry = lerp(this.ry, this.ty, k);
    if (this.cd < -.03) { const q = Math.exp(-9 * dt); this.tx *= q; this.ty *= q; this.spray = Math.max(this.spray - dt * 22, 0); } this.bloom = Math.max(this.bloom - dt * 3.2, 0); this.cd = Math.max(this.cd, -1);
  }
  shoot() {
    const W = this.W; if (!W.melee) this.ammo--; this.protect = 0; const s = Math.tan(rad(this.spread()) * Math.sqrt(Math.random())), a = rnd(Math.PI * 2), y = this.aimYaw(), pt = this.aimPitch(), d = fwd(y, pt), r = v3(Math.cos(y), 0, -Math.sin(y)), u = r.clone().cross(d); d.addScaledVector(r, s * Math.cos(a)).addScaledVector(u, s * Math.sin(a)).normalize();
    const q = W.up ? [W.up, rnd(-.6, .6)] : R.RECOIL[Math.min(Math.floor(this.spray), 19)], m = (this.ads > .5 ? .82 : 1) * lerp(1, .8, this.crouch) * lerp(1, .72, this.prone) * (W.up ? 1 : W.rk); this.tx += rad(q[0]) * m; this.ty += rad(-q[1] + rnd(-.05, .05)) * m; this.spray++; this.bloom = Math.min(this.bloom + .1, .9);
    const o = v3(this.p.x, this.p.y + this.eye, this.p.z); if (W.boum) { this.g.lance(this, o, d); return; } const ds = [d]; for (let i = 1; i < (W.pel || 1); i++) { const t = Math.tan(rad(W.cone)) * Math.sqrt(i / W.pel) * lerp(1, .78, this.ads), b = i * 2.4 + a; ds.push(d.clone().addScaledVector(r, t * Math.cos(b)).addScaledVector(u, t * Math.sin(b)).normalize()); } this.g.shot(this, o, ds);
  }
  push(s) { if (!Array.isArray(s) || s.length < 10 || !s.every(Number.isFinite)) return; const o = performance.now() - s[0]; if (this.off === null || Math.abs(o - this.off) > 400) { this.off = o; this.buf = []; } else this.off = o < this.off ? o : lerp(this.off, o, .01); const l = this.buf[this.buf.length - 1]; if (l && s[0] <= l[0]) return; this.buf.push(s); if (this.buf.length > 40) this.buf.shift(); }
  interp(dt) {
    const B = this.buf; if (!B.length || !this.alive) return; const t = performance.now() - this.off - 70; while (B.length > 2 && B[1][0] <= t) B.shift(); const a = B[0], b = B[1] || a, k = b === a ? 0 : clamp((t - a[0]) / Math.max(b[0] - a[0], 1), 0, 1.4), far = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) > 3, q = far ? 1 : k, k1 = Math.min(k, 1);
    this.vis.set(lerp(a[1], b[1], q), lerp(a[2], b[2], q), lerp(a[3], b[3], q)); this.p.copy(this.vis); this.v.set(lerp(a[4], b[4], k1), lerp(a[5], b[5], k1), lerp(a[6], b[6], k1)); this.yaw = a[7] + wrap(b[7] - a[7]) * k1; this.pitch = lerp(a[8], b[8], k1); const f = a[9]; if (WEAPONS[a[10]] && a[10] !== this.w) this.arm(a[10]); if (f & 32 && !(this.slide > 0)) sfx.at('slide', this.vis, -5, 5); this.slide = f & 32 ? 1 : 0; this.sprint = toward(this.sprint, f & 64 ? 1 : 0, dt * 7); this.sw = Math.max(this.sw - dt, 0);
    this.grounded = !!(f & 4); this.crouch = toward(this.crouch, f & 1 ? 1 : 0, dt * 6.5); this.ads = toward(this.ads, f & 2 ? 1 : 0, dt / this.W.ads); this.eye = lerp(R.EYE, this.el = lerp(this.el || R.EYE_C, this.slide > 0 ? R.EYE_S : R.EYE_C, damp(12, dt)), smooth(0, 1, this.crouch)); this.pp0 = !!(f & 128); this.prone = toward(this.prone, this.pp0 ? 1 : 0, dt * 3.6); this.eye = lerp(this.eye, R.EYE_P, smooth(0, 1, this.prone)) * this.C.s; this.glide = !!(f & 256); this.iuse = !!(f & 1024); this.dash = f & 2048 ? .1 : 0; if (f & 8) { if (this.reload < 0) { this.reload = 0; sfx.at('mag_out', this.vis, -8, 3.5); } } else this.reload = -1;
  }
}
// réaction (s), vitesse de visée, erreur (deg), rafale, champ de vision (deg)
const P = [[.52, 5, 3.4, 4, 95], [.33, 8, 1.9, 7, 115], [.21, 12.5, 1.05, 12, 140]];
export class Bot {
  constructor(f, l) { Object.assign(this, { f, g: f.g, l, path: [], i: 0, t: null, seen: 0, lost: 99, lp: v3(), ex: 0, ey: 0, et: 0, st: 1, stT: 0, burst: 0, pause: 0, think: 0, stuck: 0, hold: 0, cr: false }); }
  go(p) { this.wt = 0; this.path = this.g.world.path(this.f.p, p); this.i = 0; }
  // arme selon la distance ; les recrues gardent surtout le fusil
  gun(d) { const f = this.f; if ((this.gt || 0) > performance.now() || f.reload >= 0 || f.kind === 'local' && !TEST) return; this.gt = performance.now() + rnd(2500, 5000); if (this.g.only) { const o = this.g.only(f); if (o !== undefined) { f.arm(o); return; } } if (f.res) { const L = f.kit.g.filter(i => !WEAPONS[i].melee && f.am[i] + f.res[i] > 0); f.arm(L.sort((a, b) => Math.abs(Math.log(d / WEAPONS[a].bd)) - Math.abs(Math.log(d / WEAPONS[b].bd)))[0] ?? 7); return; } f.arm(this.l === 0 && Math.random() < .5 ? f.kit.g[0] : [...f.kit.g].sort((a, b) => Math.abs(Math.log(d / WEAPONS[a].bd)) - Math.abs(Math.log(d / WEAPONS[b].bd)))[0]); }
  roam() { const w = this.g.world; if (this.g.mi) { const h = [...this.g.fighters.values()].find(o => o !== this.f && o.alive && o.id < 100); if (h) for (let i = 0; i < 12; i++) { const p = w.autour(h.p, 2, 13); if (p.distanceTo(h.p) < 9) { this.go(p); if (this.path.length) return; } } } for (let i = 0; i < 6; i++) { const p = w.pos(pick(w.goodL)); if (p.distanceTo(this.f.p) > 8) { this.go(p); if (this.path.length > 1) return; } } }
  sees(o) { const f = this.f, e = v3(f.p.x, f.p.y + f.eye, f.p.z), h = o.eyePos(), d = h.clone().sub(e); if (this.lost > .7 && fwd(f.yaw, 0).angleTo(d) > rad(P[this.l][4] / 2)) return false; return this.g.world.see(e, h) || this.g.world.see(e, v3(o.vis.x, o.vis.y + Math.min(1, o.eye * .7), o.vis.z)); }
  err(k) { const a = rnd(6.283), r = rad(P[this.l][2]) * rnd(.4, 1) * k; this.ex = Math.cos(a) * r; this.ey = Math.sin(a) * r; this.et = rnd(.18, .42); }
  aim(p, sp, dt) { const f = this.f, x = p.x - f.p.x, y = p.y - f.p.y - f.eye, z = p.z - f.p.z, dy = wrap(Math.atan2(-x, -z) + this.ex - f.aimYaw()), dp = Math.atan2(y, Math.hypot(x, z)) + this.ey - f.aimPitch(), k = damp(sp, dt), m = rad(520) * dt; f.yaw = wrap(f.yaw + clamp(dy * k, -m, m)); f.pitch = clamp(f.pitch + clamp(dp * k, -m, m), -1.4, 1.4); return Math.hypot(dy, dp); }
  tick(dt) {
    const f = this.f; if (!f.alive) { this.t = null; this.path = []; this.seen = 0; this.lost = 99; return; } if (this.g.frozen) { f.ix = f.iz = 0; f.ifire = false; return; }
    if ((this.think -= dt) <= 0) {
      this.think = .06; let t = null, bd = 1e9; for (const o of this.g.foes(f)) { if (o === f || !o.alive) continue; if (f.team >= 0 && o.team === f.team) continue; const d = o.p.distanceTo(f.p); if (d < bd && this.sees(o)) { bd = d; t = o; } else if (this.lost > 1 && (o.cd > 0 && d < 60 || o.speed() > 3.4 && d < 11)) { this.lp.copy(o.p).add(v3(rnd(-2, 2), 0, rnd(-2, 2))); this.lost = 1; this.go(this.lp); } }
      if (t) { this.t = t; this.lp.copy(t.p); if (this.lost > .7) { this.seen = 0; this.cr = Math.random() < .25; this.pn = this.l > 0 && Math.random() < .22; this.err(1.6); } this.lost = 0; this.gun(bd); } else this.t = null;
    }
    f.ihold = !f.grounded && f.v.y < -4; f.iuse = false; if (this.job(dt)) return;
    if (this.t) this.seen += dt; else this.lost += dt; if (this.t?.alive && this.seen > P[this.l][0]) this.fight(dt); else this.travel(dt);
    f.isprint = false; if (this.sprintOk) { f.isprint = true; if (this.l > 0 && f.speed() > 8 && f.slcd <= 0 && Math.random() < dt * .7) this.sl = .7; } this.sprintOk = false; if ((this.sl = (this.sl || 0) - dt) > 0) f.icrouch = true; if (f.ammo < f.mag() * .3 && this.lost > 1.2 && f.reload < 0) f.ireload = true; this.stuck = Math.hypot(f.ix, f.iz) > .5 && f.speed() < .5 ? this.stuck + dt : 0; if (this.stuck > .4) { if (f.grounded || f.v.y < 1) f.jump = true; if (this.stuck > .9) { this.stuck = 0; this.path = []; } }
  }
  // tâche prioritaire : réanimer un allié
  job(dt) {
    const j = this.g.job?.(this.f); if (!j) return false; const f = this.f, d = Math.hypot(j.p.x - f.p.x, j.p.z - f.p.z); if (this.t?.alive && this.seen > P[this.l][0] && d > 1.2 && !(this.g.mi && (this.t.T?.boss || this.t.p.distanceTo(f.p) > 5))) return false;
    if (d < 1.1 && Math.abs(j.p.y - f.p.y) < 1.2) { f.ix = f.iz = 0; f.isprint = f.jump = false; f.iuse = j.use; f.icrouch = !!j.use; if (this.t?.alive && !j.use) { this.fight(dt); f.ix = f.iz = 0; f.jump = false; } else f.ifire = false; return true; }
    if ((this.jt = (this.jt || 0) - dt) <= 0) { this.jt = 1.6; this.go(j.p); } this.lost = Math.max(this.lost, 4); if (this.t) { this.seen += dt; } if (this.i < this.path.length) { this.travel(dt); f.isprint = !!this.sprintOk; this.sprintOk = false; return true; } return false;
  }
  fight(dt) {
    const f = this.f, t = this.t; if ((this.et -= dt) <= 0) this.err(clamp(1.25 - this.seen * .35, .45, 1.2) * (1 + t.speed() * .07)); const d = t.vis.distanceTo(f.p), head = this.l === 2 && Math.floor(this.seen * 2) % 3 === 0;
    const off = this.aim(v3(t.vis.x + t.v.x * .02, t.vis.y + t.eye * (head ? .99 : t.prone > .5 ? .72 : .77), t.vis.z + t.v.z * .02), P[this.l][1], dt); f.iads = d > 7; f.iwalk = false; f.icrouch = this.cr && d > 9 && this.seen > .7; if (d < 10) f.iprone = false; else if (this.pn && d > 15 && this.seen > .8 && f.grounded) { f.iprone = true; f.icrouch = false; }
    if ((this.stT -= dt) <= 0) { this.stT = rnd(.28, .85); this.st = pick([-1, 1, 1, -1, 0]); if (this.l > 0 && d < 18 && f.grounded && !f.iprone && Math.random() < .16 * this.l) f.jump = true; } f.ix = f.icrouch || f.iprone ? 0 : this.st; f.iz = f.icrouch || f.iprone ? 0 : f.W.melee ? -1 : f.W.pres && d > 5 ? -1 : d > 16 && !f.W.scope ? -.5 : d < (f.W.boum ? 7 : 5) && !f.W.pres ? .35 : 0;
    this.pause -= dt; const ok = f.W.melee ? off < .5 && d < 2.6 : off < rad(f.W.scope ? .7 : 2.2) + (f.W.scope ? .12 : .3) / Math.max(d, 1) && !(f.W.pres && d > 13) && !(f.W.scope && f.ads < .95 && d > 7) && this.pause <= 0; if (ok && !f.ifire) this.burst = f.ammo - Math.round(rnd(2, P[this.l][3])); f.ifire = ok && f.ammo > 0; if (f.ifire && (f.W.scope || f.W.levier) && f.cd <= 0) this.pause = f.W.levier ? rnd(.05, .35) : rnd(.5, 1.3) - this.l * .15; else if (f.ifire && f.W.rpm >= 600 && !f.W.spin && !f.W.burst && d > 8 && f.ammo <= Math.max(this.burst, 0)) { f.ifire = false; this.pause = rnd(.16, .38); }
  }
  travel(dt) {
    const f = this.f; f.ifire = false; f.icrouch = false; if (this.lost > .8) f.iprone = false; f.iads = this.lost < 1.6 || !!this.t; this.ex *= .9; this.ey *= .9;
    if (this.hold > 0) { this.hold -= dt; f.ix = f.iz = 0; f.yaw += Math.sin(performance.now() * .0013) * dt * .8; return; }
    if (this.i >= this.path.length) { if (this.lost < 3 && this.lost > .4) this.go(this.lp); if (this.i >= this.path.length) { if (Math.random() < .25) this.hold = rnd(.4, 1.6); this.roam(); } if (!this.path.length) { f.ix = f.iz = 0; return; } }
    const p = this.path[Math.min(this.i, this.path.length - 1)], x = p.x - f.p.x, z = p.z - f.p.z, l = Math.hypot(x, z); if (l < .45) { this.i++; this.wt = 0; } else if ((this.wt = (this.wt || 0) + dt) > 1.4) { this.g.world.block(f.p, p); this.wt = 0; this.path = []; return; } else if (p.jump && l < 1.1 && p.y - f.p.y > .4 && f.grounded) f.jump = true;
    const w = v3(x, 0, z).normalize().applyAxisAngle(UP, -f.yaw); f.ix = w.x; f.iz = w.z; f.iwalk = this.lost < 6 && this.lost > 2.5 && this.l > 0; { const n = this.path[Math.min(this.i + 3, this.path.length - 1)], ax = n.x - f.p.x, az = n.z - f.p.z, al = Math.hypot(ax, az); this.sprintOk = !f.iwalk && !f.iads && !p.jump && al > 2.2 && l > .05 && (ax * x + az * z) / (al * l) > .93 && Math.abs(n.y - f.p.y) < .8 && Math.abs(wrap(Math.atan2(-x, -z) - f.yaw)) < .5; } const q = this.lost < 2.5 ? this.lp : this.path[Math.min(this.i + 2, this.path.length - 1)], lk = v3(q.x, q.y + 1.45, q.z); if (Math.hypot(q.x - f.p.x, q.z - f.p.z) > 1.2) this.aim(lk, 5.5, dt);
  }
}

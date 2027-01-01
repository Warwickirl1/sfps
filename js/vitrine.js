// La vitrine des menus : les figurines des joueurs posées dans la vraie map, filmées de près, au ras du sol.
import * as THREE from 'three';
import { R, v3, lerp, damp, clamp } from './core.js'; import { Soldier } from './actors.js'; import { CLASSES } from './classes.js'; import { myKit } from './skins.js';
const Y = v3(0, 1, 0), ATTS = ['garde', 'patrouille', 'ecoute', 'repos'];
// place des figurines à l'écran selon la page : décalage horizontal et vertical (part de l'écran), recul de la caméra
const CADRE = { home: [.19, .02, 4.5], lobby: [.02, .09, 5.4], kits: [.18, .02, 4.3], settings: [.21, .02, 5], touches: [.21, .02, 5] };
export const TOUR = { but: 0, a: 0, tire: null };   // figurine tournée à la main, ou de dos pour montrer ce qu'on y porte
export class Vitrine {
  constructor(g) { this.g = g; this.F = []; this.k = [...CADRE.home]; this.n = 1; this.t = 0; this.mx = this.my = 0; addEventListener('pointermove', e => { this.sx = e.clientX / innerWidth - .5; this.sy = e.clientY / innerHeight - .5; }); }
  // un coin de sol plat, éclairé de trois quarts, avec de la profondeur derrière
  coin(W) {
    if (W.vit) return W.vit;   /* décor léger des menus : place choisie à la prise de vue */ const q0 = W.L.coin; if (q0) { const y = W.ray(v3(q0[0], 6, q0[1]), v3(0, -1, 0), 12)?.p.y || 0; return W.vit = { p: v3(q0[0], y, q0[1]), d: v3(q0[2], 0, q0[3]).normalize() }; } const L = W.goodL, so = this.g.sd.clone().negate(), sh = so.clone().setY(0).normalize(), dn = v3(0, -1, 0); let best = null, note = -1e9;
    for (let i = 0; i < 170; i++) {
      const p = W.pos(L[Math.floor((i + .5) / 170 * L.length)]); if (W.cfg.secteurs && p.distanceTo(v3(...W.cfg.spawns[0])) > 26) continue; const o = p.clone().add(v3(0, 1.2, 0)), nu = W.ray(o, so, 90) ? 0 : 1; if (!nu && i % 3) continue;
      for (let k = 0; k < 12; k++) {
        const d = v3(Math.sin(k * .5236), 0, Math.cos(k * .5236)), s = v3(d.z, 0, -d.x), l = d.dot(sh); let n = nu * 6 + (l > .9 ? 1 : l > .25 ? 1.7 : l > -.1 ? .7 : -1) * 4; if (W.ray(o, d, 6.4)) continue;
        for (const [a, b] of [[1.7, 0], [-1.7, 0], [3.2, -.4], [-3.2, -.4], [0, 2], [0, 4]]) { const q = p.clone().addScaledVector(s, a).addScaledVector(d, b).add(v3(0, 1.4, 0)), h = W.ray(q, dn, 3); n -= h ? Math.min(Math.abs(h.p.y - p.y) * 5, 5) : 5; }
        const c = p.clone().addScaledVector(d, 5).add(v3(0, .95, 0)); for (const a of [-.42, -.2, 0, .2, .42]) for (const e of [.04, .16]) { const r = W.ray(c, d.clone().negate().applyAxisAngle(Y, a).setY(e).normalize(), 60)?.d ?? 60; n += r < 6 ? -2.5 : Math.min(r, 34) * .07; }
        if (n > note) { note = n; best = { p, d }; }
      }
    }
    return W.vit = best || { p: W.spawns[0][0].clone(), d: v3(0, 0, 1) };
  }
  // hauteur du décor visible sous les pieds : la surface de collision est un peu plus basse sur les nappes et le papier
  sol(p) {
    const W = this.g.world, o = p.clone().add(v3(0, 1.4, 0)), h = W.ray(o, v3(0, -1, 0), 3); let y = h ? h.p.y : null; if (y === null) return null; const R3 = this.rc ||= new THREE.Raycaster(); R3.set(o, v3(0, -1, 0)); R3.far = 3; R3.layers.enableAll();
    for (const k of R3.intersectObjects(W.surfs(), false)) if (k.point.y > y && k.point.y < y + .35) y = k.point.y; return y;
  }
  // qui est là : moi tout seul à l'accueil, tout le monde au salon
  gens(page) { const g = this.g, L = g.lob; if (page === 'lobby' && L) { const i = L.pl.findIndex(p => p.id === g.me), a = [...L.pl], m = i > 0 ? a.splice(i, 1) : []; return [...m, ...a].slice(0, 8).map(p => ({ s: g.enVol ? p.tm | 0 : Math.max(p.s | 0, 0), k: p.id === g.me ? myKit() : p.k || myKit(), id: p.id })); } return [{ s: 0, k: myKit(), id: 0 }]; }
  vide() { for (const o of this.F) o.m.remove(); this.F = []; this.sig = null; }
  tick(dt, page) {
    const g = this.g, W = g.world, C = this.coin(W), G = this.gens(page), sig = W.name + JSON.stringify(G); this.t += dt;
    if (sig !== this.sig) {
      this.vide(); this.sig = sig; const ya = Math.atan2(-C.d.x, -C.d.z), s = v3(C.d.z, 0, -C.d.x); this.n = G.length;
      if (W.vue) g.boite(clamp(G.length, 1, W.P.length));
      G.forEach((q, i) => {
        const S = CLASSES[q.k.c].s, r = Math.ceil(i / 2), c = i % 2 ? 1 : -1, N = G.length, x = c * r * .96 - (N > 1 && N % 2 === 0 ? .48 : 0), p = C.p.clone().addScaledVector(s, x).addScaledVector(C.d, -r * .3), h = W.vue ? null : this.sol(p); if (W.vue && W.P[i]) p.copy(W.P[i]); if (h !== null && Math.abs(h - C.p.y) < .9) p.y = h; const y1 = W.vue && i ? Math.atan2(p.x - W.pos.x, p.z - W.pos.z) - c * .1 : ya + (i ? -c * .16 : .34);
        const f = { cl: q.k.c, slot: q.s, kind: 'photo', team: -1, w: q.k.g[0], kit: q.k, W: { rl: 2 }, vis: p, v: v3(), eye: R.EYE * S, crouch: 0, prone: 0, slide: 0, sprint: 0, ads: 0, reload: -1, sw: 0, grounded: true, glide: false, g, att: ATTS[i % 4], reg: [0, 0], y0: y1, y: y1, aimYaw() { return this.y; }, aimPitch: () => -.03 };
        const m = new Soldier(f, g.scene); m.ghost(false); this.F.push({ f, m, i }); for (let k = 0; k < 6; k++) m.pose(.05);
      });
    }
    // la figurine suit la souris du regard, sans insister
    this.mx = lerp(this.mx, this.sx || 0, damp(2.5, dt)); this.my = lerp(this.my, this.sy || 0, damp(2.5, dt));
    if (page !== 'kits') TOUR.but = 0; TOUR.a = TOUR.tire !== null ? TOUR.but : lerp(TOUR.a, TOUR.but, damp(5, dt));
    for (const { f, m, i } of this.F) { if (!i) f.y = f.y0 + TOUR.a; f.reg[0] = -.04 - this.my * .18 + Math.sin(this.t * .37 + i) * .03; f.reg[1] = i ? Math.sin(this.t * .23 + i * 2) * .35 : clamp(-.3 + this.mx * .5 + Math.sin(this.t * .3) * .12, -.7, .7); m.pose(dt); }
  }
  cam(c, dt, page) {
    const W = this.g.world, C = this.coin(W), w = innerWidth, h = innerHeight, etroit = w < 820, K = CADRE[page] || CADRE.home, k = damp(5, dt), but = etroit ? [0, page === 'lobby' ? .2 : .26, 7] : [K[0], K[1], K[2] + (page === 'lobby' ? Math.max(this.n - 1, 0) * .6 : 0) + Math.max((this.F[0]?.m.s || 1) - 1, 0) * 5]; but.forEach((v, i) => this.k[i] = lerp(this.k[i], v, k)); if (W.vue) { this.cadre(c, W, C, w, h); return; }
    const a = Math.sin(this.t * .11) * .06 + this.mx * .07, d = C.d.clone().applyAxisAngle(Y, a), o = C.p.clone().add(v3(0, .98, 0)), D = this.k[2], hit = W.ray(o, d, D + .3); c.position.copy(o).addScaledVector(d, hit ? Math.max(hit.d - .3, 2.4) : D); c.position.y += -.12 + Math.sin(this.t * .17) * .03 - this.my * .10; c.up.copy(Y); c.lookAt(o);
    c.fov = 30; c.setViewOffset(w, h, -w * this.k[0], h * this.k[1], w, h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.g.shk = 0;
  }
  // décor léger : l'appareil reste là où l'image a été prise, il cadre dedans et bouge à peine, assez pour sentir le relief
  cadre(c, W, C, w, h) {
    const as = w / h, M = .07, [x0, x1] = W.x, t = Math.min(.466 * this.k[2] / 4.5, W.t - M, (x1 - x0) / 2 / as - M / as), hw = t * as, dans = (v, a, b) => Math.min(Math.max(v, a), b), cx = dans(-2 * this.k[0] * hw, x0 + M + hw, x1 - M - hw), cy = dans(-2 * this.k[1] * t, -W.t + M + t, W.t - M - t);
    const o = C.p.clone().add(v3(0, .98, 0)), r = W.pos.clone().sub(o).applyAxisAngle(Y, Math.sin(this.t * .11) * .018 + this.mx * .04); c.position.copy(o).add(r); c.position.y += Math.sin(this.t * .17) * .02 - this.my * .08; c.up.copy(Y); c.lookAt(o);
    c.fov = 2 * Math.atan(t) * 180 / Math.PI; c.aspect = as; c.setViewOffset(w, h, cx / hw / 2 * w, -cy / t / 2 * h, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.g.shk = 0;
  }
  // l'arrière-plan devient flou, comme avec un objectif de près
  get image() { const D = this.k[2]; return { flou: 1, objectif: true, loin: [D + 2.2, D + 17], halo: .2, vig: .55 }; }
}

// Pétards lancés : trajectoire en cloche, explosion décidée par le tireur puis vérifiée par l'hôte.
import * as THREE from 'three';
import { R, WEAPONS, v3, rnd, clamp, damp } from './core.js';
import { cy, tor, fuse, PLAST } from './classes.js'; import { sfx } from './sfx.js';
const GRAV = 13, LIFE = 3.2; let geo = null;
const SPARK = { c: [9, 5, 1.5, 1], s0: .07, s1: .02, life: .3, v0: .6, v1: 2.4, g: -5, sp: 1.2 }, FUME = { c: [.5, .48, .45, .35], s0: .10, s1: .34, life: .55, v0: .1, v1: .4, g: .4, sp: 1 };
const FEU = { c: [7, 2.8, .5, 1], s0: .42, s1: .06, life: .5, v0: 3, v1: 12, g: -4, sp: 2 }, NUEE = { c: [.42, .39, .36, .55], s0: .35, s1: 1.2, life: 1.1, v0: 1, v1: 5, g: .8, sp: 2 }, PAPIER = { c: [.85, .16, .12, 1], s0: .07, s1: .05, life: 1.3, v0: 4, v1: 11, g: -14, sp: 2 };
export class Petards {
  constructor(g) { this.g = g; this.l = []; this.n = 0; }
  clear() { for (const q of this.l) q.m.removeFromParent(); this.l = []; }
  // own : ce navigateur décide où il explose
  add(f, o, v, own) {
    geo ||= fuse([cy(.05, .05, .2, 0, 0, 0, '#d8342a', 'z', 14), cy(.052, .052, .03, 0, 0, .06, '#f3e9d2', 'z', 14), cy(.052, .052, .03, 0, 0, -.06, '#f3e9d2', 'z', 14), cy(.008, .008, .08, 0, 0, .13, '#c9b27a', 'z', 6), tor(.053, .006, 0, 0, 0, '#ffc62e', 'z')]);
    const m = new THREE.Mesh(geo, PLAST); m.castShadow = true; m.position.copy(o); this.g.scene.add(m); this.l.push({ f, own, p: o.clone(), v: v.clone(), m, t: 0, a: rnd(6) }); if (this.l.length > 24) this.l.shift().m.removeFromParent();
  }
  tick(dt) {
    const g = this.g; this.l = this.l.filter(q => {
      q.t += dt; q.v.y -= GRAV * dt; const s = q.v.clone().multiplyScalar(dt), l = s.length(), d = s.clone().normalize(), h = g.world.ray(q.p, d, l + .08); let hit = !!h || q.t > LIFE || q.p.y < -20;
      if (h) q.p.copy(h.p).addScaledVector(h.n, .12); else q.p.add(s);
      // il éclate aussi au contact d'un adversaire
      if (q.own && !hit) for (const v of g.foes()) { if (v === q.f || !v.alive || q.f.team >= 0 && v.team === q.f.team) continue; const c = v.T ? v.c : v3(v.p.x, v.p.y + .95 * v.C.s, v.p.z), r = v.T ? v.T.rad + .45 : .85; if (c.distanceTo(q.p) < r) { hit = true; break; } }
      if (hit) { q.m.removeFromParent(); if (q.own) g.eclate(q.f, q.p); return false; }
      q.m.position.copy(q.p); q.m.quaternion.setFromUnitVectors(v3(0, 0, -1), q.v.clone().normalize()); q.m.rotateX(q.a + q.t * 9); g.fx.b.emit(1, q.p, d.clone().negate(), SPARK); if (rnd() < .6) g.fx.a.emit(1, q.p, v3(0, .2, 0), FUME); return true;
    });
  }
  eclat(u, p) {
    const w = this.g.world.eau; if (w && p.y < .6 && w.dans(p.x, p.z)) for (let i = 0; i < 3; i++) w.plouf(this.g.fx, v3(p.x + rnd(-.8, .8), 0, p.z + rnd(-.8, .8)), 1.3, i > 0);
    const g = this.g, B = WEAPONS[13].boum;
    g.fx.b.emit(55, u, v3(0, .7, 0), FEU); g.fx.a.emit(26, u, v3(0, .8, 0), NUEE); g.fx.a.emit(46, u, v3(0, .8, 0), PAPIER); g.fx.ring(u, B.r, 3, true, .35); g.fx.ring(p, B.r * 1.15, 3, false, .45);
    g.flash.color.set(0xff8a38); g.flash.position.copy(u); g.flash.intensity = 90; sfx.at('boum', p, 2, 12, .08);
  }
  // chez tout le monde : lumière, bruit, papier rouge, et le souffle qui soulève celui qui a tiré
  blast(f, p) {
    const g = this.g, my = g.my, B = WEAPONS[13].boum, u = p.clone().add(v3(0, .2, 0)); for (const q of this.l) if (q.f === f && !q.own && q.p.distanceTo(p) < 9) { q.m.removeFromParent(); q.t = 99; } this.l = this.l.filter(q => q.t < 99);
    this.eclat(u, p); if (my?.alive) g.shake(clamp(1.5 - my.p.distanceTo(p) / 11, 0, 1.2));
    if (f && f.kind !== 'remote' && f.alive) { const d = v3(f.p.x, f.p.y + .9, f.p.z).sub(p), l = d.length(); if (l < B.r) { d.normalize().multiplyScalar(9 * (1 - l / B.r * .6)); f.v.x += d.x; f.v.z += d.z; f.v.y = Math.max(f.v.y, 4.5 + d.y * .45); f.grounded = false; f.slide = 0; } }
  }
}

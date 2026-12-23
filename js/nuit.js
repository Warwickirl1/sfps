// La nuit tombe sur le jardin : image plus sombre, brume bleue, yeux qui brillent, bruits dans le dos et éclairs au loin.
import * as THREE from 'three';
import { v3, lerp, clamp, rnd } from './core.js'; import { sfx } from './sfx.js';
const JOUR = new THREE.Color(.42, .58, .72), SOIR = new THREE.Color(.62, .30, .16), NUIT = new THREE.Color(.018, .040, .085), LUNE = new THREE.Color(.45, .62, 1);
export class Nuit {
  constructor(g) { this.g = g; this.k = this.to = 0; this.ec = 0; this.te = 12; this.tb = 8; const s = g.scene, r = g.r; this.o = { ex: r.toneMappingExposure, bg: s.backgroundIntensity, env: s.environmentIntensity, sun: g.sun.intensity, c: g.sun.color.clone() }; this.pose(); }
  // k : 0 en plein jour, 1 en pleine nuit
  pose() { const { g, o } = this, k = this.k, s = g.scene, e = this.ec, F = s.fog; g.r.toneMappingExposure = o.ex * lerp(1, .40, k) * (1 + e * 1.3); s.backgroundIntensity = o.bg * lerp(1, .10, k) * (1 + e * 5); s.environmentIntensity = o.env * lerp(1, .55, k); g.sun.intensity = o.sun * lerp(1, .38, k); g.sun.color.copy(o.c).lerp(LUNE, k); const V = g.view?.scene; if (V) { o.v ??= V.environmentIntensity; V.environmentIntensity = o.v * lerp(1, .5, k); } if (F) { if (k < .5) F.color.copy(JOUR).lerp(SOIR, k * 2); else F.color.copy(SOIR).lerp(NUIT, k * 2 - 1); F.density = lerp(.0008, .021, k * k); } }
  tick(dt) {
    const d = this.to - this.k; if (Math.abs(d) > .001 || this.ec > 0) { this.k += clamp(d, -dt * .09, dt * .09); this.ec = Math.max(this.ec - dt * 2.4, 0); this.pose(); } const me = this.g.my; if (!me || this.g.phase !== 'play') return;
    // bruits tout proches, toujours derrière le joueur
    if (this.k > .3 && (this.tb -= dt) <= 0) { this.tb = rnd(7, 16) / this.k; const a = me.yaw + rnd(-.9, .9), p = me.p.clone().add(v3(Math.sin(a) * 6, .5, Math.cos(a) * 6)); for (let i = 0; i < 4; i++) setTimeout(() => sfx.at('b_step', p, -7, 5, .2), i * 130); setTimeout(() => sfx.at(rnd() < .5 ? 'b_chit' : 'b_hiss', p, -9, 5, .2), 420); }
    if (this.k > .8 && (this.te -= dt) <= 0) { this.te = rnd(18, 34); this.ec = 1; setTimeout(() => sfx.play('b_slam', -9, .3), rnd(700, 1600)); }
  }
  remove() { this.k = this.ec = 0; this.pose(); }
}

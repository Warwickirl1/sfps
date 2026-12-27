// Ver de terre géant : un tube souple recalculé à chaque image, qui sort du sol, se couche et replonge.
import * as THREE from 'three'; import { holo } from './bugs.js';
import { v3, lerp, clamp, smooth, damp, rnd } from './core.js'; import { MOBILE } from './ombres.js';
export const LONG = 15.5, GROS = 1.3; const NR = 64, NS = 18, UP = v3(0, 1, 0);
// partie sortie de terre, selon l'état et le temps passé dedans
export const sorti = b => b.dead ? 1 : { under: 0, wind: 0, emerge: smooth(0, .42, b.stT), plonge: 1 - smooth(.05, .6, b.stT) }[b.st] ?? 1;
let SK = null;
function skin() {
  if (SK) return SK; const c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = k.width = 128; c.height = k.height = 1024; const g = c.getContext('2d'), h = k.getContext('2d');
  const G = g.createLinearGradient(0, 1024, 0, 0); for (const [a, q] of [[0, '#8f5a50'], [.35, '#a9665c'], [.62, '#b56f62'], [.655, '#d79a7c'], [.76, '#dda284'], [.795, '#a8594f'], [.93, '#7c3a38'], [.955, '#c4756c'], [.965, '#5c1416'], [1, '#160304']]) G.addColorStop(a, q); g.fillStyle = G; g.fillRect(0, 0, 128, 1024); h.fillStyle = '#999'; h.fillRect(0, 0, 128, 1024);
  for (let i = 0; i < 74; i++) { const y = 1024 - i * 13.4, cl = i > 49 && i < 58; g.fillStyle = `rgba(60,14,16,${cl ? .12 : .34})`; g.fillRect(0, y - 1.5, 128, 3.4); g.fillStyle = 'rgba(255,214,200,.13)'; g.fillRect(0, y + 4, 128, 4); const q = h.createLinearGradient(0, y - 6.7, 0, y + 6.7); q.addColorStop(0, '#c8c8c8'); q.addColorStop(.42, cl ? '#999' : '#444'); q.addColorStop(.58, cl ? '#999' : '#444'); q.addColorStop(1, '#c8c8c8'); h.fillStyle = q; h.fillRect(0, y - 6.7, 128, 13.4); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '40,10,10' : '255,210,190'},${rnd(.12)})`; g.fillRect(rnd(128), rnd(1024), rnd(1, 5), rnd(1, 3)); } g.fillStyle = 'rgba(70,16,24,.45)'; g.fillRect(58, 40, 7, 984);
  const t = new THREE.CanvasTexture(c), n = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = n.wrapS = THREE.RepeatWrapping;
  return SK = new THREE.MeshPhysicalMaterial({ map: t, bumpMap: n, bumpScale: 3, roughness: .6, specularIntensity: .6, clearcoat: .22, clearcoatRoughness: .3, color: 0xffd9d0, side: THREE.DoubleSide });
}
function mound() {
  const g = new THREE.CylinderGeometry(1.05, 2.5, .85, 40, 7, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .10 * Math.sin(a * 5 + y * 3) + .07 * Math.sin(a * 11 + 1 + y * 9); p.setXYZ(i, x * k, (y + .42) * (1 + .22 * Math.sin(a * 7 + 2)) - .12, z * k); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 1, side: THREE.DoubleSide, flatShading: true })); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; m.layers.enable(MOBILE); return m;
}
export class Vers {
  constructor(scene) { this.scene = scene; this.L = new Map(); }
  begin() { for (const w of this.L.values()) w.on = false; }
  end() { for (const [id, w] of this.L) if (w.on) w.off = 0; else { w.m.visible = w.h.visible = false; if ((w.off = (w.off || 0) + 1) > 2400) { this.kill(w); this.L.delete(id); } } } // gardé caché un moment : le refaire à chaque changement de décor accrochait l'image
  kill(w) { w.m.removeFromParent(); w.h.removeFromParent(); w.m.geometry.dispose(); w.h.geometry.dispose(); w.m.material.dispose(); }
  remove() { for (const w of this.L.values()) this.kill(w); this.L.clear(); }
  make(b) {
    const g = new THREE.BufferGeometry(), N = (NR + 1) * (NS + 1), uv = new Float32Array(N * 2), ix = []; for (let i = 0, k = 0; i <= NR; i++) for (let j = 0; j <= NS; j++) { uv[k++] = j / NS; uv[k++] = i / NR; if (i < NR && j < NS) { const a = i * (NS + 1) + j, c = a + NS + 1; ix.push(a, a + 1, c, c, a + 1, c + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, (b.T.holo ? holo(skin().clone(), true) : skin().clone())); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(MOBILE); const h = mound(); this.scene.add(m, h); const w = { m, h, A: { a: 0, b: 1, o: .2 } }; this.L.set(b.id, w); return w;
  }
  draw(b, dt) {
    const w = this.L.get(b.id) || this.make(b); w.on = w.h.visible = true; const t = b.t = (b.t || 0) + dt, st = b.st, s = b.stT, out = sorti(b), A = w.A, T = b.T;
    // courbure visée : a et b penchent le corps vers l'avant, o ouvre la gueule
    let a = .35, c = 1.15, o = .25 + .1 * Math.sin(t * 2), k = 5, sw = 1;
    if (b.dead) { a = 9; c = 0; o = .5; k = 3; sw = .1; } else if (st === 'bite') { if (s < T.wind) { a = -.55; c = -.1; o = 1; k = 7; } else { a = 14; c = 0; o = 1; k = 22; sw = 0; } } else if (st === 'stun') { a = 14; c = 0; o = .5; k = 20; sw = .35; } else if (st === 'spit') { a = .1; c = 1.45 + .35 * Math.sin(s * 19); o = 1; k = 12; } else if (st === 'roar') { a = -.3; c = .5; o = 1.1; k = 8; sw = 2.4; } else if (st === 'emerge' || st === 'plonge') { a = 0; c = .15; o = .8; k = 14; sw = .3; } else if (st === 'under' || st === 'wind') { a = 0; c = 0; k = 30; }
    const e = damp(k, dt); A.a = lerp(A.a, a, e); A.b = lerp(A.b, c, e); A.o = lerp(A.o, o, damp(9, dt)); A.s = lerp(A.s ?? 1, sw, damp(4, dt));
    w.m.visible = out > .02; const q = b.q, f = v3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), r = v3(-f.z, 0, f.x), fade = b.dead ? smooth(0, .8, b.life ?? 9) : 1, L = LONG * out * fade, P = [], D = L / NR, p = b.p.clone().add(v3(0, -1.2 * (1 - (b.dead ? 0 : 0)), 0)), wob = A.s;
    const pos = w.m.geometry.attributes.position, nor = w.m.geometry.attributes.normal; let n = 0; b.sph = [];
    for (let i = 0; i <= NR; i++) {
      const u = i / NR, th = clamp(A.a * u + A.b * u * u + .10 * wob * Math.sin(t * 1.9 - u * 3), -1.3, 1.58), si = wob * .55 * u * Math.sin(t * 1.25 - u * 2.6) + (st === 'roar' ? .25 * u * Math.sin(t * 26) : 0) + (b.dead || st === 'stun' ? .5 * Math.sin(u * 5 + b.id) : 0);
      const d = v3().addScaledVector(UP, Math.cos(th)).addScaledVector(f, Math.sin(th) * Math.cos(si)).addScaledVector(r, Math.sin(th) * Math.sin(si) + (th < .8 ? Math.sin(si) * .5 : 0)).normalize(), x = r.clone().addScaledVector(d, -r.dot(d)).normalize(), z = d.clone().cross(x);
      // rayon : onde de muscles, anneau clair, tête qui s'affine puis gueule retournée vers l'intérieur
      const v = u * LONG * out; let R = GROS * (.92 + .08 * Math.sin(t * 5 - u * 22)) * (u > .64 && u < .79 ? 1.09 : 1) * lerp(1, .74, smooth(.8, .94, u)); let back = 0; if (u > .945) { const h = (u - .945) / .055, op = lerp(.25, .98, clamp(A.o, 0, 1.1)); R = h < .3 ? lerp(R, R * op * .98, h / .3) : R * op * (1 - (h - .3) / .7 * .8); back = h < .3 ? 0 : (h - .3) / .7 * 1.5; }
      R *= fade * smooth(0, .12, out); const m = p.clone().addScaledVector(d, -back);
      for (let j = 0; j <= NS; j++) { const g = j / NS * Math.PI * 2, cx = Math.cos(g), cz = Math.sin(g), nx = x.x * cx + z.x * cz, ny = x.y * cx + z.y * cz, nz = x.z * cx + z.z * cz, sg = back > 0 ? -1 : 1; pos.setXYZ(n, m.x + nx * R, m.y + ny * R, m.z + nz * R); nor.setXYZ(n++, nx * sg, ny * sg, nz * sg); }
      if (i % 4 === 2 && u < .97) b.sph.push([p.clone(), R * 1.06, u > .84]); if (i === 60) b.head = p.clone(); if (u < .95) p.addScaledVector(d, D * 1.04);
    }
    pos.needsUpdate = nor.needsUpdate = true; w.m.material.emissive.setRGB(1, .55, .45); w.m.material.emissiveIntensity = (b.fl || 0) * .55;
    const mv = st === 'under' ? .62 + .06 * Math.sin(t * 17) : st === 'wind' ? .7 + .25 * smooth(0, T.wind2, s) + .07 * Math.sin(t * 48) : 1; w.h.position.copy(b.p); w.h.rotation.y = b.id + (st === 'under' ? t * .4 : 0); w.h.scale.set(mv, (st === 'under' ? .8 : st === 'wind' ? 1.15 : 1) * fade + .01, mv);
  }
}
// tir : sphères le long du corps
export function hitVer(b, o, d, max) { if (sorti(b) < .15 || !b.sph) return null; let best = null; for (const [c, r, h] of b.sph) { const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z, B = x * d.x + y * d.y + z * d.z, D = B * B - (x * x + y * y + z * z - r * r); if (D < 0) continue; const t = -B - Math.sqrt(D); if (t > 0 && t < max && (!best || t < best.d)) best = { d: t, part: h ? 'head' : 'torso' }; } return best; }

// Lit les maillages compressés écrits par outils_course/paquet.py.
import * as THREE from 'three';
import { encore } from './world.js';
const V = '?v=1', T = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, u4: Uint32Array, f4: Float32Array };
export async function paquet(url) {
  const b = await encore(async i => { const r = await fetch(url + V, i ? { cache: 'reload' } : {}); if (!r.ok) throw new Error('Fichier introuvable : ' + url); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }, url);
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o0 = 4 + n, lis = a => new T[a[2]](b.slice(o0 + a[0], o0 + a[0] + a[1] * T[a[2]].BYTES_PER_ELEMENT)), G = {};
  for (const k in H.o) {
    const h = H.o[k], g = new THREE.BufferGeometry(), dep = (a, q, m) => { const s = lis(a), r = new Float32Array(s.length); for (let i = 0; i < s.length; i++) r[i] = q[i % m] + s[i] * q[m + i % m]; return r; };
    g.setAttribute('position', new THREE.BufferAttribute(dep(h.p, h.q, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(lis(h.n), 3, true)); if (h.uv) g.setAttribute('uv', new THREE.BufferAttribute(dep(h.uv, h.r, 2), 2)); if (h.c) g.setAttribute('color', new THREE.BufferAttribute(lis(h.c), h.ck, true));
    g.setIndex(new THREE.BufferAttribute(lis(h.i), 1)); g.userData = {}; for (const x in h) if (x.startsWith('x_') && Array.isArray(h[x])) g.userData[x.slice(2)] = lis(h[x]); G[k] = g;
  }
  return { G, x: H.x };
}

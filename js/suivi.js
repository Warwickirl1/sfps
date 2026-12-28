// Insectes vus par les invités : envoi très court, horloge commune, et un mouvement qui reste continu même quand le réseau hoquette.
import * as THREE from 'three';
import { v3, clamp, lerp } from './core.js';
// nombres entiers écrits en base 91, sans guillemet ni barre oblique : environ 18 octets par insecte au lieu de 65
const B = 91, AL = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => c !== '"' && c !== '\\').slice(0, B), IN = new Map(AL.map((c, i) => [c, i]));
const met = (n, l) => { let s = ''; n = clamp(Math.round(n), 0, B ** l - 1); for (let i = 0; i < l; i++) { s = AL[n % B] + s; n = Math.floor(n / B); } return s; };
const lit = (s, i, l) => { let n = 0; for (let k = 0; k < l; k++) { const v = IN.get(s[i + k]); if (v === undefined) return NaN; n = n * B + v; } return n; };
const L = 18, NS = 15, NID = 4140, E3 = 900, E2 = Math.SQRT1_2;
// id, saut volontaire (terrier), position au millième, orientation (trois plus petites composantes), état
export function ecrit(b, st) {
  const q = [b.q.x, b.q.y, b.q.z, b.q.w]; let m = 0; for (let i = 1; i < 4; i++) if (Math.abs(q[i]) > Math.abs(q[m])) m = i; const s = q[m] < 0 ? -1 : 1, r = q.filter((_, i) => i !== m).map(x => met((x * s / E2 + 1) / 2 * (B * B - 1), 2)).join('');
  return met((b.id - 1000) % NID + (b.saut & 1) * NID, 2) + met((b.p.x + 400) * E3, 3) + met((b.p.y + 400) * E3, 3) + met((b.p.z + 400) * E3, 3) + r + met(st + NS * m, 1);
}
export function relit(t) {
  if (typeof t !== 'string' || t.length % L) return []; const o = [];
  for (let i = 0; i < t.length; i += L) {
    const n = lit(t, i, 2), x = [2, 5, 8].map(k => lit(t, i + k, 3) / E3 - 400), a = [11, 13, 15].map(k => (lit(t, i + k, 2) / (B * B - 1) * 2 - 1) * E2), e = lit(t, i + 17, 1); if (![n, ...x, ...a, e].every(Number.isFinite)) continue;
    const q = [...a]; q.splice(Math.floor(e / NS), 0, Math.sqrt(Math.max(0, 1 - a[0] ** 2 - a[1] ** 2 - a[2] ** 2))); o.push({ id: 1000 + n % NID, saut: n >= NID ? 1 : 0, p: v3(...x), q: new THREE.Quaternion(...q).normalize(), st: e % NS });
  }
  return o;
}
// heure de l'hôte vue d'ici : en retard juste ce qu'il faut pour absorber les à-coups du réseau, et jamais de saut dans le temps
export class Horloge {
  constructor(pas) { this.pas = pas; this.l = []; this.t = null; this.d = pas * 1.7; }
  recu(k, now) { const l = this.l; l.push([now, now - k]); while (l.length > 2 && now - l[0][0] > 4000) l.shift(); const o = l.map(x => x[1]).sort((a, b) => a - b); this.base = o[0]; this.v = clamp(this.pas * 1.7 + (o[Math.floor((o.length - 1) * .96)] - o[0]), this.pas * 1.7, 420); }
  tick(dt, now) {
    if (this.base === undefined) return null; this.d = lerp(this.d, this.v, Math.min(dt * (this.v > this.d ? 3 : .35), 1)); const but = now - this.base - this.d;
    if (this.t === null || Math.abs(but - this.t) > 1500) this.t = but; else this.t += dt * 1000 * (1 + clamp((but - this.t) / 350, -.2, .2)); return this.t;
  }
}
const AV = 260;   // sans nouvelles, l'insecte continue sur sa lancée ce temps-là (ms), en ralentissant
const _a = v3();
// place d'un insecte à l'heure t
export function place(B, t, out, q) {
  let i = B.length - 1; while (i > 0 && B[i].k > t) i--; const a = B[i], c = B[i + 1];
  if (c && c.saut === a.saut) { const h = Math.max(c.k - a.k, 1), k = clamp((t - a.k) / h, 0, 1); out.lerpVectors(a.p, c.p, k); q?.slerpQuaternions(a.q, c.q, k); }
  else { out.copy(a.p); q?.copy(a.q); const z = B[i - 1]; if (!c && z && z.saut === a.saut && t > a.k) { const e = Math.min(t - a.k, AV), v = Math.min(1 / Math.max(a.k - z.k, 30), 1 / 30); out.addScaledVector(_a.subVectors(a.p, z.p), v * e * (1 - e / AV / 2)); } }
  return a;
}
// nouvelle mesure : si elle contredit ce qui est affiché, l'écart est gardé puis effacé en douceur
export function ajoute(b, s, k, t) {
  const B = b.buf; if (B.length && k <= B[B.length - 1].k) { if (k <= B[0].k || B.some(x => x.k === k)) return; }
  const p0 = v3(), p1 = v3(), avant = t !== null && B.length ? place(B, t, p0) : null; B.push({ ...s, k }); if (B.length > 1 && k < B[B.length - 2].k) B.sort((x, y) => x.k - y.k); if (B.length > 40) B.shift();
  if (avant) { const ap = place(B, t, p1); if (ap.saut === avant.saut) b.er.add(p0).sub(p1); }
}

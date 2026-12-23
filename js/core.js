// Réglages de jeu et petites fonctions communes. 1 unité = 5 mm réels : le soldat (1,8 u) mesure 9 mm.
import * as THREE from 'three';
export const Q = new URLSearchParams(location.search);
export const TEST = Q.has('test');
export const R = {
  MAX: 4, SCORE: 10, RESPAWN: 2.6, PROTECT: 1.0, COUNTDOWN: 3, END: 9,
  RUN: 6.0, SPRINT: 8.8, SLIDE: 12.6, WALK: 2.7, CROUCH: 2.5, ADS_K: .68, ACCEL: 9.5, FRICTION: 8, STOP: 2.4, AIR_ACCEL: 14, AIR_CAP: 1.5, GRAVITY: 19, JUMP: 6.5, JUMP2: 6.2,
  EYE: 1.64, EYE_C: 1.12, EYE_S: 1.0, EYE_P: .42, PRONE: 1.5, H_P: .68, STEP_P: .2, RADIUS: .34, STEP: .42,
  SWAP: .36,
  // recul en degrés par balle (vertical, horizontal) : motif fixe, donc apprenable
  RECOIL: [[.42,.02],[.52,-.05],[.62,.08],[.66,.12],[.62,.05],[.56,-.12],[.48,-.24],[.38,-.32],[.30,-.34],[.24,-.22],[.20,.10],[.18,.30],[.18,.40],[.16,.42],[.16,.34],[.15,.18],[.15,-.10],[.14,-.28],[.14,-.38],[.14,-.36]]
};
export const COLORS = ['#3d8bff', '#ff5638', '#37c871', '#f5b921', '#a9d12c'];
export const ARENAS = { bureau: 'Bureau de collégien', assiette: 'Assiette pleine', pot: 'Pot de fleurs', cuisine: 'Table de cuisine' };
// rl : recharge (s), ads : temps de visée, hip/aim : dispersion (deg), cone : gerbe, fall : [début, fin, dégâts restants], kick : recul visuel, rk : recul de visée, mv : vitesse, zoom : champ de vision en visée
export const WEAPONS = [
  { n: 'Fusil', rpm: 700, mag: 30, rl: 2.15, ads: .17, dmg: { head: 112, torso: 29, arm: 24, leg: 22 }, fall: [22, 45, .78], hip: .75, aim: .03, kick: 1, rk: 1, mv: 1, zoom: .72, snd: 'shot', sh: .35 },
  { n: 'Mitraillette', rpm: 980, mag: 36, rl: 1.65, ads: .12, dmg: { head: 58, torso: 21, arm: 18, leg: 17 }, fall: [11, 30, .5], hip: .55, aim: .22, kick: .62, rk: .62, mv: 1.08, zoom: .8, snd: 'smg', sh: .22 },
  { n: 'Pompe', rpm: 78, mag: 6, rl: 2.2, ads: .16, pel: 10, cone: 3.1, dmg: { head: 17, torso: 13, arm: 10, leg: 9 }, fall: [5, 17, .2], hip: .3, aim: .1, kick: 2.6, rk: 0, up: 3.4, mv: 1.04, zoom: .82, snd: 'pump', sh: 1.15, cyc: [.16, .58] },
  { n: 'Précision', rpm: 50, mag: 5, rl: 2.5, ads: .24, dmg: { head: 250, torso: 96, arm: 78, leg: 70 }, fall: [60, 90, .9], hip: 4.2, aim: 0, kick: 2.2, rk: 0, up: 4.2, mv: .96, zoom: .27, scope: true, snd: 'snipe', sh: 1.3, cyc: [.30, .95] }
];
export const damage = (w, part, d) => { const W = WEAPONS[w]; return (W.dmg[part] || 0) * lerp(1, W.fall[2], clamp((d - W.fall[0]) / (W.fall[1] - W.fall[0]), 0, 1)); };
export const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const toward = (a, b, d) => Math.abs(b - a) <= d ? b : a + Math.sign(b - a) * d;
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const rad = d => d * Math.PI / 180;
export const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = v3(0, 1, 0);
export const fwd = (y, p) => v3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
// courbe à points clés
export function key(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) return lerp(k[i-1][1], k[i][1], smooth(0, 1, (t - k[i-1][0]) / (k[i][0] - k[i-1][0])));
  return k[k.length - 1][1];
}
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('mini.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('mini.' + k, JSON.stringify(v)); } catch {} } };
export const tlog = (...a) => { if (TEST) fetch('/log', { method: 'POST', body: (Q.get('tag') || '') + ' ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') }).catch(() => {}); };
if (TEST) { addEventListener('error', e => tlog('ERREUR', e.message, (e.filename || '').split('/').pop() + ':' + e.lineno)); addEventListener('unhandledrejection', e => tlog('REJET', String(e.reason?.stack || e.reason))); }

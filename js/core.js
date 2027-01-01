// Réglages de jeu et petites fonctions communes. 1 unité = 5 mm réels : le soldat (1,8 u) mesure 9 mm.
import { _t } from './lang.js';
import * as THREE from 'three';
export const Q = new URLSearchParams(location.search);
export const TEST = Q.has('test');
export const R = {
  MAX: 8, MAXV: 10, SCORE: 10, RESPAWN: 2.6, KILLCAM: 4.7, PROTECT: 1.0, COUNTDOWN: 3, END: 9, WAIT: 25,
  RUN: 6.0, SPRINT: 8.8, SLIDE: 12.6, WALK: 2.7, CROUCH: 2.5, ADS_K: .68, ACCEL: 9.5, FRICTION: 8, STOP: 2.4, AIR_ACCEL: 14, AIR_CAP: 1.5, GRAVITY: 19, JUMP: 6.5, JUMP2: 6.2,
  EYE: 1.64, EYE_C: 1.12, EYE_S: 1.0, EYE_P: .42, PRONE: 1.5, H_P: .68, STEP_P: .2, RADIUS: .34, STEP: .42,
  SWAP: .36, SWAP_L: 1.15,    // prendre ou ranger le lance-pétards est long
  CLIMB: 2.0, CLIMB0: .55,   // rebord escaladé : jusqu'à 2 m à notre échelle
  HEAD: .95,                  // tirs à la tête : 5 % de dégâts en moins
  KILL_D: 30,     // vie rendue par élimination, en duel et en Gun Game ; toucher ne rend rien
  FALL: 1.7,                  // vitesse de chute sous le parachute
  // recul en degrés par balle (vertical, horizontal) : motif fixe, donc apprenable
  RECOIL: [[.42,.02],[.52,-.05],[.62,.08],[.66,.12],[.62,.05],[.56,-.12],[.48,-.24],[.38,-.32],[.30,-.34],[.24,-.22],[.20,.10],[.18,.30],[.18,.40],[.16,.42],[.16,.34],[.15,.18],[.15,-.10],[.14,-.28],[.14,-.38],[.14,-.36]]
};
// huit joueurs ; la dernière couleur est celle des insectes
export const COLORS = ['#3d8bff', '#ff5638', '#37c871', '#f5b921', '#b06bff', '#ff7fc4', '#2fd3d8', '#eef0f4', '#a9d12c'], BUG = 8;
export const ARENAS = { bureau: _t('Bureau de collégien'), assiette: _t('Assiette pleine'), pot: _t('Pot de fleurs'), cuisine: _t('Table de cuisine'), jouets: _t('Aire de jeu'), bain: _t('Lavabo plein'), jardin: _t('Le grand jardin') };
// rl : recharge (s), ads : temps de visée, hip/aim : dispersion (deg), cone : gerbe, fall : [début, fin, dégâts restants], kick : recul visuel, rk : recul de visée, mv : vitesse, zoom : champ de vision en visée
// pds : poids de l'arme quand elle est portée sans être en main (arme secondaire), en % de vitesse perdue. ALLURE : vitesse de base de tous les joueurs.
// Avec ALLURE = 1.05 : arme légère (pds de 0 à 2.5) = plus rapide qu'avant, arme lourde (4.5 à 6) = à peu près la vitesse d'avant (1 = vitesse d'avant le 01/01/2027).
export const ALLURE = 1.05;
export const WEAPONS = [
  { n: _t('Fusil'), rpm: 700, mag: 30, rl: 2.15, ads: .17, dmg: { head: 112, torso: 29, arm: 24, leg: 22 }, fall: [22, 45, .78], hip: .75, aim: .03, kick: 1, rk: 1, mv: 1, pds: 4.5, zoom: .72, snd: 'shot', sh: .35, bd: 20 },
  { n: _t('Mitraillette'), rpm: 980, mag: 36, rl: 1.65, ads: .12, dmg: { head: 58, torso: 21, arm: 18, leg: 17 }, fall: [11, 30, .5], hip: .55, aim: .22, kick: .62, rk: .62, mv: 1.08, pds: 1.5, zoom: .8, snd: 'smg', sh: .22, fl: .75, bd: 10 },
  { n: _t('Pompe'), rpm: 78, mag: 6, rl: 2.2, ads: .16, pel: 10, cone: 3, dmg: { head: 20, torso: 15, arm: 11.5, leg: 10.5 }, fall: [6, 19, .22], hip: .3, aim: .1, kick: 2.6, rk: 0, up: 3.4, mv: 1.04, pds: 2.5, zoom: .82, snd: 'pump', sh: 1.15, cyc: [.16, .58], pres: true, cart: true, fl: 2.1, bd: 4 },
  { n: _t('Précision'), rpm: 50, mag: 5, rl: 2.5, ads: .24, dmg: { head: 250, torso: 96, arm: 78, leg: 70 }, fall: [60, 90, .9], hip: 4.2, aim: 0, kick: 2.2, rk: 0, up: 4.2, mv: .96, pds: 5, zoom: .27, scope: true, snd: 'snipe', sh: 1.3, cyc: [.30, .95], fl: 2, bd: 45 },
  { n: _t('Pistolet'), rpm: 390, mag: 15, rl: 1.4, ads: .11, dmg: { head: 80, torso: 33, arm: 27, leg: 25 }, fall: [14, 34, .6], hip: .5, aim: .08, kick: .9, rk: 0, up: .8, mv: 1.12, pds: 1, zoom: .82, snd: 'smg', sh: .3, toy: true, fl: .8, bd: 11 },
  { n: 'Revolver', rpm: 135, mag: 6, rl: 2.1, ads: .15, dmg: { head: 165, torso: 64, arm: 52, leg: 48 }, fall: [24, 48, .7], hip: 1, aim: .04, kick: 1.9, rk: 0, up: 2.6, mv: 1.06, pds: 1.5, zoom: .74, snd: 'shot', sh: .9, toy: true, fl: 1.5, bd: 18 },
  { n: _t('Mitrailleuse'), rpm: 640, mag: 75, rl: 3.4, ads: .27, dmg: { head: 72, torso: 27, arm: 23, leg: 21 }, fall: [24, 50, .75], hip: 1.7, aim: .3, kick: .9, rk: .8, mv: .84, pds: 5.5, zoom: .76, snd: 'shot', sh: .4, toy: true, fl: 1.2, bd: 24 },
  { n: _t('Cure-dent'), rpm: 50, mag: 1, rl: 1, ads: .12, melee: 2.9, dmg: { head: 170, torso: 95, arm: 80, leg: 80 }, fall: [60, 90, 1], hip: 0, aim: 0, kick: -1.6, rk: 0, up: .01, mv: 1.16, pds: .5, zoom: .92, snd: 'swap', sh: .3, toy: true, bd: 2 },
  // burst : balles par rafale, gap : pause après la rafale ; spin : temps de lancement des canons ; fleche : une flèche visible sur l'arme ; boum : rayon, dégâts et vitesse du pétard
  { n: _t('Rafale'), rpm: 920, mag: 27, rl: 2, ads: .16, dmg: { head: 118, torso: 34, arm: 28, leg: 26 }, fall: [28, 54, .75], hip: .7, aim: .02, kick: .9, rk: .62, mv: 1.01, pds: 4.5, zoom: .68, snd: 'shot', sh: .35, burst: 3, gap: .27, bd: 24 },
  { n: _t('Deux-coups'), rpm: 210, mag: 2, rl: 1.75, ads: .14, pel: 14, cone: 4.6, dmg: { head: 19.5, torso: 15.5, arm: 12.5, leg: 11.5 }, fall: [5, 15, .14], hip: .4, aim: .2, kick: 3.1, rk: 0, up: 5, mv: 1.08, pds: 2, zoom: .86, snd: 'pump', sh: 1.4, pres: true, cart: true, casse: true, fl: 2.4, bd: 3 },
  { n: _t('Levier'), rpm: 100, mag: 8, rl: 2.4, ads: .18, dmg: { head: 168, torso: 67, arm: 55, leg: 50 }, fall: [36, 70, .8], hip: 1.1, aim: .01, kick: 1.9, rk: 0, up: 2.7, mv: 1, pds: 4.5, zoom: .58, snd: 'levier', sh: 1.05, cyc: [.12, .48], levier: true, fl: 1.5, bd: 32 },
  { n: _t('Arbalète'), rpm: 220, mag: 1, rl: 1.4, ads: .2, dmg: { head: 240, torso: 118, arm: 96, leg: 90 }, fall: [60, 90, .9], hip: 1.6, aim: 0, kick: 1.1, rk: 0, up: 1.3, mv: 1.04, pds: 2.5, zoom: .55, snd: 'corde', sh: .5, fleche: true, cart: true, fl: 0, bd: 36 },
  { n: _t('Moulinette'), rpm: 1150, mag: 150, rl: 4.2, ads: .3, dmg: { head: 50, torso: 19, arm: 16, leg: 15 }, fall: [18, 42, .6], hip: 2.3, aim: .9, kick: .5, rk: .3, mv: .74, pds: 6, zoom: .84, snd: 'mouli', sh: .28, spin: .55, fl: .95, bd: 14 },
  { n: _t('Lance-pétards'), rpm: 120, mag: 1, rl: 3.4, lourd: true, ads: .2, boum: { r: 3.8, d: 125, v: 36 }, dmg: { torso: 0 }, fall: [60, 90, 1], hip: .5, aim: .1, kick: 2.3, rk: 0, up: 2.8, mv: .94, pds: 5, zoom: .82, snd: 'bouchon', sh: .8, fl: 1.2, bd: 13 }
];
// Gun Game : deux éliminations par arme, puis une seule au cure-dent
export const LADDER = [1, 8, 0, 9, 12, 5, 13, 11, 4, 7], GG_K = 2, GG_END = (LADDER.length - 1) * GG_K + 1;
export const ggGun = k => LADDER[Math.min(Math.floor(Math.max(k, 0) / GG_K), LADDER.length - 1)];
export const damage = (w, part, d) => { const W = WEAPONS[w]; return (W.dmg[part] || 0) * (part === 'head' ? R.HEAD : 1) * lerp(1, W.fall[2], clamp((d - W.fall[0]) / (W.fall[1] - W.fall[0]), 0, 1)); };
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

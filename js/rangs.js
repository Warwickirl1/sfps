// Grades du mode vol de joueur : points de grade gardés dans le navigateur, noms en français et en anglais.
import { store, clamp } from './core.js';
// texte selon la langue du jeu (<html lang>)
export const anglais = () => document.documentElement.lang === 'en', bi = (fr, en) => anglais() ? en : fr;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
// du plus grand au plus petit. part : réservé à cette part des meilleurs joueurs ; le seuil en points vient du classement commun
export const GRADE = 100, GRADES = [
  { k: 'geant', fr: 'Géant', en: 'Giant', c: '#c8a877' }, { k: 'humain', fr: 'Humain', en: 'Human', c: '#e6bd62' }, { k: 'fourmi', fr: 'Fourmi', en: 'Ant', c: '#e0703f' }, { k: 'bacterie', fr: 'Bactérie', en: 'Bacterium', c: '#8cc953' }, { k: 'virus', fr: 'Virus', en: 'Virus', c: '#e0608f' }, { k: 'proteine', fr: 'Protéine', en: 'Protein', c: '#a08cf2' },
  { k: 'molecule', fr: 'Molécule', en: 'Molecule', c: '#5bbce4' }, { k: 'atome', fr: 'Atome', en: 'Atom', c: '#5fe3c3', part: .005 }, { k: 'nucleon', fr: 'Nucléon', en: 'Nucleon', c: '#ffd84a', part: .001 }, { k: 'quark', fr: 'Quark', en: 'Quark', c: '#ffffff', part: .0005 } ];
export const BASE = 6, SOMMET = BASE * GRADE;   // six grades à trois niveaux, puis Molécule
// seuils en points d'Atome, Nucléon et Quark : inconnus tant qu'aucun classement commun n'est branché, ces grades restent alors fermés
export const seuils = { atome: null, nucleon: null, quark: null };
// seuil d'un grade réservé : les points du dernier joueur de la part, parmi les scores triés du meilleur au moins bon
export const seuil = (tries, part) => { const n = Math.floor(tries.length * part + 1e-9); return n ? Math.max(tries[n - 1], SOMMET) : null; };
export function rang(p, S = seuils) {
  p = Math.max(Math.round(p) || 0, 0); if (p < SOMMET) { const i = Math.floor(p / GRADE), r = p % GRADE, n = Math.min(Math.floor(r * 3 / GRADE), 2); return { ...GRADES[i], i, n: n + 1, p, k01: (r * 3 / GRADE) % 1, suite: Math.ceil(i * GRADE + (n + 1) * GRADE / 3) - p }; }
  let i = BASE; for (let j = BASE + 1; j < GRADES.length; j++) { const s = S[GRADES[j].k]; if (s !== null && p >= s) i = j; } return { ...GRADES[i], i, n: 0, p, k01: 1, suite: 0 };
}
export const nomRang = r => bi(r.fr, r.en) + (r.n ? ' ' + r.n : '');
export const points = () => Math.max(store.get('rang', { p: 0 }).p | 0, 0);
export function ajoute(d) { const s = store.get('rang', { p: 0, n: 0, v: 0 }), a = points(), b = Math.max(a + clamp(d | 0, -30, 30), 0); store.set('rang', { p: b, n: (s.n | 0) + 1, v: (s.v | 0) + (d > 0) }); return [a, b]; }
// élo de fin de partie selon la place (0 = premier) parmi n joueurs : +30, +24, +18, +12, +6, puis -6, -12, -18, -24, -30
export const gain = (place, n) => { const r = n > 1 ? Math.round(place * 9 / (n - 1)) : 0; return 30 - 6 * (r < 5 ? r : r + 1); };
// écussons dessinés au trait
const D = {
  geant: '<circle cx="24" cy="13" r="4"/><path d="M24 17v10M15 20l9-1 9 1M24 27l-5 9M24 27l5 9"/><path d="M12 39q12-7 24 0"/>',
  humain: '<circle cx="24" cy="15" r="5"/><path d="M14 36q0-12 10-12t10 12z"/>',
  fourmi: '<circle cx="24" cy="14" r="3.4"/><ellipse cx="24" cy="22" rx="3" ry="4"/><ellipse cx="24" cy="33" rx="4.6" ry="6.4"/><path d="M22 11l-4-4M26 11l4-4M21 20l-8-4M27 20l8-4M21 23h-9M27 23h9M21 25l-7 7M27 25l7 7"/>',
  bacterie: '<rect x="13" y="17" width="22" height="13" rx="6.5" transform="rotate(-28 24 24)"/><path d="M34 15q4 0 4-5M36 19q5 1 6-3M19 24h.1M24 25h.1M28 20h.1M12 31q-3 1-3 5"/>',
  virus: '<circle cx="24" cy="24" r="8"/><path d="M24 16V9M24 32v7M16 24H9M32 24h7M18.3 18.3l-5-5M29.7 29.7l5 5M29.7 18.3l5-5M18.3 29.7l-5 5M22 9h4M22 39h4M9 22v4M39 22v4"/>',
  proteine: '<path d="M16 9c0 8 16 8 16 15S16 31 16 39M32 9c0 8-16 8-16 15s16 7 16 15M18 13h12M18 35h12M20 24h8"/>',
  molecule: '<path d="M21 21l-6-5M27 22l7-4M24 28v5"/><circle cx="24" cy="24" r="4.6"/><circle cx="12.5" cy="14" r="3.4"/><circle cx="36.5" cy="16.5" r="3.4"/><circle cx="24" cy="36.5" r="3.4"/>',
  atome: '<ellipse cx="24" cy="24" rx="15" ry="5.6"/><ellipse cx="24" cy="24" rx="15" ry="5.6" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="15" ry="5.6" transform="rotate(120 24 24)"/><circle cx="24" cy="24" r="2.4" fill="currentColor"/>',
  nucleon: '<circle cx="24" cy="24" r="14"/><circle cx="24" cy="18" r="4.6" fill="currentColor"/><circle cx="18.5" cy="27.5" r="4.6"/><circle cx="29.5" cy="27.5" r="4.6" fill="currentColor"/>',
  quark: '<path d="M24 14l-9 16h18z"/><circle cx="24" cy="13" r="4.4" fill="#ff5638" stroke="none"/><circle cx="14" cy="31" r="4.4" fill="#37c871" stroke="none"/><circle cx="34" cy="31" r="4.4" fill="#3d8bff" stroke="none"/>' };
export function ecusson(r, petit) { const e = el('i', 'ecu' + (petit ? ' pt' : '')); e.style.setProperty('--g', r.c); e.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${D[r.k]}</svg>`; if (r.n && !petit) { const n = el('u'); for (let j = 1; j <= 3; j++) n.append(el('b', j <= r.n ? 'o' : '')); e.append(n); } e.title = nomRang(r); return e; }
// carte du salon et de l'écran de fin ; de : points avant la partie
export function carte(p, de) {
  const r = rang(p), d = el('div', 'grade'), t = el('div'), b = el('div', 'jauge'), j = el('i'); b.append(j); j.style.width = Math.round(r.k01 * 100) + '%'; b.style.setProperty('--g', r.c);
  const ferme = GRADES[BASE + 1], s = r.i < BASE ? bi(`Encore ${r.suite} points avant ${nomRang(rang(r.p + r.suite))}`, `${r.suite} points to ${nomRang(rang(r.p + r.suite))}`) : r.i === BASE && seuils.atome === null ? bi(`${ferme.fr} : réservé aux 0,5 % meilleurs joueurs`, `${ferme.en}: top 0.5% of players only`) : GRADES[r.i + 1] && seuils[GRADES[r.i + 1].k] !== null ? bi(`${GRADES[r.i + 1].fr} à ${seuils[GRADES[r.i + 1].k]} points`, `${GRADES[r.i + 1].en} at ${seuils[GRADES[r.i + 1].k]} points`) : '';
  const h = el('strong', '', nomRang(r)); if (de !== undefined) { const q = p - de; h.append(el('em', q < 0 ? 'moins' : 'plus', (q < 0 ? '−' : q ? '+' : '') + Math.abs(q))); } t.append(h, el('span', '', `${r.p} ${bi('points de grade', 'rank points')}`), b, el('small', '', s)); d.append(ecusson(r), t); return d;
}

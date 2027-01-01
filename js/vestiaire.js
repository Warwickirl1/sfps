// Vestiaire : l'onglet « Accessoires », la récompense affichée au salon et l'annonce en fin de mission.
import { _t } from './lang.js';
import { ACC, IDS, acquis, deMission, portes, porte, neufs, vu, precharge } from './accessoires.js'; import { store } from './core.js'; import { okClass } from './classes.js'; import { TOUR } from './vitrine.js';
const $ = i => document.getElementById(i), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
const image = (id, or) => { const i = el('img'); i.src = `assets/ui/acc_${id}${or ? '_or' : ''}.webp`; i.alt = ''; i.width = i.height = 320; i.loading = 'lazy'; i.decoding = 'async'; return i; }, MAX = { cou: _t('Cauchemar'), mis: 'Impossible' };
// un sigle par place du corps : deux accessoires qui ont un sigle en commun ne se portent pas ensemble
const PLACES = { tete: [_t('Chapeau'), '<path d="M2.5 17.5h19M6 17.5V11a6 6 0 0 1 12 0v6.5M6 14h12"/>'], corps: [_t('Haut'), '<path d="M8.5 4 3 7l2 5 2.5-1v9h9v-9l2.5 1 2-5-5.500-3a3.500 3.500 0 0 1-7 0Z"/>'], dos: [_t('Dos'), '<path d="M6 20V10a6 6 0 0 1 12 0v10ZM9.500 4.300V3h5v1.300M8.500 20v-6h7v6M8.500 17h7"/>'], taille: [_t('Ceinture'), '<path d="M2.500 9h6m7 0h6m-19 6h6m7 0h6M8.500 7.500h7v9h-7ZM12 12h3.500"/>'], jambes: [_t('Bas'), '<path d="M6.500 3.500h11l1.500 17h-5L12 10l-2 10.500H5ZM6.200 7h11.600"/>'], pieds: [_t('Chaussures'), '<path d="M4 5v13.500h16.500V16c0-2-2-2.700-4.500-3.200S11 10.500 10.500 5ZM4 15.500h16.500"/>'] };
const sigle = (z, c, t) => { const s = el('i', 'sg' + (c ? ' ' + c : '')); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${PLACES[z][1]}</svg>`; if (t) { s.title = t; s.setAttribute('role', 'img'); s.setAttribute('aria-label', t); } return s; };
let G = null, dits = new Set(), n = 0;
// change ce qui est porté dès que la forme est chargée, pour que la figurine ne reste jamais à moitié habillée
async function met(id, v) { const k = ++n; if (v) await precharge([{ c: okClass(store.get('classe', 'soldat')), x: { [id]: v } }]); if (k !== n) return; porte(id, v); G.equip(); if (v) TOUR.but = ACC[id].z[0] === 'dos' ? 2.5 : 0; montre(); }
export function montre() {
  if (!G) return; const x = portes(), g = $('axg'), f = [...g.querySelectorAll('button')].indexOf(document.activeElement), c = IDS.filter(acquis).length; for (const i of neufs()) { dits.add(i); vu(i); } pastille();
  $('axt').textContent = _t`${c} sur ${IDS.length} débloqués. Réussis une mission pour gagner son accessoire, au niveau maximum pour l'avoir en or.`;
  const pris = {}; for (const i in x) for (const z of ACC[i].z) pris[z] = i;
  $('axl').replaceChildren(...Object.keys(PLACES).map(z => { const d = el('span', pris[z] ? 'pris' : ''); d.append(sigle(z), PLACES[z][0]); d.title = pris[z] ? _t`Porté : ${ACC[pris[z]].n}` : _t('Libre'); return d; }));
  g.replaceChildren(...IDS.map(id => {
    const A = ACC[id], a = acquis(id), p = x[id] || 0, d = el('div', a ? p ? 'on' : '' : 'ferme'), b = el('button', 'c'), ou = _t`${A.de === 'cou' ? _t('Mission') : _t('Survie')} « ${A.m} »`; b.append(image(id, p ? p === 2 : a === 2), el('b', '', A.n), el('small', '', !a ? _t`À gagner : ${ou}` : p ? _t('Porté') : a === 2 ? _t('En or') : _t`En or au niveau ${MAX[A.de]}`)); d.append(b); { const s = el('div', 'sgs'); s.append(...Object.keys(PLACES).filter(z => A.z.includes(z)).map(z => { const o = pris[z]; return sigle(z, o === id ? 'ici' : o ? 'gene' : '', PLACES[z][0] + (o && o !== id ? _t`, remplace : ${ACC[o].n}` : '')); })); s.onclick = () => b.click(); d.append(s); } if (dits.has(id)) d.append(el('span', 'n', _t('Nouveau')));
    if (!a) { b.setAttribute('aria-disabled', true); b.onclick = () => $('axi').textContent = _t`${A.n} : réussis la mission ${A.de === 'cou' ? '' : _t('de Survie ')}« ${A.m} ».`; return d; }
    b.setAttribute('aria-pressed', !!p); b.title = p ? _t('Enlever') : _t('Porter'); b.onclick = () => { $('axi').textContent = ''; met(id, p ? 0 : a); };
    if (a === 2) { const m = el('div', 'm'); for (const [v, t] of [[1, 'Normal'], [2, _t('Or')]]) { const q = el('button', (v === 2 ? 'o' : '') + (p === v ? ' on' : ''), t); q.setAttribute('aria-pressed', p === v); q.setAttribute('aria-label', `${A.n}, ${t.toLowerCase()}`); q.onclick = () => met(id, p === v ? 0 : v); m.append(q); } d.append(m); } return d;
  })); if (f >= 0) g.querySelectorAll('button')[f]?.focus();
}
// ce qui n'a pas encore été vu se signale sur les boutons qui mènent au vestiaire
export function pastille() { const k = neufs().length; for (const i of ['kitb', 'kitb2', 'ongx']) { const b = $(i); b.classList.toggle('past', k > 0); b.dataset.n = i === 'ongx' ? k : k > 1 ? _t`${k} nouveaux` : _t('Nouveau'); } }
export const nouveau = () => neufs().length > 0;
export function recompense(de, k) { const id = deMission(de, k), d = el('span', 'reco'); if (!id) return d; const a = acquis(id), t = el('span'); t.append(el('b', '', ACC[id].n), a === 2 ? _t('Débloqué en or') : a ? _t`Débloqué, en or au niveau ${MAX[de]}` : _t('Récompense de la mission')); d.append(image(id, a === 2), t); return d; }
// fin de mission réussie : ce qui vient d'être gagné, à porter tout de suite
export function annonce(g) {
  const F = $('facc'), M = g.mi || g.co, id = M?.gagne && deMission(g.co ? 'cou' : 'mis', M.key), w = id && neufs().includes(id); F.hidden = !w; if (!w) return; const a = acquis(id), b = el('button', 'q', _t('Porter')); F.className = a === 2 ? 'or' : ''; vu(id); dits.add(id);
  b.onclick = () => { b.disabled = true; b.textContent = _t('Porté'); porte(id, a); g.equip(); }; F.replaceChildren(image(id, a === 2), el('span', '', a === 2 ? _t('Accessoire débloqué en or') : _t('Accessoire débloqué')), el('b', '', ACC[id].n), b);
}
export function accs(g) {
  G = g; const ici = () => !$('kits').hidden && !$('kacc').hidden; addEventListener('pointerdown', e => { if (ici() && (e.target === $('ui') || e.target === $('c'))) TOUR.tire = e.clientX; }); addEventListener('pointermove', e => { if (TOUR.tire !== null) { TOUR.but += (e.clientX - TOUR.tire) * .01; TOUR.tire = e.clientX; } }); addEventListener('pointerup', () => TOUR.tire = null);
}

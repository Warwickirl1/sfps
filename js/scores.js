// Tableau des scores (touche Tab) : l'hôte compte tout, puis envoie les mêmes chiffres à chacun.
import { _t, LANG, deux } from './lang.js';
import * as THREE from 'three';
import { WEAPONS, COLORS, ARENAS, clamp } from './core.js'; import { held } from './touches.js'; import { MISSIONS } from './mission.js'; import { COURSES } from './missions.js'; import { textes, PTS } from './vol.js'; import { bi } from './rangs.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, nb = n => Math.round(n).toLocaleString(LANG);
const PAS = .5, P = new THREE.Vector3();
// une élimination vaut 100 points, chaque point de dégât 1 ; viser juste peut doubler le total
export const note = s => Math.round((s.k * 100 + s.d) * (1 + precision(s))), precision = s => s.t ? Math.min(s.h / s.t, 1) : 0;
// distance réelle à la taille du personnage : 1 dans le jeu vaut 5 mm (1,80 m devenu 9 mm), sauf mission qui donne son échelle en mètres (unite)
const dec = (x, n) => x.toLocaleString(LANG, { maximumFractionDigits: n }), pres = x => dec(x, x < 1 ? 2 : x < 10 ? 1 : 0);
export const longueur = m => m < .00995 ? pres(m * 1000) + ' mm' : m < .995 ? pres(m * 100) + ' cm' : m < 995 ? dec(m, m < 100 ? 1 : 0) + ' m' : pres(m / 1000) + ' km';
const zero = () => ({ k: 0, d: 0, m: 0, t: 0, h: 0, o: 0, x: 0 }), CLES = Object.keys(zero());
export class Scores {
  constructor(G) { this.G = G; this.S = new Map(); this.L = new Map(); this.n = 0; this.v = 0; this.dt = 0; this.box = document.getElementById('tab'); }
  // ---------- comptes, chez l'hôte ----------
  de(f) { let s = this.S.get(f.id); if (!s) this.S.set(f.id, s = { ...zero(), a: new THREE.Vector3(), on: false }); return s; }
  get compte() { const G = this.G; return G.isHost && (G.co ? G.co.etat === 'jeu' : G.phase === 'play'); }
  // une cartouche de fusil à pompe compte pour une balle ; le cure-dent n'en tire pas
  tir(f, w, touche) { if (!f || !this.compte || !WEAPONS[w] || WEAPONS[w].melee) return; const s = this.de(f); s.t++; if (touche) s.h++; }
  touche(f, w) { if (f && this.compte && !WEAPONS[w]?.melee) this.de(f).h++; }
  mal(f, a) { if (f && a > 0 && this.compte) this.de(f).d += a; }
  tue(f) { if (f && this.compte) this.de(f).k++; }
  objet(f) { if (f && this.compte) this.de(f).o++; }
  // missions à part : tirs annoncés par un joueur (t : balles, g : pétard lancé, b : pétard qui éclate)
  coup(f, m) { if (m.k === 't') this.tir(f, m.w, m.n); else if (m.k === 'g') this.tir(f, 13); else if (m.k === 'b' && m.n) this.touche(f, 13); }
  marche(dt) {
    const co = this.G.co; for (const f of this.G.fighters.values()) {
      const s = this.de(f), ok = f.alive && (co ? co.ici(f, P) : P.copy(f.kind === 'remote' ? f.vis : f.p).setY(0)); if (!ok) { s.on = false; continue; }
      if (!s.on) { s.on = true; s.a.copy(P); continue; } const l = s.a.distanceTo(P); if (l > Math.max(8, 160 * dt)) s.a.copy(P); /* retour en jeu ailleurs */ else if (l > .3) { s.m += l; s.a.copy(P); }
    }
  }
  tick(dt) {
    const G = this.G; if (!G.isHost) return; if (this.compte) this.marche(dt); if ((this.n -= dt) > 0) return; this.n = PAS;
    const L = [...G.fighters.values()].map(f => { const s = this.de(f); if (!G.co) { s.k = f.kills; s.x = f.deaths | 0; } return [f.id, ...CLES.map(c => c === 'm' ? Math.round(s.m * 10) / 10 : Math.round(s[c]))]; }), j = JSON.stringify(L); this.dt += PAS; if (j === this.j && this.dt < 3) return; this.j = j; this.dt = 0; const m = { t: 'tb', L }; G.net.all(m); this.recoit(m);
  }
  // ---------- affichage, chez tout le monde ----------
  recoit(m) { if (!Array.isArray(m.L) || m.L.length > 16) return; for (const q of m.L) if (Array.isArray(q) && q.length === CLES.length + 1 && q.every(Number.isFinite)) this.L.set(q[0], Object.fromEntries(CLES.map((c, i) => [c, Math.max(q[i + 1], 0)]))); this.v++; }
  // libre : aucun menu ouvert et aucune scène en cours
  vue(libre) {
    const G = this.G, fm = G.vol?.st === 'post' && G.phase === 'play', on = libre && (fm || held(G.keys, 'tab')) && !G.intro && !G.epi && !G.co?.film && G.fighters.size > 0; if (this.box.hidden === on) { this.box.hidden = !on; this.vu = -1; } if (!on) return;
    const c = this.v + ' ' + [...G.fighters.keys()] + (G.vol ? fm + ' ' + [...G.fighters.values()].map(f => f.pt) : ''); if (this.vu !== c) { this.vu = c; this.dessine(); }
  }
  // vol de joueur : kills, morts et points pendant la partie, tout le détail à la fin
  colonnes(tout = this.G.phase === 'end') { if (this.G.vol && !tout) return [['Kills', s => nb(s.k)], [bi('Morts', 'Deaths'), s => nb(s.x)], [bi('Points', 'Points'), s => nb(s.p), s => s.p]]; const e = this.G.co?.unite ?? .005, D = [_t('Distance'), s => longueur(s.m * e), s => s.m], t = this.G.co?.sansArme; return t === 'objet' ? [[_t('Boîtiers'), s => nb(s.o), s => s.o], D] : t ? [D] : [['Kills', s => nb(s.k)], ...(this.G.vol ? [[bi('Morts', 'Deaths'), s => nb(s.x)]] : []), [_t('Dégâts'), s => nb(s.d)], D, [_t('Balles tirées'), s => nb(s.t)], [deux(_t('Précision'), _t('Précision des tirs')), s => s.t ? Math.round(precision(s) * 100) + _t(' %') : '–'], this.G.vol ? [bi('Points', 'Points'), s => nb(s.p), s => s.p] : ['Score', s => nb(note(s)), note]]; }
  ligne(f, p = f.pt) { return [f, { ...(this.L.get(f.id) || zero()), p }]; }
  table(C, F) { const T = el('table'), h = el('tr'), tete = el('thead'), corps = el('tbody'); h.append(el('th', 'r', ''), el('th', 'j', _t('Joueur')), ...C.map(([n]) => el('th', '', n))); tete.append(h); F.forEach(([f, s], i) => { const r = el('tr', f === this.G.my ? 'moi' : ''), j = el('td', 'j'), p = el('i'); p.style.background = COLORS[f.team < 0 ? f.slot : f.team]; j.append(p, el('span', '', f.name)); r.append(el('td', 'r', i + 1), j, ...C.map(c => el('td', '', c[1](s)))); corps.append(r); }); T.append(tete, corps); return T; }
  dessine() {
    const G = this.G, C = this.colonnes(), arme = !G.co?.sansArme, cle = G.vol ? s => s.p : arme ? note : C[0][2], F = [...G.fighters.values()].map(f => this.ligne(f)).sort((a, b) => cle(b[1]) - cle(a[1]) || b[1].k - a[1].k || b[1].d - a[1].d || a[0].id - b[0].id);
    const T = this.table(C, F);
    const n = G.co ? COURSES[G.co.key]?.n : G.mi ? MISSIONS[G.mi.key].inf ? _t('Mode infini') : MISSIONS[G.mi.key].n : G.vol ? textes()[0] : G.gg ? 'Gun Game' : 'Duel', t = el('header'), res = G.vol?.res; t.append(el('h2', '', res ? res[0] : n || 'Mission')); if (res) t.append(el('span', '', res[1])); else if (!G.co) t.append(el('span', '', ARENAS[G.world.name] || ''));
    this.box.classList.toggle('dix', F.length > 8); this.box.classList.toggle('court', C.length < 4); this.box.replaceChildren(t, T, el('p', '', G.vol ? bi(`Départ ${PTS.depart}. Kill : +${PTS.kill}, et +${PTS.prime} par kill de la victime dans la manche. Kill d'un allié : +${PTS.allie}. Mort : −${-PTS.mort}. Manche gagnée sans quitter ton équipe : +${PTS.manche}.`, `Start: ${PTS.depart}. Kill: +${PTS.kill}, plus ${PTS.prime} per kill the victim had this round. Ally kill: +${PTS.allie}. Death: −${-PTS.mort}. Round won without leaving your team: +${PTS.manche}.`) : arme ? _t('Score : 100 points par kill, plus les dégâts, puis un bonus égal à la précision (50 % de précision : +50 %).') : G.co.sansArme === 'objet' ? _t('Pas d\'arme dans cette mission : le classement suit les boîtiers débranchés.') : _t('Pas d\'arme dans cette mission : le classement suit la distance.')));
  }
  remove() { this.box.hidden = true; this.box.replaceChildren(); }
}

// Mode Vol de joueur : deux équipes de cinq, un joueur éliminé passe dans l'équipe d'en face. L'hôte compte tout.
import { R, COLORS, TEST, Q, v3, clamp, rnd, pick, tlog } from './core.js';
import { sfx } from './sfx.js'; import { bi, points, rang, ecusson, carte, ajoute, gain } from './rangs.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const arr = v => [v.x, v.y, v.z].map(x => Math.round(x * 100) / 100), ent = Number.isFinite;
// manches, durée d'une manche, départ et pause entre deux manches (secondes)
export const VT = { manches: 10, temps: 300, pret: 3, pause: 6, equipe: 5 };
// points : départ, élimination, par élimination faite par la victime dans la manche, élimination d'un allié, mort, manche gagnée par son équipe de départ sans l'avoir quittée de toute la manche
export const PTS = { depart: 100, kill: 10, prime: 5, allie: 5, mort: -20, manche: 10 };
if (TEST) { if (Q.has('manches')) VT.manches = +Q.get('manches'); if (Q.has('temps')) VT.temps = +Q.get('temps'); }
export const melange = L => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
const nomEq = t => t ? bi('Rouges', 'Reds') : bi('Bleus', 'Blues');
export const textes = () => [bi('Vol de joueur', 'Player Steal'), bi('Deux équipes de cinq, tirées au sort à chaque manche. Éliminé, tu passes dans l\'équipe d\'en face. Dix manches de 5 minutes au plus. Le meilleur total de points gagne.', 'Two teams of five, drawn at random every round. When you are eliminated, you join the other team. Ten rounds of up to 5 minutes: the highest score wins.')];
export const VOLM = new Set(['vr', 'vg', 'vk', 'vw', 've', 'vs']);
export class Vol {
  constructor(g) {
    Object.assign(this, { g, n: 0, st: 'wait', t: VT.temps, ht: 0, noms: new Map(), lot: new Map(), lt: 0 }); const u = $('vj'); u.hidden = false; u.replaceChildren(el('div', 'top'), el('div', 'moi'), el('div', 'gains'), el('div', 'noms')); u.children[2].setAttribute('role', 'status'); $('score').hidden = $('clock').hidden = true;
  }
  get host() { return this.g.isHost; }
  tous() { return [...this.g.fighters.values()]; }
  eq(t) { return this.tous().filter(f => f.team === t); }
  arrive(f, tm) { f.team = f.dep = tm; f.pt = PTS.depart; f.vk = 0; f.part = this.st === 'live'; f.r0 = Math.max(this.n, 1); }
  remove() { $('vj').hidden = true; $('vj').replaceChildren(); $('score').hidden = $('clock').hidden = false; }
  // ---------- places d'apparition ----------
  // une vingtaine de zones de départ bien réparties, loin du centre, avec cinq places espacées chacune ; et pour chacune celles d'en face
  zones() {
    if (this.Z) return this.Z; const W = this.g.world, P = this.sol(), X = P.map(p => p.x), Y = P.map(p => p.z), m = L => [L.reduce((a, b) => Math.min(a, b)), L.reduce((a, b) => Math.max(a, b))], [x0, x1] = m(X), [z0, z1] = m(Y), N = p => [(p.x - (x0 + x1) / 2) * 2 / (x1 - x0), (p.z - (z0 + z1) / 2) * 2 / (z1 - z0)];
    const C = P.filter((_, i) => i % 5 === 0).map(p => ({ p, n: N(p), d: 1e9 })).filter(c => Math.hypot(...c.n) > .55), Z = [];
    const ajoute = c => { const U = []; for (const q of P.filter(q => q.distanceTo(c.p) < 9 && Math.abs(q.y - c.p.y) < 1.5).sort((a, b) => a.distanceToSquared(c.p) - b.distanceToSquared(c.p))) if (U.every(u => u.distanceTo(q) > 2)) { U.push(q); if (U.length > 11) break; } if (U.length < 5) { c.d = -1; return; } c.U = U; Z.push(c); for (const o of C) o.d = Math.min(o.d, o.p.distanceTo(c.p)); };
    C.sort((a, b) => Math.hypot(...b.n) - Math.hypot(...a.n)); while (Z.length < 20) { let b = null; for (const c of C) if (c.d > 3 && (!b || c.d > b.d)) b = c; if (!b) break; ajoute(b); }
    const face = (a, b) => -(a.n[0] * b.n[0] + a.n[1] * b.n[1]) / (Math.hypot(...a.n) * Math.hypot(...b.n)), h = p => v3(p.x, p.y + 1.6, p.z), vus = (a, b) => [0, 1, 2].filter(i => W.see(h(a.U[i]), h(b.U[i]))).length;
    // en face : de l'autre côté du centre, à 40 degrés près ; de préférence sans se voir dès le départ
    for (const a of Z) { const L = Z.filter(b => face(a, b) > .77), c = L.filter(b => !vus(a, b)); a.F = c.length ? c : L.length ? L : [Z.filter(b => b !== a).sort((b, c) => face(a, c) - face(a, b))[0]]; } return this.Z = Z;
  }
  // début de manche : deux zones opposées tirées au hasard, jamais deux fois de suite la même
  depart() {
    const Z = this.zones(), a = pick(Z.filter(z => !this.der?.includes(z))), b = pick(a.F), M = new Map(); this.der = [a, b];
    for (const [t, z, o] of [[0, a, b], [1, b, a]]) { const U = melange([...z.U]), y = Math.atan2(z.p.x - o.p.x, z.p.z - o.p.z); this.tous().filter(f => f.dep === t).forEach((f, i) => M.set(f.id, [U[i % U.length], y])); } return M;
  }
  sol() { const W = this.g.world; return this.P ||= W.goodL.map(i => W.pos(i)).filter(p => p.y < 6 && !(W.eau && p.y < 0) && W.inside(p.x, p.z, 1.5)); }
  // retour en jeu : loin et hors de vue des adversaires, pas trop loin des nouveaux alliés
  place(f) {
    const W = this.g.world, P = this.sol(), O = this.tous().filter(o => o !== f && o.alive); let b = null, bs = -1e9;
    for (let i = 0; i < 48; i++) { const p = pick(P), e = v3(p.x, p.y + 1.6, p.z); let d = 40, al = 60; for (const o of O) { const l = o.p.distanceTo(p); if (l < 2) d = -50; if (o.team === f.team) al = Math.min(al, l); else d = Math.min(d, l); } let s = d - al * .25; if (s <= bs) continue; if (O.some(o => o.team !== f.team && o.p.distanceTo(p) < 70 && W.see(e, o.eyePos()))) s -= 22; if (s > bs) { bs = s; b = p; } }
    const p = b || W.spawns[0][0], c = O.filter(o => o.team !== f.team).sort((x, y) => x.p.distanceTo(p) - y.p.distanceTo(p))[0]?.p || v3(); return [p, Math.atan2(p.x - c.x, p.z - c.z)];
  }
  pose(f, [p, y]) { f.back = 0; this.g.send({ t: 'spawn', id: f.id, p: arr(p), y, hp: f.nextMax() }); }
  installe() { const M = this.depart(); for (const f of this.tous()) this.pose(f, M.get(f.id)); }
  // ---------- règles, chez l'hôte ----------
  begin() { this.n = 1; this.st = 'freeze'; this.t = 0; this.g.send(this.manche(0)); }
  manche(s) { return { t: 'vr', n: this.n, s, L: this.tous().map(f => [f.id, f.dep]) }; }
  // équipes tirées au hasard ; la liste du salon suit, pour qui arrive ou remplace en cours de manche
  tire() { melange(this.tous()).forEach((f, i) => { f.dep = i % 2; const p = this.g.lob.pl.find(p => p.id === f.id); if (p) p.tm = f.dep; }); }
  suivante() { this.n++; this.tire(); this.st = 'freeze'; this.t = VT.pret; this.g.send(this.manche(VT.pret)); this.installe(); }
  donne(L, f, d) { f.pt += d; L.push([f.id, d, f.pt]); }
  // appelé juste après une mort : points, puis changement d'équipe
  tue(by, v) {
    const L = []; if (by && by !== v) { this.donne(L, by, PTS.kill + PTS.prime * v.vk); for (const a of this.eq(by.team)) if (a !== by && a !== v) this.donne(L, a, PTS.allie); }
    this.donne(L, v, PTS.mort); this.g.send({ t: 'vk', id: v.id, by: by && by !== v ? by.id : -1, tm: 1 - v.team, L });
  }
  fin(w, y) {
    const L = []; this.st = 'post'; this.t = VT.pause; if (w >= 0) { for (const f of this.tous()) if (f.dep === w && !f.part) this.donne(L, f, PTS.manche); } for (const f of this.tous()) f.back = 0; this.g.send({ t: 'vw', w, y, L }); tlog('MANCHE', this.n, 'gagnant', w, y);
  }
  // fin des dix manches : classement aux points, puis aux éliminations, puis aux dégâts ; la place donne l'élo
  bilanFinal() {
const D = f => this.g.tab?.de(f).d || 0, F = this.tous().sort((a, b) => b.pt - a.pt || b.kills - a.kills || D(b) - D(a) || a.id - b.id), c = F.filter(f => f.id < 100).length > 1;
this.st = 'fin'; this.g.send({ t: 've', c: +c, L: F.map((f, i) => [f.id, f.pt, gain(i, F.length), +(f.r0 <= VT.manches / 2)]) });
  }
  hostTick(dt) {
    if (this.g.phase !== 'play') return; this.t -= dt;
    if (this.st === 'freeze' && this.t <= 0) this.g.send({ t: 'vg', s: VT.temps });
    else if (this.st === 'post' && this.t <= 0) this.n >= VT.manches ? this.bilanFinal() : this.suivante();
    else if (this.st === 'live') { const a = this.eq(0).length, b = this.eq(1).length; if (!a || !b) this.fin(a ? 0 : 1, 'v'); else if (this.t <= 0) this.fin(a > b ? 0 : b > a ? 1 : -1, 't'); }
  }
  // un joueur arrive en cours de partie : tout l'état d'un coup
  hello(id) { this.g.net.to(id, { t: 'vs', n: this.n, st: this.st, s: this.t, L: this.tous().map(f => [f.id, f.team, f.dep, f.pt]) }); }
  // positions de tout le monde en un seul paquet par image, au lieu d'un paquet par joueur et par destinataire
  etat(id, s) { this.lot.set(id, s); }
  envoie(now) { if (!this.lot.size || now - this.lt < 15) return; this.lt = now; this.g.net.all({ t: 'ss', L: [...this.lot] }, true); this.lot.clear(); }
  // ---------- événements, chez tout le monde ----------
  compte(L) { for (const q of Array.isArray(L) ? L : []) { const f = this.g.fighters.get(q[0]); if (f && ent(q[1]) && ent(q[2])) f.pt = q[2]; } }
  apply(m) {
    const g = this.g, H = g.ui, my = g.my, F = i => g.fighters.get(i);
    if (m.t === 'vr') {
      this.n = m.n | 0; this.st = 'freeze'; this.res = null; this.t = m.s; for (const [i, t] of m.L) { const f = F(i); if (f) { f.team = f.dep = t ? 1 : 0; f.vk = 0; f.part = false; } } if (m.s > 0) { for (const d of g.dead) d.remove(); g.dead = []; g.rj?.stop(); g.frozen = true; H.msg(bi(`Manche ${this.n} sur ${VT.manches}`, `Round ${this.n} of ${VT.manches}`), my ? bi(`Tu commences chez les ${nomEq(my.team)}.`, `You start with the ${nomEq(my.team)}.`) : '', true); }
    }
    else if (m.t === 'vg') { this.st = 'live'; this.t = m.s; g.frozen = false; sfx.play('go', -12); if (this.n === 1) { H.msg(bi('Vol de joueur', 'Player Steal'), my ? bi(`Tu commences chez les ${nomEq(my.team)}.`, `You start with the ${nomEq(my.team)}.`) : '', true); this.efface(2200); } else H.msg(); }
    else if (m.t === 'vk') {
      const v = F(m.id), by = F(m.by); if (!v) return; if (by) by.vk++; v.team = m.tm ? 1 : 0; v.part = true; this.compte(m.L); this.ht = 0;
      if (my) for (const [i, d] of m.L) if (i === my.id) this.gagne(d, v === my ? bi('Éliminé', 'Eliminated') : by === my ? bi(`${v.name} change d'équipe`, `${v.name} switches teams`) : bi('Élimination d\'un allié', 'Ally elimination'), by === my);
      if (v === my) $('msg').children[1].textContent = bi(`Tu passes chez les ${nomEq(v.team)}`, `You join the ${nomEq(v.team)}`);
    }
    else if (m.t === 'vw') {
      this.st = 'post'; this.t = VT.pause; this.compte(m.L); g.frozen = true; const w = m.w, moi = my && m.L.some(q => q[0] === my.id), pq = m.y === 'v' ? bi(`Il n'y a plus personne chez les ${nomEq(1 - w)}.`, `Nobody is left in the ${nomEq(1 - w)}.`) : w < 0 ? bi('Temps écoulé, autant de joueurs des deux côtés.', 'Time is up, both teams have the same number of players.') : bi(`Temps écoulé, les ${nomEq(w)} sont plus nombreux.`, `Time is up, the ${nomEq(w)} have more players.`);
      this.res = [w < 0 ? bi('Manche nulle', 'Round drawn') : bi(`Manche ${this.n} aux ${nomEq(w)}`, `Round ${this.n} to the ${nomEq(w)}`), pq + (moi ? ' ' + bi('Tu es resté avec eux toute la manche : +10 points.', 'You stayed with them all round: +10 points.') : '')]; H.msg(); g.rj?.stop(); if (g.kc) g.kc.t = 9; if (moi) this.gagne(PTS.manche, bi('Manche gagnée', 'Round won')); sfx.play(w < 0 ? 'go' : moi ? 'win' : 'lose', -14);
    }
    else if (m.t === 'vs') { this.n = m.n | 0; this.st = m.st; this.t = m.s; for (const [i, t, d, p] of m.L) { const f = F(i); if (f) { f.team = t; f.dep = d; f.pt = p; if (!f.alive) f.slot = t; } } g.frozen = this.st !== 'live' && g.phase === 'play'; }
    else if (m.t === 've') {
if (this.R) return; const i = m.L.findIndex(q => q[0] === my?.id), moi = m.L[i], haut = i >= 0 && i < m.L.length / 2; this.st = 'fin'; this.res = null; for (const q of m.L) { const f = F(q[0]); if (f) f.pt = q[1]; } const compte = !!(m.c && moi && moi[3]) && (!TEST || Q.has('grade')); const [de, a] = compte ? ajoute(moi[2]) : [points(), points()]; this.R = { L: m.L.map(q => [F(q[0]), q[1]]).filter(q => q[0]), compte, de, a, seul: !m.c, tard: moi && !moi[3] };
g.phase = 'end'; g.rj?.stop(); g.frozen = true; const [a1, b1] = this.R.titre = [i ? bi(`${i + 1}e sur ${m.L.length}`, `#${i + 1} of ${m.L.length}`) : bi('Victoire', 'Victory'), moi ? bi(`Tu finis avec ${moi[1]} points.`, `You finish with ${moi[1]} points.`) : '']; H.msg(a1, b1, true); H.fin(); sfx.play(haut ? 'win' : 'lose', -10); if (compte) g.grade?.(); tlog('FIN VOL', m.L);
    }
  }
  efface(ms) { const n = this.n; setTimeout(() => this.g.vol === this && this.st === 'live' && this.n === n && this.g.my?.alive && this.g.ui.msg(), ms); }
  // le joueur vient de revenir : rappel de son équipe
  ne(f) { if (f !== this.g.my || this.st !== 'live') return; this.g.ui.msg(bi(`Tu joues avec les ${nomEq(f.team)}`, `You play for the ${nomEq(f.team)}`), '', true); this.efface(1600); }
  gagne(d, t, fort) { const u = $('vj').children[2], e = el('p', d < 0 ? 'moins' : fort ? 'fort' : ''); e.append(el('b', '', (d < 0 ? '−' : '+') + Math.abs(d)), el('span', '', t)); u.append(e); while (u.children.length > 4) u.firstChild.remove(); setTimeout(() => e.remove(), 2600); }
  // ---------- affichage ----------
  tick(dt) {
    const g = this.g, my = g.my; if (this.host) this.hostTick(dt); else this.t -= dt; if (!$('vj').children.length) return; const [top, moi, , noms] = $('vj').children;
    if ((this.ht -= dt) <= 0) {
      this.ht = .2; const s = Math.max(0, Math.ceil(this.st === 'live' ? this.t : VT.temps)), k = el('em', this.st === 'live' && s <= 30 ? 'z' : ''); k.append(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, el('small', '', bi(`Manche ${Math.max(this.n, 1)} sur ${VT.manches}`, `Round ${Math.max(this.n, 1)} of ${VT.manches}`)));
      const cote = t => { const d = el('div', 'e' + t + (my?.team === t ? ' ici' : '')), p = el('div', 'pl'), n = this.eq(t).length; d.style.setProperty('--c', COLORS[t]); for (let i = 0; i < n; i++) p.append(el('i')); p.setAttribute('role', 'img'); p.setAttribute('aria-label', bi(`${n} joueurs`, `${n} players`)); const a = [el('b', '', n), el('span', '', nomEq(t)), p]; d.append(...(t ? a.reverse() : a)); return d; }; top.replaceChildren(cote(0), k, cote(1));
      if (my) { const pl = this.tous().filter(f => f.pt > my.pt).length + 1; moi.replaceChildren(el('b', '', my.pt), el('span', '', bi('points', 'points')), el('small', '', bi(pl === 1 ? '1er' : pl + 'e', `#${pl}`) + bi(' sur ', ' of ') + g.fighters.size)); }
    }
    // pseudo au-dessus des alliés, pour ne jamais confondre après un changement d'équipe
    const vu = new Set(), lu = g.scoped(), on = my && g.phase === 'play' && this.st !== 'post' && !g.rj?.on; if (on) for (const f of this.tous()) {
      if (f === my || !f.alive || f.team !== my.team) continue; const v = f.vis.clone().add(v3(0, f.eye + .55, 0)).project(g.cam); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 || lu && Math.hypot(v.x * innerWidth / innerHeight, v.y) > .74) continue; vu.add(f.id); let e = this.noms.get(f.id); if (!e) { this.noms.set(f.id, e = el('span', '', f.name)); noms.append(e); } if (e.eq !== f.team) { e.eq = f.team; e.style.setProperty('--c', COLORS[f.team]); } e.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`; }
    for (const [i, e] of this.noms) if (!vu.has(i)) { e.remove(); this.noms.delete(i); }
  }
  // écran de fin : grade, puis classement de la partie
  bilan() {
    const R_ = this.R, d = el('div', 'volfin'); if (!R_) return d; d.append(el('h2', '', R_.titre[0]), el('p', '', R_.titre[1]), R_.compte ? carte(R_.a, R_.de) : carte(R_.a)); if (!R_.compte) d.append(el('p', '', R_.seul ? bi('Entraînement : ton grade bouge seulement si un autre vrai joueur est là jusqu\'au bout.', 'Practice: your rank only changes if another real player stays until the end.') : R_.tard ? bi('Tu es arrivé après la moitié de la partie : ton grade ne bouge pas.', 'You joined after the halfway point: your rank does not change.') : ''));
    const T = this.g.tab; if (T) d.append(T.table(T.colonnes(true), R_.L.map(([f, p]) => T.ligne(f, p)))); return d;
  }
}

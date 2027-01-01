// Mode mission, en coopération : vagues d'insectes et boss. L'hôte décide de tout, les autres joueurs affichent.
import { _t } from './lang.js';
import { teinte } from './sang.js'; import * as THREE from 'three';
import { R, WEAPONS, COLORS, BUG, damage, v3, lerp, clamp, damp, rnd, pick, smooth, store, tlog, fwd, UP } from './core.js';
import { Suivi } from './exploits.js'; import { LONG, sorti } from './ver.js'; import { RIG, Zoo, hitBug, loadBugs } from './bugs.js'; import { sfx } from './sfx.js'; import { touche } from './touches.js'; import { Nuit } from './nuit.js'; import { Epilogue, FINALE } from './cine.js'; import { classe, filme } from './filmdata.js'; import { Boutique, prime } from './boutique.js'; import { BLEU } from './actors.js'; import { Dorees } from './doree.js'; import { ecrit, relit, Horloge, place, ajoute } from './suivi.js';
export { loadBugs };
// espèces qui apparaissent dans une mission
export const especes = k => MISSIONS[k].inf ? ['fourmi', 'cafard', 'araignee', 'guepe'] : [...new Set(MISSIONS[k].waves.flatMap(w => [...(w.boss || []), ...Object.keys(w.o || {})]).map(t => TYPES[t]?.sp).filter(Boolean))];
// hp : vie, v : vitesse, dmg : dégâts, reach : portée, wind : temps d'armement, cd : pause entre deux attaques, heal : vie rendue, rad / hl : encombrement
export const TYPES = {
  ouvriere: { sp: 'fourmi', s: 1, n: _t('une fourmi'), hp: 58, v: 5.4, dmg: 9, reach: 1.5, wind: .30, cd: .75, heal: 6, rad: .32, hl: .4, ai: 'melee' },
  soldat: { sp: 'fourmi', s: 1.75, hs: 1.5, c: 0xd8b0a8, n: _t('une fourmi soldat'), hp: 250, v: 4.7, dmg: 23, reach: 2.3, wind: .46, cd: 1, heal: 18, rad: .5, hl: .8, kb: 5, elite: 1, ai: 'melee' },
  cracheuse: { sp: 'fourmi', s: 1.75, as: 1.7, rgb: [.42, 4.2, .30], n: _t('une cracheuse d\'acide'), hp: 95, v: 4.6, dmg: 13, reach: 2.1, wind: .55, cd: 2.3, heal: 10, rad: .5, hl: .7, shot: 'acide', ai: 'tireur' },
  reine: { sp: 'fourmi', s: 3.7, as: 1.55, al: 1.65, hs: 1.05, n: _t('la reine des fourmis'), hp: 4200, v: 3.1, dmg: 32, reach: 4.4, wind: .5, cd: 1.2, heal: 100, rad: 1.1, hl: 2.4, kb: 9, boss: _t('Reine des fourmis'), add: 'ouvriere', shot: 'acide', ai: 'reine' },
  nymphe: { sp: 'cafard', s: .21, nw: 1, c: 0xffd9b0, n: _t('une nymphe de cafard'), hp: 88, v: 7.4, dmg: 12, reach: 1.45, wind: .26, cd: .8, heal: 9, rad: .38, hl: .4, fat: 1.25, ai: 'melee' },
  cafard: { sp: 'cafard', s: 1, n: _t('le cafard'), hp: 5200, v: 6.2, dmg: 35, reach: 5, wind: .5, cd: 1.5, heal: 100, rad: 1.5, hl: 2.4, kb: 12, boss: _t('Mâle dominant'), add: 'nymphe', ai: 'cafard' },
  araigneau: { sp: 'araignee', s: .25, c: 0xffe2c4, n: _t('une petite araignée'), hp: 66, v: 6.6, dmg: 13, reach: 1.5, wind: .28, cd: 1.1, heal: 8, rad: .34, hl: .2, fat: 1.3, jump: 1, ai: 'melee' },
  araignee: { sp: 'araignee', s: 1, n: _t('l\'araignée-loup'), hp: 4700, v: 6.6, dmg: 34, reach: 5.2, wind: .42, cd: 1.3, heal: 100, rad: 1.3, hl: 1.5, kb: 9, boss: _t('Araignée-loup'), add: 'araigneau', shot: 'toile', ai: 'araignee' },
  guepe: { sp: 'guepe', s: .62, n: _t('une guêpe'), hp: 72, v: 7.5, dmg: 15, reach: 1.25, wind: .5, cd: 2.6, heal: 9, rad: .4, hl: .4, fat: 1.25, fly: 1, ai: 'vol' },
  frelon: { sp: 'guepe', s: 1.9, as: 1.12, al: 1.1, c: 0xffa56a, n: _t('la reine des frelons'), hp: 4300, v: 9.5, dmg: 38, reach: 2.6, wind: .7, cd: 1.7, heal: 100, rad: 1.1, hl: 1.6, kb: 12, fly: 1, boss: _t('Reine des frelons'), add: 'guepe', shot: 'dard', ai: 'frelon' },
  // ennemis du grand jardin
  eclair: { sp: 'fourmi', s: .8, c: 0xffd860, n: _t('une fourmi éclair'), hp: 30, v: 9.6, dmg: 7, reach: 1.35, wind: .2, cd: .7, heal: 5, rad: .28, hl: .32, fat: 1.35, ai: 'melee' },
  exploseuse: { sp: 'fourmi', s: 1.35, as: 1.75, c: 0xff7038, n: _t('une fourmi explosive'), hp: 95, v: 6.4, dmg: 34, reach: 2.4, wind: .6, cd: 1, heal: 10, rad: .42, hl: .55, boum: 1, ai: 'melee' },
  nourrice: { sp: 'fourmi', s: 1.3, as: 1.5, c: 0x9fe8ff, n: _t('une nourrice'), hp: 190, v: 4.6, dmg: 8, reach: 1.6, wind: .5, cd: 3.2, heal: 20, rad: .42, hl: .5, soin: 1, elite: 1, ai: 'tireur' },
  blinde: { sp: 'cafard', s: .40, nw: 1, c: 0x86a878, n: _t('un cafard blindé'), hp: 330, v: 5.2, dmg: 24, reach: 2.4, wind: .42, cd: 1.1, heal: 22, rad: .62, hl: .85, kb: 8, arm: .5, elite: 1, ai: 'melee' },
  veuve: { sp: 'araignee', s: .48, c: 0x34343c, n: _t('une veuve'), hp: 260, v: 7, dmg: 20, reach: 2.6, wind: .32, cd: 1.3, heal: 20, rad: .6, hl: .5, jump: 1, shot: 'toile', elite: 1, ai: 'melee' },
  fantome: { sp: 'araignee', s: .32, c: 0x5c6680, n: _t('une araignée fantôme'), hp: 72, v: 8.2, dmg: 14, reach: 1.7, wind: .26, cd: 1, heal: 9, rad: .4, hl: .25, fat: 1.25, jump: 1, amb: 1, ai: 'melee' },
  frelonne: { sp: 'guepe', s: 1.0, c: 0xff9058, n: _t('un frelon'), hp: 190, v: 8, dmg: 19, reach: 1.6, wind: .55, cd: 2.4, heal: 18, rad: .6, hl: .6, fly: 1, shot: 'dard', elite: 1, ai: 'vol' },
  capitaine: { sp: 'fourmi', s: 2.7, hs: 1.55, c: 0xc06a58, n: _t('la capitaine'), hp: 2300, v: 4.6, dmg: 28, reach: 3.5, wind: .45, cd: 1.3, heal: 60, rad: .8, hl: 1.7, kb: 8, boss: _t('Capitaine des fourmis'), add: 'eclair', shot: 'acide', ai: 'reine' },
  cuirasse: { sp: 'cafard', s: 1.12, c: 0x7c9a70, n: _t('le cafard cuirassé'), hp: 3600, v: 5.4, dmg: 36, reach: 5.4, wind: .55, cd: 1.6, heal: 100, rad: 1.65, hl: 2.6, kb: 13, arm: .6, boss: _t('Cafard cuirassé'), tip: _t('Sa carapace arrête les balles : vise la tête'), add: 'blinde', sum: .4, ai: 'cafard' },
  veuvenoire: { sp: 'araignee', s: 1.2, c: 0x2c2c36, n: _t('la veuve noire'), hp: 4300, v: 7.6, dmg: 36, reach: 6, wind: .4, cd: 1.15, heal: 100, rad: 1.5, hl: 1.7, kb: 10, boss: _t('Veuve noire'), add: 'fantome', shot: 'toile', ai: 'araignee' },
  bourreau: { sp: 'guepe', s: 1.65, as: 1.2, al: 1.2, c: 0x6a6070, n: _t('le frelon noir'), hp: 3300, v: 11, dmg: 34, reach: 2.4, wind: .6, cd: 1.4, heal: 100, rad: 1, hl: 1.4, kb: 11, fly: 1, boss: _t('Frelon noir'), add: 'guepe', shot: 'dard', ai: 'frelon' },
  imperatrice: { sp: 'fourmi', s: 5.4, as: 1.7, al: 1.7, hs: 1.1, c: 0xa888d0, n: _t('l\'impératrice'), hp: 9000, v: 3.4, dmg: 38, reach: 6.2, wind: .55, cd: 1.1, heal: 150, rad: 1.6, hl: 3.4, kb: 12, boss: _t('L\'impératrice'), tip: _t('Elle appelle ses gardes du corps quand elle faiblit'), add: ['soldat', 'exploseuse', 'eclair', 'ouvriere'], garde: ['cuirasse', 'veuvenoire'], shot: 'acide', ai: 'reine' },
  ver: { sp: 'ver', s: 3, n: _t('le fouisseur'), hp: 5600, v: 9, dmg: 36, reach: LONG * .93, wind: .62, wind2: .85, cd: 1.2, heal: 100, rad: 1.2, hl: .3, kb: 11, boss: _t('Le fouisseur'), tip: _t('Quand la terre se soulève, écarte-toi. Tire quand il est au sol.'), add: 'ouvriere', shot: 'boue', ai: 'ver' }
};
const ZONES = [_t('Le campement'), _t('La forêt d\'herbe'), _t('Le ruisseau'), _t('Le potager'), _t('La fourmilière')];
export const MISSIONS = {
  fourmis: { n: _t('Premier contact'), ar: 'pot', d: _t('Onze pays évacués le même jour. Trouver la reine, rapporter une preuve. Huit vagues.'), waves: [
    { o: { ouvriere: 16 }, t: _t('Les éclaireuses') },
    { o: { ouvriere: 18, cracheuse: 5 }, t: _t('Tirs d\'acide') },
    { o: { ouvriere: 20, soldat: 5 }, t: _t('Les soldats') },
    { o: { cracheuse: 12, ouvriere: 12 }, t: _t('Barrage d\'acide') },
    { o: { ouvriere: 36 }, t: _t('Assaut massif') },
    { o: { soldat: 12, cracheuse: 6 }, t: _t('La garde royale') },
    { o: { ouvriere: 30, cracheuse: 8, soldat: 8 }, t: _t('La colonie entière') },
    { boss: ['reine'], o: { ouvriere: 10, soldat: 3 }, t: _t('La reine') }
  ] },
  cafard: { n: _t('Derrière les murs'), ar: 'cuisine', d: _t('Un élevage parmi quarante-sept. Abattre le mâle. Six vagues.'), waves: [
    { o: { nymphe: 14 }, t: _t('Les nymphes') },
    { o: { nymphe: 20, ouvriere: 9 }, t: _t('Mouvement dans les murs') },
    { o: { ouvriere: 22, cracheuse: 6 }, t: _t('Les fourmis suivent') },
    { o: { nymphe: 30 }, t: _t('Elles remontent des pieds de table') },
    { o: { nymphe: 22, soldat: 6 }, t: _t('L\'avant-garde') },
    { boss: ['cafard'], o: { nymphe: 7 }, t: _t('Le mâle dominant') }
  ] },
  araignee: { n: _t('Silence radio'), ar: 'bureau', d: _t('L\'équipe Deux a trouvé un émetteur. Elle ne répond plus. Six vagues.'), waves: [
    { o: { araigneau: 13 }, t: _t('La portée') },
    { o: { araigneau: 18, ouvriere: 8 }, t: _t('Elles sautent') },
    { o: { araigneau: 16, cracheuse: 7 }, t: _t('Encerclés') },
    { o: { araigneau: 32 }, t: _t('Le nid') },
    { o: { araigneau: 20, nymphe: 14 }, t: _t('Aucune issue') },
    { boss: ['araignee'], o: { araigneau: 7 }, t: _t('La mère') }
  ] },
  guepes: { n: _t('Supériorité aérienne'), ar: 'assiette', d: _t('Plus aucun avion ne vole. Rouvrir le ciel. Six vagues.'), waves: [
    { o: { guepe: 9 }, t: _t('Les éclaireuses') },
    { o: { guepe: 11, nymphe: 9 }, t: _t('Air et sol') },
    { o: { guepe: 18 }, t: _t('L\'essaim') },
    { o: { nymphe: 16, ouvriere: 16, guepe: 6 }, t: _t('Assaut au sol') },
    { o: { guepe: 26 }, t: _t('Attaque générale') },
    { boss: ['frelon'], o: { guepe: 6 }, t: _t('La reine') }
  ] },
  ver: { n: _t('Sous la surface'), ar: 'pot', d: _t('Quarante-sept séismes, à la même minute. L\'un est sous nos pieds. Sept vagues.'), waves: [
    { o: { ouvriere: 14, nymphe: 5 }, t: _t('Premières secousses') },
    { o: { nymphe: 20 }, t: _t('Elles remontent') },
    { o: { ouvriere: 18, cracheuse: 7 }, t: _t('L\'entrée des galeries') },
    { o: { araigneau: 14, nymphe: 14 }, t: _t('Exode') },
    { o: { soldat: 9, ouvriere: 16 }, t: _t('Secousses') },
    { o: { ouvriere: 22, nymphe: 14, araigneau: 8 }, t: _t('Elles fuient') },
    { boss: ['ver'], o: { ouvriere: 8 }, t: _t('Contact sous nos pieds') }
  ] },
  invasion: { n: _t('Dernière ligne'), ar: 'bureau', d: _t('Tenir une heure, le temps de copier leurs fichiers. Dix vagues, quatre chefs.'), waves: [
    { o: { ouvriere: 16, araigneau: 7 }, t: _t('Première ligne') },
    { o: { nymphe: 15, guepe: 8 }, t: _t('Sur tous les côtés') },
    { o: { cracheuse: 9, ouvriere: 18 }, t: _t('Sous l\'acide') },
    { boss: ['reine'], o: { cracheuse: 5, soldat: 3 }, t: _t('La reine des fourmis') },
    { o: { soldat: 9, guepe: 9, araigneau: 10 }, t: _t('Les élites') },
    { o: { guepe: 22, nymphe: 8 }, t: _t('La nuée') },
    { boss: ['cafard'], o: { nymphe: 6 }, t: _t('Le mâle dominant') },
    { o: { ouvriere: 26, nymphe: 14, araigneau: 14 }, t: _t('Elles n\'arrêtent plus') },
    { o: { soldat: 12, cracheuse: 10, guepe: 12 }, t: _t('Dernier rempart') },
    { boss: ['cafard', 'araignee'], o: { nymphe: 4, araigneau: 4 }, t: _t('Deux signatures') }
  ] },
  jardin: { n: _t('La longue nuit'), ar: 'jardin', d: _t('Vingt vagues dans le noir complet, à la lampe torche. À jouer au casque.'), waves: [
    { z: 0, n: 0, o: { ouvriere: 14 }, t: _t('Contact au campement') },
    { z: 0, n: 0, o: { ouvriere: 12, guepe: 6, eclair: 7 }, t: _t('Elles testent la ligne') },
    { z: 0, n: .08, o: { exploseuse: 6, ouvriere: 12, eclair: 6 }, t: _t('Les rouges explosent : tiens-les à distance') },
    { z: 0, n: .15, boss: ['capitaine'], o: { ouvriere: 10, eclair: 6 }, t: _t('La capitaine') },
    { z: 1, n: .3, o: { araigneau: 20, nymphe: 6, cracheuse: 3 }, t: _t('Embuscade') },
    { z: 1, n: .38, o: { fantome: 14, araigneau: 8, veuve: 2 }, t: _t('Surveille tes arrières') },
    { z: 1, n: .45, o: { veuve: 5, nymphe: 14, nourrice: 2, exploseuse: 4 }, t: _t('Les veuves chassent') },
    { z: 1, n: .52, boss: ['araignee'], o: { araigneau: 8, fantome: 4 }, t: _t('Araignée-loup') },
    { z: 2, n: .56, o: { cracheuse: 10, guepe: 10, nourrice: 2 }, t: _t('Tenir les ponts') },
    { z: 2, n: .6, boss: ['cuirasse'], o: { nymphe: 10, blinde: 3 }, t: _t('Le blindé') },
    { z: 2, n: .64, o: { frelonne: 6, guepe: 12, exploseuse: 6 }, t: _t('Menace aérienne') },
    { z: 2, n: .7, boss: ['frelon', 'cafard'], bh: .7, o: { guepe: 4, nymphe: 5 }, t: _t('Sur deux fronts') },
    { z: 3, n: .78, o: { soldat: 8, ouvriere: 18, exploseuse: 6, nourrice: 2 }, t: _t('Le potager est perdu') },
    { z: 3, n: .84, boss: ['ver'], o: { nymphe: 8, blinde: 2 }, t: _t('Secousses') },
    { z: 3, n: .92, o: { fantome: 18, veuve: 6, eclair: 12 }, t: _t('Plus aucune lumière') },
    { z: 3, n: 1, boss: ['veuvenoire', 'bourreau'], bh: .75, o: { fantome: 8 }, t: _t('Deux signatures') },
    { z: 4, n: 1, o: { soldat: 12, cracheuse: 8, ouvriere: 20, blinde: 5 }, t: _t('Aux portes de la fourmilière') },
    { z: 4, n: 1, boss: ['reine', 'capitaine', 'capitaine'], bh: .65, o: { soldat: 5, cracheuse: 5 }, t: _t('La garde de l\'impératrice') },
    { z: 4, n: 1, o: { ouvriere: 14, eclair: 10, exploseuse: 6, soldat: 6, veuve: 4, blinde: 4, fantome: 8, frelonne: 4, nourrice: 2 }, t: _t('Tout ce qui reste') },
    { z: 4, n: 1, boss: ['imperatrice'], o: { soldat: 6, exploseuse: 4, eclair: 8 }, t: _t('L\'impératrice') }
  ] }
};
// mode infini : les vagues sont tirées au sort, les mêmes chez tous les joueurs (m.g), de plus en plus dures ; un chef toutes les cinq vagues
const INFINI = (ar, ou) => ({ n: _t('Mode infini'), ar, inf: 1, d: _t`Des vagues sans fin ${ou}, un chef toutes les cinq vagues. Toutes les trois vagues, une créature dorée se cache parmi les autres : abats-la pour t\'améliorer.`, waves: [] });
Object.assign(MISSIONS, { infini: INFINI('cuisine', _t('sur la table de la cuisine')), infini_jouets: INFINI('jouets', _t('sur le tapis de jeu')) });
export const cleInf = k => k === 'infini' ? 'inf' : 'inf_' + MISSIONS[k].ar;   // record de chaque carte, à part
const RENFORTS = [['ouvriere', 0, 1, _t('Les ouvrières')], ['nymphe', 1, 1.2, _t('Les nymphes arrivent')], ['araigneau', 2, 1.2, _t('Les petites araignées')], ['cracheuse', 3, 2, _t('Les cracheuses d\'acide')], ['eclair', 5, .8, _t('Les fourmis éclair')], ['guepe', 6, 1.6, _t('Les guêpes')], ['soldat', 7, 3, _t('Les fourmis soldats')], ['exploseuse', 8, 2, _t('Les rouges explosent')], ['fantome', 10, 1.6, _t('Surveille tes arrières')], ['nourrice', 11, 5, _t('Les nourrices soignent les autres')], ['blinde', 12, 4, _t('Les cafards blindés')], ['veuve', 13, 3.5, _t('Les veuves')], ['frelonne', 15, 3.5, _t('Les frelons')]], CHEFS = ['reine', 'cafard', 'araignee', 'frelon', 'capitaine', 'cuirasse', 'veuvenoire', 'bourreau'];
const vagues = new Map(); function genere(i, g) {
  const cle = g + '.' + i; if (vagues.has(cle)) return vagues.get(cle); let a = (g + i * 7919) | 0; const h = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const L = RENFORTS.filter(r => r[1] <= i), neuf = L.find(r => r[1] === i), S = neuf ? [neuf] : [], n = Math.min(L.length, 1 + (i > 0) + (i > 5) + (i > 10)); while (S.length < n) { const r = L[Math.floor(h() * L.length)]; if (!S.includes(r)) S.push(r); }
  const c = (i + 1) % 5 ? null : (i + 1) / 5 - 1, B = Math.min(14 + i * 3, 90) * (c === null ? 1 : .35), P = S.map(() => .5 + h()), T = P.reduce((x, y) => x + y), w = { o: {}, t: neuf ? neuf[3] : '' }; S.forEach((r, k) => w.o[r[0]] = clamp(Math.round(B * P[k] / T / r[2]), 1, r[0] === 'nourrice' ? 3 : 60));
  if (c !== null) { w.boss = [CHEFS[c % 8]]; if (c >= 4) { w.boss.push(CHEFS[(c + 3) % 8]); w.bh = .7; } } vagues.set(cle, w); return w;
}
export const LEVELS = ['Normal', _t('Difficile'), 'Impossible'];
const DIF = [{ hp: .75, dmg: .6, n: .8, heal: .6, tok: 2, cd: 1.3 }, { hp: 1, dmg: .9, n: 1, heal: .5, tok: 3, cd: 1 }, { hp: 1.3, dmg: 1.3, n: 1.3, heal: .35, tok: 5, cd: .78 }], REV = 3, REVR = 3, VIER = 30, IMM = 3;
const ST = ['walk', 'bite', 'spit', 'wind', 'charge', 'rear', 'slam', 'fly', 'dive', 'leap', 'stun', 'roar', 'under', 'emerge', 'plonge'], CAP = 60, PAS = 1 / 20, r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000, $ = i => document.getElementById(i);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const vec = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? v3(...a) : null, arr = v => [r2(v.x), r2(v.y), r2(v.z)], flat = v => v3(v.x, 0, v.z);
const LYMPH = { c: [.80, .58, .02, .8], s0: .07, s1: .28, life: .5, v0: 1, v1: 3.4, g: -7, sp: 1.6 }, SHELL = { c: [.10, .035, .015, 1], s0: .05, s1: .035, life: .9, v0: 2, v1: 5.5, g: -14, sp: 1.4 }, HEAL = { c: [.35, 2.6, .7, .9], s0: .13, s1: .03, life: .8, v0: .5, v1: 2, g: 2.4, sp: 2 }, ACID = { c: [.9, 2.2, .15, .7], s0: .16, s1: .04, life: .4, v0: .1, v1: .7, g: -2, sp: 2 }, DUST = { c: [.62, .56, .47, .45], s0: .3, s1: 1.5, life: .9, v0: 1.5, v1: 5, g: .4, sp: .7 }, BOUE = { c: [.12, .07, .035, 1], s0: .12, s1: .05, life: .7, v0: .6, v1: 3.6, g: -12, sp: 1.5 }, SILK = { c: [.9, .9, .92, .6], s0: .1, s1: .2, life: .4, v0: .1, v1: .6, g: -1, sp: 2 };

const _ry = new THREE.Ray(); function cast(W, o, d, far) { _ry.origin.copy(o); _ry.direction.copy(d); const h = W.bvh.raycastFirst(_ry, THREE.DoubleSide, 0, far); if (!h) return null; const n = h.face.normal.clone(), k = n.dot(d) > 0; return { p: h.point, n: k ? n.negate() : n, back: k, d: h.distance }; }
class Bug {
  constructor(id, ty, p, q) {
    const T = TYPES[ty]; Object.assign(this, { id, ty, T, slot: BUG, name: T.n, p: p.clone(), q: q.clone(), v: v3(), alive: true, dead: false, st: 'walk', stT: 0, k: .05, fl: 0, ph: rnd(1), curl: 0, prone: 0, cd: 0, eye: .5, kills: 0, buf: [], er: v3(), saut: 0 });
    this.model = { hit: (o, d, m) => hitBug(this, o, d, m) };
    // corps physique, chez l'hôte
    this.b = p.clone(); this.n = v3(0, 1, 0); this.d = v3(0, 0, -1).applyQuaternion(q); this.air = null; this.act = rnd(.3, 1.2); this.orb = rnd(6.28); this.prog = 0; this.lp = p.clone(); this.stuck = 0; this.det = 0; this.phz = 0; this.vel = v3(); this.steal = {};
  }
  get c() { return v3(0, RIG[this.T.sp].H * this.T.s * this.k, 0).applyQuaternion(this.q).add(this.p); }
  get vis() { const c = this.c; c.y -= .385; return c; }
  eyePos() { return this.c; }
  speed() { return this.v.length(); }
  set(st, dur = 9) { this.st = st; this.stT = 0; this.dur = dur; this.did = false; }
}

const ECO = new Set(['mb', 'mo', 'mu', 'mg']), PAUSE = 20, PRES = 5.5, CALME = 40;   // secondes de répit entre deux vagues
export class Mission {
  constructor(g, key, lvl) {
    Object.assign(this, { g, key, M: MISSIONS[key], lvl, D: DIF[lvl], graine: Math.floor(rnd(1e9)), bugs: new Map(), gone: [], proj: new Map(), pools: [], waves: [], wv: -1, queue: [], state: 'intro', t: 3.2, sec: 0, nid: 1000, pid: 1, graves: new Map(), rev: new Map(), snap: 0, hor: new Horloge(PAS * 1000), left: 0, tot: 0, w: g.world });
    this.zoo = new Zoo(g.scene); if (especes(key).includes('ver')) this.zoo.avecVer(); const u = $('mi'); u.hidden = false; u.replaceChildren(...['top', 'boss', 'team', 'rev'].map(c => el('div', c))); u.lastChild.append(el('span'), el('div')); u.lastChild.lastChild.append(el('i')); u.lastChild.hidden = true; this.revU = u.lastChild; $('score').hidden = $('clock').hidden = true; this.eco = new Boutique(this); this.exp = new Suivi(g, this.M.inf, lvl); this.bleu = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .1), BLEU); this.bleu.visible = false; g.scene.add(this.bleu); // préparé d'avance : aucun accroc à la première réanimation
    const sg = new THREE.SphereGeometry(1, 14, 10), M = (c, e, o = 1) => new THREE.MeshStandardMaterial({ color: c, emissive: e, roughness: .15, transparent: o < 1, opacity: o }); this.pm = { acide: M(0xb8e02a, 0x5a8a00, .85), toile: M(0xf4f4f0, 0x555550), dard: M(0x140c06, 0x000000), boue: M(0x3b2415, 0x080402) }; this.pg = { boue: new THREE.IcosahedronGeometry(1, 1), acide: sg, toile: new THREE.IcosahedronGeometry(1, 1), dard: new THREE.ConeGeometry(.5, 5, 8).rotateX(-Math.PI / 2) }; this.gm = new THREE.MeshStandardMaterial({ color: 0x9cc81a, emissive: 0x3c6400, roughness: .06, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); this.gg = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
    this.wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 1 } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float o;varying float h;void main(){float a=pow(1.-h,1.6);gl_FragColor=vec4(vec3(1.9,.62,.16)*a*o,a*o);}' }); this.wg = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, .5, 0);
    this.cap = el('div', 'cap'); u.append(this.cap); const c0 = this.w.cfg.camps?.[0]; if (c0) { this.z = 0; this.zone = v3(...c0); }
    if (this.w.cfg.camps && g.scene.fog) { this.nuit = new Nuit(g); this.nuit.type = TYPES.veuve; } if (this.M.inf) this.dor = new Dorees(this); this.hud();
  }
  // la vague i, et leur nombre
  vague(i) { return this.M.inf ? i < 0 ? null : genere(i, this.graine) : this.M.waves[i]; }
  get nv() { return this.M.inf ? Infinity : this.M.waves.length; }
  get dur() { return this.M.inf ? Math.max(this.wv, 0) : 0; }
  get host() { return this.g.isHost; }
  players(all) { return [...this.g.fighters.values()].filter(f => all || f.alive); }
  remove() { $('hud').classList.remove('imm'); this.bleu.removeFromParent(); this.nuit?.remove(); this.dor?.remove(); this.eco.remove(); this.zoo.remove(); for (const p of this.proj.values()) p.m.removeFromParent(); for (const p of this.pools) p.m.removeFromParent(); for (const p of this.waves) p.m.removeFromParent(); this.bugs.clear(); for (const q of this.graves.values()) q.m.removeFromParent(); this.graves.clear(); $('mi').hidden = true; $('score').hidden = $('clock').hidden = false; }

  // ---------- hôte : déroulement ----------
  begin() {}
  // nombre de joueurs qui compte pour la difficulté : un bot compte pour un tiers
  nj() { const L = this.players(true), h = L.filter(f => f.id < 100).length; return Math.max(1, h + (L.length - h) * .35); }
  send(m, fast) { this.g.send(m, fast); }
  // cases au sec : sur le lavabo, rien n'apparaît sous l'eau
  get sols() { const W = this.w; return this.solL ||= W.eau ? W.goodL.filter(i => W.pos(i).y > -.4) : W.goodL; }
  // apparition d'un joueur : près des autres, loin des insectes
  place() {
    const W = this.w, P = this.players().map(f => f.p), B = [...this.bugs.values()].map(b => b.b); let best = null, bs = -1e9;
    if (!P.length && this.zone) return [W.autour(this.zone, 0, 6), this.g.my?.yaw || 0];
    for (let i = 0; i < 90; i++) { const p = P.length && i % 3 ? W.autour(pick(P), 2, 9) : W.pos(pick(this.sols)); let s = rnd(2); s -= P.length ? Math.abs(Math.min(...P.map(q => q.distanceTo(p))) - 4) * .8 : Math.hypot(p.x, p.z) * .35; for (const b of B) s += Math.min(b.distanceTo(p) - 13, 0) * 1.6; if (P.some(q => q.distanceTo(p) < 1.5)) s -= 20; if (p.y > 6) s -= 8; if (s > bs) { bs = s; best = p; } } return [best, Math.atan2(best.x, best.z)];
  }
  // entrées : les bords de la map, loin des joueurs
  entry(far = 15) { const W = this.w; this.rim ||= this.sols.filter(i => { const p = W.pos(i); return !W.inside(p.x, p.z, 4) && p.y < 7; }); const P = this.players(true).map(f => f.p), big = Math.max(...W.goodL.filter((_, i) => i % 50 === 0).map(i => Math.abs(W.pos(i).x))) > 40, L = !big && this.rim.length > 8 ? this.rim : this.sols; let best = null, bs = -1e9; for (let i = 0; i < (big ? 220 : 40); i++) { const p = W.pos(pick(L)), d = Math.min(200, ...P.map(q => q.distanceTo(p))), s = Math.min(d, far + 6) - Math.max(d - 32, 0) + rnd(9); if (s > bs) { bs = s; best = p; } } return best; }
  // ce qu'on voit d'un endroit : 0 s'il est caché de tous les joueurs, sinon de plus en plus grand vers le centre d'un écran ; 9 s'il est trop près
  expo(p, T) {
    const h = RIG[T.sp].H * T.s, L = T.fly ? [1.2, 1.4 + h * 1.6] : [.25, h * .8 + .2, h * 1.5 + .2]; let e = 0;
    for (const f of this.players()) { if (f.p.distanceTo(p) < PRES) return 9; const E = f.eyePos(), F = fwd(f.aimYaw(), f.aimPitch()); for (const y of L) { const c = v3(p.x, p.y + y, p.z), d = c.clone().sub(E), k = d.dot(F) / d.length(); if (k > .3 && 1 + k > e && this.w.see(E, c)) e = 1 + k; } }
    return e;
  }
  // où faire apparaître un insecte : hors de la vue de tous et à plus de cinq mètres ; si tout se voit, l'endroit le plus au bord des écrans
  cachette(T, far = 15, q) {
    const W = this.w, P = this.players().map(f => f.p); if (q) for (const c of [q.clone().add(v3(rnd(-.5, .5), 0, rnd(-.5, .5))), q]) if (!this.expo(c, T)) return c;
    this.entry(far); this.gr ??= Math.max(...W.goodL.filter((_, i) => i % 50 === 0).map(i => Math.abs(W.pos(i).x))) > 40; const L = !this.gr && this.rim.length > 8 ? this.rim : this.sols, C = [];
    for (let i = 0; i < (this.gr ? 260 : 110); i++) { const p = W.pos(pick(i % 3 ? L : this.sols)), d = Math.min(200, ...P.map(o => o.distanceTo(p))); if (d > PRES) C.push([Math.min(d, far + 6) - Math.max(d - 32, 0) + rnd(9) + (i % 3 ? 4 : 0), p]); }
    C.sort((a, b) => b[0] - a[0]); let best = null, be = 9; for (const [, p] of C.slice(0, 48)) { if (T.fly && W.ray(p.clone().add(v3(0, .5, 0)), UP, 4)) continue; const e = this.expo(p, T); if (!e) return p; if (e < be) { be = e; best = p; } }
    return best || C[0]?.[1] || this.entry(far);
  }
  // embuscade : ça sort de terre dans le dos du joueur
  surprise(f) { const W = this.w, a = f.yaw + rnd(-1, 1), c = W.cell(f.p.clone().add(v3(Math.sin(a) * 7, 0, Math.cos(a) * 7)), true); return c >= 0 ? W.pos(c) : W.autour(f.p, 6, 10); }
  // les deux premières vagues sont plus légères : on n'a encore que le pistolet
  next() {
    const w = this.vague(++this.wv), k = this.D.n * ([.6, .8][this.wv] || 1) * (w.boss ? 1 + .5 * (this.nj() - 1) : this.nj()); this.queue = []; for (const t in w.o) for (let i = 0; i < Math.max(1, Math.round(w.o[t] * k)); i++) this.queue.push(t); this.queue.sort(() => rnd() - .5); if (w.boss) this.queue.unshift(...w.boss);
    this.ents = Array.from({ length: Math.min(1 + this.wv, 3) }, () => this.entry()); this.state = 'fight'; this.qt = w.boss ? 2.2 : 1; this.adds = this.calme = 0; this.tot = this.queue.length;
    this.send({ t: 'mw', w: this.wv, n: this.tot, g: this.graine }); this.dor?.vague(this.wv);
  }
  // grande map : la vague suivante attend l'équipe dans une autre zone
  marche(z) { this.state = 'marche'; this.t = 110; this.send({ t: 'mz', z }); }
  add(ty, p, d, hk = 1, dor = false) {
    const T = TYPES[ty], dir = d || flat(this.near(p)?.p.clone().sub(p) || v3(0, 0, -1)).normalize(), q = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-dir.x, -dir.z)), id = this.nid++, hp = Math.round(T.hp * hk * this.D.hp * (1 + this.dur * .05) * (T.boss ? this.nj() * (this.vague(this.wv)?.bh || 1) : 1)); if (T.fly) p = p.clone().add(v3(0, 1.4, 0));
    this.send({ t: 'bn', b: [id, ty, arr(p), [q.x, q.y, q.z, q.w].map(r3), hp, hp, dor ? 1 : 0] }); return this.bugs.get(id);
  }
  // cibles possibles : un joueur qui vient d'être réanimé est laissé tranquille ; après le choix d'un bonus, il est attaqué tout de suite, sans être blessé (imc)
  calmes(f) { return f.imu > performance.now() && f.imu !== f.imc || !!this.dor?.abri(f); }
  proies() { return this.players().filter(f => !this.calmes(f)); }
  near(p) { let b = null, d = 1e9; for (const f of this.proies()) { const q = f.p.distanceTo(p); if (q < d) { d = q; b = f; } } return b; }
  hostTick(dt) {
    if (this.g.phase !== 'play') return; this.sec += dt; this.t -= dt;
    if (this.state === 'intro' || this.state === 'pause') { if (this.t <= 0) { const z = this.vague(this.wv + 1)?.z ?? 0; if (z !== (this.z ?? 0)) this.marche(z); else this.next(); } }
    else if (this.state === 'marche') { const L = this.players(), h = L.filter(f => f.id < 100); if (this.t <= 0 || (h.length ? h : L).some(f => Math.hypot(f.p.x - this.zone.x, f.p.z - this.zone.z) < 13)) this.next(); }
    else if (this.state === 'fight') {
      if ((this.qt -= dt) <= 0 && this.queue.length && this.bugs.size < CAP) { const ty = this.queue.shift(), T = TYPES[ty]; const am = T.amb && pick(this.players()), k = Math.floor(rnd(this.ents.length)), p = this.cachette(T, T.boss ? 18 : 15, T.boss ? null : am ? this.surprise(am) : this.ents[k]); if (!T.boss && !am) this.ents[k] = p; this.add(ty, p, null, 1, !!this.dor?.tour()); this.qt = T.boss ? 1.5 : this.vague(this.wv).boss ? .9 : rnd(.18, .5) / Math.sqrt(this.nj()); if (rnd() < .06) this.ents[Math.floor(rnd(this.ents.length))] = this.entry(); }
      const w = this.vague(this.wv), boss = [...this.bugs.values()].some(b => b.T.boss) || this.queue.some(t => TYPES[t].boss);
      if ((w.boss ? !boss && !this.dor?.t : !this.queue.length && !this.bugs.size)) {
        this.queue = []; for (const b of [...this.bugs.values()]) this.slay(b, null, v3(rnd(-1, 1), 1, rnd(-1, 1)));
        if (this.wv + 1 >= this.nv) this.finish(true); else { this.state = 'pause'; this.t = PAUSE; this.eco.bonus(130 + 15 * this.wv); this.send({ t: 'mp', s: PAUSE }); setTimeout(() => this.eco.permis() && this.eco.bots(), 2500); for (const f of this.players(true)) if (!f.alive) f.back = performance.now() + 1200; else if (f.hp < f.max) this.send({ t: 'mh', id: f.id, hp: Math.min(f.max, f.hp + 40), a: Math.min(40, f.max - f.hp) }); }
      }
      this.fin = !this.queue.length && this.bugs.size < 4 ? (this.fin || 0) + dt : 0; // au bout de 12 s, les derniers viennent au contact au lieu de tirer de loin
      if ((this.calme += dt) > CALME && this.bugs.size) { this.calme = 0; this.send({ t: 'mr', i: [...this.bugs.keys()] }); }
      const l = this.queue.length + this.bugs.size; if (l !== this.sentL && (this.lt = (this.lt || 0) - dt) <= 0) { this.lt = .25; this.sentL = l; this.send({ t: 'ml', l }); }
    }
    this.revive(dt); this.dor?.hostTick(dt); this.eco.hostTick(); for (const b of this.bugs.values()) this.think(b, dt); this.shots(dt);
    if ((this.snap -= dt) <= 0) { this.snap = Math.max(this.snap + PAS, 0); if (this.g.net.links.size && this.bugs.size) { const a = [...this.bugs.values()].map(b => ecrit(b, ST.indexOf(b.st))), k = Math.round(this.g.last); for (let i = 0; i < a.length; i += 50) this.g.net.all({ t: 'bs', k, b: a.slice(i, i + 50).join('') }, true); } }
  }
  finish(ok) { if (this.state === 'end') return; this.state = 'end'; this.g.phase = 'end'; this.g.vp = new Set(); this.g.vfin = new Set(this.players().map(f => f.id)); this.g.t1 = performance.now() + R.WAIT * 1000; this.send({ t: 'me', ok, s: Math.round(this.sec), w: this.wv, k: this.players(true).map(f => [f.id, f.kills]) }); }
  // un joueur tombe : ses amis peuvent le réanimer, sinon il attend la fin de la vague
  down(v, by, part, d) {
    v.back = 0; const c = this.w.cell(v.p, true), q = part === 'chute' || c < 0 ? this.place()[0] : this.w.pos(c); if (this.dor?.sauve(v, q)) return; this.send({ t: 'mi', id: v.id, p: arr(q) }); this.send({ t: 'kill', id: v.id, by: by ? by.id : -1, k: part, d: arr(d), sc: [] });
    if (this.state !== 'fight') v.back = performance.now() + 1500; else if (!this.players(true).some(f => f !== v && f.alive)) this.finish(false);
  }
  // dans le cercle d'un ami tombé
  near3(f) { if (!f.alive) return null; for (const [id, q] of this.graves) if (id !== f.id && Math.hypot(q.p.x - f.p.x, q.p.z - f.p.z) < REVR && Math.abs(q.p.y - f.p.y) < 1.6) return id; return null; }
  revive(dt) { for (const f of this.players()) { const id = this.near3(f), r = this.rev.get(f.id) || { t: 0 }; this.rev.set(f.id, r); if (id === null || id !== r.id) { r.id = id; r.t = 0; continue; } if ((r.t += dt) < REV) continue; r.t = 0; const v = this.g.fighters.get(id), q = this.graves.get(id); if (!v || v.alive || this.state !== 'fight') continue; v.back = 0; this.send({ t: 'spawn', id, p: arr(q.p), y: f.yaw, hp: VIER, im: IMM }); } }
  // les bots vont chercher les joueurs tombés quand personne ne les serre de près
  job(f) { if (this.state === 'marche' && this.zone) return f.p.distanceTo(this.zone) > 7 ? { p: this.zone } : null; if (!this.graves.size || this.state !== 'fight') return this.eco.job(f); let b = null, d = 70; for (const [id, q] of this.graves) { if (id === f.id) continue; const l = q.p.distanceTo(f.p), o = this.players().find(x => x !== f && x.id >= 100 && x.p.distanceTo(q.p) < l); if (l < d && !o) { d = l; b = q; } } if (!b) return null; return { p: b.p, use: d < REVR * .8 }; }
  up(f) { const q = this.graves.get(f.id); if (q) { q.m.removeFromParent(); this.graves.delete(f.id); this.g.fx.ring(f.p, 2.2, f.slot, false, .5); } }
  hurt(f, dmg, by, dir, kb = 0, up = 0, slow = 0) {
    if (!f.alive || f.protect > 0 || f.imu > performance.now() || this.dor?.abri(f) || this.g.phase !== 'play') return; const a = Math.max(1, Math.round(dmg * this.D.dmg * Math.min(1 + this.dur * .025, 2.2) * (1 + .08 * (this.nj() - 1)))), hp = f.hp - a; this.send({ t: 'hp', id: f.id, hp: Math.max(hp, 0), by: by?.id ?? -1, k: 'torso', a }); if (hp < 20 && this.dor?.ange(f, hp)) { /* sauvé */ } else if (hp <= 0) { this.g.kill(f, by, 'torso', dir); return; }
    if (kb || up || slow) this.send({ t: 'mf', id: f.id, v: arr(flat(dir).normalize().multiplyScalar(kb).setY(up)), s: slow });
  }
  // tirs annoncés par un joueur : contrôle, dégâts, vol de vie
  claim(f, m) {
    const o = vec(m.o), W = WEAPONS[m.w]; if (!o || !W || !f.kit.g.includes(m.w) || !Array.isArray(m.h) || this.g.phase !== 'play' || !f.alive && performance.now() - (f.died || 0) > 150) return;
    if (f.kind === 'remote') { const now = performance.now(), gap = 60000 / W.rpm / f.cad; f.tok = Math.min((f.tok ?? 1500) + now - (f.tt ?? now), 1500); f.tt = now; if (f.tok < gap * .8 || o.distanceTo(f.eyePos()) > 4) return; f.tok -= gap; }
    let left = W.pel || 1, bon = false; const T = this.g.tab;
    for (const h of m.h.slice(0, 10)) {
      if (!Array.isArray(h) || !h[1]) continue; const b = this.bugs.get(h[0]), d = vec(h[2]); if (!b || !b.alive || !d) continue; d.normalize(); if (f.kind === 'remote' && b.c.sub(o).cross(d).length() > 3 + b.T.s * 4) continue;
      const ds = o.distanceTo(b.p); let a = 0, k = 'torso'; for (const q of ['head', 'torso']) { const n = clamp(Math.floor(+h[1][q]) || 0, 0, left); left -= n; if (!n) continue; const t = damage(m.w, 'torso', ds), hd = Math.min(damage(m.w, 'head', ds), t * (b.T.boss ? 1.6 : 2.6) * R.HEAD); a += n * (q === 'head' ? Math.max(hd, t) : t); if (q === 'head' && (!W.pel || n > 3)) k = 'head'; }
      a *= f.force; if (b.T.arm && k !== 'head') a *= b.T.arm; if (b.st === 'stun') a *= 1.5; a = Math.round(a); if (!a) continue; if (!bon) { bon = true; T?.touche(f, m.w); } T?.mal(f, Math.min(a, b.hp)); const hp = b.hp - a; this.dor?.vole(f, Math.min(a, b.hp)); if (hp <= 0) { this.slay(b, f, d, k, a, !!W.melee, m.w); continue; } this.send({ t: 'bh', id: b.id, hp, by: f.id, k, a, w: m.w }); this.eco.blesse(b, hp);
      if (b.T.boss) { const s = b.steal[f.id] = (b.steal[f.id] || 0) + a; if (s > 200) { b.steal[f.id] = 0; this.heal(f, 9); } }
    }
  }
  // pétard d'un joueur : souffle sur tous les insectes autour
  souffle(f, p, B) { let bon = false; for (const b of [...this.bugs.values()]) { if (!b.alive) continue; const l = Math.max(b.c.distanceTo(p) - b.T.rad - (b.T.boss ? 1.5 : .2), 0); if (l > B.r) continue; const c = b.c.clone(), d = c.clone().sub(p).normalize(); let a = B.d * 1.25 * f.force * (1 - .65 * l / B.r) * (b.T.arm || 1); if (b.st === 'stun') a *= 1.5; a = Math.round(a); if (!bon) { bon = true; this.g.tab?.touche(f, 13); } this.g.tab?.mal(f, Math.min(a, b.hp)); const hp = b.hp - a; this.dor?.vole(f, Math.min(a, b.hp)); if (hp <= 0) this.slay(b, f, d, 'torso', a, false, 13); else { this.send({ t: 'bh', id: b.id, hp, by: f.id, k: 'torso', a, w: 13 }); this.eco.blesse(b, hp); } } }
  heal(f, n) { if (!f.alive || f.hp >= f.max) return; const a = Math.min(Math.round(n * this.D.heal), f.max - f.hp); this.send({ t: 'mh', id: f.id, hp: f.hp + a, a }); }
  slay(b, f, d, k = 'torso', a = 0, cd = false, w = -1) { if (!b.alive) return; this.calme = 0; if (f) f.kills++; this.eco.mort(b, f); this.send({ t: 'bk', id: b.id, by: f ? f.id : -1, d: arr(d), k, a, w, or: f?.or, ...(cd ? { cd: 1 } : {}) }); if (f) this.heal(f, b.T.heal); if (b.T.boss) for (const o of this.players()) this.heal(o, 70); if (b.T.boum) this.boum(b, f); if (b.dor) this.dor?.offre(); }
  // fourmi explosive : elle blesse tout ce qui l'entoure, joueurs comme insectes
  boum(b, f) { const p = b.p.clone(); this.send({ t: 'be', p: arr(p) }); for (const o of this.players()) { const l = o.p.distanceTo(p); if (l < 3.4) this.hurt(o, b.T.dmg * (1 - l / 5), b, o.p.clone().sub(p), 8, 5); } for (const o of [...this.bugs.values()]) { if (o === b || !o.alive || o.b.distanceTo(p) > 3.6 + o.T.rad) continue; this.g.tab?.mal(f, Math.min(130, o.hp)); const hp = o.hp - 130; if (hp <= 0) this.slay(o, f, o.b.clone().sub(p).normalize(), 'torso', 130); else this.send({ t: 'bh', id: o.id, hp, by: f ? f.id : -1, k: 'torso', a: 130 }); } }
  // nouvel arrivant en cours de mission
  hello(id) { const S = m => this.g.net.to(id, m); S({ t: 'mw', w: this.wv, n: this.tot, g: this.graine, late: 1 }); this.eco.hello(S); this.dor?.hello(S); if (this.state === 'pause') S({ t: 'mp', s: Math.max(this.t, 0) }); if (this.state === 'marche') S({ t: 'mz', z: this.z }); for (const [i, q] of this.graves) S({ t: 'mi', id: i, p: arr(q.p) }); for (const b of this.bugs.values()) S({ t: 'bn', b: [b.id, b.ty, arr(b.p), [b.q.x, b.q.y, b.q.z, b.q.w].map(r3), b.hp, b.max, b.dor ? 1 : 0] }); const rg = [...this.bugs.values()].filter(b => b.rg).map(b => b.id); if (rg.length) S({ t: 'mr', i: rg }); }

  // ---------- hôte : intelligence ----------
  think(b, dt) {
    const T = b.T; b.stT += dt; b.act -= dt; if (b.gu?.hop) { this.saute(b, dt); this.pose(b, dt); return; } if (b.stT < 0) return; if (!b.tg?.alive || this.calmes(b.tg) || (b.tgT = (b.tgT || 0) - dt) <= 0) { b.tg = T.boss ? pick(this.proies()) || null : this.near(b.b); b.tgT = T.boss ? 6 : rnd(1, 2); } const t = b.tg;
    if (b.air) { this.ball(b, dt); this.pose(b, dt); return; }
    const to = t ? v3(t.p.x, t.p.y + .8, t.p.z).sub(b.b) : v3(b.d.x, 0, b.d.z), dist = to.length(), dir = to.clone().divideScalar(dist || 1); b.look = t ? v3(t.p.x, t.p.y + 1.1, t.p.z) : null;
    if (T.ai === 'vol' || T.ai === 'frelon') this.fly(b, t, to, dist, dir, dt); else if (T.ai === 'ver') this.ver(b, t, to, dist, dir, dt); else if (T.boss) this.boss(b, t, to, dist, dir, dt); else this.small(b, t, to, dist, dir, dt); this.pose(b, dt);
  }
  // corps affiché : suit le corps physique en douceur
  pose(b, dt) {
    const p0 = b.p.clone(), f = b.d.clone().addScaledVector(b.n, -b.d.dot(b.n)); if (f.lengthSq() < 1e-4) f.set(1, 0, 0).addScaledVector(b.n, -b.n.x); f.normalize(); const x = f.clone().cross(b.n).normalize(), m = new THREE.Matrix4().makeBasis(x, b.n, f.clone().negate()), q = new THREE.Quaternion().setFromRotationMatrix(m); if (b.T.fly && b.st !== 'stun') q.multiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), b.pit || 0));
    b.p.lerp(b.b, damp(b.st === 'charge' || b.air || b.T.fly ? 40 : 17, dt)); b.q.slerp(q, damp(b.T.boss ? 8 : 12, dt)); if (dt) b.v.lerp(b.p.clone().sub(p0).divideScalar(dt), damp(20, dt));
  }
  turn(b, dir, k, dt) { const t = dir.clone().addScaledVector(b.n, -dir.dot(b.n)); if (t.lengthSq() < 1e-4) return; t.normalize(); if (b.d.dot(t) < -.97) t.addScaledVector(b.n.clone().cross(b.d), .3); b.d.lerp(t, damp(k, dt)).normalize(); }
  // sur l'eau du lavabo : les insectes nagent à la surface, au lieu de marcher au fond
  flotte(b) { const E = this.w.eau; return !!E && b.b.y < E.y && E.dans(b.b.x, b.b.z); }
  nage(b, dir, sp, dt, turn) {
    const W = this.w, T = b.T, y = W.eau.y - .03, h = T.boss ? 1.1 : .16, fr = T.boss ? T.hl * .9 : T.hl * .8 + .12; b.b.y = y; b.n.lerp(UP, damp(8, dt)).normalize(); this.turn(b, flat(dir), turn, dt); b.d.y = 0; if (b.d.lengthSq() < 1e-4) b.d.set(1, 0, 0); b.d.normalize();
    const l = sp * dt, a = cast(W, b.b.clone().add(v3(0, h, 0)), b.d, l + fr); if (a && !a.back && a.n.dot(b.d) < -.1) { b.b.copy(a.p); b.n.copy(a.n); const u = UP.clone().addScaledVector(a.n, -a.n.y); if (u.lengthSq() > 1e-3) b.d.copy(u.normalize()); return; }
    b.b.addScaledVector(b.d, l); W.bound(b.b, v3());
  }
  // marche collée aux surfaces : sols, murs, rebords
  crawl(b, dir, sp, dt, turn = 9) {
    if (this.flotte(b)) return this.nage(b, dir, sp, dt, turn);
    const W = this.w, T = b.T, n = b.n, big = T.boss, h = big ? 1.1 : .28 * T.s * (RIG[T.sp].H / .44) ** .8, fr = big ? T.hl * .9 : T.hl * .8 + .12, t = dir.clone(), k = t.dot(n); t.addScaledVector(n, -k); if (b.mo > 0) { b.mo -= dt; t.copy(b.mv).addScaledVector(n, -b.mv.dot(n)); }
    if (n.y < .6 && !(b.mo > 0)) { if (k < -.12) t.y += 1.3; else if (k > .12) t.y -= 1.1; t.addScaledVector(n, -t.dot(n)); } if (t.lengthSq() > 1e-4) { t.normalize(); if (b.d.dot(t) < -.97) t.addScaledVector(n.clone().cross(b.d), .3); b.d.lerp(t, damp(turn, dt)); }
    b.d.addScaledVector(n, -b.d.dot(n)); if (b.d.lengthSq() < 1e-5) b.d.copy(n).cross(v3(.3, .2, .9)); b.d.normalize(); const l = sp * dt, o = b.b.clone().addScaledVector(n, h), a = cast(W, o, b.d, l + fr); if (a?.back) { this.emerge(b); return; }
    if (a && !big && a.n.dot(n) < -.35 && a.n.dot(b.d) < -.3) { b.sn = (b.sn || 0) + .8; b.mo = .7; b.mv = n.y > .5 ? b.d.clone().negate() : UP.clone(); b.d.copy(b.mv).addScaledVector(n, -b.mv.dot(n)).normalize(); return; }
    if (a && a.n.dot(b.d) < -.3) { if (big && b.st === 'charge' && a.n.y < .45) return 'mur'; if (!big || a.n.y > .3 || sp) { const u = n.clone().addScaledVector(a.n, -n.dot(a.n)); b.b.copy(a.p); b.n.copy(a.n); b.sn = (b.sn || 0) + 1; if (u.lengthSq() > 1e-3) b.d.copy(u.normalize()); return; } }
    o.addScaledVector(b.d, l); const g = cast(W, o, n.clone().negate(), h * 2.4 + .25 + (big ? 1.5 : 0)); if (g && (g.back || g.n.y < -.35)) { this.emerge(b); return; }
    if (g) { b.b.copy(g.p); b.n.lerp(g.n, damp(big ? 6 : 14, dt)).normalize(); if (big) this.plane(b, dt); }
    else { const o2 = o.clone().addScaledVector(n, -h - (big ? 1.2 : .22)), e = cast(W, o2, b.d.clone().negate(), fr * 2 + 1); if (e && !e.back && e.n.y > -.3) { const u = n.clone().negate().addScaledVector(e.n, n.dot(e.n)); b.b.copy(e.p); b.n.copy(e.n); b.sn = (b.sn || 0) + 1; if (u.lengthSq() > 1e-3) b.d.copy(u.normalize()); } else { b.air = { v: b.d.clone().multiplyScalar(sp * .8) }; } }
    const p = b.b, B = W.b, z = v3(); if (!W.inside(p.x, p.z, .2)) W.bound(p, z);
  }
  // passé dans un objet ou sous le sol : il ressort en sautant jusqu'à l'endroit libre le plus proche
  emerge(b) { this.guide(b, b.tg?.alive ? b.tg : null, true); }
  // chemin sûr jusqu'à sa proie, celui des joueurs. Un insecte coincé ne change jamais de place : il sort de son trou d'un bond, puis suit ce chemin sans pouvoir se bloquer.
  guide(b, t, vite) {
    if (!vite && (this.gT || 0) > this.sec) return false; this.gT = this.sec + .06; const W = this.w; let s = W.cell(b.b, true); if (s < 0) { let d = 1e9; for (const i of W.goodL) { const q = W.pos(i).distanceToSquared(b.b); if (q < d) { d = q; s = i; } } }
    const S = W.pos(s), e = t ? W.cell(t.p, true) : -1, fin = e >= 0 ? W.pos(e) : S, r = e >= 0 && e !== s ? W.path(S, fin) : [], L = [S, ...r], E = W.eau;
    for (const [i, p] of L.entries()) { if (E && p.y < E.y && E.dans(p.x, p.z)) p.y = E.y - .03; if (i && i < L.length - 1) { p.x += Math.sin(b.id * 7.3) * .16; p.z += Math.cos(b.id * 5.1) * .16; } }
    b.gu = { L, i: 0, t: 0, fin }; b.stuck = b.lost = b.sn = b.det = b.nv = 0; b.best = 1e9; b.air = null; if (!b.T.fly && (vite || b.n.y < .7 || S.distanceTo(b.b) > 1.2 || Math.abs(S.y - b.b.y) > .4)) this.bond(b, S); return true;
  }
  bond(b, z) { const a = b.b.clone(), l = a.distanceTo(z); b.gu.hop = { a, z: z.clone(), t: 0, T: clamp(.22 + l / 13, .28, .9), h: .35 + l * .1, m: z.y - a.y }; b.set('leap'); if (l > 1.5) sfx.at('b_leap', b.p, b.T.boss ? -2 : -12, 5); }
  // en l'air : il monte d'abord s'il va vers le haut, il descend à la fin s'il va vers le bas
  saute(b, dt) { const h = b.gu.hop, k = Math.min((h.t += dt) / h.T, 1), y = h.m > .3 ? 1 - (1 - k) ** 2.2 : h.m < -.3 ? k ** 2 : k; b.b.set(lerp(h.a.x, h.z.x, k), lerp(h.a.y, h.z.y, y) + h.h * 4 * k * (1 - k), lerp(h.a.z, h.z.z, k)); b.n.lerp(UP, damp(9, dt)).normalize(); const d = flat(h.z.clone().sub(h.a)); if (d.lengthSq() > .05) this.turn(b, d, 9, dt); if (k >= 1) { b.b.copy(h.z); b.n.copy(UP); b.gu.hop = null; b.lp.copy(b.b); b.prog = 0; b.set('walk'); } }
  // un pas sur le chemin ; faux quand il n'en a plus besoin
  suit(b, t, dist, sp, dt) {
    const g = b.gu, W = this.w, E = W.eau, T = b.T; g.t += dt; if (g.i >= g.L.length || t && dist < T.reach + 1.6 || Math.hypot(g.L[g.i].x - b.b.x, g.L[g.i].z - b.b.z) > 3.5) { b.gu = null; return false; }
    if ((g.vt = (g.vt || 0) - dt) <= 0) { g.vt = .4; if (t && g.t > 2 && b.n.y > .8 && dist < (T.boss ? 12 : 9) && Math.abs(t.p.y - b.b.y) < 1 && W.see(b.c, t.eyePos())) { b.gu = null; return false; } if (t && g.t > 1.5 && g.fin.distanceTo(t.p) > 7 && this.guide(b, t)) return true; }
    const p = g.L[g.i], d = p.clone().sub(b.b), h = Math.hypot(d.x, d.z), pas = sp * dt; if ((g.at = (g.at || 0) + dt) > 1 || Math.abs(d.y) > .5 && Math.abs(d.y) > h * .8) { g.i++; g.at = 0; this.bond(b, p); return true; } if (h <= pas + .03) { b.b.copy(p); g.i++; g.at = 0; return true; }
    b.b.addScaledVector(d, Math.min(pas / h, 1)); b.n.lerp(UP, damp(8, dt)).normalize(); this.turn(b, flat(d), 11, dt); if (E && b.b.y < E.y && E.dans(b.b.x, b.b.z)) { b.b.y = E.y - .03; return true; }
    const q = cast(W, b.b.clone().add(v3(0, .7, 0)), v3(0, -1, 0), 1.3); if (q && !q.back && q.n.y > .5) { b.b.y = q.p.y; b.n.lerp(q.n, damp(10, dt)).normalize(); if (T.boss) this.plane(b, dt); } return true;
  }
  // grand insecte : le corps suit le plan moyen sous ses pattes
  plane(b, dt) { const x = b.d.clone().cross(b.n), L = b.T.hl, P = [[b.d, L], [b.d, -L], [x, L * .8], [x, -L * .8]].map(([a, k]) => { const o = b.b.clone().addScaledVector(a, k).addScaledVector(b.n, 2.6), h = this.w.ray(o, b.n.clone().negate(), 5.2); return h ? h.p : b.b.clone().addScaledVector(a, k); }), n = P[2].clone().sub(P[3]).cross(P[0].clone().sub(P[1])).normalize(); if (n.dot(b.n) < 0) n.negate(); b.n.lerp(n, damp(7, dt)).normalize(); const m = P.reduce((s, p) => s + p.sub(b.b).dot(b.n), 0) / 4; if (m > 0) b.b.addScaledVector(b.n, Math.min(m, 1.6) * .8); }
  ball(b, dt) {
    const A = b.air; A.v.y -= (A.g ?? 19) * dt; const s = A.v.clone().multiplyScalar(dt), l = s.length(), h = this.w.ray(b.b.clone().add(v3(0, .15, 0)), s.clone().normalize(), l + .2); b.n.lerp(UP, damp(6, dt)).normalize(); if (flat(A.v).length() > .5) this.turn(b, flat(A.v), 10, dt);
    const eau = A.v.y < 0 && this.flotte(b); if (eau || h && A.v.dot(h.n) < 0) { if (eau) { b.b.y = this.w.eau.y - .03; b.n.copy(UP); } else { b.b.copy(h.p); b.n.copy(h.n); } b.air = null; if (b.st === 'leap') this.landed(b); return; } b.b.add(s); const z = v3(); this.w.bound(b.b, z); if (b.b.y < this.w.cfg.kill + 1) this.emerge(b);
  }
  leap(b, to, T, up = 0) { const g = 19, d = to.clone().sub(b.b); b.air = { v: v3(d.x / T, d.y / T + .5 * g * T + up, d.z / T), g }; b.set('leap'); sfx.at('b_leap', b.p, b.T.boss ? 0 : -8, 6); }
  landed(b) { const T = b.T; if (T.boss) { this.ring(b, 5.5, 22, 13); for (const f of this.players()) if (f.p.distanceTo(b.b) < 2.8) this.hurt(f, T.dmg, b, flat(f.p.clone().sub(b.b)), T.kb, 5); b.act = .7; } else for (const f of this.players()) if (f.p.distanceTo(b.b) < 1.5) { this.hurt(f, T.dmg, b, b.d); break; } b.set('walk'); }
  // séparation : les insectes ne se marchent pas dessus
  apart(b, w) { for (const o of this.bugs.values()) { if (o === b || o.T.fly !== b.T.fly) continue; const m = b.T.rad + b.T.hl * .5 + o.T.rad + o.T.hl * .5, x = b.b.x - o.b.x, y = b.b.y - o.b.y, z = b.b.z - o.b.z, d = x * x + y * y + z * z; if (d < m * m && d > 1e-4) { const l = Math.sqrt(d), k = (1 - l / m) * 1.7 / l; w.x += x * k; w.y += y * k; w.z += z * k; } } return w; }
  tokens(t) { let n = 0; for (const o of this.bugs.values()) if (!o.T.boss && o.tg === t && (o.st === 'bite' || o.st === 'wind' || o.st === 'charge')) n++; return n; }
  small(b, t, to, dist, dir, dt) {
    const T = b.T; if (b.st === 'bite') { const hit = b.stT >= T.wind; this.turn(b, dir, hit ? 2 : 8, dt); if (hit && !b.did) { b.did = true; sfx.at('b_bite', b.p, -8, 4); if (t && dist < T.reach * 1.3 + .3) this.hurt(t, T.dmg, b, dir, T.kb || 0, T.kb ? 3 : 0); } if (b.stT > T.wind + .28) { b.set('walk'); b.act = T.cd * this.D.cd * rnd(.8, 1.3); } return; }
    if (b.st === 'spit') { this.turn(b, dir, 8, dt); if (b.stT > T.wind && !b.did) { b.did = true; if (t) this.fire(b, t, T.shot, T.dmg); } if (b.stT > T.wind + .35) { b.set('walk'); b.act = T.cd * this.D.cd * rnd(.8, 1.4); } return; }
    if (b.st === 'wind') { this.turn(b, dir, 8, dt); if (b.stT > T.wind) this.slay(b, null, UP); return; }
    if (T.soin && (b.so = (b.so ?? 2) - dt) <= 0) { b.so = 2.6; const L = [...this.bugs.values()].filter(o => o !== b && o.hp < o.max && o.b.distanceTo(b.b) < 11).map(o => [o.id, Math.min(o.max, Math.round(o.hp + (o.T.boss ? 60 : o.max * .3)))]); if (L.length) this.send({ t: 'bg', b: L, by: b.id }); }
    if (!t) { this.crawl(b, v3(Math.sin(b.orb + this.sec * .3), 0, Math.cos(b.orb + this.sec * .3)), T.v * .4, dt); return; }
    const far = dist > 6, w = to.clone().divideScalar(dist); let sp = T.v;
    if (T.ai === 'tireur' && !(this.fin > 12)) { if (T.shot && b.act <= 0 && dist < 19 && dist > 3 && b.n.y > .3 && this.w.see(b.c, t.eyePos())) { b.set('spit'); return; } if (dist < 8) w.negate(); else if (dist < 13) { w.applyAxisAngle(UP, b.id % 2 ? 1.5 : -1.5); sp *= .6; } }
    else {
      const x = v3(-w.z, 0, w.x); if (far) w.addScaledVector(x, Math.sin(b.orb + this.sec * .7) * .55); const full = this.tokens(t) >= this.D.tok;
      if (T.jump && b.act <= 0 && dist > 3 && dist < 9 && b.n.y > .5 && !full && this.w.see(b.c, t.eyePos())) { this.leap(b, t.p.clone().addScaledVector(flat(t.v), .25), clamp(dist / 13, .28, .6)); b.act = T.cd * 2 * rnd(.8, 1.4); return; }
      if (T.shot && b.act <= 0 && dist > 9 && dist < 19 && b.n.y > .3 && this.w.see(b.c, t.eyePos())) { b.set('spit'); return; } if (T.boum && dist < T.reach) { b.set('wind'); sfx.at('b_hiss', b.p, 2, 6); return; } if (dist < T.reach) { if (b.act <= 0 && !full) { b.set('bite'); return; } if (full && b.act <= 0) w.negate(); else sp = 0; } else if (full && dist < T.reach + 1.6) { w.copy(x).multiplyScalar(b.id % 2 ? 1 : -1); sp *= .7; }
    }
    // joueur perché grâce au super saut : les insectes restés dessous finissent par bondir jusqu'à lui
    if (this.dor) { const h = t.p.y - b.b.y; if (h > 3 && t.grounded && b.n.y > .5 && Math.hypot(to.x, to.z) < 9) { if ((b.gr = (b.gr ?? rnd(1.5)) + dt) > 3) { b.gr = rnd(-1, 1); this.leap(b, v3(t.p.x + rnd(-.5, .5), t.p.y + .1, t.p.z + rnd(-.5, .5)), Math.sqrt((h + 2.5) / 9.5) + .52); return; } } else b.gr = Math.max((b.gr || 0) - dt, 0); }
    if (b.gu && this.suit(b, t, dist, T.v, dt)) return; if (b.det > 0) { b.det -= dt; w.copy(b.dv); } this.apart(b, w); if (sp || w.lengthSq() > 1.4) this.crawl(b, w, sp || T.v * .4, dt); else this.turn(b, dir, 8, dt); this.unstick(b, dist, dt);
  }
  // il n'avance plus, tourne en rond ou passe sans arrêt d'un mur à l'autre : il prend le chemin sûr
  unstick(b, dist, dt) {
    const T = b.T, t = b.tg; if (!t?.alive) return; b.sn = Math.max((b.sn || 0) - dt * 3, 0); if (b.sn > 3.5 && this.guide(b, t)) return;
    if (dist < T.reach + 3 || dist < (b.best ?? 1e9) - 1) { b.lost = 0; b.best = dist; } else { b.lost = (b.lost || 0) + dt; b.best = Math.min(b.best + dt * .3, dist); }
    if (b.lost > (T.boss ? 6 : 3.5)) { if (T.ai === 'tireur' && dist < 19 && this.w.see(b.c, t.eyePos())) b.lost = 0; else if (this.guide(b, t)) return; }
    if ((b.prog += dt) < 1.2) return; const m = b.b.distanceTo(b.lp); b.prog = 0; b.lp.copy(b.b); if (m > 1 || dist < T.reach + 2.2) { b.stuck = Math.max(b.stuck - .5, 0); return; } if (++b.stuck >= 2 && this.guide(b, t)) return; b.det = rnd(.4, .8); b.dv = v3(rnd(-1, 1), rnd(0, .4), rnd(-1, 1)).normalize();
  }
  ring(b, r, dmg, v = 14, p) { p = p || b.b; this.send({ t: 'br', p: arr(p), r, v, d: dmg, by: b.id }); }
  summon(b, n) { const k = Math.max(1, Math.round(n * (1 + .4 * (this.nj() - 1)) * this.D.n * (b.T.sum || 1))); for (let i = 0; i < k && this.bugs.size < CAP; i++) { const ty = [].concat(b.T.add), at = ty[i % ty.length], T = TYPES[at]; const o = this.add(at, this.cachette(T, 12)); if (o) o.act = rnd(.3, .9); } }
  hitLine(b, T, r) { for (const f of this.players()) { if (b.hitS?.has(f.id)) continue; const a = f.p.clone().add(v3(0, .8, 0)).sub(b.b), k = clamp(a.dot(b.d), -T.hl, T.hl * 1.3), q = a.addScaledVector(b.d, -k); if (q.length() < r) { b.hitS.add(f.id); const s = b.d.clone().cross(UP).multiplyScalar(Math.sign(q.dot(b.d.clone().cross(UP))) || 1); this.hurt(f, T.dmg, b, b.d.clone().add(s.multiplyScalar(.7)), T.kb, 6); } } }
  boss(b, t, to, dist, dir, dt) {
    const T = b.T, f = b.hp / b.max, ph = f < .33 ? 2 : f < .67 ? 1 : 0, cd = this.D.cd * (1 - ph * .15); if (ph > b.phz && (b.st === 'walk' || b.st === 'stun')) { b.phz = ph; b.set('roar', 1.7); return; }
    const adds = this.bugs.size - 1;
    switch (b.st) {
      case 'roar': this.turn(b, dir, 5, dt); if (b.stT > .7 && !b.did) { b.did = true; this.summon(b, [3, 5, 6][b.phz]); const G = T.garde?.[b.phz - 1]; if (G && (b.gz || 0) < b.phz) { b.gz = b.phz; this.add(G, this.cachette(TYPES[G], 14), null, .5); } } if (b.stT > b.dur) { b.set('walk'); b.act = .5; } return;
      case 'bite': this.turn(b, dir, b.stT < T.wind ? 6 : 0, dt); if (b.stT > T.wind && !b.did) { b.did = true; sfx.at('b_bite', b.p, 0, 7); for (const o of this.players()) { const a = o.p.clone().sub(b.b); if (a.length() < T.reach * 1.12 && flat(a).normalize().dot(b.d) > .1) this.hurt(o, T.dmg * .8, b, a, T.kb * .7, 4); } } if (b.stT > T.wind + .4) { b.set('walk'); b.act = T.cd * cd * rnd(.6, 1); } return;
      case 'rear': this.turn(b, dir, 4, dt); if (b.stT > .72) { b.set('slam', .45); this.ring(b, 11 + ph * 2, 27, 13 + ph * 2, b.b.clone().addScaledVector(b.d, 1.5)); for (const o of this.players()) if (o.p.distanceTo(b.b) < 3.6) this.hurt(o, T.dmg * .7, b, o.p.clone().sub(b.b), 9, 5); } return;
      case 'slam': if (b.stT > b.dur) { if (T.ai === 'cafard' && ph === 2 && !b.dbl) { b.dbl = 1; b.set('rear'); b.stT = .15; } else { b.dbl = 0; b.set('walk'); b.act = T.cd * cd; } } return;
      case 'wind': this.turn(b, dir, 9, dt); if (b.stT > b.dur) { if (T.ai === 'araignee') { this.leap(b, t ? t.p.clone().addScaledVector(flat(t.v), .3) : b.b, clamp(dist / 17, .42, .85)); return; } b.set('charge', T.ai === 'reine' ? 1.1 : 1.45); b.hitS = new Set(); sfx.at('b_hiss', b.p, 2, 9); } return;
      case 'charge': { const r = this.crawl(b, to, (T.ai === 'reine' ? 11 : 17) + ph * 1.5, dt, 1.1); this.hitLine(b, T, T.rad + .75); if (r === 'mur') { b.set('stun', 2.1); this.send({ t: 'br', p: arr(b.b.clone().addScaledVector(b.d, T.hl)), r: 3, v: 12, d: 0, by: b.id }); } else if (b.stT > b.dur || b.air) { if (ph > 0 && !b.dbl && rnd() < .4 + ph * .2) { b.dbl = 1; b.set('wind', .42); } else { b.dbl = 0; b.set('walk'); b.act = T.cd * cd; } } return; }
      case 'stun': if (b.stT > b.dur) { b.set('walk'); b.act = .4; } return;
      case 'spit': this.turn(b, dir, 6, dt); if (b.stT > .65 + b.nb * .16 && b.nb < b.nt) { b.nb++; const o = pick(this.proies()); if (o) this.fire(b, o, T.shot, T.shot === 'toile' ? 9 : 15, b.nb > 1 ? 1.7 : .3); } if (b.stT > .75 + b.nt * .16) { b.set('walk'); b.act = T.cd * cd * .7; } return;
      case 'fly': { // le cafard s'envole, tourne au-dessus de sa cible, puis s'écrase dessus
        const c = t ? t.p : b.b, a = b.orb += dt * 1.5, w = b.stT < b.dur - .7 ? v3(c.x + Math.cos(a) * 7, c.y + 8.5, c.z + Math.sin(a) * 7) : v3(c.x, c.y + 9, c.z), m = w.sub(b.b), l = m.length(); b.b.addScaledVector(m, Math.min(11 * dt, l) / (l || 1)); b.n.lerp(UP, damp(5, dt)).normalize(); this.turn(b, flat(dir), 6, dt); if (b.stT > b.dur) { b.set('dive'); b.land = c.clone(); } return; }
      case 'dive': { const m = b.land.clone().sub(b.b), l = m.length(), s = 23 * dt; if (l < s + .4 || b.stT > 1.5) { const h = this.w.ray(b.b.clone().add(v3(0, 2, 0)), v3(0, -1, 0), 14); b.b.copy(h ? h.p : b.land); if (this.flotte(b)) b.b.y = this.w.eau.y - .03; b.set('slam', .8); this.ring(b, 13, 30, 15); for (const o of this.players()) if (o.p.distanceTo(b.b) < 3.8) this.hurt(o, T.dmg, b, o.p.clone().sub(b.b), 11, 7); } else b.b.addScaledVector(m, s / l); return; }
    }
    if (!t) { this.crawl(b, b.d, T.v * .3, dt); return; } const clear = b.act <= 0 && b.n.y > .55, see = clear && this.w.see(b.c, t.eyePos()), x = rnd();
    if (clear && dist < T.reach) { if (T.ai === 'cafard' ? x < .65 : T.ai === 'reine' && x < .35) b.set('rear'); else b.set('bite'); return; }
    if (clear) {
      if (T.ai === 'cafard') { if (ph > 0 && x < .3) { b.orb = rnd(6.28); b.set('fly', 2.9 - ph * .4); sfx.at('b_roar', b.p, -3, 10); return; } if (dist > 5 && dist < 24 && see) { b.set('wind', .8 - ph * .12); return; } if (adds < 3 && x > .8) { b.set('roar', 1.3); return; } }
      else if (T.ai === 'reine') { if (dist < 26 && x < .62) { b.nb = 0; b.nt = 4 + ph * 2; b.set('spit'); return; } if (adds < 6 && x < .8) { b.set('roar', 1.4); return; } if (dist > 5 && dist < 15 && see) { b.set('wind', .7); return; } }
      else if (T.ai === 'araignee') { if (dist > 5.5 && dist < 18 && x < .55 && see) { b.set('wind', .5 - ph * .06); return; } if (dist < 26 && x < .85 && see) { b.nb = 0; b.nt = 3 + ph; b.set('spit'); return; } if (adds < 4 && x > .85) { b.set('roar', 1.3); return; } }
      b.act = .35;
    }
    if (b.gu && this.suit(b, t, dist, T.v * (1 + ph * .14), dt)) return; const w = dir.clone(); if (b.det > 0) { b.det -= dt; w.copy(b.dv); } else if (dist < T.reach * .7) { this.turn(b, dir, 6, dt); return; } this.crawl(b, w, T.v * (1 + ph * .14), dt, 5); this.unstick(b, dist, dt);
  }
  // ver de terre : il suit sa proie sous terre, jaillit, s'abat de tout son long, puis replonge
  ver(b, t, to, dist, dir, dt) {
    const T = b.T, f = b.hp / b.max, ph = f < .33 ? 2 : f < .67 ? 1 : 0, cd = this.D.cd * (1 - ph * .15), d = Math.hypot(to.x, to.z); b.n.set(0, 1, 0);
    switch (b.st) {
      case 'under': { if (t && (b.goT = (b.goT || 0) - dt) <= 0) { b.goT = .6; const a = rnd(6.28), r = rnd(1.5), c = this.w.cell(t.p.clone().addScaledVector(flat(t.v), .5).add(v3(Math.cos(a) * r, 0, Math.sin(a) * r)), true); if (c >= 0) b.go = this.w.pos(c); } const g = b.go || b.b, m = flat(g.clone().sub(b.b)), l = m.length(), s = (T.v + ph * 2) * dt; if (l > .1) { this.turn(b, m, 6, dt); b.b.addScaledVector(m, Math.min(s, l) / l); } const h = this.w.ray(v3(b.b.x, Math.max(g.y, b.b.y) + 1.5, b.b.z), v3(0, -1, 0), 12, this.w.W); if (h) b.b.y = lerp(b.b.y, h.p.y, damp(10, dt)); if ((l < 1.2 && b.stT > 1.1) || b.stT > 7) { b.b.y = h ? h.p.y : g.y; b.set('wind'); sfx.at('b_hiss', b.p, 3, 12); } return; }
      case 'wind': if (b.stT > T.wind2 - ph * .12) { b.set('emerge'); this.ring(b, 9 + ph * 1.5, 22, 13); for (const o of this.players()) if (Math.hypot(o.p.x - b.b.x, o.p.z - b.b.z) < 2.7 && Math.abs(o.p.y - b.b.y) < 3) this.hurt(o, T.dmg, b, o.p.clone().sub(b.b), 8, 10); } return;
      case 'emerge': this.turn(b, dir, 8, dt); if (b.stT > .6) { if (ph > b.phz) { b.phz = ph; b.set('roar', 1.7); } else { b.set('walk'); b.act = .45; b.nc = 0; } } return;
      case 'roar': if (b.stT > .6 && !b.did) { b.did = true; this.summon(b, 5 + b.phz * 2); } if (b.stT > b.dur) { b.set('walk'); b.act = .3; b.nc = 0; } return;
      case 'bite': this.turn(b, dir, b.stT < T.wind * .75 ? 7 : 0, dt); if (b.stT > T.wind + .12 && !b.did) { b.did = true; const s = v3(-b.d.z, 0, b.d.x); for (const o of this.players()) { const a = o.p.clone().sub(b.b), k = a.dot(b.d), q = a.dot(s); if (k > 0 && k < LONG + .5 && Math.abs(q) < 2.1 && Math.abs(a.y) < 2.4) this.hurt(o, T.dmg, b, s.clone().multiplyScalar(Math.sign(q) || 1), T.kb, 6); } this.ring(b, 6 + ph, 16, 13, b.b.clone().addScaledVector(b.d, LONG * .75)); } if (b.stT > T.wind + .3) b.set('stun', 1.9 - ph * .3); return;
      case 'stun': if (b.stT > b.dur) b.set(ph === 2 && rnd() < .5 && dist < LONG ? 'walk' : 'plonge'); return;
      case 'spit': this.turn(b, dir, 6, dt); if (b.stT > .5 + b.nb * .3 && b.nb < b.nt) { b.nb++; const o = pick(this.proies()); if (o) for (let i = -1; i <= 1; i++) this.fire(b, o, 'boue', 14, .6, i * .13); } if (b.stT > .7 + b.nt * .3) { b.set('walk'); b.act = T.cd * cd * .6; } return;
      case 'plonge': if (b.stT > .65) { b.set('under'); b.goT = 0; } return;
    }
    this.turn(b, dir, 5, dt); if (!t || b.act > 0) return; if (b.nc >= 2 || d > 30) { b.set('plonge'); return; } b.nc = (b.nc || 0) + 1; if (d < LONG * .95 && rnd() < .72) b.set('bite'); else { b.nb = 0; b.nt = 2 + ph; b.set('spit'); }
  }
  fly(b, t, to, dist, dir, dt) {
    const T = b.T, W = this.w, B = T.boss, f = b.hp / b.max, ph = B ? f < .33 ? 2 : f < .67 ? 1 : 0 : 0, acc = (w, sp, k) => { const l = w.length(); if (l > sp) w.multiplyScalar(sp / l); b.vel.lerp(w, damp(k, dt)); }; b.n.set(0, 1, 0);
    if (b.st === 'stun') { b.vel.set(0, b.vel.y - 19 * dt, 0); const h = W.ray(b.b.clone().add(v3(0, .5, 0)), v3(0, -1, 0), 1 - b.vel.y * dt); if (h) { b.b.copy(h.p); b.vel.y = 0; } else b.b.addScaledVector(b.vel, dt); if (this.flotte(b)) { b.b.y = W.eau.y; b.vel.y = 0; } if (b.stT > b.dur) { b.set('walk'); b.act = 1; b.vel.y = 6; } if (b.b.y < W.cfg.kill) { b.b.y = W.cfg.kill; b.set('walk'); b.act = 1; b.vel.y = 16; } return; }
    if (B && ph > b.phz && b.st === 'walk') { b.phz = ph; b.set('roar', 1.5); } const face = t ? flat(to).normalize() : b.d;
    if (b.st === 'charge') { b.vel.copy(b.cd3).multiplyScalar((B ? 20 : 15.5) + ph); for (const o of this.players()) if (!b.hitS.has(o.id) && v3(o.p.x, o.p.y + .9, o.p.z).distanceTo(v3(b.b.x, b.b.y + RIG.guepe.H * T.s, b.b.z)) < T.reach) { b.hitS.add(o.id); this.hurt(o, T.dmg, b, b.cd3, T.kb || 2, B ? 6 : 1); if (!B) { b.set('walk'); b.act = T.cd * this.D.cd * rnd(.8, 1.4); b.vel.set(b.cd3.x * 4, 7, b.cd3.z * 4); } } const h = W.ray(b.b.clone().add(v3(0, .4, 0)), b.cd3, B ? 1.6 : .8); if (h && b.st === 'charge') { if (B) { b.set('stun', 2.3); this.ring(b, 6, 18, 13, h.p); } else { b.set('walk'); b.act = T.cd * this.D.cd * rnd(.8, 1.4); } b.vel.copy(h.n).multiplyScalar(5).setY(6); } else if (b.stT > (B ? 1.1 : .85) && b.st === 'charge') { b.set('walk'); b.act = T.cd * this.D.cd * rnd(.7, 1.3); } }
    else if (b.st === 'wind') { acc(face.clone().multiplyScalar(-2.2).setY(.6), 3, 6); if (b.stT > T.wind) { if (!t) { b.set('walk'); return; } b.cd3 = v3(t.p.x + t.v.x * .22, t.p.y + (B ? .5 : .9), t.p.z + t.v.z * .22).sub(v3(b.b.x, b.b.y + RIG.guepe.H * T.s, b.b.z)).normalize(); b.hitS = new Set(); b.set('charge'); sfx.at('b_dive', b.p, B ? 3 : -5, 7); } }
    else if (b.st === 'spit') { acc(v3(), 1, 4); if (b.stT > .5 && b.nb < b.nt && b.stT > .5 + b.nb * .34) { b.nb++; if (t) for (let i = -2; i <= 2; i++) if (B || Math.abs(i) < 2) this.fire(b, t, 'dard', B ? 12 : 8, 0, i * .11); } if (b.stT > .6 + b.nt * .34) { b.set('walk'); b.act = T.cd * this.D.cd; } }
    else if (b.st === 'roar') { acc(v3(0, .5, 0), 1, 4); if (b.stT > .6 && !b.did) { b.did = true; this.summon(b, 3 + b.phz); } if (b.stT > b.dur) { b.set('walk'); b.act = .6; } }
    else if (b.gu && this.vole(b, t, dist, acc, dt)) {}
    else {
      if (t && (b.vt = (b.vt || 0) - dt) <= 0) { b.vt = .5; b.nv = dist > 22 || !W.see(b.c, t.eyePos()) ? (b.nv || 0) + .5 : 0; if (b.nv > 4 && this.guide(b, t)) b.nv = 0; }
      const c = t ? t.p : v3(), a = b.orb += dt * (b.id % 2 ? .55 : -.55) * (B ? .8 : 1), r = B ? 10 : 6.5, y = (B ? 5 : 3.6) + Math.sin(this.sec * 1.3 + b.id) * 1.1, w = v3(c.x + Math.cos(a) * r, c.y + y, c.z + Math.sin(a) * r).sub(b.b).multiplyScalar(1.9); this.apart(b, w); acc(w, T.v, 3.2);
      if (b.act <= 0 && t) { const see = W.see(b.c, t.eyePos()), x = rnd(); if (!see) b.act = .4; else if (B) { if (x < .5) b.set('wind'); else if (x < .85) { b.nb = 0; b.nt = 2 + ph; b.set('spit'); } else if (this.bugs.size < 4) b.set('roar', 1.3); else b.set('wind'); } else if (T.shot && dist < 20 && x < .5) { b.nb = 0; b.nt = 1; b.set('spit'); } else if (dist < 14 && this.tokens(t) < this.D.tok - 1) b.set('wind'); else b.act = .5; }
    }
    if (b.passe) b.passe = false; else if (b.st !== 'charge') { const s = b.vel.length(); if (s > .5) { const h = W.ray(b.b.clone().add(v3(0, .4, 0)), b.vel.clone().divideScalar(s), 1.6 * T.s + .6); if (h) b.vel.addScaledVector(h.n, 14 * dt * (1 + s * .3)).y += 16 * dt; } const g = W.ray(b.b.clone().add(v3(0, .5, 0)), v3(0, -1, 0), 1.6 + T.s); if (g) b.vel.y += (1.6 + T.s - g.d) * 26 * dt; }
    b.b.addScaledVector(b.vel, dt); { const E = W.eau; if (E && b.b.y < E.y + .7 && E.dans(b.b.x, b.b.z)) { b.b.y = E.y + .7; b.vel.y = Math.max(b.vel.y, 1); } } const z = b.vel.clone(); W.bound(b.b, z); this.turn(b, b.st === 'charge' ? flat(b.cd3) : face, 7, dt); b.pit = lerp(b.pit || 0, b.st === 'charge' ? Math.asin(clamp(b.cd3.y, -.9, .9)) * .7 : clamp(-b.vel.dot(b.d) * .035, -.4, .4), damp(8, dt));
  }
  // un volant qui ne voit plus sa proie suit le chemin des joueurs, un peu au-dessus du sol
  vole(b, t, dist, acc, dt) {
    const g = b.gu, W = this.w; g.t += dt; if ((g.vt = (g.vt || 0) - dt) <= 0) { g.vt = .4; if (!t || dist < 14 && W.see(b.c, t.eyePos()) || g.fin.distanceTo(t.p) > 9 && this.guide(b, t)) { if (b.gu === g) b.gu = null; return false; } }
    while (g.i < g.L.length - 1 && Math.hypot(g.L[g.i].x - b.b.x, g.L[g.i].z - b.b.z) < 1.3) { g.i++; g.at = 0; } if (g.i >= g.L.length - 1 && g.L.at(-1).distanceTo(b.b) < 3) { b.gu = null; return false; }
    const p = g.L[g.i], h = W.ray(p.clone().add(v3(0, .3, 0)), UP, 2.6), w = v3(p.x, p.y + (h ? h.d * .4 : 1.5), p.z).sub(b.b), l = w.length() || 1; g.at = (g.at || 0) + dt; acc(w.multiplyScalar(b.T.v / l), b.T.v, 6); if (g.at > 1.5) { b.vel.copy(w); b.passe = true; } return true;
  }
  fire(b, t, kind, dmg, sp = .25, fan = 0) {
    const o = b.T.sp === 'ver' && b.head ? b.head.clone() : b.c.addScaledVector(b.d, b.T.boss ? b.T.hl : .4), a = v3(t.p.x + rnd(-sp, sp) * 1.4, t.p.y + (kind === 'acide' ? .5 : .95), t.p.z + rnd(-sp, sp) * 1.4), S = { acide: 15, toile: 21, dard: 19, boue: 17 }[kind], G = { acide: 13, toile: 4, dard: 0, boue: 15 }[kind], d = a.distanceTo(o), T = Math.max(d / S, .15); a.addScaledVector(flat(t.v), T * .55); const v = a.sub(o).divideScalar(T); v.y += .5 * G * T; if (fan) v.applyAxisAngle(UP, fan);
    this.send({ t: 'bp', id: this.pid++, k: kind, o: arr(o), v: arr(v), g: G, d: dmg, by: b.id });
  }
  shots() {
    for (const p of [...this.proj.values()]) for (const f of this.players()) { const y = clamp(p.p.y, f.p.y + .2, f.p.y + f.eye + .1), d = Math.hypot(p.p.x - f.p.x, p.p.y - y, p.p.z - f.p.z); if (d < (p.k === 'dard' ? .55 : .72)) { const by = this.bugs.get(p.by); this.hurt(f, p.d, by, p.v, 0, 0, p.k === 'toile' ? 2.4 : 0); this.send({ t: 'bx', id: p.id, p: arr(p.p) }); break; } }
    for (const w of this.waves) if (w.d) for (const f of this.players()) { if (w.hit.has(f.id)) continue; const d = Math.hypot(f.p.x - w.p.x, f.p.z - w.p.z); if (Math.abs(d - w.c) < .75 && Math.abs(f.p.y - w.p.y) < 2.2) { if (!f.grounded) continue; w.hit.add(f.id); this.hurt(f, w.d, this.bugs.get(w.by), flat(f.p.clone().sub(w.p)), 6, 5); } }
    const now = performance.now(); for (const q of this.pools) for (const f of this.players()) if (Math.hypot(f.p.x - q.p.x, f.p.z - q.p.z) < q.r && Math.abs(f.p.y - q.p.y) < .8 && f.grounded && now > (f.acT || 0)) { f.acT = now + 450; this.hurt(f, 5, this.bugs.get(q.by), v3(0, 1, 0)); }
  }

  // ---------- chez tout le monde ----------
  apply(m) {
    const g = this.g, fx = g.fx, my = g.my, H = g.ui; this.exp.lit(m); if (ECO.has(m.t)) { this.eco.apply(m); return; } if (m.t === 'mq' || m.t === 'ma') { this.dor?.apply(m); return; }
    if (m.t === 'bn') { this.g.fx.sang.vif = true; const [id, ty, p, q, hp, max, dor] = m.b || [], P = vec(p); if (!TYPES[ty] || !P || this.bugs.has(id)) return; const b = new Bug(id, ty, P, new THREE.Quaternion(...q)); b.hp = hp; b.max = max; b.dor = dor === 1; if (ty === 'ver') b.st = 'under'; this.bugs.set(id, b); if (b.T.boss) { H.msg(b.T.boss, b.T.tip || _t('Tir à la tête et quand il est sonné : plus de dégâts'), true); setTimeout(() => g.phase === 'play' && H.msg(), b.T.tip ? 4600 : 3200); sfx.play('b_boss', -5); sfx.at('b_roar', P, 4, 14); g.shake(1); this.hud(); } else if (b.dor) this.dor?.arrive(b); else if (!b.T.fly) fx.a.emit(6, P, UP, DUST); }
    else if (m.t === 'bs') { if (this.host || !Number.isFinite(m.k)) return; this.hor.recu(m.k, performance.now()); for (const s of relit(m.b)) { const b = this.bugs.get(s.id); if (b) ajoute(b, { p: s.p, q: s.q, saut: s.saut, st: ST[s.st] || 'walk' }, m.k, this.hor.t); } }
    else if (m.t === 'mr') { for (const i of m.i || []) { const b = this.bugs.get(i); if (b) b.rg = 1; } }
    else if (m.t === 'bh') { const b = this.bugs.get(m.id); if (!b) return; b.hp = m.hp; b.fl = 1; if (m.by >= 0) b.rg = 0; this.touch(b, m, false); }
    else if (m.t === 'bg') { for (const [i, hp] of m.b || []) { const b = this.bugs.get(i); if (!b || !Number.isFinite(hp)) continue; b.hp = hp; fx.b.emit(10, b.c, v3(0, .5, 0), HEAL); } const s = this.bugs.get(m.by); if (s) sfx.at('b_chit', s.p, -2, 7, .1); }
    else if (m.t === 'be') { const p = vec(m.p); if (!p) return; const q = p.clone().add(v3(0, .5, 0)); fx.a.emit(50, q, v3(0, .8, 0), { ...LYMPH, s0: .16, s1: .5, v0: 3, v1: 10 }); fx.b.emit(60, q, v3(0, .6, 0), { c: [6, 2.2, .3, 1], s0: .32, s1: .05, life: .5, v0: 3, v1: 11, g: -4, sp: 2 }); fx.a.emit(20, p, v3(0, .4, 0), DUST); g.flash.color.set(0xff7a30); g.flash.position.copy(q); g.flash.intensity = 60; fx.ring(q, 3.4, BUG, true, .35); sfx.at('b_slam', p, 4, 10, .1); if (my?.alive) g.shake(clamp(1.4 - my.p.distanceTo(p) / 10, 0, 1.1)); }
    else if (m.t === 'bk') { const b = this.bugs.get(m.id); if (!b) return; const by = g.fighters.get(m.by); if (by && !this.host) { by.kills++; if (Number.isFinite(m.or)) by.or = m.or; } b.hp = 0; this.touch(b, m, true); this.bugs.delete(b.id); this.corpse(b, vec(m.d) || UP); if (b.T.boss) { this.hud(); g.shake(1.3); } if (b.dor) this.dor?.tombe(b); }
    else if (m.t === 'mh') { const f = g.fighters.get(m.id); if (!f) return; f.hp = m.hp; const p = f.vis.clone().add(v3(0, .9, 0)); if (f === my) { H.healed(m.a); if (!m.v) sfx.play('b_heal', -13, .05); } else if (!m.v) fx.b.emit(14, p, v3(0, .6, 0), HEAL); }
    else if (m.t === 'mf') { const f = g.fighters.get(m.id), v = vec(m.v); if (!f || !v || f.kind === 'remote') return; f.v.x += v.x; f.v.z += v.z; if (v.y > 0) { f.v.y = Math.max(f.v.y, v.y); f.grounded = false; f.slide = 0; } if (m.s > 0) f.slowT = Math.min(m.s, 4); }
    else if (m.t === 'bp') { const o = vec(m.o), v = vec(m.v); if (!o || !v || !this.pm[m.k]) return; const q = new THREE.Mesh(this.pg[m.k], this.pm[m.k]), s = { acide: .2, toile: .24, dard: .13, boue: .34 }[m.k]; q.scale.setScalar(s); q.position.copy(o); g.scene.add(q); this.proj.set(m.id, { id: m.id, k: m.k, p: o, v, g: +m.g || 0, d: m.d, by: m.by, m: q, t: 0 }); sfx.at({ acide: 'b_spit', boue: 'b_spit', toile: 'b_web', dard: 'b_dart' }[m.k], o, -4, 7, .1); }
    else if (m.t === 'bx') { const p = this.proj.get(m.id); if (p) this.splat(p, null); }
    else if (m.t === 'br') { const p = vec(m.p); if (!p) return; const q = new THREE.Mesh(this.wg, this.wm.clone()); q.position.copy(p); g.scene.add(q); this.waves.push({ p, R: +m.r || 5, sp: +m.v || 12, c: .6, d: m.d, by: m.by, m: q, hit: new Set() }); fx.a.emit(26, p.clone().add(v3(0, .2, 0)), v3(0, .35, 0), DUST); sfx.at('b_slam', p, m.d ? 2 : -3, 9); if (my?.alive) g.shake(clamp(1.6 - my.p.distanceTo(p) / 14, 0, 1.2)); }
    else if (m.t === 'mw') { this.eco.ferme(); if (!m.late) this.dor?.manche(); this.wv = m.w; if (Number.isInteger(m.g)) this.graine = m.g; const w = this.vague(m.w); this.nuit?.vague(m.w, this.nv, !!w?.boss); this.tot = this.left = m.n; this.state = 'fight'; const zp = this.w.cfg.camps?.[w?.z]; if (zp) { this.z = w.z; this.zone = v3(...zp); } if (w && !m.late && !w.boss) { H.msg(this.titre(m.w), w.t || '', true); setTimeout(() => g.phase === 'play' && H.msg(), 2200); sfx.play('b_wave', -9); } this.hud(); }
    else if (m.t === 'mz') { const p = this.w.cfg.camps?.[m.z]; if (!p) return; this.z = m.z; this.zone = v3(...p); this.state = 'marche'; H.msg(ZONES[m.z], _t('Avancez jusqu\'au repère'), true); setTimeout(() => g.phase === 'play' && H.msg(), 2800); sfx.play('b_wave', -12); this.hud(); }
    else if (m.t === 'mp') { H.msg(_t('Vague repoussée'), my && !my.alive ? _t('Tu reviens en jeu') : _t`${touche('shop')} : ouvrir la boutique`, true); setTimeout(() => g.phase === 'play' && H.msg(), 2600); sfx.play('win', -15); this.nuit?.repos(); this.state = 'pause'; this.pt = (this.pt0 = performance.now()) + clamp(+m.s || 0, 0, 60) * 1000; this.lastS = 0; this.hud(); }
    else if (m.t === 'ml') { this.left = m.l; this.hud(); } else if (m.t === 'mi') { const p = vec(m.p), f = g.fighters.get(m.id); if (!p || !f) return; this.graves.get(m.id)?.m.removeFromParent(); const q = this.stele(f); q.position.copy(p); g.scene.add(q); this.graves.set(m.id, { p, m: q }); }
    else if (m.t === 'me') this.over(m);
  }
  over(m) {
    this.gagne = m.ok; this.dor?.qui.clear(); if (this.dor?.ouvert) { this.dor.ouvert = false; this.g.ui.screen(null); } if (m.ok) this.nuit?.aube();     const g = this.g; g.phase = 'end'; g.frozen = true; const ep = m.ok && g.my?.model && !g.epi; if (ep) g.epi = new (filme(this.key) ? classe(this.key, true) : Epilogue)(g); if (ep) g.votes([], this.players().map(f => f.id).filter(i => i < 100)); g.ui.fin(ep ? (filme(this.key)?.finale ?? FINALE) * 1000 : 1600); const t = `${Math.floor(m.s / 60)} min ${String(m.s % 60).padStart(2, '0')}`, k = (m.k || []).map(([i, n]) => `${g.fighters.get(i)?.name || _t('Joueur')} ${n}`).join(', '); this.neuf = false; if (this.M.inf) { const d = store.get(cleInf(this.key), {}), n = Math.max(0, m.w); this.neuf = n > (d[this.lvl] || 0); if (this.neuf) { d[this.lvl] = n; store.set(cleInf(this.key), d); } } if (m.ok) { const d = store.get('mis', {}); this.neuf = (d[this.key] ?? -1) < this.lvl; d[this.key] = Math.max(d[this.key] ?? -1, this.lvl); store.set('mis', d); }
    g.ui.msg(this.M.inf ? _t('Fin de la partie') : m.ok ? _t('Mission réussie') : _t('Mission échouée'), _t`${this.M.inf ? _t`${m.w} vague${m.w > 1 ? 's' : ''} repoussée${m.w > 1 ? 's' : ''} en ${t}, niveau ${LEVELS[this.lvl]}. ${this.neuf ? _t('Nouveau record !') : _t`Record : ${store.get(cleInf(this.key), {})[this.lvl] || 0}.`}` : m.ok ? _t`En ${t}, niveau ${LEVELS[this.lvl]}.` : _t`${this.titre(m.w)}, après ${t}.`} Éliminations : ${k}.`, true); if (!m.ok || !filme(this.key)) sfx.play(m.ok ? 'win' : 'lose', -9); this.hud(); tlog('MISSION', m.ok ? 'REUSSIE' : 'ECHOUEE', this.key, 'niveau ' + this.lvl, 'vague ' + (m.w + 1), t, k);
  }
  touch(b, m, dead) {
    const g = this.g, my = g.my, mine = my && m.by === my.id, at = mine && g.hitP && performance.now() - g.hitT < 400 ? g.hitP.clone() : b.c, fx = g.fx; fx.a.emit(dead ? 22 : 7, at, v3(0, .4, 0), { ...LYMPH, c: teinte(b).p }); fx.a.emit(dead ? 14 : 3, at, v3(0, .5, 0), SHELL); const o = vec(m.d) || at.clone().sub(b.p).setY(.3).normalize(); if (!dead) fx.sang.touche(b, at, o); else if (b.T.sp !== 'ver') fx.sang.mort(b, at, o, WEAPONS[m.w], m.k === 'head', +m.a || 0, this.w);
    sfx.at(dead ? 'b_die' : 'b_hurt', b.p, dead ? 0 : -8, 5, .12); if (!mine) return; g.ui.hitmark(dead, m.k === 'head'); g.ui.number(at, m.a, m.k === 'head', dead); fx.hit(at, BUG, m.k === 'head'); g.shake(m.k === 'head' ? .3 : .1); sfx.play(dead ? 'kill' : m.k === 'head' ? 'headshot' : 'hitmarker', dead ? -10 : -12, .05); if (dead) g.ui.medal(b, m.k === 'head', !(b.T.boss || b.T.elite));
  }
  // mort : l'insecte est projeté, retombe sur le dos et replie ses pattes
  corpse(b, d) { const T = b.T; b.alive = false; b.dead = true; b.cc = b.c; b.dvv = T.boss ? v3(0, 3, 0) : b.v.clone().multiplyScalar(.4).addScaledVector(d, T.elite ? 2.5 : 4.5).add(v3(0, rnd(2.5, 4.5), 0)); b.v.set(0, 0, 0); b.q0 = b.q.clone(); b.fk = 0; b.sgn = rnd() < .5 ? 1 : -1; b.life = T.boss ? 14 : 6; b.look = null; this.gone.push(b); if (this.gone.length > 22) this.gone.shift(); if (T.boss) { const f = this.g.fx; for (let i = 0; i < 6; i++) setTimeout(() => { const p = b.cc.clone().add(v3(rnd(-2, 2), rnd(-.5, .8), rnd(-2, 2))); f.a.emit(24, p, v3(0, .7, 0), LYMPH); f.a.emit(20, p, v3(0, .8, 0), SHELL); f.ring(p, 3, BUG, true, .4); sfx.at('b_die', p, 3, 10, .2); }, i * 170); } }
  fallen(b, dt) {
    // le cœur bat encore : quelques jets de plus en plus faibles
    if (b.T.sp !== 'ver' && (b.jet = (b.jet ?? 0) + dt) < 1.1 && (b.jn = (b.jn || 0) - dt) < 0) { b.jn = .10 + b.jet * .12; const z = clamp(b.T.s, .6, 4), k = 1 - b.jet / 1.2; this.g.fx.sang.gicle(b.cc, v3(Math.sin(b.id * 7) * .5, 1, Math.cos(b.id * 7) * .5), b.T.boss ? 6 : 2, .04 * Math.sqrt(z) * (.5 + k * .6), 1.5 + 4 * k, .35, teinte(b)); }
    if (b.T.sp === 'ver') { b.life -= dt; return b.life > 0; }
    b.life -= dt; const s = b.T.s, r = RIG[b.T.sp], rb = r.H * s * .42; b.dvv.y -= 19 * dt; const m = b.dvv.clone().multiplyScalar(dt), l = m.length(), h = this.w.ray(b.cc, m.clone().normalize(), l + rb * .8); if (h) { b.dvv.addScaledVector(h.n, -1.25 * b.dvv.dot(h.n)).multiplyScalar(.55); } else b.cc.add(m); const g = this.w.ray(b.cc.clone().add(v3(0, .3, 0)), v3(0, -1, 0), rb + .32); if (g) { b.cc.y = g.p.y + rb; b.dvv.x *= .8; b.dvv.z *= .8; b.dvv.y = Math.max(b.dvv.y, 0); b.gn = g.n; if (!b.mare && b.fk >= 1 && g.surf !== 'eau') { b.mare = true; this.g.fx.sang.mare(b, g.p, g.n, this.w); } }
    b.fk = Math.min(b.fk + dt / (b.T.boss ? 1.3 : .45), 1); b.curl = smooth(.35, 1, b.fk) * .92; b.q.copy(b.q0).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), b.sgn * Math.PI * smooth(0, 1, b.fk))); b.k = b.life < .7 ? Math.max(b.life / .7, .01) : 1; const u = v3(0, 1, 0).applyQuaternion(b.q); b.p.copy(b.cc).addScaledVector(u, -r.H * s * b.k); return b.life > 0;
  }
  splat(p, h) { const fx = this.g.fx; this.proj.delete(p.id); p.m.removeFromParent(); fx.b.emit(p.k === 'acide' ? 16 : 0, p.p, v3(0, .5, 0), ACID); if (p.k === 'boue') fx.a.emit(18, p.p, v3(0, .5, 0), BOUE); if (p.k === 'toile') fx.a.emit(16, p.p, v3(0, .3, 0), SILK); sfx.at('b_splat', p.p, -7, 5, .1); if (p.k === 'acide' && h && h.n.y > .6) { const m = new THREE.Mesh(this.gg, this.gm); m.position.copy(h.p).addScaledVector(h.n, .025); m.quaternion.setFromUnitVectors(UP, h.n); m.receiveShadow = true; this.g.scene.add(m); this.pools.push({ p: h.p, r: 1.15, t: 3.6, by: p.by, m }); if (this.pools.length > 16) this.pools.shift().m.removeFromParent(); } else if (p.k === 'dard' && h) fx.impact(h.p, h.n, h.surf); }
  // les joueurs ne traversent pas les insectes
  block(f) { if (f.dash > 0) return; for (const b of this.bugs.values()) { if (b.T.sp === 'ver' && sorti(b) < .3) continue; const T = b.T, H = RIG[T.sp].H * T.s; if (Math.abs(b.p.x - f.p.x) > 6 || f.p.y > b.p.y + H + .5 || f.p.y + 1.7 < b.p.y + (T.fly ? H * .3 : 0)) continue; const d = v3(0, 0, -1).applyQuaternion(b.q), x = f.p.x - b.p.x, z = f.p.z - b.p.z, k = clamp(x * d.x + z * d.z, -T.hl, T.hl), a = x - d.x * k, c = z - d.z * k, l = Math.hypot(a, c), r = T.rad + .3; if (l < r && l > 1e-3) { const q = Math.min(r - l, .09); f.p.x += a / l * q; f.p.z += c / l * q; } } }
  // repère de la prochaine zone, collé au bord de l'écran quand on lui tourne le dos
  capT(cam) { const c = this.cap; if (this.state !== 'marche') { c.style.opacity = 0; return; } const d = Math.round(cam.distanceTo(this.zone)), v = this.zone.clone().add(v3(0, 4, 0)).project(this.g.cam); if (v.z > 1) { v.x = v.x > 0 ? -1 : 1; v.y = 0; } const x = clamp(v.x, -.86, .86), y = clamp(v.y, -.6, .7), t = `${ZONES[this.z]} · ${Math.round(d / 2)} cm`; if (c.textContent !== t) c.textContent = t; c.style.opacity = 1; c.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px) translate(-50%,-50%)`; }
  tick(dt) {
    const g = this.g, cam = g.cam.position; if (this.host) this.hostTick(dt); const S = performance.now(), T = this.host ? null : this.hor.tick(dt, S);
    for (const b of this.bugs.values()) {
      b.k = Math.min(b.k + dt / .45, 1); b.fl = Math.max(b.fl - dt * 7, 0);
      if (!this.host && b.buf.length && T !== null) {
        const p0 = b.p.clone(), a = place(b.buf, T, b.p, b.q), n = this.near(b.p); while (b.buf.length > 3 && b.buf[2].k <= T) b.buf.shift();
        { b.er.multiplyScalar(Math.exp(-9 * dt)); b.p.add(b.er); if (dt) b.v.lerp(b.p.clone().sub(p0).divideScalar(dt), damp(18, dt)); }
        if (a.st !== b.st) { b.st = a.st; b.stT = 0; } else b.stT += dt; b.look = n ? n.vis.clone().add(v3(0, 1.1, 0)) : null;
      }
      this.voice(b, dt); if (b.T.sp === 'ver') this.terre(b, dt);
    }
    this.gone = this.gone.filter(b => this.fallen(b, dt));
    for (const p of [...this.proj.values()]) { p.t += dt; p.v.y -= p.g * dt; const s = p.v.clone().multiplyScalar(dt), l = s.length(), h = this.w.ray(p.p, s.clone().normalize(), l + .1); if (h || p.t > 5) { if (h) p.p.copy(h.p); this.splat(p, h); continue; } p.p.add(s); p.m.position.copy(p.p); p.m.quaternion.setFromUnitVectors(v3(0, 0, -1), p.v.clone().normalize()); if (p.k !== 'dard') { const z = p.k === 'acide' ? .2 : p.k === 'boue' ? .34 : .24; p.m.scale.set(z * .9, z * .9, z * 1.5); (p.k === 'acide' ? g.fx.b : g.fx.a).emit(1, p.p, v3(0, .1, 0), p.k === 'acide' ? ACID : p.k === 'boue' ? BOUE : SILK); } }
    for (const q of this.pools) { q.t -= dt; const k = Math.min((3.6 - q.t) * 5, 1) * Math.min(q.t * 1.5, 1); q.m.scale.setScalar(Math.max(q.r * k, .01)); if (q.t <= 0) q.m.removeFromParent(); } this.pools = this.pools.filter(q => q.t > 0);
    for (const w of this.waves) { w.c += w.sp * dt; const k = w.c / w.R; w.m.scale.set(w.c, .85 * (1 - k * .5), w.c); w.m.material.uniforms.o.value = clamp((1 - k) * 2.4, 0, 1); if (k >= 1) { w.m.removeFromParent(); w.m.material.dispose(); w.end = true; } } this.waves = this.waves.filter(w => !w.end);
    this.eco.tick(dt); this.dor?.tick(dt); this.capT(cam); this.nuit?.tick(dt); const Z = this.zoo; Z.nuit = this.nuit?.k || 0; Z.begin(); for (const L of [this.bugs.values(), this.gone]) for (const b of L) { const d = cam.distanceTo(b.p), f = { ver: 99, fourmi: 6, cafard: 26, araignee: 24, guepe: 11 }[b.T.sp] * b.T.s; Z.draw(b, dt, this.w, d < 32, d > f); } const F = this.nuit?.fant; if (F) Z.draw(F, dt, this.w, true, false); this.g.intro?.pro?.betes(Z, dt); this.g.epi?.betes?.(Z, dt); Z.end(); this.hudT = (this.hudT || 0) - dt; if (this.hudT <= 0) { this.hudT = .2; this.bars(); } this.compte(); this.soin(dt);
  }
  // mottes et poussière du ver
  terre(b, dt) { const fx = this.g.fx, p = b.p; if (b.st !== b.vt) { b.vt = b.st; if (b.st === 'emerge' || b.st === 'plonge') { fx.a.emit(60, p.clone().add(v3(0, .5, 0)), v3(0, 1.4, 0), { ...BOUE, s0: .22, s1: .1, life: 1.2, v0: 3, v1: 11 }); fx.a.emit(20, p, v3(0, .5, 0), DUST); sfx.at('b_slam', p, 2, 12); if (this.g.my?.alive) this.g.shake(clamp(1.8 - this.g.my.p.distanceTo(p) / 12, 0, 1.3)); } } if (b.st === 'under' || b.st === 'wind') { if (rnd() < dt * 50) fx.a.emit(b.st === 'wind' ? 3 : 1, p.clone().add(v3(rnd(-1, 1), .4, rnd(-1, 1))), v3(0, 1, 0), { ...BOUE, v1: 5 }); if ((b.vr = (b.vr || 0) - dt) <= 0) { b.vr = .22; sfx.at('b_step', p, 0, 9, .2); } } }
  // repère d'un joueur tombé : son casque sur un cercle à sa couleur
  stele(f) { const g = new THREE.Group(), c = new THREE.Color(COLORS[f.slot]), r = new THREE.Mesh(new THREE.RingGeometry(REVR - .14, REVR, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false })), m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x2ee06a, emissiveIntensity: .9, roughness: .3 }), a = new THREE.Mesh(new THREE.BoxGeometry(.24, .8, .2), m), b = new THREE.Mesh(new THREE.BoxGeometry(.8, .24, .2), m); r.position.y = .06; a.position.y = b.position.y = 1.5; const q = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 60, 6, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .3, depthWrite: false })); g.add(r, a, b, q); g.traverse(o => o.layers.enable(3)); return g; }
  soin(dt) { const my = this.g.my; $('hud').classList.toggle('imm', !!my?.alive && my.imu > performance.now()); const u = this.revU, id = my ? this.near3(my) : null; for (const q of this.graves.values()) q.m.rotation.y += dt * 1.6; u.hidden = id === null || this.state !== 'fight'; if (u.hidden) { this.rt = 0; return; } if (id !== this.rid) { this.rid = id; this.rt = 0; } this.rt = (this.rt || 0) + dt; u.firstChild.textContent = _t`Reste dans le cercle : tu réanimes ${this.g.fighters.get(id)?.name || ''}`; u.lastChild.firstChild.style.width = clamp(this.rt / REV, 0, 1) * 100 + '%'; }
  voice(b, dt) { const me = this.g.my; if (!me || (b.vo = (b.vo ?? rnd(2)) - dt) > 0) return; const d = me.vis.distanceTo(b.p), T = b.T; if (T.fly) { b.vo = .32; if (d < 30) sfx.at('b_buzz', b.p, T.boss ? 0 : -9, 3.5, b.st === 'charge' || b.st === 'wind' ? .02 : .07); return; } if (b.speed() > 1 && d < 20) { b.vo = T.boss ? .16 : .24; sfx.at('b_step', b.p, T.boss ? -4 : -15, T.boss ? 7 : 3, .2); if (rnd() < .05) sfx.at('b_chit', b.p, T.boss ? 0 : -12, 5, .15); } else b.vo = .3; if (b.st !== b.vs) { b.vs = b.st; if (b.st === 'roar') sfx.at('b_roar', b.p, 3, 12); else if (b.st === 'wind' || b.st === 'rear') sfx.at('b_hiss', b.p, 0, 9); } }

  // ---------- affichage ----------
  titre(i) { return _t`Vague ${i + 1}` + (this.M.inf ? '' : _t` sur ${this.nv}`); }
  hud() { const [t, b, m] = $('mi').children, w = this.vague(Math.max(this.wv, 0)); const nx = []; if (this.state === 'pause' && this.pt && this.g.phase === 'play') { const d = el('div', 'next'); d.append(el('kbd', '', touche('shop')), el('span', '', _t('Boutique')), el('span', '', _t('Prochaine vague dans')), el('em', '', this.repit())); nx.push(d); } t.replaceChildren(el('b', '', this.M.n), el('span', '', this.wv < 0 ? _t('Prépare-toi') : this.state === 'marche' ? _t('En route') : this.titre(this.wv)), el('span', '', this.state === 'fight' && !w.boss ? _t`${this.left} ennemi${this.left > 1 ? 's' : ''}` : ''), ...nx); const B = [...this.bugs.values()].filter(b => b.T.boss); b.replaceChildren(...B.map(x => { const d = el('div'); d.append(el('span', '', x.T.boss), el('div')); d.lastChild.append(el('i')); d.dataset.i = x.id; return d; })); this.bars(); }
  // temps restant avant la vague suivante, compté chez chaque joueur
  // chez l'hôte, c'est le vrai temps du jeu : le jeu en pause arrête aussi le compteur
  repit() { return Math.max(0, Math.ceil(this.host ? this.t : (this.pt - performance.now()) / 1000)); }
  compte() { const c = $('mi').querySelector('.next'); if (!c) return; const s = this.repit(); if (s === this.lastS) return; this.lastS = s; c.lastChild.textContent = s; c.classList.toggle('vite', s <= 5); if (s > 0 && s <= 3) sfx.play('tick', -16); }
  bars() {
    const [, b, m] = $('mi').children; for (const d of b.children) { const x = this.bugs.get(+d.dataset.i); if (x) d.lastChild.firstChild.style.width = clamp(x.hp / x.max * 100, 0, 100) + '%'; }
    const F = this.players(true); if (m.children.length !== F.length) m.replaceChildren(...F.map(f => { const d = el('div'); d.append(el('span', '', f.name), el('em'), el('div')); d.lastChild.append(el('i')); d.lastChild.firstChild.style.background = COLORS[f.slot]; return d; })); F.forEach((f, i) => { const d = m.children[i]; d.className = f.alive ? '' : 'no'; d.children[1].textContent = f.kills; d.lastChild.firstChild.style.width = (f.alive ? f.hp / f.max * 100 : 0) + '%'; });
  }
}

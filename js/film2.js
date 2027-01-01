// Les films des missions 2 à 7. Même machine que film.js ; ici chaque plan est décrit par une ligne : qui est là, ce que fait la caméra, quelle lumière.
// Une seule histoire : douze personnes élèvent les insectes sur quarante-sept sites pour que l'humanité, effrayée, accepte d'être réduite. À chaque retour, la machine garde un peu plus du bras de Morel.
import { _t } from './lang.js';
import * as THREE from 'three'; import { CARTE } from './world.js';
import { R, v3, lerp, clamp, smooth, damp } from './core.js'; import { moderne } from './cine.js'; import { TYPES } from './mission.js'; import { K } from './entree.js'; import { Film, FilmFin, Acteur } from './film.js'; import { Soldier } from './actors.js'; import { COUPE } from './plastique.js'; import { NOIR } from './world.js'; import { DECORS, jette } from './complot.js'; import { vivant } from './heros.js';
const $ = i => document.getElementById(i), Y = v3(0, 1, 0), Q = () => new THREE.Quaternion(), LUNE = new THREE.Color(.40, .55, 1), NUIT = new THREE.Color(.0016, .0024, .0042);
const vers = (a, b) => Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), mix = (a, b, q) => a.map((x, i) => lerp(x, b[i], q)), T_ = (n, o) => ({ ...TYPES[n], ...o });
const NOIRE = T_('ouvriere', { c: 0x4a3c3c });

// ---------- places dans la salle ----------
const PV = [1.85, -7.75], PM = [-1.0, -6.55], PA = [1.98, -1.72], HO = [.45, 1.15, -8.7], EQ = [.45, 1.6, -5.75], PM2 = [.92, -2.62];
const V = o => ({ p: PV, y: -.95 + Math.PI, r: EQ, ...o }), M = o => ({ p: PM, y: -.62, g: 'bras', vi: .7, r: 'vasseur', ...o }), A_ = o => ({ p: PA, y: Math.PI, g: 'touche', vi: .7, ...o }), AT = o => ({ p: PA, y: Math.PI - 2.2, r: 'morel', vi: .7, ...o });
// en tête à tête, au pied de la machine
const M2 = o => ({ p: PM2, y: vers(PM2, PA), r: 'aubry', vi: .7, g: 'debout', ...o }), A2 = o => ({ p: PA, y: vers(PA, PM2), r: 'morel', vi: .7, ...o });
const TOUS = { vasseur: V(), morel: M(), aubry: A_() };

// ---------- plans qui reviennent d'un film à l'autre, jamais filmés deux fois pareil ----------
const large = (a, b, c, d, fv = 42) => (f, k) => { const z = smooth(0, 1, k); f.loc(mix(a, b, z), mix(c, d, z)); f.fv = fv; };
const gros = (q, d0, d1, a, h, dx, fv, vi = 1.6, a1 = a) => (f, k) => { f.gros(q, lerp(d0, d1, k), lerp(a, a1, k), h, dx, vi); f.fv = fv; };
const epaule = (q, r, s, fv, d = .66, e = .42) => (f, k) => { f.epaule(q, r, s, lerp(d, d - .08, k), e); f.fv = fv; };
const main = (d0, d1, az, h, fv, dy = 0) => (f, k) => { f.main(lerp(d0, d1, smooth(0, 1, k)), az, h, dy); f.fv = fv; };
const marche = (a, b, h, fv, dz = .2) => (f, k, w) => { const z = -5.75 + Math.max(w - .55, 0) * 1.05; f.loc(mix(a, b, k), [.35, h, Math.min(z + dz, -1.6)]); f.fv = fv; };
// vue d'ensemble du décor : R_ rayon, y0-y1 hauteur, a0-a1 angle
const survol = (a0, a1, r0, r1, y0, y1, fv = 48) => (f, k) => { const W = f.g.world, b = W.b, R_ = Math.min(b.r || Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2, 40), my = f.g.my.p, o = W.sect ? my.clone() : v3(0, my.y, 0), a = lerp(a0, a1, k), r = R_ * lerp(r0, r1, k); o.y += 1.5; f.A.copy(o); f.P.copy(o).add(v3(Math.cos(a) * r, R_ * lerp(y0, y1, k), Math.sin(a) * r)); f.libre(6, o.clone().add(v3(0, 2, 0))); f.fv = fv; };
// au ras du sol, le long de la piste
const ras = (x, xa, [s0, s1], [h0, h1], ha, fv, l = .8, ro = 0) => (f, k) => { const n = f.n, z = smooth(0, 1, k), e = f.sur(n * x); f.P.copy(e).addScaledVector(f.side, lerp(s0, s1, z)).add(v3(0, lerp(h0, h1, z), 0)); f.A.copy(f.sur(n * xa)).add(v3(0, ha, 0)); f.libre(l); f.fv = fv; f.ro = ro; };
// une bête seule, vue de face, qui grandit dans l'image puis se dresse au moment du cri
const chef = (T, o = {}) => ({
  b: (f, w) => { const cri = w > (f.F.cri ?? 3), av = 1.9 * (1 - smooth(0, 2.4, w)), p = f.sur(f.n * .42).addScaledVector(f.d, -av * (o.av ?? 1.6)); if (T.fly) p.y += .1 + (o.vol ?? 1.6); f.bete(T.sp === 'ver' ? 90 : 80, T, p, f.d, T.sp === 'ver' ? w < 1.2 ? 'under' : w < 1.9 ? 'wind' : w < 2.4 ? 'emerge' : 'roar' : cri ? 'roar' : T.fly ? 'fly' : 'walk', w < 2.2 ? 2.3 : 0, { haut: 1, vol: T.fly }); },
  c: (f, k, w) => { const h = T.hl, ver = T.sp === 'ver', ar = T.sp === 'araignee', m = f.sur(f.n * .42), z = smooth(0, 1, k), cr = w - (f.F.cri ?? 3), di = ver ? lerp(12, 10.5, z) : T.fly ? h * 3 + 2.4 : ar ? h * 4.4 + 2.2 : h * lerp(2.5, 2.2, z) + 1.6, hy = ver ? 4.7 : T.fly ? (o.vol ?? 1.6) + 1.35 : ar ? 1.2 * T.s : h * lerp(.42, .8, z), mo = smooth(-.5, .5, cr); f.A.copy(m).add(v3(0, hy, 0)); f.P.copy(m).addScaledVector(f.d.clone().applyAxisAngle(Y, lerp(o.a0 ?? .65, o.a1 ?? .28, z)), di * lerp(1.1, .95, z)).add(v3(0, (o.hc ?? .42) + (T.fly ? .9 : 0), 0)); f.libre(ver ? 6 : 2); f.fv = lerp(o.fv ?? 46, (o.fv ?? 46) + 8, mo); f.A.y += (ver ? 1 : h * .25) * mo; f.ro = .03 * z; }
});
// une troupe qui avance vers la caméra : liste de types, serrée ou non
const troupe = (L, o = {}) => (f, w) => { const n = f.n, N = o.n ?? 14; for (let i = 0; i < N; i++) { const T = L[i % L.length], s0 = i / N * 1.25, a = Math.sin(i * 12.9) * .5 + Math.sin(i * 7.7) * .5, x = s0 * n * (o.long ?? .85) - (o.avant ?? 3) + w * (o.vit ?? 1.8) * (1 + .1 * a); if (x > n - .3 || x < 0) continue; const p = f.sur(x).addScaledVector(f.side, ((i % 3) - 1) * (o.large ?? 1.35) + a * .35), v = T.fly ? 1.0 + .5 * (i % 4) + .2 * Math.sin(f.u * 3 + i) : 0; f.bete(100 + i, T, p, f.d, T.fly ? 'fly' : 'walk', (o.vit ?? 1.8) * 2.1, { vol: v }); } };

// ---------- plaques d'identité ----------
let GP = null; const plaqueT = n => { const c = document.createElement('canvas'); c.width = 256; c.height = 148; const x = c.getContext('2d'); x.fillStyle = '#8f9498'; x.fillRect(0, 0, 256, 148); for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(${i % 2 ? '255,255,255' : '20,24,28'},${.03 + .05 * Math.abs(Math.sin(i * 3.1))})`; x.beginPath(); const a = Math.sin(i * 91.7) * 128 + 128, b = Math.sin(i * 47.3) * 74 + 74; x.moveTo(a, b); x.lineTo(a + 40 * Math.sin(i * 5.1), b + 9 * Math.cos(i * 3.3)); x.stroke(); } x.textAlign = 'center'; const e = (t, y, s) => { x.font = `700 ${s}px sans-serif`; x.fillStyle = 'rgba(255,255,255,.45)'; x.fillText(t, 129, y + 2); x.fillStyle = '#1a1d20'; x.fillText(t, 128, y); }; e(n, 74, 42); e(_t('SECTION 9   ÉQUIPE 2'), 108, 17); x.fillStyle = '#101214'; x.beginPath(); x.arc(24, 24, 9, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// hauteur du sol tel qu'on le voit, sur toute la largeur des plaques : le sol dessiné peut dépasser celui des collisions
const visible = (g, o) => { const R = new THREE.Raycaster(); let y = null; for (const [a, b] of [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]]) { R.set(v3(o.x + a, o.y + .45, o.z + b), v3(0, -1, 0)); R.far = .8; const h = R.intersectObject(g.world.group, true).find(h => h.object.visible && h.object.isMesh && h.face); if (h && (y === null || h.point.y > y)) y = h.point.y; } return y; };
function plaques(l) { GP ||= new THREE.BoxGeometry(1, .035, .58); const g = new THREE.Group(); ['KESSLER', 'ARNAUD', 'WEISS', 'DIALLO'].forEach((n, i) => { const c = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: .9, roughness: .38 }), q = new THREE.Mesh(GP, [c, c, new THREE.MeshStandardMaterial({ map: plaqueT(n), metalness: .55, roughness: .42 }), c, c, c]); q.scale.setScalar(l); q.position.set((i - 1.5) * l * 1.42, l * .02, 0); q.castShadow = q.receiveShadow = true; g.add(q); }); return g; }

// ---------- les six films ----------
const CAFM = T_('cafard'), LOUP = T_('araignee', { s: 1.35 }), IMP = TYPES.imperatrice, FREL = TYPES.frelon;
const LV = ['vasseur', [1, .92, .82], [.4, .72, 1], -1], LV2 = ['vasseur', [1, .92, .82], [.4, .72, 1], 1], LM = ['morel', [.78, .9, 1], [1, .74, .46], 1], LA = ['aubry', [.62, .86, 1], [1, .8, .58], 1];
// ---------- plans du complot : chacun de ces décors a sa propre lumière (complot.js) ----------
const MO = (v, x = {}) => ({ o: 'monde', v, c: (f, k) => { f.dec.cam(f.P, f.A, k, v); f.fv = v.fv ?? 36; f.ro = lerp(v.r0 ?? 0, v.r1 ?? v.r0 ?? 0, k); }, ...x });
const DE = (o, a0, a1, b0, b1, fv, v = {}, x = {}) => ({ o, v, c: large(a0, a1, b0, b1, fv), ...x }), CO = (...q) => DE('conseil', ...q), EC = (s, ...q) => ({ ...DE('ecrans', ...q), su: s }), DO = (...q) => DE('dortoir', ...q), TE = (...q) => DE('terminal', ...q);
const vf = (a, b, c, d) => (w, k) => lerp(a, b, smooth(c, d, k)), PV_ = { y: vers(PV, PA), r: 'aubry' };
const gv = (d0, d1, a, dx, fv = 28, h = 1.6) => ({ l: 1, a: { ...TOUS, vasseur: V({ r: 'morel' }) }, lu: LV, c: gros('vasseur', d0, d1, a, h, dx, fv, 1.62) }), gm = (d0, d1, a, dx, fv = 28) => ({ l: 1, a: { ...TOUS, morel: M({ g: 'debout' }) }, lu: LM, c: gros('morel', d0, d1, a, 1.57, dx, fv, 1.6) }), ga = (d0, d1, a, dx, fv = 27, x = {}) => ({ l: 1, a: { ...TOUS, aubry: AT({ g: 'debout', r: 'vasseur', ...x }) }, lu: LA, c: gros('aubry', d0, d1, a, 1.58, dx, fv) });
const VA = (o = {}) => ({ l: 1, sort: .35, a: { ...TOUS }, ...o });
const SCENES = {
  fourmis: { bras: 0, plans: {
    terre: MO({ de: [158, 12, .42], a: [146, 20, .34], vd: [137, 38], va: [134, 38], vh: 1.0, fv: 38, r0: .10, r1: .04, sat: [-1.7, .75, 6.2] }, { ent: 2.6 }),
    journaux: EC('gaz', [-1.3, 1.95, 2.5], [-.75, 1.75, 2.0], [-.65, 1.75, 0], [-.35, 1.65, 0], 40, { dos: 0 }),
    onze: MO({ de: [-6, 22, .62], a: [4, 26, .50], vd: [8, 44], vh: 1.0, fv: 36, r0: -.06, r1: -.02, sites: vf(.05, .28, 0, .8), tai: 4.6, vil: .6 }),
    gaz: { ent: .25, b: (f, w) => { const v = 1 - smooth(1.0, 1.9, w); f.bete(80, TYPES.ouvriere, f.sur(f.n * .46).addScaledVector(f.d, -1.35 * v), f.d, 'walk', 1.5 * v, { look: f.P.clone() }); }, c: (f, k) => { const e = f.sur(f.n * .46); f.A.copy(e).add(v3(0, .37, 0)).addScaledVector(f.d, .25); f.P.copy(e).addScaledVector(f.d, lerp(2.3, 1.75, smooth(0, 1, k))).addScaledVector(f.side, lerp(.55, .30, k)).add(v3(0, lerp(.34, .42, k), 0)); f.libre(.7); f.fv = 32; } },
    titre: { titre: 1 },
    face: { ent: .9, carte: 'lieu', b: (f, w) => { const m = f.sur(f.n * .48), k = smooth(0, 1.6, w), e = lerp(1.25, .87, k), v = 1.2 * (1 - k); f.bete(70, TYPES.ouvriere, m.clone().addScaledVector(f.d, -e), f.d, 'walk', v, { look: m.clone().addScaledVector(f.d, e).add(v3(0, .35, 0)) }); f.bete(71, NOIRE, m.clone().addScaledVector(f.d, e), f.d.clone().negate(), 'walk', v, { look: m.clone().addScaledVector(f.d, -e).add(v3(0, .35, 0)) }); }, c: (f, k) => { const m = f.sur(f.n * .48); f.A.copy(m).add(v3(0, .36, 0)); f.P.copy(m).addScaledVector(f.side, lerp(2.5, 2.0, k)).add(v3(0, .46, 0)).addScaledVector(f.d, lerp(-.25, .12, k)); f.libre(1.1); f.fv = 36; } },
    colonne: { b: troupe([TYPES.ouvriere, NOIRE, TYPES.soldat, NOIRE], { n: 20, vit: 1.6, avant: 3.6, long: .75 }), c: ras(.97, .42, [1.9, 1.2], [.6, 1.25], .25, 44) },
    seconde: MO({ de: [40, 18, 1.55], a: [16, 24, 1.75], vd: [20, 16], vh: 0, fv: 40, sites: vf(0, 1, .05, .75), onde: 1, tai: 8, sol: [-160, 10] }),
    salle: { l: 1, carte: 'salle', a: { ...TOUS, morel: M({ r: 'vasseur' }) }, c: large([3.9, 3.0, -2.2], [3.0, 2.2, -3.2], [.2, 1.1, -8.1], [.35, 1.25, -7.9], 42) },
    question: gv(1.75, 1.5, -.14, .2, 30),
    reine: { ...chef(TYPES.reine, { a0: .62, a1: .28, fv: 44 }), carte: 'lieu' },
    descendre: { ...gm(1.75, 1.55, .45, -.16, 30), a: { ...TOUS } },
    neuf: gv(1.35, 1.2, -.28, .1),
    chair: { l: 1, a: { ...TOUS, aubry: AT({}) }, lu: LA, c: (f, k) => { const z = smooth(0, 1, k); f.loc(mix([.35, 1.25, -4.3], [.8, 1.5, -3.65], z), [1.75, 1.42, -1.6]); f.CI = ['aubry']; f.fv = lerp(36, 30, z); } },
    revenir: { ...gm(1.5, 1.35, -.8, .12), a: { ...TOUS } },
    jamais: ga(1.7, 1.3, -.28, .13, 28, { r: w => w > .8 && w < 2.3 ? [.6, .8, -5] : 'morel' }),
    existe: gv(1.4, 1.15, .12, -.06, 26),
    va: gm(1.35, 1.2, -.3, .08, 27),
    marche: VA({ c: marche([-1.7, .45, -1.6], [-1.5, .62, -.6], 1.2, 42) }) } },

  cafard: { bras: 1, plans: {
    conseil: CO([.55, 1.62, 6.6], [.25, 1.5, 4.9], [0, 1.45, -4], [0, 1.6, -5], 40, {}, { ent: 2.4, carte: 'conseil' }),
    qui: CO([-1.05, 1.50, 5.25], [-.85, 1.46, 5.05], [.12, 1.25, 3.4], [.1, 1.27, 3.2], 32),
    unite: CO([-2.45, 1.32, 2.2], [-2.25, 1.30, 1.65], [1.4, 1.12, -.9], [1.4, 1.12, -1.3], 34),
    laisser: CO([.62, 1.40, 5.35], [.44, 1.38, 5.15], [-.30, 1.46, 0], [-.20, 1.52, 0], 34, {}, { sort: .5 }),
    titre: { titre: 1 },
    numero: TE([-.34, 1.40, 1.05], [-.18, 1.36, .92], [-.24, 1.40, 0], [-.10, 1.34, 0], 42, {}, { ent: .7 }),
    acces: TE([.10, 1.33, 1.45], [.02, 1.31, 1.18], [0, 1.31, 0], [0, 1.30, 0], 40, { coupe: 1.0 }),
    sites: MO({ de: [-70, 24, .95], a: [40, 20, 1.15], vd: [-30, 14], va: [48, 12], vh: .25, fv: 42, sites: vf(.02, 1, .05, .8), sol: [175, 5], tai: 5.5 }),
    salle: { l: 1, carte: 'salle', a: { ...TOUS, morel: M({ r: 'vasseur' }) }, c: large([-3.6, 1.5, -10.6], [-2.6, 1.6, -10.3], [.6, 1.25, -7.2], [.9, 1.3, -7.0], 40) },
    elevage: gv(1.35, 1.2, -.18, .1, 27),
    cuisine: { carte: 'lieu', c: survol(.4, 1.0, 1.15, .85, .95, .45) },
    ensemble: { b: troupe([TYPES.nymphe, TYPES.ouvriere, NOIRE, TYPES.nymphe], { n: 18, vit: 2.1 }), c: ras(.94, .42, [-1.6, -.5], [.3, 1.0], .35, 44, .8, .02) },
    male: chef(CAFM, { a0: -.7, a1: -.3, fv: 42 }),
    doigts: { l: 1, seul: 1, a: { morel: M2({ leve: 1, r: 'main', doigts: 1 }), aubry: A2({ g: 'debout', r: 'main' }) }, lu: ['morel', [.75, .9, 1], [1, .72, .45], 1], c: main(1.05, .62, .9, .10, 30) },
    sauf: { l: 1, seul: 1, a: { morel: M2({ leve: 1, r: 'main' }), aubry: A2({ g: 'debout' }) }, lu: LA, c: epaule('morel', 'aubry', 1, 32) },
    panne: { l: 1, seul: 1, a: { morel: M2({ leve: .9 }), aubry: A2({ g: 'debout' }) }, lu: LM, c: gros('morel', 1.35, 1.22, -.42, 1.56, .10, 29, 1.58) },
    saispas: { l: 1, seul: 1, a: { morel: M2({ leve: .4 }), aubry: A2({ g: 'debout', r: w => w > 1.2 ? [1.2, .8, -2.4] : 'morel' }) }, lu: LA, c: gros('aubry', 1.5, 1.3, .32, 1.58, -.12, 28) },
    tete: { l: 1, a: { ...TOUS, vasseur: V({ g: 'parle' }) }, lu: LV, c: (f, k) => { f.loc(mix([.98, 1.72, -4.6], [.85, 1.70, -4.8], k), [1.62, 1.5, -7.75]); f.fv = 32; } },
    marche: VA({ c: marche([-3.0, 2.0, -3.9], [-2.2, 1.15, -1.3], 1.25, 40) }) } },

  araignee: { bras: 1, debut: f => f.equipe(), plans: {
    radio: { ent: 2.2, nuit: [.95, .42], carte: 'veille', b: (f, w) => f.quatre(w, .30, .50), c: (f, k) => { const m = f.sur(f.n * .52); f.P.copy(m).addScaledVector(f.d, lerp(4.4, 3.8, k)).addScaledVector(f.side, lerp(1.5, .9, k)).add(v3(0, .65, 0)); f.A.copy(m).addScaledVector(f.d, -.6).add(v3(0, 1.2, 0)); f.libre(2); f.fv = 40; } },
    ombres: { nuit: [.96, .40], b: (f, w) => { f.quatre(9, .30, .42, 0); f.autres(w); }, c: (f, k) => { const m = f.sur(f.n * .42); f.P.copy(m).addScaledVector(f.d, lerp(-3.9, -3.3, k)).addScaledVector(f.side, lerp(-1.25, -.9, k)).add(v3(0, 1.75, 0)); f.A.copy(m).addScaledVector(f.d, 5).add(v3(0, 1.15, 0)); f.libre(1.2); f.fv = 31; } },
    feu: { nuit: [.96, .40], b: (f, w) => { f.autres(9, w); }, c: (f, k) => { const m = f.sur(f.n * .42).addScaledVector(f.d, 4.6); f.P.copy(m).addScaledVector(f.d, lerp(-3.6, -3.1, k)).addScaledVector(f.side, .5).add(v3(0, .75, 0)); f.A.copy(m).add(v3(0, 1.15, 0)); f.libre(1); f.fv = 34; } },
    titre: { titre: 1 },
    hier: { l: 1, carte: 'salle', ent: .8, a: { ...TOUS, vasseur: V({ r: HO }), morel: M({ r: 'vasseur' }) }, c: large([4.4, .75, -10.4], [3.6, .95, -10.0], [.4, 1.35, -7.0], [.3, 1.35, -6.9], 40) },
    rapport: gv(1.7, 1.45, .22, -.13, 29),
    loup: { b: (f, w) => { f.bete(80, LOUP, f.sur(f.n * lerp(.25, .62, smooth(0, 5.5, w))), f.d, 'walk', 3.0, { haut: 1 }); }, c: (f, k) => { const p = f.sur(f.n * lerp(.30, .60, k)); f.P.copy(p).addScaledVector(f.side, 4.4).add(v3(0, .5, 0)).addScaledVector(f.d, 1.6); f.A.copy(p).addScaledVector(f.d, .7).add(v3(0, 1.55, 0)); f.libre(3); f.fv = 54; f.ro = .02; } },
    petits: { b: troupe([TYPES.araigneau], { n: 22, vit: 2.4, large: 1.1 }), c: ras(.95, .45, [1.3, .5], [.75, 1.5], .3, 48, .6) },
    bande: gm(1.6, 1.45, -.75, .13, 29),
    douze: gv(1.4, 1.3, .18, -.1, 27),
    tire: gm(1.35, 1.25, .3, -.1, 27),
    personne: gv(1.3, 1.2, -.2, .08, 26),
    savent: gm(1.2, 1.08, .2, -.06, 25),
    un: { l: 1, a: { ...TOUS, aubry: A_({ g: w => w > 1.5 ? 'debout' : 'touche' }), vasseur: V({ y: vers(PV, PA), r: 'aubry' }) }, lu: LV2, c: (f, k) => { f.epaule('aubry', 'vasseur', 1, lerp(1.0, .8, k), .42); f.fv = 24; } },
    signaux: { l: 1, a: { ...TOUS, aubry: A_({ r: [1.98, 1.35, -.95] }) }, lu: ['aubry', [.62, .86, 1], [1, .8, .58], -1], c: large([2.75, 1.72, -3.0], [2.55, 1.66, -2.7], [1.95, 1.42, -1.0], [1.95, 1.42, -.98], 34) },
    chercher: { ...gm(1.6, 1.4, -.75, .16, 30), a: { ...TOUS, morel: M({ g: 'debout', r: EQ }), vasseur: V({ r: 'morel' }) } },
    marche: VA({ c: marche([-2.6, 2.2, -.4], [-2.1, 1.5, -.7], 1.2, 40) }) } },

  guepes: { bras: 1, debut: f => f.table(), plans: {
    plaques: { l: 1, seul: 1, tb: 1, ent: 1.4, a: { morel: { p: [-3.15, -8.05], y: vers([-3.15, -8.05], [-3.15, -9]), g: 'debout', r: [-3.1, .8, -8.95], vi: .6 } }, lu: 'table', c: (f, k) => { const x = lerp(-3.62, -2.78, k); f.loc([x + .10, 1.24, -8.56], [x, .93, -8.93]); f.fv = 30; } },
    familles: { l: 1, seul: 1, tb: 1, a: { morel: { p: [-3.15, -8.05], y: Math.PI, g: 'debout', r: [-3.1, .8, -8.9] }, vasseur: { p: [-1.35, -9.25], y: vers([-1.35, -9.25], [-3.1, -8.3]), r: 'morel' } }, lu: ['vasseur', [1, .9, .76], [.4, .72, 1], -1], c: gros('vasseur', 1.7, 1.55, .3, 1.58, -.18, 30) },
    quoi: { l: 1, seul: 1, tb: 1, a: { morel: { p: [-3.15, -8.05], y: vers([-3.15, -8.05], [-1.35, -9.25]), g: 'debout', r: 'vasseur' }, vasseur: { p: [-1.35, -9.25], y: vers([-1.35, -9.25], [-3.1, -8.3]), r: 'morel' } }, lu: ['morel', [1, .88, .7], [.5, .75, 1], 1], c: epaule('vasseur', 'morel', -1, 31) },
    coupe: { l: 1, seul: 1, tb: 1, sort: .5, a: { morel: { p: [-3.15, -8.05], y: Math.PI, g: 'debout', r: 'vasseur' }, vasseur: { p: [-1.35, -9.25], y: vers([-1.35, -9.25], [-3.1, -8.3]), r: w => w > 1.6 ? [-3.1, .8, -8.95] : 'morel' } }, lu: ['vasseur', [1, .9, .76], [.4, .72, 1], -1], c: gros('vasseur', 1.3, 1.15, .1, 1.6, -.08, 27, 1.62) },
    titre: { titre: 1 },
    vols: EC('ciel', [1.5, 1.2, 2.7], [.9, 1.35, 2.1], [.7, 1.38, 0], [.5, 1.42, 0], 40, { dos: 0 }, { ent: .5 }),
    ciel: MO({ de: [-34, 30, .72], a: [-16, 36, .62], vd: [-10, 42], va: [0, 44], vh: .95, fv: 40, r0: .06, r1: .02, avions: () => 1, fin: vf(0, 1, .35, .9), sat: [1.9, .9, 7] }),
    abri: CO([-3.4, 2.05, 3.2], [-3.1, 1.75, 2.2], [.8, 1.0, -1.6], [.8, 1.15, -2.2], 44, {}, { carte: 'conseil' }),
    neuve: CO([.75, 1.36, 2.7], [.55, 1.34, 2.3], [-1.35, 1.15, -.5], [-1.35, 1.17, -.6], 32),
    couper: CO([-.95, 1.48, 5.15], [-.62, 1.44, 4.98], [.1, 1.28, 3.4], [.06, 1.33, 3.2], 29),
    table: { carte: 'lieu', b: (f, w) => f.essaim(TYPES.guepe, 12, w, 7, 3.4), c: survol(2.2, 1.5, 1.2, .9, .75, .4) },
    ligne: { b: (f, w) => { for (let i = 0; i < 9; i++) { const p = f.sur(f.n * .42).addScaledVector(f.side, (i - 4) * 1.25).addScaledVector(f.d, -Math.abs(i - 4) * .5); f.bete(100 + i, TYPES.guepe, p, f.d, 'fly', 0, { vol: 1.7 + .12 * Math.sin(f.u * 2.3 + i * 1.7), haut: 1 }); } }, c: (f, k) => { const m = f.sur(f.n * .42); f.P.copy(m).addScaledVector(f.d, lerp(5.6, 3.8, smooth(0, 1, k))).addScaledVector(f.side, lerp(-1.6, .3, k)).add(v3(0, lerp(.8, 1.7, k), 0)); f.A.copy(m).add(v3(0, 1.9, 0)); f.libre(2); f.fv = 46; } },
    drones: chef(FREL, { a0: .8, a1: .1, hc: .5, vol: 2.0 }),
    commande: { l: 1, carte: 'salle', a: { ...TOUS, vasseur: V(PV_), morel: M({ r: 'aubry' }) }, c: large([-2.7, 1.55, -4.3], [-2.0, 1.6, -4.6], [1.2, 1.35, -7.6], [1.5, 1.4, -7.7], 38) },
    aubry: ga(1.5, 1.2, -.22, .10, 27, { r: [-.6, 1.2, -5] }),
    docteur: { l: 1, a: { ...TOUS, vasseur: V(PV_) }, lu: LV2, c: gros('vasseur', 1.5, 1.3, -.3, 1.6, .10, 28, 1.62) },
    sais: ga(1.35, 1.1, -.15, .06, 25, { r: w => w > 1.2 ? [.8, .8, -4] : 'vasseur' }),
    ouvrez: { l: 1, a: { ...TOUS, vasseur: V({}) }, lu: LV, c: (f, k) => { f.loc(mix([.95, 1.72, -4.55], [.8, 1.7, -4.85], k), [1.62, 1.5, -7.75]); f.fv = 32; } },
    marche: VA({ c: marche([.4, .32, -.9], [.4, .5, -.5], 1.45, 44, -.4) }) } },

  ver: { bras: 2, plans: {
    seismes: MO({ de: [-60, 10, 1.1], a: [-20, 22, .9], vd: [-24, 14], va: [0, 26], vh: .5, fv: 42, r0: -.05, r1: .02, sites: vf(0, 1, .12, .42), onde: 1, tai: 8, sol: [150, 5] }, { ent: 2.0 }),
    naturel: MO({ de: [6, 41, .16], a: [4, 43.5, .12], vd: [3, 49.5], vh: 1.0, fv: 40, r0: .05, sites: () => 1, tai: 2.0, vil: .32 }),
    pieds: { carte: 'lieu', b: troupe([TYPES.ouvriere, NOIRE, TYPES.soldat, NOIRE], { n: 34, vit: 3.6, avant: 7, long: 1.4 }), c: ras(.97, .4, [2.0, 1.4], [1.0, 1.4], .2, 46), sort: .3 },
    titre: { titre: 1 },
    bras: { l: 1, seul: 1, carte: 'salle', ent: .9, a: { morel: M2({ leve: 1, r: 'main', doigts: 1 }), aubry: A2({ g: 'debout', r: 'main' }), vasseur: V({ r: HO }) }, lu: ['morel', [.7, .86, 1], [1, .7, .42], 1], c: main(1.25, .95, .95, .16, 32, -.02) },
    hier: { l: 1, seul: 1, a: { morel: M2({ leve: 1, r: 'main' }), aubry: A2({ g: 'debout', r: w => w > 1.5 ? 'morel' : 'main' }) }, lu: LA, c: epaule('morel', 'aubry', 1, 31) },
    panne: { l: 1, seul: 1, a: { morel: M2({ leve: .8 }), aubry: A2({ g: 'debout' }) }, lu: LM, c: gros('morel', 1.35, 1.2, -.4, 1.56, .1, 28, 1.6) },
    marcheb: { l: 1, seul: 1, a: { morel: M2({ leve: .5 }), aubry: A2({ g: 'debout', r: w => w > .9 && w < 2.1 ? [1.3, .9, -2.4] : 'morel' }) }, lu: LA, c: gros('aubry', 1.4, 1.25, .3, 1.58, -.1, 27) },
    ils: { l: 1, seul: 1, a: { morel: M2({ g: 'debout' }), aubry: A2({ g: 'debout' }) }, lu: LM, c: gros('morel', 1.2, 1.1, .2, 1.59, -.06, 26, 1.61) },
    champ: MO({ de: [66, 14, .50], a: [88, 20, .40], vd: [86, 30], va: [108, 31], vh: 1.0, fv: 40, r0: -.08, r1: -.03 }),
    tous: { l: 1, seul: 1, a: { morel: M2({ g: 'debout' }), aubry: A2({ g: 'debout' }) }, lu: LA, c: gros('aubry', 1.25, 1.1, .18, 1.6, -.06, 26, 1.61) },
    insectes: { l: 1, seul: 1, a: { morel: M2({ g: 'debout' }), aubry: A2({ g: 'debout' }) }, lu: LM, c: gros('morel', 1.4, 1.3, -.3, 1.58, .09, 28, 1.6) },
    peur: { l: 1, seul: 1, a: { morel: M2({ g: 'debout' }), aubry: A2({ g: 'debout' }) }, lu: LA, c: gros('aubry', 1.5, 1.35, -.25, 1.58, .1, 28) },
    supplient: { b: troupe([TYPES.ouvriere, TYPES.nymphe, NOIRE, TYPES.araigneau], { n: 36, vit: 2.4, avant: 3, large: 1.5 }), c: ras(.97, .42, [-1.9, -1.2], [1.0, 1.5], .3, 46) },
    entendu: { l: 1, a: { ...TOUS, vasseur: V(PV_), morel: M({ r: 'aubry' }) }, lu: LV2, c: large([-2.2, 1.65, -5.2], [-1.5, 1.62, -5.6], [1.5, 1.5, -7.6], [1.7, 1.55, -7.7], 32) },
    creuse: { l: 1, a: { ...TOUS, vasseur: V(PV_) }, lu: LV2, c: gros('vasseur', 1.4, 1.25, -.25, 1.6, .08, 27, 1.62) },
    logements: ga(1.35, 1.08, -.18, .07, 25),
    pas: chef(TYPES.ver, { a0: .5, a1: .1, fv: 58, hc: .35 }),
    marche: VA({ c: marche([-1.7, .45, -1.6], [-1.5, .62, -.6], 1.2, 42) }) } },

  invasion: { bras: 2, alarme: 1, plans: {
    lits: DO([2.6, 5.4, 6.5], [0, 3.6, 4.0], [0, 1.6, -22], [0, 1.9, -26], 44, {}, { ent: 2.4, carte: 'dortoir' }),
    compris: CO([.35, 1.36, 5.55], [.16, 1.37, 5.3], [0, 1.48, 0], [0, 1.52, 0], 34, {}, { carte: 'conseil' }),
    toutes: CO([-.55, 1.5, 5.0], [-.35, 1.7, 3.1], [0, 2.3, -7.2], [0, 2.6, -7.2], 38, {}, { sort: .3 }),
    titre: { titre: 1 },
    x1: { b: troupe([TYPES.ouvriere, TYPES.soldat, NOIRE], { n: 20, vit: 2.6, avant: 1 }), c: ras(.94, .45, [1.7, 1.2], [.6, .85], .3, 44) },
    x2: { b: troupe([TYPES.nymphe, T_('blinde')], { n: 11, vit: 2.8, avant: .9, long: .52 }), c: ras(.9, .45, [-1.3, -1.0], [.36, .44], .4, 42, .8, .04) },
    x3: { b: (f, w) => { troupe([TYPES.araigneau], { n: 10, vit: 2.6, avant: 1 })(f, w); f.bete(80, LOUP, f.sur(f.n * .36 + w * 1.2), f.d, 'walk', 3, { haut: 1 }); }, c: ras(.88, .4, [.5, .2], [.35, .45], 1.3, 50, .8, -.03) },
    x4: { b: troupe([TYPES.guepe], { n: 12, vit: 3.0, avant: 1 }), c: ras(.9, .4, [.9, .4], [.6, .9], 1.7, 48) },
    ligne: { b: troupe([TYPES.ouvriere, TYPES.nymphe, TYPES.araigneau, TYPES.guepe, TYPES.soldat], { n: 34, vit: 2.0, large: 1.6, avant: 2, long: .8 }), c: ras(.97, .35, [-.4, .3], [.5, 1.9], .6, 50) },
    journaux: EC('gaz', [0, 1.32, 4.4], [0, 1.36, 4.9], [0, 1.36, 0], [0, 1.36, 0], 44, { off: vf(0, 1, .30, .92) }),
    peur: { l: 1, carte: 'salle', a: { ...TOUS }, c: gros('morel', 1.6, 1.45, .45, 1.54, -.14, 29) },
    leurs: { l: 1, a: { ...TOUS, vasseur: V({ r: 'morel' }) }, c: gros('vasseur', 1.5, 1.3, .15, 1.6, -.1, 28, 1.62) },
    heure: { l: 1, a: { ...TOUS, vasseur: V({ g: 'parle' }) }, c: large([-3.8, 1.2, -9.8], [-3.0, 1.3, -9.6], [.5, 1.3, -7.0], [.7, 1.35, -7.0], 40) },
    aurez: { l: 1, a: { ...TOUS, morel: M({ g: 'debout' }) }, c: gros('morel', 1.3, 1.2, -.25, 1.58, .08, 27, 1.6) },
    peutpas: { l: 1, a: { ...TOUS, aubry: AT({ g: w => w > .3 ? 'parle' : 'debout', r: 'vasseur' }) }, c: gros('aubry', 1.8, 1.5, -.35, 1.56, .14, 30) },
    quica: { l: 1, a: { ...TOUS, vasseur: V({ y: vers(PV, PA), r: w => w > .7 ? 'morel' : 'aubry' }) }, c: gros('vasseur', 1.45, 1.35, -.2, 1.6, .08, 28, 1.62) },
    morceau: { l: 1, a: { ...TOUS, morel: M({ g: 'debout', leve: .85, r: 'main' }), aubry: AT({ g: 'parle' }), vasseur: V({ r: 'morel' }) }, c: main(1.7, 1.15, -.75, .22, 32) },
    saviez: { l: 1, a: { ...TOUS, vasseur: V({ r: 'morel' }) }, c: gros('vasseur', 1.25, 1.12, .12, 1.61, -.06, 26, 1.63) },
    jour: { l: 1, a: { ...TOUS, morel: M({ g: 'debout' }) }, c: gros('morel', 1.2, 1.08, .25, 1.59, -.06, 25, 1.61) },
    tenez: { l: 1, a: { ...TOUS, vasseur: V({ r: 'morel' }) }, c: (f, k) => { f.epaule('morel', 'vasseur', 1, lerp(.62, .5, k), .34); f.fv = 26; } },
    marche: VA({ c: marche([-2.4, .5, -3.0], [-1.8, .8, -1.2], 1.25, 44) }) } },

  jardin: { bras: 3, plans: {
    abri: EC('abri', [.35, 1.28, 5.4], [.2, 1.32, 4.5], [0, 1.36, 0], [0, 1.36, 0], 44, {}, { ent: 2.2 }),
    file: MO({ de: [-84, 26, .30], a: [-78, 30, .24], vd: [-79, 38], vh: 1.0, fv: 38, r0: .05, r1: .02, sol: [100, -10], vil: .7, sites: () => 1, tai: 2.6, col: [.75, .9, 1] }),
    aube: MO({ de: [-52, 18, .95], a: [-34, 24, .80], vd: [14, 30], va: [18, 32], vh: .98, fv: 40, sol: [90, 10], sites: () => 1, tai: 4.2 }),
    signal: MO({ de: [2, 26, 1.75], a: [2, 40, 1.35], vd: [2.35, 30], va: [2.35, 48.9], vh: .6, fv: 40, sites: () => 1, arcs: vf(.1, 1, 0, .85), tai: 4 }),
    tout: { nuit: [.95, .5], carte: 'lieu', yeux: 1, b: troupe([TYPES.ouvriere, TYPES.soldat, TYPES.nymphe, TYPES.araigneau], { n: 24, vit: 1.5, large: 1.5, avant: 3.4 }), c: ras(.97, .4, [1.6, .9], [.7, 1.2], .4, 44) },
    imp: { ...chef(IMP, { a0: .55, a1: .15, hc: .35, fv: 44 }), nuit: [.90, .95], yeux: 1, sort: .1 },
    titre: { titre: 1 },
    faite: { l: 1, carte: 'salle', ent: .8, a: { ...TOUS, aubry: AT({ g: 'debout', r: w => w > 1.5 ? [.6, .8, -4] : 'vasseur' }), vasseur: V(PV_) }, lu: LA, c: gros('aubry', 2.1, 1.5, -.3, 1.56, .16, 29) },
    repetez: { l: 1, a: { ...TOUS, vasseur: V(PV_) }, lu: LV2, c: gros('vasseur', 1.3, 1.2, -.25, 1.6, .08, 27, 1.62) },
    essai: { l: 1, seul: 1, holo: 0, a: { aubry: A_({}) }, machine: 1, c: large([-1.2, .62, -2.0], [-.75, .55, -1.45], [0, .55, 0], [0, .42, 0], 34) },
    change: { l: 1, seul: 1, holo: 0, a: {}, machine: 2, c: (f, k, w) => { f.loc(mix([-.9, .5, -2.3], [-1.3, .42, -3.4], smooth(0, 1, k)), mix([0, .55, 0], [0, 1.0, -.1], k)); f.fv = 40; f.ro = .05 * k; } },
    meurt: gm(1.5, 1.35, -.35, .1, 28),
    arrete: ga(1.4, 1.2, -.2, .08, 26, { r: 'morel' }),
    nous: { ...gm(1.6, 1.05, .2, -.07, 30), a: { ...TOUS, morel: M({ g: 'debout', leve: .9, r: w => w < .9 ? 'main' : 'aubry' }) } },
    courant: ga(1.3, 1.08, .15, -.05, 25, { r: w => w > 2 ? 'main' : 'morel' }),
    ordre: gm(1.4, 1.28, .35, -.10, 28),
    viens: { ...gv(1.6, 1.15, .1, -.08, 27) },
    marche: { l: 1, sort: .5, avec: 1, holo: 0, a: { ...TOUS }, c: marche([-.9, 1.1, -9.6], [-.7, 1.5, -8.4], 1.35, 40, 1.4) } } }
};

// tenue de plastique : la partie du bras que la machine n'a pas rendue
let PLA = null; const plastique = m => { const f = q => { if (!q.isMesh) return; PLA ||= new THREE.MeshStandardMaterial({ color: 0x4a8a40, roughness: .27, metalness: 0, normalMap: q.material.normalMap || null, normalScale: new THREE.Vector2(.55, .55), envMapIntensity: 2.4, emissive: 0x07140a }); q.material = q.userData.m = PLA; }; return f(m); };

// couleurs et profondeur de champ propres à chaque décor du complot
const IMAGE = (o, foy) => ({ film: 0, air: 0, vig: .62, halo: o === 'monde' ? .10 : .16, ray: .013, ks: 1.0, kc: .30, ech: o === 'conseil' || o === 'dortoir' ? K : .01, ...(o === 'conseil' ? { loin: [foy * 1.7 + 20, foy * 5 + 150] } : { loin: [5e3, 9e3] }) });
const decor = (g, o, su) => { const d = new DECORS[o](su), r = g.r; d.g.visible = false; g.scene.add(d.g); d.g.updateMatrixWorld(true); d.g.traverse(m => { for (const u of Object.values(m.material?.uniforms || {})) u.value?.isTexture && r.initTexture(u.value); m.material?.map && r.initTexture(m.material.map); }); return d; };
export class Film2 extends Film {
  get dec0() { return this.dec1; }
  constructor(g, intro) {
    super(g, intro); CARTE.r = g.r; const S = this.S = SCENES[g.mi.key], m = this.R.morel.m; this.SP = S.plans; this.z = new Map(); this.P = v3(); this.A = v3(); this.fv = 40; this.ro = 0; this.d = this.dir; this.side = v3(-this.d.z, 0, this.d.x); this.n = this.L.length - 1; this.foy0 = g.flash.distance;
    if (S.bras) m.rig.hl.traverse(q => { if (q.userData.hand) plastique(q); }); if (S.bras > 1) m.p.ForeArmL.traverse(plastique); if (S.bras > 2) m.p.UpperArmL.traverse(q => { if (!q.name.startsWith('Team')) plastique(q); });
    // le bras levé, main ouverte devant soi
    this.lv = 0; const mo = this.R.morel, dirQ = (x, y, z) => Q().setFromUnitVectors(v3(0, -1, 0), v3(x, y, z).normalize()), h0 = dirQ(-.10, -.90, -.42), a0 = dirQ(.30, .42, -.86); mo.plie = r => { const k = smooth(0, 1, this.lv); if (k < .01) return; r.q[3].slerp(h0, k); r.q[5].slerp(a0, k); r.q[13].slerp(a0.clone().multiply(Q().setFromAxisAngle(Y, .5 + .12 * Math.sin((this.u || 0) * 2.6) * (this.dg || 0))), k); };
    // les décors du complot utiles à ce film, préparés d'avance, cachés
    this.DC = {}; for (const n in S.plans) { const p = S.plans[n]; if (p.o) { const k = p.cl = p.o + (p.su || ''); this.DC[k] ||= decor(g, p.o, p.su); } }
    S.debut?.(this);
  }
  // ---------- décor ajouté ----------
  equipe() { const g = this.g; this.K4 = [0, 1, 2, 3].map(i => { const o = Object.create(g.my), met = v => { for (const k in v) Object.defineProperty(o, k, { value: v[k], writable: true, enumerable: true, configurable: true }); }; met({ cl: 'soldat', w: 0, W: { rl: 2 }, kind: 'photo', fige: i, slot: i, kit: { g: [0, 2], s: ['origine', 'origine'], c: 'soldat' }, vis: v3(), v: v3(), yaw: 0, pitch: 0, eye: R.EYE, crouch: 0, prone: 0, slide: 0, sprint: 0, ads: 0, reload: -1, grounded: true, glide: false, aimYaw() { return this.yaw; }, aimPitch: () => 0, att: 'garde', reg: [0, 0] }); const m = new Soldier(o, g.scene); m.ghost(false); m.o = o; m.g.visible = false; return m; }); }
  // l'équipe Deux avance en file, lampe au poing
  quatre(w, a, b, fige) { const L = [[0, 0], [-.95, -.9], [.9, -1.1], [.05, -2.0]], ya = Math.atan2(-this.d.x, -this.d.z), k = fige ? 1 : smooth(0, 3.2, w), m0 = this.sur(this.n * lerp(a + .12, b, k)); this.K4.forEach((m, i) => { const [s, z] = L[i], p = m0.clone().addScaledVector(this.side, s).addScaledVector(this.d, z + (i % 2 ? .3 : 0)), h = this.g.world.ray(p.clone().add(v3(0, 1.2, 0)), v3(0, -1, 0), 3); if (h) p.copy(h.p); const tour = fige ? smooth(.1 + i * .08, .6 + i * .08, w) * Math.PI : 0; m.g.visible = true; m.o.vis.copy(p); m.o.yaw = ya + tour + Math.sin(this.u * .7 + i * 2) * .12; m.o.reg = [0, i % 2 ? .4 : -.4]; m.o.att = k < 1 ? 'patrouille' : 'garde'; m.o.v.copy(this.d).multiplyScalar(k < 1 ? 1.1 : 0); m.pose(this.dt); m.g.updateMatrixWorld(true); }); const f = this.g.flash; f.color.set(0xffdca8); f.distance = 16; f.position.copy(m0).addScaledVector(this.d, 1.5).add(v3(0, 1.7, 0)); f.intensity = 34 * (.9 + .1 * Math.sin(this.u * 23)); this.fl = true; }
  // des soldats en ligne, à contre-jour, qui attendent l'équipe Deux ; t : depuis combien de temps ils tirent
  autres(w, t = -1) {
    if (!this.K5) { const k = this.K4; this.equipe(); this.K5 = this.K4; this.K4 = k; const n = new Map(); for (const m of this.K5) m.g.traverse(q => { if (!q.isMesh || Array.isArray(q.material)) return; let c = n.get(q.material); if (!c) { c = q.material.clone(); c.color?.set(0x0b0d10); n.set(q.material, c); } q.material = c; }); } const c = this.sur(this.n * .42).addScaledVector(this.d, 4.6), y = Math.atan2(this.d.x, this.d.z), f = this.g.flash;
    this.K5.forEach((m, i) => { const p = c.clone().addScaledVector(this.side, (i - 1.5) * 1.15).addScaledVector(this.d, Math.abs(i - 1.5) * .35), h = this.g.world.ray(p.clone().add(v3(0, 1.2, 0)), v3(0, -1, 0), 3); if (h) p.copy(h.p); m.g.visible = true; m.o.vis.copy(p); m.o.yaw = y; m.o.reg = [0, 0]; m.o.att = undefined; m.o.ads = smooth(1.2 + i * .15, 2.0 + i * .15, w); m.o.v.set(0, 0, 0); m.pose(this.dt); m.g.updateMatrixWorld(true); });
    const tir = t > this.dT && (t - this.dT) % .11 < .055, i = Math.floor(t / .11) % 4; if (tir) { f.color.set(0xffc070); f.distance = 14; f.position.copy(c).addScaledVector(this.side, (i - 1.5) * 1.15).addScaledVector(this.d, -.9).add(v3(0, 1.35, 0)); f.intensity = 90; } else { f.color.set(0xbfd8ff); f.distance = 22; f.position.copy(c).addScaledVector(this.d, 2.6).add(v3(0, 2.3, 0)); f.intensity = 95 * smooth(0, .5, w); } this.fl = true;
  }
  get dT() { const q = this.F.dit.find(q => q.q === 'kessler' && q.t > this.C.feu); return q ? q.t + q.d - this.C.feu - .15 : 2; }
  table() { const t = this.tb = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x23282c, metalness: .7, roughness: .45 }), b = (x, y, z, w, h, d) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; t.add(q); }; b(0, .90, 0, 1.7, .04, .62); for (const x of [-.8, .8]) for (const z of [-.26, .26]) b(x, .44, z, .04, .88, .04); const p = plaques(.17); p.position.set(0, .922, 0); t.add(p); t.position.set(-3.2, 0, -8.93); t.visible = false; this.i.r.add(t); }
  // ---------- bêtes ----------
  bete(id, T, p, d, st, vit, o = {}) { const W = this.g.world; let s = this.z.get(id); if (!s || s.T !== T) this.z.set(id, s = this.bug(T, id)); const h = W.ray(p.clone().add(v3(0, 1.1, 0)), v3(0, -1, 0), 2.6), q = p.clone(); if (h) q.y = h.p.y; if (o.vol) q.y += o.vol; s.p.copy(q); s.v.copy(d).multiplyScalar(vit); this.face(s, d, o.haut || o.vol || !h ? Y : h.n); if (s.st !== st) { s.st = st; s.stT = 0; } s.stT += this.dt; s.look = o.look; s.k = o.k ?? 1; this.vus.push(s); return s; }
  essaim(T, n, w, r, h) { const c = this.g.world.sect ? this.g.my.p : v3(0, this.g.my.p.y, 0); for (let i = 0; i < n; i++) { const a = i * 2.4 + w * (.5 + .1 * (i % 3)) * (i % 2 ? 1 : -1), R_ = r * (.5 + .5 * ((i * 7) % 5) / 5) + 3, p = c.clone().add(v3(Math.cos(a) * R_, h + Math.sin(w * 1.3 + i) * .9 + i % 4, Math.sin(a) * R_)), s = i % 2 ? 1 : -1; let b = this.z.get(200 + i); if (!b) this.z.set(200 + i, b = this.bug(T, 200 + i)); b.p.copy(p); const d = v3(-Math.sin(a) * s, 0, Math.cos(a) * s); b.v.copy(d).multiplyScalar(4); this.face(b, d, Y); b.st = 'fly'; b.stT += this.dt; this.vus.push(b); } }
  betes(Z, dt) { Z.nuit = Math.max(Z.nuit, this.PL?.yeux || 0); super.betes(Z, dt); }
  // ---------- nuit ----------
  sombre(o) {
    const g = this.g, s = g.scene, r = this.n0; if (r) { NOIR.value = r.n; s.backgroundIntensity = r.bg; s.environmentIntensity = r.env; g.sun.intensity = r.sun; g.sun.color.copy(r.c); if (r.fc && s.fog) { s.fog.color.copy(r.fc); if ('density' in s.fog) s.fog.density = r.fd; } this.n0 = null; } if (!o) return;
    const [k, e] = o, q = (1 - k) ** 2, b = this.n0 = { n: NOIR.value, bg: s.backgroundIntensity, env: s.environmentIntensity, sun: g.sun.intensity, c: g.sun.color.clone(), fc: s.fog?.color.clone(), fd: s.fog?.density }; NOIR.value = lerp(.02, 1, q) + e * .3; s.backgroundIntensity = b.bg * (lerp(.006, 1, q) + e * .2); s.environmentIntensity = b.env * (lerp(.03, 1, q) + e * .25); g.sun.intensity = b.sun * (lerp(.012, 1, q) + e * .16); g.sun.color.lerp(LUNE, k); if (s.fog) { s.fog.color.lerp(NUIT, Math.min(k * 1.6, 1)).lerp(LUNE, e * .05); if ('density' in s.fog) s.fog.density = Math.max(b.fd, .012); }
  }
  get image() { if (this.dec) return IMAGE(this.PL.o, this.g.foy); const u = this.u, lab = this.PL?.l && u < this.D + 10.8, x = !this.PL?.l, q = smooth(this.D + 10.8, this.D + 12.9, u), n = this.n0 ? 1 : 0; return u > this.D ? { film: q, vig: lerp(.62, .42, q), halo: lerp(.13, .08, q), ray: .015, ks: lerp(1.08, 1.06, q), kc: lerp(.40, .30, q) } : { ...(lab ? { ech: K, haze: .011, avant: this.dec0.sol.avant } : {}), film: 0, vig: .62, halo: n ? .22 : .13, ray: this.ray || .015, ks: n ? .8 : x ? .92 : 1.08, kc: x ? .52 : .40 }; }
  nomme(q) { return q.q !== 'vasseur' || !!this.SP[this.nomP.findLast(n => q.t >= this.C[n] - .3)]?.l; }
  // ---------- image par image ----------
  // répétition : chaque plan est dessiné une fois pendant le noir du début, le son arrêté. Images, matières et ombres sont déjà prêtes quand la caméra y arrive
  prepare() {
    if (this.pret1) return; super.prepare(); const g = this.g, bs = this.bs, f = g.foy, t0 = performance.now(); this.bs = null; const nf = []; this.i.r.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; nf.push(o); } });
    try { for (const n of [...this.nomP].reverse()) { this.tick(.001, this.C[n] + Math.min(.6, (this.SP[n].titre ? .5 : 1)) - this.D); this.cam(g.cam); const Z = g.mi.zoo; Z.nuit = 0; Z.begin(); this.betes(Z, .001); Z.end(); g.scene.updateMatrixWorld(); g.image(); } } catch (e) { this.rep_err = e; }
    for (const o of nf) o.frustumCulled = true; this.bs = bs; this.pl0 = this.qd = this.sa = undefined; this.st.style.opacity = this.da.style.opacity = this.ti.style.opacity = 0; g.foy = f; this.vus = []; this.rep_ms = Math.round(performance.now() - t0);
  }
  tick(dt, t) {
    this.prepare(); const u = this.u = t + this.D, C = this.C, L = this.nomP, i = Math.max(L.findLastIndex(n => u >= C[n]), 0), pl = L[i], a = C[pl], b = L[i + 1] ? C[L[i + 1]] : this.D, I = this.i, g = this.g, w = this.w = u - a, P0 = this.SP[pl], P = this.PL = P0.titre && w > 1 ? this.SP[L[i + 1]] : P0, lab = !!P.l; this.dt = dt; this.k = clamp(w / (b - a), 0, 1); this.plan = i; this.nom = pl; this.neuf = this.pl0 !== P; this.pl0 = P; if (lab !== this.lab0) for (const w of g.mi.zoo.ver?.L.values() ?? []) w.m.visible = w.h.visible = false; this.lab0 = lab;
    const dc = this.dec = P.o ? this.DC[P.cl] : null; for (const k in this.DC) this.DC[k].g.visible = this.DC[k] === dc; this.rep = dc ? dc.g : null; if (dc) dc.tick(u, P === P0 ? w : 0, P === P0 ? this.k : 0, P.v); this.air(lab, dc);
    this.sombre(null); if (this.fl) { g.flash.intensity = 0; g.flash.distance = this.foy0; this.fl = false; } I.brume(lab || !!dc); I.r.visible = lab; if (P.nuit) this.sombre(P.nuit); this.vus = []; this.bs?.cale(u); this.textes(u);
    const ent = P0.ent ?? 0; this.noir.style.opacity = P0.titre || P0.noir ? 1 : Math.max(ent ? 1 - smooth(a + (i ? 0 : .3), a + ent, u) : 0, P0.sort ? smooth(b - P0.sort, b - .02, u) : 0);
    this.ti.style.opacity = P0.titre ? smooth(a + .35, a + .5, u) * (1 - smooth(b - .8, b - .1, u)) : 0; const ca = P0.carte; if (ca && this.sa !== ca) { this.sa = ca; const H = { salle: ['Section 9', _t('Laboratoire, salle de réduction')], veille: [_t('Hier, 23 h 10'), _t('Bureau, premier étage')], conseil: [_t('Le Conseil'), _t('Lieu inconnu')], dortoir: ['Site 12', _t('Soixante mètres sous la ville')], lieu: [this.h.quand, this.h.lieu] }[ca]; this.da.firstChild.textContent = H[0]; this.da.lastChild.textContent = H[1]; } this.da.style.opacity = ca ? smooth(a + .7, a + 1.5, u) * (1 - smooth(b - .7, b - .1, u)) : 0;
    for (const m of [...this.K4 || [], ...this.K5 || []]) m.g.visible = false; if (this.tb) this.tb.visible = !!P.tb;
    if (lab) this.labo(dt, u, P); else { for (const w in this.R) this.R[w].m.g.visible = false; this.q.visible = false; for (const o of I.L) if (o.m) o.m.g.visible = false; P.b?.(this, P === P0 ? w : 0); }
    I.poste(dt, lab); if (!lab) COUPE.value = 1e6; else if (P.seul) for (const o of I.L) { if (o.m) o.m.g.visible = false; } else this.joueurs(dt, u, pl); if (P.machine) this.machine(P.machine);
  }
  // poussières en suspension : dans la lumière du laboratoire, et autour de ce que regarde la caméra dans les plans d'insectes
  air(lab, dc) { const h = this.g.r.domElement.height, p = this.pou, c = this.g.cam; if (lab) this.dec0.tick(this.u, h); p.visible = !lab && !dc; if (!p.visible) return; p.material.uniforms.t.value = this.u; p.material.uniforms.h.value = h * .55; const d = c.getWorldDirection(v3()).multiplyScalar(this.g.foy || 2); p.position.copy(c.position).add(d); p.position.set(Math.round(p.position.x / 3) * 3, Math.round((p.position.y - .8) / 2) * 2, Math.round(p.position.z / 3) * 3).add(v3(-.3, 0, 3)); }
  // la reine des fourmis, seule dans la machine, le jour du premier essai
  machine(e) { const k = this.k, T = e === 1 ? REINE1 : REINE2, s = e === 1 ? .30 : lerp(.30, 1.25, smooth(.1, 1, k)) + .02 * Math.sin(this.u * 31) * k, p = this.i.r.localToWorld(v3(0, .31, 0)), z = this.bete(300 + e, T, p, v3(0, 0, -1).applyAxisAngle(Y, this.i.ry + .5), e === 2 && k > .35 ? 'roar' : 'walk', e === 2 ? 6 : 0, { haut: 1 }); z.p.copy(p); z.k = s * K / T.hl * .5; const f = this.g.flash; f.color.set(e === 1 ? 0x7fe4ff : 0xb890ff); f.distance = 120; f.position.copy(this.i.r.localToWorld(v3(0, 1.9, -.6))); f.intensity = (e === 1 ? 1500 : lerp(1800, 5200, k)) * (.85 + .15 * Math.sin(this.u * 60)); this.fl = true; }
  ou(r) { if (Array.isArray(r)) return r; if (r === 'main') { const p = this.R.morel.m.rig.hl.getWorldPosition(v3()); this.i.r.worldToLocal(p); return [p.x, p.y, p.z]; } const p = this.R[r].m.o.p0; return [p.x, 1.62, p.z]; }
  labo(dt, u, P) {
    const I = this.i, q = this.q, H = this.H, w = this.w; q.visible = P.holo !== 0; if (q.visible) { H.p.copy(q.localToWorld(v3(0, .62, 0))); if (H.T.fly) H.p.y += 6; this.face(H, v3(0, 0, -1).applyAxisAngle(Y, I.ry + .9 + u * .3), Y); H.v.set(0, 0, 0); H.st = Math.sin(u * .9) > .55 && H.T.sp !== 'ver' ? 'roar' : 'walk'; H.stT = u; this.vus.push(H); } I.holoTick(this.holo, u);
    const val = x => typeof x === 'function' ? x(w) : x, mar = this.nom === 'marche';
    for (const n in this.R) {
      const a = this.R[n], m = a.m, S = P.a[n]; m.g.visible = !!S; if (!S) continue; const o = m.o, va = mar && (n === 'morel' || n === 'vasseur' && P.avec), e = va ? Math.max(w - (n === 'morel' ? .9 : 1.5), 0) : 0, dit = this.parle(n, u); o.p0 = v3(S.p[0] - e * (n === 'morel' ? .55 : .15) * (P.avec && n === 'morel' ? -.1 : 1), 0, S.p[1] + e * .95); o.y0 = va ? lerp(S.y, Math.PI + (n === 'morel' ? .1 : .05), smooth(.3, 1.3, w - (n === 'morel' ? 0 : .6))) : S.y;
      const ge = va && w > (n === 'morel' ? .2 : .8) ? 'marche' : val(S.g) || (dit ? 'parle' : 'debout'); a.geste(ge, this.neuf ? .01 : .7); a.vit = ge === 'marche' ? .85 : S.vi ?? .82; const r = val(S.r); if (ge === 'marche') a.regard(0, 0); else if (r) this.vers(n, ...this.ou(r)); else a.regard(0, -.3); if (this.neuf) { a.ry = a.ny || 0; a.rp = a.np || 0; }
      if (n === 'morel') { const c = mar ? 0 : S.leve || 0; this.lv = this.neuf ? c : lerp(this.lv, c, damp(4, dt)); this.dg = S.doigts || 0; }
      o.vis.copy(I.r.localToWorld(o.p0.clone())); o.yaw = I.ry + o.y0; o.att = 'garde'; m.pose(dt); a.joue(dt, dit, u); vivant(m, dt); m.g.scale.setScalar(m.s * K); m.g.updateMatrixWorld(true);
    }
    this.eclaire(P, u);
  }
  eclaire(P, u) {
    for (let i = 0; i < 4; i++) this.projo(i); const cle = ([w, c1, c2, s]) => { const p = this.R[w].m.o.p0, y = this.R[w].m.o.y0, f = v3(-Math.sin(y), 0, -Math.cos(y)), d = v3(f.z, 0, -f.x).multiplyScalar(s), P = p.clone().addScaledVector(f, 2.6).addScaledVector(d, 1.9), B = p.clone().addScaledVector(f, -2.4).addScaledVector(d, -1.5), v = w === 'vasseur'; this.projo(2, [P.x, 3.0, P.z], [p.x, 1.45, p.z], c1, v && !this.tb?.visible ? 1.7 : 4.2, .34); this.projo(3, [B.x, 3.1, B.z], [p.x, 1.45, p.z], c2, v ? 3.4 : 7, .40); };
    if (P.lu === 'table') { this.projo(2, [-3.0, 3.2, -9.9], [-3.2, .92, -8.93], [1, .86, .66], 6.5, .30); this.projo(1, null, null, null, 1.2); } else if (P.lu) cle(P.lu);
    // alarme : la salle bat en rouge, les visages gardent un filet de lumière froide
    if (this.S.alarme) { const b = .35 + .65 * Math.max(0, Math.sin(u * 3.35)) ** 1.5; this.projo(0, null, null, [1, .10, .05], 6.5 * b); this.projo(1, null, null, [1, .16, .08], 7 * b); this.projo(3, null, null, [1, .10, .05], 5 * b); const w = this.nom === 'marche' ? null : ['vasseur', 'morel', 'aubry'].find(n => this.CI?.[0] === n); if (w) { const p = this.R[w].m.o.p0, y = this.R[w].m.o.y0; this.projo(2, [p.x - Math.sin(y) * 2.4 - Math.cos(y) * 1.6, 2.8, p.z - Math.cos(y) * 2.4 + Math.sin(y) * 1.6], [p.x, 1.5, p.z], [.62, .84, 1], w === 'vasseur' ? 1.3 : 2.6, .34); } }
  }
  suite(dt, t) { if (!this.pret2) { this.pret2 = true; this.dec = this.rep = null; this.pou.visible = false; for (const k in this.DC) this.DC[k].g.visible = false; this.sombre(null); this.lv = 0; const a = this.R.aubry; a.m.o.p0 = v3(PA[0], 0, PA[1]); a.m.o.y0 = Math.PI; if (this.tb) this.tb.visible = false; for (const m of [...this.K4 || [], ...this.K5 || []]) m.g.visible = false; if (this.fl) { this.g.flash.intensity = 0; this.g.flash.distance = this.foy0; this.fl = false; } } return super.suite(dt, t); }
  // ---------- caméra ----------
  loc(a, b) { const r = this.rep || this.i.r; r.localToWorld(this.P.set(...a)); r.localToWorld(this.A.set(...b)); }
  libre(l, o = this.A) { const e = this.P.clone().sub(o), m = e.length(), h = this.g.world.ray(o, e.divideScalar(m), m + .4); if (h) this.P.copy(o).addScaledVector(e, Math.max(h.d - .35, l)); }
  gros(q, dist, a, h, dx = 0, vise = 1.6) { const p = this.R[q].m.o.p0, y = this.R[q].m.o.y0 + a, f = v3(-Math.sin(y), 0, -Math.cos(y)), s = v3(f.z, 0, -f.x); this.CI = [q]; this.loc([p.x + f.x * dist, h, p.z + f.z * dist], [p.x + s.x * dx, vise, p.z + s.z * dx]); }
  // par-dessus l'épaule de q, vers le visage de r
  epaule(q, r, s, rec, ec) { const a = this.R[q].m.o.p0, b = this.R[r].m.o.p0, d = b.clone().sub(a).setY(0).normalize(), l = v3(d.z, 0, -d.x).multiplyScalar(s * ec), P = a.clone().addScaledVector(d, -rec).add(l); this.CI = [r]; this.loc([P.x, 1.68, P.z], [b.x + l.x * .25, 1.56, b.z + l.z * .25]); }
  main(dist, az, h, dy = 0) { const m = this.ou('main'), y = this.R.morel.m.o.y0 + az, f = [-Math.sin(y), -Math.cos(y)]; this.CI = ['morel']; this.loc([m[0] + f[0] * dist, m[1] + h, m[2] + f[1] * dist], [m[0], m[1] + dy, m[2]]); }
  cam(c) {
    const P = this.PL, u = this.u; this.ro = 0; this.fv = 40; this.ray = .016; this.CI = null; const f = this.SP[this.nom]; if (f.c) f.c(this, this.k, this.w); else if (P?.c) P.c(this, 0, 0); else if (!P?.l && !P?.o) { this.A.copy(this.sur(1)); this.P.copy(this.A).add(v3(3, 2, 3)); }
    this.g.foy = this.P.distanceTo(this.A); c.position.copy(this.P); c.up.copy(Y); c.lookAt(this.A); if (this.ro) c.rotateZ(this.ro); if (Math.abs(c.fov - this.fv) > .01) { c.fov = this.fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  remove() { CARTE.r = null; this.sombre(null); if (this.fl) { this.g.flash.intensity = 0; this.g.flash.distance = this.foy0; } for (const m of [...this.K4 || [], ...this.K5 || []]) m.remove(); for (const k in this.DC) jette(this.DC[k]); this.tb?.removeFromParent(); super.remove(); }
}
const REINE1 = T_('reine', { c: 0xb09078 }), REINE2 = T_('imperatrice');

// ---------- les fins ----------
const FINS = {
  // la reine, morte ; sous son ventre, un numéro de série
  fourmis: { g: 'genou', pres: 4.2, b: f => { f.bete(1, TYPES.reine, f.lieu(f.libre0 * .5 + 1.7), f.dv.clone().applyAxisAngle(Y, 1.2), .4); }, r: () => [.05, -.25], c: (f, k) => { const q = f.L[0], s = v3(-f.dv.z, 0, f.dv.x); f.P.copy(q.p).addScaledVector(f.dv, lerp(-2.4, -1.8, k)).addScaledVector(s, lerp(-1.7, -1.1, k)).add(v3(0, lerp(1.0, 1.35, k), 0)); f.A.copy(q.p).addScaledVector(f.dv, 1.9).add(v3(0, .7, 0)); f.fv = 44; }, dec: [{ o: 'gravure', de: 3, a: 3, av: .7, ap: 1.4, v: {}, p: [[-.4, .02, 2.75], [.10, -.02, 2.35], [-.06, -.06, 0], [.02, -.06, 0], 36] }] },
  // le grand mâle, mort, et les marques sur sa carapace
  cafard: { g: 'genou', pres: 4.6, b: (f, x) => { f.bete(1, CAFM, f.lieu(f.libre0 * .5 + 1.9), f.dv.clone().applyAxisAngle(Y, 1.35), .35); }, r: x => [.05, -.2], c: (f, k, x) => { const q = f.L[0], s = v3(-f.dv.z, 0, f.dv.x); f.P.copy(q.p).addScaledVector(f.dv, lerp(-2.3, -1.7, k)).addScaledVector(s, lerp(1.7, 1.1, k)).add(v3(0, lerp(1.0, 1.35, k), 0)); f.A.copy(q.p).addScaledVector(f.dv, 2.0).add(v3(0, .75, 0)); f.fv = 44; } },
  // quatre plaques, posées en ligne, bien droites
  araignee: { g: 'genou', pres: 2.4, debut: f => { const p = f.pq = plaques(.34), q = f.L[0]; const o = f.lieu(1.35); p.position.copy(o); p.position.y += (f.g.world.leve?.(o) || 0) + .02; p.rotation.y = q.y + Math.PI; f.vuS = visible(f.g, o); if (f.vuS !== null) p.position.y = f.vuS + .012; f.g.scene.add(p); }, r: () => [0, -.42], c: (f, k) => { const s = v3(-f.dv.z, 0, f.dv.x), o = f.lieu(1.35), z = smooth(.35, .85, k); f.P.copy(o).addScaledVector(s, lerp(-1.1, .7, k)).addScaledVector(f.dv, lerp(.75, 1.7, z)).add(v3(0, lerp(.42, 1.15, z), 0)); f.A.copy(o).addScaledVector(f.dv, lerp(0, -.75, z)).addScaledVector(s, lerp(-.45, 0, k)).add(v3(0, lerp(.02, .38, z), 0)); f.fv = lerp(34, 44, z); } },
  // il regarde au loin : derrière lui, tout le décor
  guepes: { g: 'debout', loin: 1, haut: 1, soleil: 1, r: (x) => [.12 * Math.sin(x * .8), .10], c: (f, k) => { const q = f.L[0], s = v3(-f.dv.z, 0, f.dv.x); f.P.copy(q.p).addScaledVector(f.dv, -lerp(1.5, 3.4, smooth(0, 1, k))).addScaledVector(s, .55).add(v3(0, lerp(1.75, 2.5, k), 0)); f.A.copy(q.p).addScaledVector(f.dv, 8).add(v3(0, .9, 0)); f.fv = 48; } },
  // la terre tremble encore
  ver: { g: 'genou', r: (x, f) => [.9 * smooth(f.av0 - 3.2, f.av0 - 2.4, x), -.3 + .4 * smooth(f.av0 - 3.2, f.av0 - 2.4, x)], c: (f, k, x) => { const q = f.L[0], a = q.y + Math.PI + lerp(-.9, -.5, k), F_ = v3(Math.sin(a), 0, Math.cos(a)); f.A.copy(q.p).add(v3(0, lerp(.35, .8, k) + f.trapu * lerp(.35, .1, k), 0)); f.P.copy(q.p).addScaledVector(F_, lerp(2.0, 1.7, k) + f.trapu * .9).add(v3(0, lerp(.25, .6, k), 0)); f.fv = 42; }, dec: [{ o: 'dortoir', de: 1, a: 3, av: .25, ap: 1.2, v: {}, p: [[-1.2, 1.5, 7.5], [.9, 4.6, 7.5], [-2.2, .7, 2], [0, 1.6, -24], 44] }] },
  // toutes mortes, toutes tournées du même côté
  invasion: { g: 'debout', loin: 1, plat: 1, debut: f => { const W = f.g.world, o = f.L[0].p, T = [TYPES.ouvriere, TYPES.nymphe, TYPES.araigneau, TYPES.soldat, TYPES.guepe, NOIRE]; f.morts = W.goodL.map(i => W.pos(i)).filter(p => { const e = p.clone().sub(o), l = e.length(); return l > 1.7 && l < 17 && Math.abs(e.y) < .8 && e.dot(f.dv) > l * .45; }).filter((_, i) => i % 3 === 0).reduce((L, p) => (L.length < 30 && L.every(q => q.distanceTo(p) > 1.45) ? [...L, p] : L), []).map((p, i) => [p, T[i % T.length]]); }, b: f => f.morts.forEach(([p, T], i) => f.bete(10 + i, T, p, f.dv, .25 + .2 * Math.sin(i * 5))), r: () => [0, 0], c: (f, k) => { const q = f.L[0], s = v3(-f.dv.z, 0, f.dv.x); f.P.copy(q.p).addScaledVector(f.dv, -lerp(2.0, 3.6, smooth(0, 1, k))).addScaledVector(s, -.8).add(v3(0, lerp(1.4, 3.6, smooth(0, 1, k)), 0)); f.A.copy(q.p).addScaledVector(f.dv, 5).add(v3(0, .5, 0)); f.fv = 48; } },
  // l'aube : ils écoutent
  jardin: { g: 'debout', loin: 1, plat: 1, soleil: -1, r: (x, f) => { const k = smooth(4.4, 5.6, x); return [.5 * k, .15 + .35 * k]; }, c: (f, k) => { const q = f.L[0], a = q.y + Math.PI + lerp(.75, .2, smooth(0, 1, k)), F_ = v3(Math.sin(a), 0, Math.cos(a)); f.A.copy(q.p).add(v3(0, lerp(1.45, 1.7, k), 0)); f.P.copy(q.p).addScaledVector(F_, lerp(1.6, 3.4, smooth(0, 1, k))).add(v3(0, lerp(1.35, .75, k), 0)); f.fv = 40; }, dec: [{ o: 'ecrans', su: 'preuve', de: 1, a: 1, av: .2, ap: .7, v: {}, p: [[.3, 1.3, 4.0], [.2, 1.33, 4.7], [0, 1.36, 0], [0, 1.36, 0], 44] }, { o: 'conseil', de: 5, a: 5, av: .3, ap: .7, v: { nuit: 1 }, p: [[.3, 1.5, 6.4], [.15, 1.45, 5.7], [0, 1.45, -4], [0, 1.5, -5], 40] }] }
};
export class FilmFin2 extends FilmFin {
  constructor(g) {
    super(g); const S = this.S = FINS[g.mi.key], q = this.L[0]; this.av0 = this.av; this.z = new Map(); this.P = v3(); this.A = v3(); this.fv = 40; if (!q || !S) { this.S = null; return; }
    // une direction dégagée, sur un sol plat
    const W = g.world, vue = (p, l) => { let b = 0, a = 0; for (let i = 0; i < 16; i++) { const x = i * .3927, d = W.ray(p, v3(-Math.sin(x), .04, -Math.cos(x)).normalize(), l)?.d ?? l; if (d > b) { b = d; a = x; } } return [b, a]; };
    const so = g.sd.clone().negate(), G_ = W.goodL.map(i => W.pos(i)), plats = p => { let n = 0; for (let i = 0; i < G_.length; i += 5) { const q = G_[i]; if (Math.abs(q.y - p.y) < .5 && Math.abs(q.x - p.x) < 11 && Math.abs(q.z - p.z) < 11) n++; } return n; };
    // un point haut, à ciel ouvert, d'où l'on voit loin
    if (S.haut || S.plat) { let n = -1, P = null; const C = W.goodL.map(i => W.pos(i)).filter((_, i) => i % 7 === 0).sort((a, b) => S.haut ? b.y - a.y : 0).filter((_, i, L) => S.haut ? i < 160 : i % Math.ceil(L.length / 160) === 0); for (const p of C) { const o = p.clone().add(v3(0, 1.5, 0)); if (W.ray(o, Y, 30) || S.plat && W.ray(o, so, 60) || S.plat && [0, 1, 2, 3, 4, 5, 6, 7].some(i => W.ray(p.clone().add(v3(0, .9, 0)), v3(Math.sin(i * .785), 0, Math.cos(i * .785)), 3.4))) continue; const v = S.haut ? vue(o, 60)[0] + p.y * 2 : plats(p) + vue(o, 60)[0] * .4; if (v > n) { n = v; P = p; } } if (P) { q.p = P; this.c.copy(P); const [d, a] = vue(P.clone().add(v3(0, 1.4, 0)), 14); this.a = Math.atan2(-Math.cos(a), -Math.sin(a)); this.dist = clamp(d - .6, 2.5, 7); } }
    let b = -1; for (let i = 0; i < 24; i++) { const a = i * .2618, d = v3(-Math.sin(a), 0, -Math.cos(a)), l = Math.min(W.ray(q.p.clone().add(v3(0, S.loin ? 1.5 : .8, 0)), d, S.loin ? 60 : 9)?.d ?? (S.loin ? 60 : 9), S.loin ? 60 : 9), h = W.ray(q.p.clone().addScaledVector(d, S.pres ?? 2).add(v3(0, 1.4, 0)), v3(0, -1, 0), 3), n = l - (h ? Math.abs(h.p.y - q.p.y) * 14 : 30), r = Math.min(W.ray(q.p.clone().add(v3(0, 1.2, 0)), d.clone().negate(), 4)?.d ?? 4, 4); if (n + r > b) { b = n + r; q.y = a; this.dv = d; this.libre0 = l; } }
    // face à la fenêtre
    if (S.soleil) { const d = v3(g.sd.x, 0, g.sd.z).multiplyScalar(S.soleil).normalize(); q.y = Math.atan2(-d.x, -d.z); this.dv = d; }
    this.ac.c = this.ac.c0 = S.g; S.debut?.(this);
    // plans ailleurs, calés sur les répliques : du début de l'une à la fin de l'autre
    const D = this.F.dit.filter(q => q.fin); this.DC = (S.dec || []).map(o => { const d = decor(g, o.o, o.su); g.im ? g.im.avant(() => g.r.compile(d.g, g.cam, g.scene)) : g.r.compile(d.g, g.cam, g.scene); return { ...o, d, t0: D[o.de].t - o.av, t1: Math.min(D[o.a].t + D[o.a].d + o.ap, this.av0) }; });
  }
  // on quitte la mission le temps d'un plan, puis on y revient
  ailleurs(c) { c ||= undefined; const g = this.g, W = g.world.group; if (c === this.cu) return; if (!this.cu && c) this.av1 = { bg: g.scene.background, v: [...g.fighters.values()].map(f => [f.model?.g, f.model?.g.visible]) }; if (this.cu) this.cu.d.g.visible = false; this.cu = c; W.visible = !c; if (c) { c.d.g.visible = true; g.scene.background = null; } else { g.scene.background = this.av1.bg; for (const [o, v] of this.av1.v) if (o) o.visible = v; } }
  get image() { return this.cu ? IMAGE(this.cu.o, this.g.foy) : undefined; }
  lieu(r) { const p = this.L[0].p.clone().addScaledVector(this.dv, r), h = this.g.world.ray(p.clone().add(v3(0, 1.4, 0)), v3(0, -1, 0), 3); return h ? h.p.clone() : p; }
  bete(id, T, p, d, curl = 0) { let s = this.z.get(id); if (!s) { this.z.set(id, s = { T, id, p: v3(), q: Q(), v: v3(), st: 'walk', stT: 0, k: 1, dead: true, curl, ph: (id * .37) % 1 }); const h = this.g.world.ray(p.clone().add(v3(0, 1.2, 0)), v3(0, -1, 0), 3), n = h?.n || Y, z = d.clone().negate().addScaledVector(n, d.dot(n)).normalize(), x = n.clone().cross(z).normalize(); s.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z)); s.p.copy(h ? h.p : p); s.p.y -= T.sp === 'cafard' ? .55 * T.s : T.sp === 'fourmi' ? .22 * T.s : .5 * T.s; } this.vus.push(s); }
  betes(Z, dt) { if (!this.S?.b || this.cu) return; this.vus = []; this.S.b(this, this.x); for (const s of this.vus) Z.draw(s, dt, this.g.world, true, false); }
  tick(dt) { super.tick(dt); if (!this.S) return; if (this.x < this.av0 && this.ac) { const [y, p] = this.S.r(this.x, this); this.ac.regard(y, p); } const x = this.x, c = this.DC?.find(q => x >= q.t0 && x < q.t1) || null; this.ailleurs(c); if (c) { for (const f of this.g.fighters.values()) if (f.model) f.model.g.visible = false; if (this.pq) this.pq.visible = false; c.d.tick(x + 40, x - c.t0, (x - c.t0) / (c.t1 - c.t0), c.v); } else if (this.pq) this.pq.visible = true; }
  cam(c) {
    if (!this.S || this.x >= this.av0) { super.cam(c); return; } const cu = this.cu; if (cu) { const k = clamp((this.x - cu.t0) / (cu.t1 - cu.t0), 0, 1), [a, b, d, e, fv] = cu.p, G = cu.d.g; G.localToWorld(this.P.set(...mix(a, b, smooth(0, 1, k)))); G.localToWorld(this.A.set(...mix(d, e, smooth(0, 1, k)))); this.g.foy = this.P.distanceTo(this.A); c.position.copy(this.P); c.up.copy(Y); c.lookAt(this.A); if (Math.abs(c.fov - fv) > .01) { c.fov = fv; c.updateProjectionMatrix(); } c.updateMatrixWorld(); return; } this.S.c(this, this.x / this.av0, this.x); const o = this.L[0].p.clone().add(v3(0, 1.2, 0)), e = this.P.clone().sub(o), l = e.length(), h = this.g.world.ray(o, e.divideScalar(l), l + .3); if (h) this.P.copy(o).addScaledVector(e, Math.max(h.d - .3, .8));
    this.g.foy = this.P.distanceTo(this.A); c.position.copy(this.P); c.up.copy(Y); c.lookAt(this.A); if (Math.abs(c.fov - this.fv) > .01) { c.fov = this.fv; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  remove() { if (this.cu) this.ailleurs(null); for (const c of this.DC || []) jette(c.d); this.pq?.removeFromParent(); super.remove(); }
}

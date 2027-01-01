// Skins d'armes et sets : la peinture est projetée de côté, dans le repère de l'arme, par-dessus les matières d'origine.
import { _t } from './lang.js';
import * as THREE from 'three';
import { WEAPONS, store, pick, rnd } from './core.js'; import { FIGS, okClass } from './classes.js'; import { okAcc, portes } from './accessoires.js';

// ---------- sets : deux armes, un skin pour chacune ----------
export const KITS = [
  { n: _t('Assaut'), g: [0, 2], s: ['origine', 'origine'] },
  { n: 'Raid', g: [1, 2], s: ['origine', 'origine'] },
  { n: _t('Tireur'), g: [3, 1], s: ['origine', 'origine'] },
  { n: _t('Polyvalent'), g: [0, 3], s: ['origine', 'origine'] },
  { n: _t('Éclair'), g: [8, 9], s: ['origine', 'origine'] },
  { n: _t('Chasseur'), g: [10, 11], s: ['origine', 'origine'] },
  { n: _t('Lourd'), g: [12, 4], s: ['origine', 'origine'] },
  { n: _t('Artificier'), g: [13, 1], s: ['origine', 'origine'] }
];
export const okKit = k => {
  const g = Array.isArray(k?.g) ? k.g.slice(0, 2) : [], s = Array.isArray(k?.s) ? k.s : [];
  const ok = (x, i) => typeof x === 'string' && Object.hasOwn(SKINS, x) && !WEAPONS[i].toy ? x : 'origine', a = Array.isArray(k?.a) ? WEAPONS.map((_, i) => ok(k.a[i], i)) : null;
  if (g.length !== 2 || g[0] === g[1] || !g.every(i => Number.isInteger(i) && WEAPONS[i])) return { g: [0, 2], s: ['origine', 'origine'], a: a || WEAPONS.map(() => 'origine'), c: okClass(k?.c), x: okAcc(k?.x) };
  const t = [0, 1].map(i => ok(s[i], g[i])), f = t.find(x => x !== 'origine') || 'origine'; // a : le skin de chaque arme, pour les modes où elles s'achètent
  return { g, s: t, a: a || WEAPONS.map((_, i) => g.includes(i) ? t[g.indexOf(i)] : ok(f, i)), c: okClass(k?.c), x: okAcc(k?.x) };
};

// ---------- dessins ----------
// Toile : l'arme vue de son côté droit, canon à droite. f = distance vers l'avant, y = hauteur (mètres du soldat).
const S = 1700, F0 = -.34, F1 = .80, Y0 = -.19, Y1 = .17, W = Math.round((F1 - F0) * S), H = Math.round((Y1 - Y0) * S);
const px = f => (f - F0) * S, py = y => (Y1 - y) * S;
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const canvas = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const band = (g, c, y0, y1, f0 = F0, f1 = F1) => { g.fillStyle = c; g.fillRect(px(f0), py(y1), (f1 - f0) * S, (y1 - y0) * S); };
// zones laissées brutes : viseur, canon, poignée, plaque de couche (rectangles f0, f1, y0, y1)
const RAW = [
  [[-.4, .8, .0725, .2], [.424, .8, -.2, .2], [-.4, -.297, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]],
  [[-.4, .8, .0735, .2], [.301, .8, -.2, .2], [-.225, -.096, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]],
  [[-.4, .8, .0765, .2], [.129, .236, -.2, .2], [.394, .8, -.2, .2], [-.4, -.294, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .062, -.2, -.0045]],
  [[-.4, .8, .0745, .2], [.161, .8, .0445, .2], [.412, .8, -.2, .2], [-.4, -.300, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]],
  [[-.4, .8, .0755, .2], [.363, .8, -.2, .2], [-.225, -.101, -.2, .2], [-.4, -.268, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]],
  [[-.4, .8, .0755, .2], [.095, .8, .0405, .2], [.316, .8, -.2, .2], [-.4, -.270, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]],
  [[-.4, .8, .0755, .2], [.374, .8, -.2, .2], [.121, .8, .061, .2], [-.4, -.292, -.2, .2], [-.13, .05, -.2, -.0045]],
  [[-.4, .8, .0665, .2], [.298, .8, -.2, .2], [-.4, -.262, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]],
  [[-.4, .8, .0775, .2], [.136, .8, -.2, .2], [-.4, -.128, -.2, .2], [-.108, -.034, -.2, -.026], [-.034, .036, -.2, -.0275]],
  [[-.4, .8, .0755, .2], [.408, .8, -.2, .2], [-.152, -.090, -.2, .2], [-.4, -.258, -.2, .2], [-.108, -.030, -.2, -.008], [-.034, .038, -.2, -.0045]]
];
const ri = w => w < 4 ? w : w - 4;   // les armes-jouets, au milieu de la liste, n'ont pas de skin
// emblèmes : [f, y, taille] sur les grandes surfaces planes de chaque arme
const SPOTS = [
  [[.020, .036, .058], [-.235, .046, .040]],
  [[.055, .038, .052], [.255, .052, .024]],
  [[.020, .036, .060], [-.225, .018, .062]],
  [[.075, .016, .046], [-.215, .032, .046]],
  [[.020, .034, .052], [-.235, .040, .034]],
  [[.010, .037, .046], [-.215, .008, .050]],
  [[.020, .034, .054], [-.240, -.008, .056]],
  [[-.010, .030, .044], [-.215, .016, .046]],
  [[.020, .030, .064], [.050, -.078, .050]],
  [[.250, .040, .040], [-.220, .030, .046]]
];
// limites haute et basse du corps, pour poser des bandes parallèles au canon
const BODY = [[.0725, -.002], [.0735, -.002], [.0765, -.002], [.0745, -.002], [.0735, -.002], [.0735, -.002], [.0735, -.002], [.064, 0], [.0755, -.02], [.0745, -.002]];

function star(g, f, y, r, col, lw) { g.strokeStyle = col; g.lineWidth = lw * S; g.lineJoin = 'miter'; for (const o of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + o + i * Math.PI * 2 / 3; g.lineTo(px(f) + Math.cos(a) * r * S, py(y) + Math.sin(a) * r * S); } g.closePath(); g.stroke(); } }
function blobs(g, R, cols, n, r0, r1, sx = 1.7) { for (const c of cols) for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H, r = (r0 + R() * (r1 - r0)) * S, k = 9; g.fillStyle = c; g.beginPath(); const P = Array.from({ length: k }, (_, j) => { const a = j / k * 6.283, q = r * (.55 + R() * .6); return [x + Math.cos(a) * q * sx, y + Math.sin(a) * q]; }); for (let j = 0; j < k; j++) { const a = P[j], b = P[(j + 1) % k], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; j ? g.quadraticCurveTo(...a, ...m) : g.moveTo(...m); } g.quadraticCurveTo(...P[0], (P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2); g.fill(); } }

// r : rugosité, m : métal, e : lumière propre, w : usure des arêtes, per : dessin différent pour chaque arme
export const SKINS = {
  origine: { n: _t('Origine') },
  israel: {
    n: _t('Israël'), r: .42, m: 0, w: 1, per: true,
    // champ blanc, deux bandes bleues le long du canon, étoile de David sur la carcasse et la crosse
    draw(g, w) { w = ri(w); const B = '#0038b8', [t, b] = BODY[w], h = t - b; fill(g, '#f3f4f2'); band(g, B, t - h * .24, t - h * .07); band(g, B, b + h * .02, b + h * .17); if (w !== 1) band(g, B, -.075, -.055, -.4, -.12); band(g, B, -.125, -.105, .03, .16); for (const [f, y, s] of SPOTS[w]) { g.fillStyle = '#f3f4f2'; g.beginPath(); g.arc(px(f), py(y), s * .62 * S, 0, 7); g.fill(); star(g, f, y, s * .47, B, s * .085); } }
  },
  france: { n: 'France', r: .4, m: 0, w: 1, draw(g) { fill(g, '#f3f4f2'); band(g, '#10309a', -1, 1, F0, -.01); band(g, '#e02436', -1, 1, .155, F1); } },
  foret: { n: _t('Forêt'), r: .72, m: 0, w: .8, top: 1, draw(g) { const R = rng(7); fill(g, '#59643a'); blobs(g, R, ['#2f3b22', '#7d7a4c', '#1b2016'], 70, .014, .040); } },
  neige: { n: _t('Neige'), r: .66, m: 0, w: .9, top: 1, draw(g) { const R = rng(21); fill(g, '#e4e9ec'); blobs(g, R, ['#aeb9c1', '#7f8c96', '#f7f9fa'], 48, .010, .034); } },
  tigre: { n: _t('Tigre'), r: .38, m: 0, w: .7, top: 1, draw(g) { const R = rng(5), l = g.createLinearGradient(0, py(.08), 0, py(-.15)); l.addColorStop(0, '#f07a12'); l.addColorStop(.6, '#f7a534'); l.addColorStop(1, '#fbe3b4'); fill(g, l); g.fillStyle = '#14100c'; for (let f = F0; f < F1; f += .021 + R() * .012) for (const d of [1, -1]) { const x = px(f + R() * .01), y = py(d > 0 ? .09 : -.03 - R() * .1), L = d * (.05 + R() * .06) * S, t = (.004 + R() * .006) * S, k = (R() - .5) * .05 * S; g.beginPath(); g.moveTo(x - t, y); g.quadraticCurveTo(x + k - t * .8, y + L * .5, x + k * .5, y + L); g.quadraticCurveTo(x + k + t * 1.3, y + L * .5, x + t, y); g.fill(); } } },
  cahier: { n: _t('Cahier'), r: .55, m: 0, w: .4, draw(g) { const R = rng(3); fill(g, '#fbfaf3'); for (let y = Y0; y < Y1; y += .004) { g.fillStyle = Math.round(y / .004) % 4 ? '#b9c9ea' : '#7f93d6'; g.fillRect(0, py(y), W, Math.round(y / .004) % 4 ? 1.2 : 2.4); } for (let f = F0; f < F1; f += .016) { g.fillStyle = '#9fb0e2'; g.fillRect(px(f), 0, 1.8, H); } g.fillStyle = '#e0445a'; g.fillRect(px(-.112), 0, 5, H); g.fillRect(px(.135), 0, 5, H); g.strokeStyle = '#1c2f9c'; g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = R() * W, y = py(R() * .22 - .14), r = 9 + R() * 14; g.beginPath(); if (i % 3 === 0) for (let a = 0; a < 19; a += .3) g.lineTo(x + Math.cos(a) * a * r / 19, y + Math.sin(a) * a * r / 19); else if (i % 3 === 1) { for (let k = 0; k <= 5; k++) { const a = -1.571 + k * 2.5133; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } } else for (let k = 0; k < 9; k++) g.lineTo(x + k * 7, y + (k % 2 ? r * .5 : -r * .5)); g.stroke(); } } },
  or: { n: _t('Or'), r: .24, m: 1, w: 0, top: 1, draw(g) { fill(g, '#ffc04a'); g.strokeStyle = '#a86a12'; g.lineWidth = 2.6; for (let j = 0; j * 34 < H + 34; j++) for (let i = 0; i * 40 < W + 40; i++) { g.beginPath(); g.arc(i * 40 + (j % 2) * 20, j * 34, 23, .15, Math.PI - .15); g.stroke(); } } },
  carbone: { n: _t('Carbone'), r: .3, m: .25, w: 0, top: 1, draw(g) { const c = 14; for (let j = 0; j * c < H; j++) for (let i = 0; i * c < W; i++) { g.fillStyle = ((i + j) >> 1) % 2 ? '#24272b' : '#0c0d0f'; g.fillRect(i * c, j * c, c, c); } for (const y of [.066, .004]) band(g, '#e5202a', y, y + .0035); } },
  braise: { n: _t('Braise'), r: .7, m: 0, w: 0, e: 2.6, top: 1, draw(g) { const R = rng(12); fill(g, '#120c0a'); for (const [c, l] of [['#ff2a00', 7], ['#ff7a14', 4], ['#ffe08a', 1.6]]) { const q = rng(12); g.strokeStyle = c; g.lineWidth = l; g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 95; i++) { let x = q() * W, y = q() * H, a = q() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (q() - .5) * 1.7; x += Math.cos(a) * 24; y += Math.sin(a) * 17; g.lineTo(x, y); } g.stroke(); } } } }
};

// réglages gardés dans le navigateur
export const kits = { list: KITS.map((d, i) => { const k = store.get('kits', [])?.[i]; return { n: d.n, ...okKit(k || d) }; }), cur: Math.min(Math.max(store.get('kit', 0) | 0, 0), KITS.length - 1) };
// skin de chaque arme : celui du set, sinon le dernier choisi pour elle, sinon celui d'un autre set, sinon le skin préféré du set
export const peaux = store.get('peaux', {}) || {};
const peau = i => { const { g, s } = kits.list[kits.cur], k = g.indexOf(i); if (k >= 0) return s[k]; if (peaux[i]) return peaux[i]; for (const q of kits.list) { const j = q.g.indexOf(i); if (j >= 0 && q.s[j] !== 'origine') return q.s[j]; } return s.find(x => x !== 'origine') || 'origine'; };
export const myKit = () => { const { g, s } = kits.list[kits.cur]; return { g: [...g], s: [...s], a: okKit({ g, s, a: WEAPONS.map((_, i) => peau(i)) }).a, c: okClass(store.get('classe', 'soldat')), x: portes() }; };
export const saveKits = () => { store.set('kits', kits.list.map(({ g, s }) => ({ g, s }))); store.set('kit', kits.cur); store.set('peaux', peaux); };
export const botKit = () => { const g = [...pick(KITS.slice(0, -1)).g], n = Object.keys(SKINS); return { g, s: g.map(() => pick(n)), c: pick(FIGS) }; };

// ---------- matières ----------
const texs = new Map(), mats = new Map(); let masks = null;
const toTex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
export function art(id, w) { const s = SKINS[id], k = s.per ? id + w : id; let c = texs.get(k); if (!c) { const cv = canvas(); s.draw(cv.getContext('2d'), w); texs.set(k, c = { cv, tex: toTex(cv, true) }); } return c; }
const mask = w => (masks ||= RAW.map(z => { const c = canvas(W >> 1, H >> 1), g = c.getContext('2d'); g.scale(.5, .5); fill(g, '#fff'); for (const [a, b, y0, y1] of z) band(g, '#000', y0, y1, a, b); return toTex(c); }))[ri(w)];

// position et normale dans le repère de l'arme, une fois pour toutes : les pièces mobiles gardent leur dessin
export function bake(root) { root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh || o.geometry.attributes.gp) return; const p = o.geometry.attributes.position.clone(), n = o.geometry.attributes.normal.clone(); p.applyMatrix4(o.matrixWorld); n.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.matrixWorld)); o.geometry.setAttribute('gp', p); o.geometry.setAttribute('gn', n); }); }

export function skinMat(base, id, w) {
  if (id === 'origine' || !SKINS[id]) return base; const k = id + w; let m = mats.get(k); if (m) return m; const s = SKINS[id];
  m = base.clone(); m.emissive.set(s.e ? 0xffffff : 0);
  const u = { uSk: { value: art(id, w).tex }, uMk: { value: mask(w) }, uP: { value: new THREE.Vector4(s.r, s.m, s.e || 0, s.w) }, uTop: { value: s.top || 0 } };
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, u);
    q.vertexShader = 'attribute vec3 gp,gn;varying vec3 vGp,vGn;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=gp;vGn=gn;');
    q.fragmentShader = `uniform sampler2D uSk,uMk;uniform vec4 uP;uniform float uTop;varying vec3 vGp,vGn;float skK;vec3 skC;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + q.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 a=vec2((-vGp.z-(${F0.toFixed(3)}))/${(F1 - F0).toFixed(3)},(vGp.y-(${Y0.toFixed(3)}))/${(Y1 - Y0).toFixed(3)});
  float up=abs(normalize(vGn).y); vec2 b=a; b.y+=uTop*smoothstep(.6,.8,up)*(vGp.x+.03)*${(1 / (Y1 - Y0)).toFixed(3)};
  skC=texture2D(uSk,b).rgb; skK=smoothstep(.4,.6,texture2D(uMk,a).r);
  float lum=dot(diffuseColor.rgb,vec3(.33)), nz=n3(vGp*vec3(420.,420.,240.))*.6+n3(vGp*1500.)*.4;
  float ed=smoothstep(.10,.24,lum)*texture2D(metalnessMap,vMetalnessMapUv).b;
  skK*=1.-uP.w*max(ed*smoothstep(.35,.6,nz),smoothstep(.83,.87,nz)*.8);
  skC*=.9+.16*n3(vGp*90.); diffuseColor.rgb=mix(diffuseColor.rgb,skC,skK); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,clamp(uP.x+(n3(vGp*160.)-.5)*.16,.08,1.),skK);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,uP.y,skK);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=skC*skC.r*uP.z*skK;');
  };
  m.customProgramCacheKey = () => 'skin'; mats.set(k, m); return m;
}

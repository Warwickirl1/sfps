// Arène : image, lumière précalculée, collisions (BVH), tirs et carte de déplacement des bots.
import { boucles, gouttes } from './boucles.js'; import { trous, terres, sommet } from './trous.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshBVH } from 'three-mesh-bvh';
import { R, Q, v3, clamp, tlog, store } from './core.js'; import { morceaux, FIXE } from './ombres.js'; import { Eau } from './eau.js'; import { debris, feuille, formes, formesFines } from './sol.js';
export const gltf = new GLTFLoader(), texl = new THREE.TextureLoader(), draco = new DRACOLoader().setDecoderPath('lib/draco/'); gltf.setDRACOLoader(draco); draco.preload();
// Images fines (tools/legers.py) : le menu s'affiche avec de petites images, les vraies prennent leur place derrière lui, toujours avant une partie.
// un téléchargement coupé est relancé : un seul fichier manquant ne doit pas bloquer l'écran de chargement
export const encore = async (f, u) => { for (let i = 0; ; i++) try { return await f(i); } catch (e) { if (i > 3) throw e; tlog('RELANCE', u, e.message); await new Promise(r => setTimeout(r, 300 * 2 ** i)); } };
// r.blob() échoue dans Chrome sur un fichier préchargé encore en route : on lit les octets
const octets = async r => new Blob([await r.arrayBuffer()], { type: r.headers.get('content-type') || '' });
export const fine = u => encore(async i => { const r = await fetch(u, i ? { cache: 'reload' } : {}); if (!r.ok) throw new Error('Fichier introuvable : ' + u); return createImageBitmap(await octets(r), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }, u);
export const image = u => encore(() => texl.loadAsync(u), u);
export const poser = (L, b) => { for (const t of L) t.dispose(); for (const t of L) { t.image = b; t.needsUpdate = true; } };
// cartes de reflets : image sans perte où la lumière suit une échelle logarithmique (tools/cielx.py), deux à cinq fois plus légère que le .hdr d'origine
let DEMI; export const ciels = async (u, soleil) => {
  const b = await fine(u), c = document.createElement('canvas'), w = c.width = b.width, h = c.height = b.height, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close(); const p = x.getImageData(0, 0, w, h).data, o = new Uint16Array(w * h * 4), H = THREE.DataUtils.toHalfFloat; DEMI ||= Uint16Array.from({ length: 256 }, (_, i) => H((541 ** (i / 255) - 1) / 60));
  for (let i = 0; i < p.length; i += 4) { o[i] = DEMI[p[i]]; o[i + 1] = DEMI[p[i + 1]]; o[i + 2] = DEMI[p[i + 2]]; o[i + 3] = 15360; } if (soleil) for (let i = 0; i < soleil.length; i += 4) for (let k = 0; k < 3; k++) o[soleil[i] * 4 + k] = H(soleil[i + 1 + k]);
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true; return t;
};
// armes, figurines et introduction : la petite image d'abord (petites() l'attend), la fine ensuite, deux à la fois et une seule posée par image affichée, dès que suite() l'autorise
const PETITS = new Set([...['gun', 'arms', 'arms2', 'moderne', 'labo', 'helico'].flatMap(a => ['orm', 'albedo', 'normal'].map(b => `${a}_${b}.webp`)), 'soldat_normal.webp', 'soldat_masque.webp']), attente = [], file = []; let actif = 0, ouvert = false;
export const petites = () => Promise.all(attente);
// pendant un film, l'image fine part vers la carte graphique dès qu'elle arrive, et pas toutes ensemble au premier plan qui les montre
const _v = new THREE.Vector3();
export const CARTE = { r: null };
export const suite = () => { ouvert = true; while (actif < 1 && file.length) { const [t, n] = file.shift(); actif++; fine('assets/tex/' + n).then(async b => { await new Promise(requestAnimationFrame); poser([t], b); CARTE.r?.initTexture(t); await new Promise(r => setTimeout(r, 90)); }).catch(() => {}).finally(() => { actif--; suite(); }); } };
const petite = n => { const t = new THREE.Texture(); attente.push(fine('assets/petit/' + n).then(b => { t.image = b; t.needsUpdate = true; file.push([t, n]); if (ouvert) suite(); })); return t; };
export const tex = (n, srgb) => { const t = PETITS.has(n) ? petite(n) : texl.load('assets/tex/' + n); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Objets fixes : la lumière diffuse vient de la carte cuite ; l'environnement ne donne que les reflets, atténués à l'ombre.
// 1 en plein jour, presque 0 dans la mission d'horreur : éteint toute la lumière précalculée d'un coup
export const NOIR = { value: 1 }, PLANCHER = { value: .30 };
const maps = THREE.ShaderChunk.lights_fragment_maps;
// reliefs trop fins pour l'écran : le reflet s'élargit au lieu de scintiller
THREE.ShaderChunk.lights_physical_fragment = THREE.ShaderChunk.lights_physical_fragment.replace('material.roughness = min( material.roughness, 1.0 );', '{ vec3 dn = max( abs( dFdx( normal ) ), abs( dFdy( normal ) ) ); material.roughness = min( sqrt( material.roughness * material.roughness + min( dot( dn, dn ) * .7, .22 ) ), 1.0 ); }');
// objets mobiles : « reçoit les ombres » devient un nombre, la part de ciel que l'objet voit (1 = à découvert). Sous un meuble, ses reflets et sa lumière d'ambiance baissent comme ceux du décor
{ const S = THREE.ShaderChunk; S.lights_pars_begin = S.lights_pars_begin.replace('uniform bool receiveShadow;', 'uniform float receiveShadow;'); for (const k of ['lights_fragment_begin', 'shadowmask_pars_fragment']) S[k] = S[k].replaceAll('&& receiveShadow )', '&& receiveShadow > 0. )').replaceAll('*= receiveShadow ?', '*= receiveShadow > 0. ?');
  S.lights_fragment_maps += '\n#if defined( STANDARD ) && ! defined( USE_LIGHTMAP ) && defined( USE_ENVMAP )\n { float ciel = receiveShadow > 0. ? receiveShadow : 1.; irradiance *= ciel; radiance *= ciel;\n #ifdef USE_CLEARCOAT\n clearcoatRadiance *= ciel;\n #endif\n }\n#endif\n'; }
const OMBRE_LARGE = +(Q.get('q') ?? store.get('qual', 1)) === 2;
// ombres : filtre en tente sur 5 cases (9 lectures) en qualité maximale, sur 3 cases (4 lectures) sinon ; bords doux, sans escalier ni grain
{ const c = THREE.ShaderChunk.shadowmap_pars_fragment, i = c.indexOf('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;'), j = c.indexOf(') * 0.2;', i), fin = i > 0 && j > 0;
  const T = (u, v) => `texture( shadowMap, vec3( bs + vec2( ${u}, ${v} ) * texelSize, shadowCoord.z ) )`, large = OMBRE_LARGE ? `vec3 wu = vec3( 4. - 3. * fr.x, 7., 1. + 3. * fr.x ), wv = vec3( 4. - 3. * fr.y, 7., 1. + 3. * fr.y ), pu = vec3( ( 3. - 2. * fr.x ) / wu.x - 2., ( 3. + fr.x ) / 7., fr.x / wu.z + 2. ), pv = vec3( ( 3. - 2. * fr.y ) / wv.x - 2., ( 3. + fr.y ) / 7., fr.y / wv.z + 2. );
 shadow = ( ${['x', 'y', 'z'].flatMap(b => ['x', 'y', 'z'].map(a => `wu.${a} * wv.${b} * ${T('pu.' + a, 'pv.' + b)}`)).join(' + ')} ) / 144.;`
    : `vec2 wu = vec2( 3. - 2. * fr.x, 1. + 2. * fr.x ), wv = vec2( 3. - 2. * fr.y, 1. + 2. * fr.y ), pu = vec2( ( 2. - fr.x ) / wu.x - 1., fr.x / wu.y + 1. ), pv = vec2( ( 2. - fr.y ) / wv.x - 1., fr.y / wv.y + 1. );
 shadow = ( ${['x', 'y'].flatMap(b => ['x', 'y'].map(a => `wu.${a} * wv.${b} * ${T('pu.' + a, 'pv.' + b)}`)).join(' + ')} ) / 16.;`;
  if (fin) THREE.ShaderChunk.shadowmap_pars_fragment = c.slice(0, i) + 'vec2 pt = shadowCoord.xy * shadowMapSize, bs = floor( pt + .5 ), fr = pt + .5 - bs; bs = ( bs - .5 ) * texelSize;\n' + large + c.slice(j + 8); }
const TEMPS = { value: 0 }, GRAIN = { value: null }, PRES = `{ float gd = length(vViewPosition), gk = uGk * (1. - smoothstep(4., 15., gd)) * smoothstep(.42, .75, roughnessFactor) * (1. - metalnessFactor); if (gk > .02) {
 vec3 an = abs(inverseTransformDirection(nonPerturbedNormal, viewMatrix)), t1 = vec3(1., 0., 0.), t2 = vec3(0., 0., 1.); vec2 gu = vGw.xz; if (an.x > an.y && an.x > an.z) { gu = vGw.zy; t1 = vec3(0., 0., 1.); t2 = vec3(0., 1., 0.); } else if (an.z > an.y) { gu = vGw.xy; t2 = vec3(0., 1., 0.); }
 vec3 g = textureLod(uGr, gu * .42, log2(max(1., gd * .26))).rgb - .5; normal = normalize(normal - (viewMatrix * vec4(t1 * g.x + t2 * g.y, 0.)).xyz * gk * .8); diffuseColor.rgb *= 1. + g.z * gk * .55; }
 // rochers : éclats, fentes et arêtes, projetés sur trois côtés ; la photo d'origine ne donne plus que la teinte
 float rk = uRk * (1. - smoothstep(22., 60., gd)); if (rk > .02) { vec3 w = pow(abs(inverseTransformDirection(nonPerturbedNormal, viewMatrix)), vec3(5.)); w /= w.x + w.y + w.z; vec3 a = texture2D(uRo, vGw.zy * .105).rgb - .5, b = texture2D(uRo, vGw.xz * .105 + .37).rgb - .5, c = texture2D(uRo, vGw.xy * .105 + .71).rgb - .5;
 vec3 gr = vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z; normal = normalize(normal - (viewMatrix * vec4(gr, 0.)).xyz * rk * 1.35); float tr = (a.z * w.x + b.z * w.y + c.z * w.z) * rk; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, 1. - .12 * rk) * max(.12, 1. + tr * 2.0); }
 // bois : fil, cernes et pores, dans le sens des planches
 float bk = uBk.x * (1. - smoothstep(9., 34., gd)); if (uBk.y > 3.5) { // sous l'eau : teinte qui s'épaissit, filets de lumière qui dansent\n if (vGw.y < 0.) { float pr = -vGw.y; vec2 cp = mod(vGw.xz * .42 + vec2(pr * .10), 6.28318) - 250., ci = cp; float cc = 1.; for (int n = 0; n < 4; n++) { float t = uT * .55 * (1. - 3.5 / float(n + 1)); ci = cp + vec2(cos(t - ci.x) + sin(t + ci.y), sin(t - ci.y) + cos(t + ci.x)); cc += 1. / length(vec2(cp.x / (sin(ci.x + t) / .005), cp.y / (cos(ci.y + t) / .005))); } cc = pow(abs(1.17 - pow(cc / 4., 1.4)), 8.);\n diffuseColor.rgb *= exp(-(pr + .5) * vec3(.062, .017, .013)) * (.86 + .75 * min(cc, 1.6) * smoothstep(0., 3., pr) * (1. - smoothstep(60., 140., gd))); roughnessFactor = max(roughnessFactor, .7); } }\n else if (uBk.y > 2.5) { // eau : petites rides qui avancent, fond de vase vu à travers, reflet du ciel plus fort en rasant\n vec2 e = vGw.xz, g = vec2(0.); float am = 1. - smoothstep(30., 110., gd); vec2 dv = vec2(1., .35); float fq = .55, ap = .16; for (int i = 0; i < 6; i++) { float f = dot(e, dv) * fq + uT * (1.1 + float(i) * .37) + float(i) * 1.7; g += dv * cos(f + sin(dot(e, dv.yx) * fq * .6)) * ap; dv = mat2(.60, .80, -.80, .60) * dv; fq *= 1.55; ap *= .80; } g *= am;\n normal = normalize(normal - (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz * .55); float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); vec3 fo = texture2D(uRo, (e + g * 1.6) * .05).rgb; diffuseColor.rgb = mix(vec3(.105, .082, .048) * (.45 + 1.1 * fo.b), vec3(.018, .034, .028), clamp(.25 + fr, 0., 1.)); roughnessFactor = .07; }\n else if (uBk.y > 1.5) { // herbe : nervures dans la hauteur, seulement sur ce qui est vert
 float he = smoothstep(1.25, 1.7, diffuseColor.g / max(max(diffuseColor.r, diffuseColor.b * 1.6), .002)) * uBk.x * (1. - smoothstep(16., 55., gd)) * step(14., distance(vGw.xz, vec2(-108., -20.))); /* sauf la salade du sandwich */ if (he > .02) { vec3 nw = inverseTransformDirection(nonPerturbedNormal, viewMatrix), th = normalize(vec3(nw.z, 0., -nw.x) + 1e-4); vec3 b = texture2D(uBo, vec2(vGw.y * .022, dot(vGw, th) * .34)).rgb - .5; float nv = b.z + (texture2D(uBo, vec2(vGw.y * .006, dot(vGw, th) * .09 + .3)).b - .5) * .9; normal = normalize(normal - (viewMatrix * vec4(th * b.y, 0.)).xyz * he * .55); diffuseColor.rgb *= max(.3, 1. + nv * he * .95); diffuseColor.r *= 1. + max(nv, 0.) * he * .9; roughnessFactor = clamp(roughnessFactor - nv * .25 * he, .15, 1.); }\n float rr = max(diffuseColor.r, .002), ca = smoothstep(.09, .14, diffuseColor.g / rr) * (1. - smoothstep(.30, .40, diffuseColor.g / rr)) * (1. - smoothstep(.05, .11, diffuseColor.b / rr)) * smoothstep(.2, .35, rr) * uBk.x * (1. - smoothstep(10., 32., gd)); if (ca > .02) { vec3 nw = inverseTransformDirection(nonPerturbedNormal, viewMatrix), th = normalize(vec3(nw.z, 0., -nw.x) + 1e-4); vec3 b = texture2D(uBo, vec2(dot(vGw, th) * .035, vGw.y * .16 + nw.x * .1)).rgb - .5; normal = normalize(normal - vec3(0., b.y, 0.) * ca * .8); diffuseColor.rgb *= max(.4, 1. + b.z * ca * .8); roughnessFactor = clamp(roughnessFactor - b.z * .3 * ca, .15, 1.); } }
 else if (bk > .02) { vec2 bu = (uBk.y > .5 ? vGw.zx : vGw.xz) + vec2(0., vGw.y); vec3 b1 = texture2D(uBo, bu * vec2(.15, .27)).rgb - .5, b2 = texture2D(uBo, bu * vec2(.043, .071) + .31).rgb - .5; float pl = smoothstep(.5, .9, abs(inverseTransformDirection(nonPerturbedNormal, viewMatrix).y));
 vec2 bg = (b1.xy * .8 + b2.xy * .25) * pl; if (uBk.y > .5) bg = bg.yx; normal = normalize(normal - (viewMatrix * vec4(bg.x, 0., bg.y, 0.)).xyz * bk * .42); float bt = b1.z * 1.15 + b2.z * .85; diffuseColor.rgb *= max(.2, 1. + bt * bk); roughnessFactor = clamp(roughnessFactor - bt * .30 * bk, .08, 1.); } }`, ROCHE = { value: null }, BOIS = { value: null }, FIL = { bureau_bois: [.7, 1], table: [1, 0], sol_j: [.8, 0], sol_c: [.8, 0], atlas_jardin: [1, 2], eau_m: [1, 3], vasque: [1, 4], atlas_bain: [1, 4], bain_imp: [1, 4], eponge_c: [1, 4] };
// imprimés, écran, émail : presque pas de grain
// masque de pente : la poussière se dépose sur le dessus des objets, par plaques, et se voit surtout en regardant à plat ; rien sur les sols où l'on marche ni sur ce qui est mouillé
const DEPOT = { value: new THREE.Vector4(.62, .55, .45, 0) }, SOLS = new Set(['bureau_bois', 'seyes', 'nappe', 'terreau', 'table', 'torchon', 'sol_j', 'sol_c', 'terre_j', 'ecran', 'eau_m', 'vasque', 'miroir', 'terrazzo', 'carreaux', 'joint', 'papier', 'bain_imp', 'atlas_bain', 'eponge', 'eponge_b', 'eponge_c', 'steak', 'legumes', 'broc', 'frite', 'puree', 'tartine', 'faience', 'jus', 'cire']), PENTE = `
 if (uDu > 0.) { float up = inverseTransformDirection(normal, viewMatrix).y; if (up > .5) { vec3 d1 = texture2D(uGr, vGw.xz * .021).rgb, d2 = texture2D(uGr, vGw.xz * .11 + .4).rgb; float nat = smoothstep(.12, .2, uDe.a) /* terre et bois : plaques ; objets fabriqués : voile égal et grains fins */, gr = texture2D(uGr, vGw.xz * .83).b, nap = mix(.55 + d1.b * .3 + smoothstep(.62, .8, gr) * .9, smoothstep(.25, .75, .5 + (d1.b - .5) * 1.4 + (d2.b - .5) * .9), nat), ras = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
  float d = uDu * uDe.a * smoothstep(.55, .97, up) * mix(.35, 1., nap) * mix(.6, 1.25, ras * ras); diffuseColor.rgb = mix(diffuseColor.rgb, uDe.rgb, d); roughnessFactor = mix(roughnessFactor, .95, min(d * mix(.8, 2.4, nat), 1.)); } }`;
const LISSE = { cuisine_imp: .12, sucre_c: 0, pain: .4, coton: .3, bureau_imp: .22, ordi: .16, ecran: 0, bain_imp: .15, vasque: 0, terrazzo: .12, carreaux: 0, miroir: 0, papier: 0, joint: .5, atlas_bain: .30, eponge: 0, eponge_b: 0, eponge_c: 0, steak: .10, legumes: .06, broc: 0, frite: .08, puree: 0, tartine: .10, faience: 0, jus: 0 };
function baked(m) {
  m.onBeforeCompile = s => {
    let c = maps.replace(/irradiance \+= getIBLIrradiance\([^;]*;/, '');
    // plancher de lumière : l'intérieur des tunnels reste lisible sans éclaircir le reste
    c = c.replace(/irradiance \+= lightMapIrradiance;/, 'irradiance += sqrt( lightMapIrradiance * lightMapIrradiance + vec3( .92, .95, 1. ) * uPl ) * uNoir;');
    c += '\n#if defined(USE_LIGHTMAP) && defined(RE_IndirectSpecular)\n radiance *= clamp(dot(lightMapTexel.rgb, vec3(.33)) * lightMapIntensity * uSpec * uNoir, mix(.06, .5, metalnessFactor) * uNoir, 1.);\n radiance = max(radiance, metalnessFactor * (min(lightMapTexel.rgb * lightMapIntensity * .06, vec3(.04)) + vec3(.075, .072, .066)) * uNoir); /* métal dans une ombre : il reflète quand même les objets voisins */\n if (uBk.y > 3.5 && metalnessFactor > .5) { vec3 rW = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); float k = min(dot(lightMapTexel.rgb, vec3(.33)) * lightMapIntensity * .9 + .25, 1.) * uNoir, mu = smoothstep(.15, .75, -rW.z) * smoothstep(.85, .45, rW.y) * smoothstep(-20., -34., vGw.z); vec2 cq = vec2(rW.x / max(-rW.z, .2) * 1.1 + vGw.x * .05, rW.y / max(-rW.z, .2) * 1.7 + vGw.y * .09), cw = clamp(fwidth(cq) * 1.5, .03, .5), ca = abs(fract(cq) - .5); radiance = mix(radiance, mix(vec3(.24, .33, .29), vec3(.07, .27, .23), smoothstep(.5, .5 - cw.x, ca.x) * smoothstep(.5, .5 - cw.y, ca.y)) * k, mu); radiance = mix(radiance, vec3(.86, .80, .70) * k, smoothstep(.02, -.30, rW.y)); } /* chrome : plan clair dessous, carreaux derrière */\n#endif\n';
    s.uniforms.uSpec = { value: m.userData.spec ?? .9 }; s.uniforms.uNoir = NOIR; s.uniforms.uT = TEMPS; s.uniforms.uPl = PLANCHER; s.uniforms.uDe = DEPOT; s.uniforms.uDu = { value: SOLS.has(m.name) || m.transparent ? 0 : 1 };
    // grain fin de la matière, visible seulement de près et sur ce qui est mat
    s.uniforms.uGr = GRAIN; s.uniforms.uRo = ROCHE; s.uniforms.uRk = { value: m.userData.roche ?? 0 }; s.uniforms.uGk = { value: m.userData.grain ?? LISSE[m.name] ?? (FIL[m.name] && FIL[m.name][1] < 2 ? .3 : 1) }; s.uniforms.uBo = BOIS; s.uniforms.uBk = { value: new THREE.Vector2(...FIL[m.name] ?? [0, 0]) };
    s.vertexShader = 'varying vec3 vGw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGw = position;');
    s.fragmentShader = 'uniform float uT, uSpec, uNoir, uPl, uGk, uRk, uDu; uniform vec4 uDe; uniform vec2 uBk; uniform sampler2D uGr, uRo, uBo; varying vec3 vGw;\n' + s.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, (uRk * 3. + (uBk.y < 1.5 ? uBk.x * 1.6 : 0.)) * (1. - smoothstep(12., 45., length(vViewPosition))) )')).replace('#include <lights_fragment_maps>', c).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'texture2D( normalMap, vNormalMapUv, (uRk * 2.6 + (uBk.y < 1.5 ? uBk.x * 1.4 : 0.)) * (1. - smoothstep(12., 45., length(vViewPosition))) )') + '\n' + PRES + PENTE);
  };
  m.customProgramCacheKey = () => 'baked';
}

// arrière-plan : photo déjà floue, dessinée derrière tout le reste, là où rien ne la cache
function ciel(t) {
  t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: t }, k: { value: 1 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}',
    fragmentShader: `uniform sampler2D t;uniform float k;varying vec3 d;void main(){vec3 n=normalize(d);vec2 u=vec2(atan(-n.z,-n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5);gl_FragColor=vec4(pow(textureLod(t,u,0.).rgb,vec3(2.2))*4.*k,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 60; m.onBeforeRender = (r, s) => { m.material.uniforms.k.value = s.backgroundIntensity; m.material.uniformsNeedUpdate = true; }; return m;
}

const _pic = new THREE.Vector3(), _bas = new THREE.Vector3(0, -1, 0);
export class World {
  // vite : petites images d'abord (menu) ; affine() apporte ensuite les vraies
  async load(name, renderer, onp, L = {}, vite = false) {
    const base = 'assets/arenas/' + name; this.name = name;
    const cfg = this.cfg = await encore(async () => (await fetch(base + '.json' + V)).json(), name); this.vite = vite; if (!vite) this.demande();
    const [g, lm, hdr, fd] = await Promise.all([colis(base + '.bin', onp), cfg.secteurs ? null : image(base + '_light.webp'), ciels(`assets/${vite ? 'petit/' : ''}${cfg.hdri}.webp`), image('assets/ciel/' + cfg.hdri + '.webp'), L.semis ? formes(vite) : 0]);
    if (!GRAIN.value) { const t = GRAIN.value = await image('assets/tex/grain.webp'); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; const q = ROCHE.value = await image('assets/tex/roche.webp'); q.flipY = false; q.anisotropy = 4; q.wrapS = q.wrapT = THREE.RepeatWrapping; const b = BOIS.value = await image('assets/tex/bois.webp'); b.flipY = false; b.anisotropy = 4; b.wrapS = b.wrapT = THREE.RepeatWrapping; }
    if (lm) lumiere(lm); this.rd = renderer; this.L = L;
    this.hdr = hdr; this.lm = lm;
    this.group = new THREE.Group(); this.group.add(this.ciel = ciel(fd)); this.mats = new Set(); const cols = [], walk = [], surf = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isMesh) o.geometry.applyMatrix4(o.matrixWorld); });
    const list = []; g.scene.traverse(o => o.isMesh && list.push(o));
    for (const o of list) {
      const nm = o.name.startsWith('COL_') ? o.name : o.parent?.name || '';
      const id = o.name.startsWith('COL_') || nm.startsWith('COL_') ? 'col' : (o.name + nm).includes('Foliage') ? 'fol' : 'st';
      if (/^WALK_/.test(o.name) || /^WALK_/.test(o.parent?.name || '')) { walk.push([(o.name.startsWith('WALK_') ? o.name : o.parent.name).slice(5).split(/[._]/)[0], o.geometry]); continue; }
      if (id === 'col') { cols.push([(o.name.startsWith('COL_') ? o.name : nm).slice(4).split(/[._]/)[0], o.geometry]); continue; }
      if (cfg.secteurs) { this.loin(o); continue; }
      const m = o.material; this.mats.add(m); if (id === 'st') surf.push(o); if (/^(seyes|torchon)$/.test(m.name)) this.bosses(o.geometry); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
      if (id === 'st') { m.lightMap = lm; m.lightMapIntensity = Math.PI * cfg.lm; baked(m); o.castShadow = m.name !== 'vasque'; o.receiveShadow = true; /* la vasque est une simple peau : elle se faisait de l'ombre à elle-même */ if (m.name === 'ecran') m.emissiveIntensity = .5; if (m.name === 'terreau') { m.color.setRGB(.95, .74, .55); m.userData.spec = .13; } if (m.name.startsWith('namaqualand')) { m.color.setRGB(1.55, 1.46, 1.28); m.userData.grain = .35; m.userData.spec = .5; m.userData.roche = 1; } }
      else { feuille(m, 2.2, v3(...cfg.sun_dir)); m.roughness = 1; m.alphaTest = .45; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; m.envMapIntensity = .36; o.castShadow = o.receiveShadow = true; }
      o.matrixAutoUpdate = false; o.updateMatrix(); for (const q of Q.has('entier') ? [o] : morceaux(o, 14)) { q.layers.enable(FIXE); this.group.add(q); }
    }
    const b = cfg.bounds; this.b = b.r ? { r: b.r } : { x0: b.min[0], x1: b.max[0], z0: -b.max[1], z1: -b.min[1] };
    PLANCHER.value = L.pl ?? .30; DEPOT.value.set(...(L.depot ?? [.62, .55, .45, .06])); if (Q.has('depot')) DEPOT.value.w = +Q.get('depot'); if (cfg.eau) this.eau = new Eau(this); this.seme(surf, lm, this.group);
    // deux collisions : les balles touchent la vraie forme (C), les joueurs marchent sur des murs verticaux et des sols plats (W)
    this.C = merge(cols); this.W = walk.length ? merge(walk) : this.C; this.bvh = this.C.bvh; this.cg = this.C.g; this.surf = this.C.surf;
    if (cfg.eau && !Q.has('nu')) { const S = surf.filter(o => /^eponge/.test(o.material.name)), d = S.length && boucles(S, lm, 17, p => p.x > this.b.x0 - 6 && p.x < this.b.x1 + 6 && p.z < this.b.z1 + 8 && p.y < 30); if (d) { d.userData.mat.userData.lm.value = Math.PI * cfg.lm * this.L.lm; (this.deb ||= new Set()).add(d); this.group.add(d); } this.group.add(gouttes(this, cfg.eau)); }
    if (L.boutons && !Q.has('nu')) { const S = surf.filter(o => o.material.name === 'broc'), d = S.length && boucles(S, lm, L.boutons, () => true, true); if (d) { d.userData.mat.userData.lm.value = Math.PI * cfg.lm * this.L.lm; (this.deb ||= new Set()).add(d); this.group.add(d); } }
    const t0 = performance.now(); this.buildNav(); tlog('NAV ms', Math.round(performance.now() - t0)); if (!vite) await this.affine(); if (cfg.secteurs) await this.suivre(cfg.spawns[0][0], true); return this;
  }
  demande() { return this.dem ||= new Map(Object.entries(this.cfg.tex || {}).map(([n, f]) => [n, fine(`assets/arenas/tex/${f}.webp`)])); }
  affine() {
    return this.fin ||= (async () => {
      const D = this.demande(), T = new Map(); for (const m of this.mats) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap']) { const t = m[k]; if (t && D.has(t.name)) { if (!T.has(t.name)) T.set(t.name, new Set()); T.get(t.name).add(t); } }
      await Promise.all([...D].map(async ([n, p]) => { const b = await p; if (this.mort || !T.has(n)) b.close(); else poser(T.get(n), b); }).concat(this.vite ? [this.L.semis ? formesFines() : 0, ciels(`assets/${this.cfg.hdri}.webp`).then(h => { if (this.mort) return h.dispose(); const o = this.hdr; this.hdr = h; this.eclaire?.(); o.dispose(); })] : []));
    })().catch(e => { this.fin = this.dem = null; throw e; });
  }
  dispose() { this.eau?.dispose(); this.group.traverse(o => o.geometry?.dispose()); for (const m of this.mats) { for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) m[k]?.dispose(); m.dispose(); } this.mort = true; for (const s of this.sect || []) { if (s.g) this.vide(s); for (const q of s.far) q.material.dispose(); } this.lm?.dispose(); this.hdr.dispose(); this.ciel.material.uniforms.t.value.dispose(); this.ciel.material.dispose(); this.C.g.dispose(); this.W.g.dispose(); }
  // miettes, terre, copeaux : posés sur les surfaces indiquées par LOOK.semis = [matière, jeu, nombre, tas]
  seme(L, lm, G, k = 1) { for (const [n, jeu, nb, amas, haut] of Q.has('nu') ? [] : this.L.semis || []) { const S = L.filter(o => o.material.name === n), d = S.length && debris(S, lm, nb * k, jeu, amas, p => this.b.r ? p.x * p.x + p.z * p.z < (this.b.r + 14) ** 2 : p.x > this.b.x0 - 8 && p.x < this.b.x1 + 8 && p.z > this.b.z0 - 8 && p.z < this.b.z1 + 8, haut); if (d) { d.userData.mat.userData.lm.value = Math.PI * this.cfg.lm * this.L.lm; (this.deb ||= new Set()).add(d); G.add(d); } } }
  // papier et torchon gondolent un peu au-dessus du sol calculé : hauteurs relevées tous les demis, pour y poser les pieds
  bosses(g) {
    const p = g.attributes.position, I = g.index.array, B = this.bo ||= new Map(), X = i => p.getX(i) * 2, Y = i => p.getY(i), Z = i => p.getZ(i) * 2;
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [I[i], I[i + 1], I[i + 2]], ax = X(a), az = Z(a), ux = X(b) - ax, uz = Z(b) - az, wx = X(c) - ax, wz = Z(c) - az, D = uz * wx - ux * wz; if (D < 1e-6) continue; const uy = Y(b) - Y(a), wy = Y(c) - Y(a); if (Math.abs(uy) + Math.abs(wy) > 1.5) continue;
      for (let x = Math.ceil(Math.min(ax, ax + ux, ax + wx)); x <= Math.max(ax, ax + ux, ax + wx); x++) for (let z = Math.ceil(Math.min(az, az + uz, az + wz)); z <= Math.max(az, az + uz, az + wz); z++) { const px = x - ax, pz = z - az, v = (uz * px - ux * pz) / D, u = (pz * wx - px * wz) / D; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const k = x + ',' + z, l = B.get(k), y = Y(a) + u * uy + v * wy; l ? l.push(y) : B.set(k, [y]); }
    }
  }
  leve(p) {
    if (this.name === 'jouets') { const h = this.ray(_pic.set(p.x, p.y + .32, p.z), _bas, .32); return h && h.d > .01 ? .32 - h.d : 0; }   // picots des briques : on marche droit, les pieds se posent dessus
    const l = this.bo?.get(Math.round(p.x * 2) + ',' + Math.round(p.z * 2)); let d = 0; if (l) for (const y of l) if (y - p.y > d && y - p.y < .2) d = y - p.y; return d;
  }
  // les surfaces solides affichées, sans le ciel, les feuilles ni les débris
  surfs() { const L = []; this.group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o !== this.ciel && o.receiveShadow && !o.material.alphaTest && !o.material.transparent && !this.deb?.has(o)) L.push(o); }); return L; }
  vu(cam, q) { TEMPS.value = performance.now() / 1000 % 3600; for (const d of this.deb || []) d.userData.vu(cam, q); }
  // ---------- grande map : le décor détaillé n'est chargé qu'autour du joueur, le reste est une version lointaine légère ----------
  loin(o) {
    const c = this.cfg, i = +(o.name + ' ' + (o.parent?.name || '')).match(/Loin_(\d)/)[1], m = o.material, S = this.sect ||= Array.from({ length: c.secteurs.length + 1 }, (_, k) => ({ i: k, x0: k ? c.secteurs[k - 1] : -1e9, x1: c.secteurs[k] ?? 1e9, far: [], g: null, w: null }));
    (this.sm ||= new Map()).set(m.name, m); this.mats.add(m); for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    const g = o.geometry, u = g.attributes._lum, n = g.attributes.normal, C = new Float32Array(u.count * 3), k = c.lm * this.L.lm, s = v3(...c.sun_dir).normalize().negate(), e = c.sun / Math.PI * .6;
    for (let j = 0; j < u.count; j++) { const d = Math.max(0, n.getX(j) * s.x + n.getY(j) * s.y + n.getZ(j) * s.z) * e; for (let q = 0; q < 3; q++) C[j * 3 + q] = u.getComponent(j, q) ** 2.2 * k + c.sun_color[q] * d; }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.deleteAttribute('_lum'); const lo = new THREE.MeshBasicMaterial({ map: m.map, color: m.color, vertexColors: true }), q = new THREE.Mesh(g, lo); lo.onBeforeCompile = s => { s.uniforms.uNoir = NOIR; s.fragmentShader = 'uniform float uNoir;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= uNoir;\n#include <opaque_fragment>'); }; lo.customProgramCacheKey = () => 'loin'; q.matrixAutoUpdate = false; S[i].far.push(q); this.group.add(q);
  }
  suivre(x, first) {
    const a = []; for (const s of this.sect) { const d = Math.max(s.x0 - x, x - s.x1, 0); if (d < 38 && !s.g && !s.w) a.push(s.w = this.detail(s).finally(() => { s.w = null; })); else if (d > 72 && s.g && !first) this.vide(s); } return Promise.all(a);
  }
  async detail(s) {
    const b = `assets/arenas/${this.name}_${s.i}`, [g, lm] = await Promise.all([colis(b + '.bin'), image(b + '_light.webp')]); if (this.mort) return lm.dispose(); lumiere(lm); const G = new THREE.Group(), L = []; s.lm = lm; s.m = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => o.isMesh && L.push(o));
    for (const o of L) { o.geometry.applyMatrix4(o.matrixWorld); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); if (o.material.name === 'atlas_jardin' && s.x0 < 150 && s.x1 > 146) sommet(o); const m = this.sm.get(o.material.name).clone(); m.lightMap = lm; m.lightMapIntensity = Math.PI * this.cfg.lm * this.L.lm; baked(m); s.m.push(m); o.material = m; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); for (const q of morceaux(o, 16)) { q.layers.enable(FIXE); G.add(q); } }
    if (this.name === 'jardin' && !Q.has('nu')) { const h = L.find(o => o.material.name === 'terre_j'); if (h) for (const q of trous(s.x0, s.x1, this.tr ||= terres(h.material, NOIR))) { G.add(q); q.traverse(o => o.isMesh && o.layers.enable(FIXE)); } }
    this.seme(L, lm, G); this.rd.initTexture(lm); if (this.prep) await this.prep(G); if (this.mort) { lm.dispose(); return; } s.g = G; this.group.add(G); for (const q of s.far) q.visible = false; this.neuf?.(); tlog('SECTEUR', s.i, 'chargé');
  }
  vide(s) { for (const d of this.deb || []) if (d.parent === s.g) { this.deb.delete(d); d.userData.mat.dispose(); } s.g.traverse(o => o.geometry?.dispose()); s.g.removeFromParent(); s.g = null; s.lm.dispose(); for (const m of s.m) m.dispose(); for (const q of s.far) q.visible = true; if (!this.mort) this.neuf?.(); tlog('SECTEUR', s.i, 'retiré'); }
  // case praticable au hasard autour d'un point
  autour(p, a, b) { for (let i = 0; i < 6; i++) { const t = Math.random() * 6.283, r = a + Math.random() * (b - a), q = _p2.set(p.x + Math.cos(t) * r, p.y, p.z + Math.sin(t) * r); if (!this.inside(q.x, q.z, 1)) continue; const c = this.cell(q, true); if (c >= 0) return this.pos(c); } return this.pos(this.goodL[Math.floor(Math.random() * this.goodL.length)]); }
  inside(x, z, m = 0) { const b = this.b; return b.r ? x * x + z * z < (b.r - m) ** 2 : x > b.x0 + m && x < b.x1 - m && z > b.z0 + m && z < b.z1 - m; }
  bound(p, v) {
    const b = this.b;
    if (b.r) { const l = Math.hypot(p.x, p.z); if (l > b.r) { const nx = p.x / l, nz = p.z / l; p.x = nx * b.r; p.z = nz * b.r; const d = v.x * nx + v.z * nz; if (d > 0) { v.x -= nx * d; v.z -= nz * d; } } }
    else { if (p.x < b.x0) { p.x = b.x0; v.x = Math.max(v.x, 0); } if (p.x > b.x1) { p.x = b.x1; v.x = Math.min(v.x, 0); } if (p.z < b.z0) { p.z = b.z0; v.z = Math.max(v.z, 0); } if (p.z > b.z1) { p.z = b.z1; v.z = Math.min(v.z, 0); } }
  }
  ray(o, d, far = 300, c = this.C) {
    _r.origin.copy(o); _r.direction.copy(d); const h = c.bvh.raycastFirst(_r, THREE.DoubleSide, 0, far); if (!h) return null;
    const n = h.face.normal.clone(), back = n.dot(d) > 0; if (back) n.negate(); const t = Math.floor(c.g.index.getX(h.faceIndex * 3) / 3); let s = 'concrete'; for (const [e, q] of c.surf) if (t < e) { s = q; break; }
    return { d: h.distance, p: h.point, n, surf: s, back };
  }
  // part de ciel vue depuis un point, un rayon par appel : la moyenne se fait au fil des images
  voute(p, q) { const i = q.i = ((q.i ?? 0) + 1) % 11, a = i * 2.4, r = Math.sqrt(i / 11) * .92; _v.set(Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r); q.s ??= Array(11).fill(1); q.s[i] = this.ray(p, _v, 34) ? 0 : 1; let n = 0; for (const x of q.s) n += x; return n / 11; }
  see(a, b) { const d = _a.subVectors(b, a), l = d.length(); return !this.ray(a, d.divideScalar(l).clone(), l - .02); }
  // sol sous les pieds : le plus haut des 9 rayons, si la pente est praticable
  ground(p, up, down) {
    let best = null;
    for (const [x, z] of FEET) { _b.set(p.x + x, p.y + up, p.z + z); const h = this.ray(_b, DOWN, up + down, this.W); if (h && !h.back && h.n.y > .62 && (!best || h.p.y > best.p.y)) best = h; }
    return best;
  }
  // repousse la capsule hors des murs
  push(p, h, lift, v) {
    let moved = 0;
    for (let it = 0; it < 3; it++) {
      _s.start.set(p.x, p.y + lift + R.RADIUS, p.z); _s.end.set(p.x, p.y + Math.max(h - R.RADIUS, lift + R.RADIUS + .01), p.z);
      _bx.makeEmpty().expandByPoint(_s.start).expandByPoint(_s.end).expandByScalar(R.RADIUS); let any = false; const x0 = _s.start.x, y0 = _s.start.y, z0 = _s.start.z;
      this.W.bvh.shapecast({
        intersectsBounds: b => b.intersectsBox(_bx),
        intersectsTriangle: t => {
          const d = t.closestPointToSegment(_s, _a, _b); if (d >= R.RADIUS) return;
          _n.subVectors(_b, _a); let l = _n.length(); if (l < 1e-5) { t.getNormal(_n); l = 1; } _n.divideScalar(l);
          const q = R.RADIUS - d + 1e-4; _s.start.addScaledVector(_n, q); _s.end.addScaledVector(_n, q); any = true; if (v) { const k = v.dot(_n); if (k < 0) v.addScaledVector(_n, -k); }
        }
      });
      if (!any) break; const dx = _s.start.x - x0, dy = _s.start.y - y0, dz = _s.start.z - z0; p.x += dx; p.y += dy; p.z += dz; moved += Math.hypot(dx, dy, dz);
    }
    return moved;
  }
  // debout ici, sans toucher un mur ni être à l'intérieur d'un objet
  free(x, y, z, tol = .12) {
    _p.set(x, y, z); if (this.push(_p, 1.8, R.STEP) > tol) return false;
    _r.origin.set(x, y + .9, z); _r.direction.copy(UP); let n = 0; for (const h of this.W.bvh.raycast(_r, THREE.DoubleSide)) n += h.face.normal.y > 0 ? 1 : -1; return n <= 0;
  }
  // place pour un corps de hauteur h
  fits(x, y, z, h) { _p.set(x, y, z); if (this.push(_p, h, .3) > .12) return false; _r.origin.set(x, y + .5, z); _r.direction.copy(UP); let n = 0; for (const q of this.W.bvh.raycast(_r, THREE.DoubleSide)) n += q.face.normal.y > 0 ? 1 : -1; return n <= 0; }
  // plusieurs niveaux par case : les bots passent aussi sous les ponts et dans les tunnels
  buildNav() {
    const C = .8, b = this.b, x0 = b.r ? -b.r : b.x0, x1 = b.r ? b.r : b.x1, z0 = b.r ? -b.r : b.z0, z1 = b.r ? b.r : b.z1, nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C), N = nx * nz, H = [], K = [], at = Array.from({ length: N }, () => []);
    for (let k = 0; k < N; k++) {
      const x = x0 + (k % nx + .5) * C, z = z0 + (Math.floor(k / nx) + .5) * C; if (!this.inside(x, z, .3)) continue;
      for (let y = 24, n = 0; n < 12; n++) { const h = this.ray(_c.set(x, y, z), DOWN, y + 5, this.W); if (!h) break; y = h.p.y - .02; if (h.back || h.n.y < .62 || h.p.y > 12) continue; if (this.free(x, h.p.y, z)) { at[k].push(H.length); H.push(h.p.y); K.push(k); } }
    }
    const M = H.length, E = Array.from({ length: M }, () => []), RE = Array.from({ length: M }, () => []);
    const reach = (k, y) => { for (const j of at[k]) if (H[j] <= y + 1.75) return j; return -1; };
    for (let i = 0; i < M; i++) for (const [dx, dz] of DIR) {
      const k = K[i], ix = k % nx, iz = Math.floor(k / nx), cx = ix + dx, cz = iz + dz; if (cx < 0 || cz < 0 || cx >= nx || cz >= nz) continue; const j = reach(cz * nx + cx, H[i]); if (j < 0) continue; const dh = H[j] - H[i]; if (dh < -9) continue;
      if (dx && dz) { const a = reach(k + dx, H[i]), c = reach(k + dz * nx, H[i]); if (a < 0 || c < 0 || Math.abs(H[a] - H[i]) > .6 || Math.abs(H[c] - H[i]) > .6) continue; }
      const y = Math.max(H[i], H[j]), x = x0 + (ix + .5) * C, z = z0 + (iz + .5) * C; if (!this.free(x + dx * C / 2, y, z + dz * C / 2, .2) || Math.abs(dh) > .4 && !(dh > 0 ? this.free(x, y, z, .2) : this.free(x + dx * C, y, z + dz * C, .2))) continue;
      E[i].push([j, Math.hypot(dx, dz) * C * (this.eau && H[j] < -.5 ? 1.7 : 1) + (dh > .95 ? 5 : dh > .4 ? 2.5 : 0) + Math.max(0, -dh) * .4, dh > .4]); RE[j].push(i);
    }
    this.nav = { C, x0, z0, nx, nz, H, K, at, E };
    const sp = this.cfg.spawns; let best = null;
    const flood = (s, G) => { const S = new Set([s]), q = [s]; while (q.length) for (const e of G[q.pop()]) { const j = Array.isArray(e) ? e[0] : e; if (!S.has(j)) { S.add(j); q.push(j); } } return S; };
    for (const s of sp) { const c = this.cell(v3(...s)); if (c < 0) continue; const A = flood(c, E), B = flood(c, RE), g = [...A].filter(x => B.has(x)); if (!best || g.length > best.length) best = g; }
    this.good = new Set(best); this.goodL = best;
    this.spawns = sp.map(s => { const c = this.cell(v3(...s), true), p = this.pos(c); return [p, s[3] * Math.PI / 180]; });
    // huit départs : les quatre de la map, puis les cases les plus éloignées des autres
    for (const L = best.filter((_, i) => i % 9 === 0).map(i => this.pos(i)).filter(p => p.y < 4 && !(this.eau && p.y < 0) && this.inside(p.x, p.z, 1.5)); this.spawns.length < 8 && L.length;) { let b = null, d = -1; for (const p of L) { const q = Math.min(...this.spawns.map(s => s[0].distanceTo(p))); if (q > d) { d = q; b = p; } } this.spawns.push([b, Math.atan2(b.x, b.z)]); }
    tlog('NAV', this.name, 'cases', M, 'reliées', best.length, 'apparitions', this.spawns.slice(0, 4).map((s, i) => s[0].toArray().map(x => +x.toFixed(1)).join('/') + ' écart ' + Math.hypot(s[0].x - sp[i][0], s[0].z - sp[i][2]).toFixed(1)));
  }
  pos(i) { const n = this.nav, k = n.K[i]; return v3(n.x0 + (k % n.nx + .5) * n.C, n.H[i], n.z0 + (Math.floor(k / n.nx) + .5) * n.C); }
  cell(p, good) {
    const n = this.nav; let b = -1, bd = 1e9; const cx = Math.floor((p.x - n.x0) / n.C), cz = Math.floor((p.z - n.z0) / n.C), w = good ? 14 : 3;
    for (let z = cz - w; z <= cz + w; z++) for (let x = cx - w; x <= cx + w; x++) { if (x < 0 || z < 0 || x >= n.nx || z >= n.nz) continue; for (const i of n.at[z * n.nx + x]) { if (good && !this.good.has(i)) continue; const d = Math.hypot(n.x0 + (x + .5) * n.C - p.x, (n.H[i] - p.y) * 1.5, n.z0 + (z + .5) * n.C - p.z); if (d < bd) { bd = d; b = i; } } }
    return b;
  }
  // passage raté par un bot : on ne le repropose plus
  block(a, b) { const n = this.nav, t = this.cell(b); if (t < 0) return; const o = this.pos(t); for (let i = 0; i < n.E.length; i++) if (n.E[i].some(e => e[0] === t)) { const q = this.pos(i); if (Math.hypot(q.x - a.x, q.z - a.z) < 1.3 || Math.hypot(q.x - o.x, q.z - o.z) < .1) n.E[i] = n.E[i].filter(e => e[0] !== t); } this.blocked = (this.blocked || 0) + 1; }
  // plus court chemin ; les tableaux de travail et le tas sont gardés d'un appel à l'autre (T : numéro de l'appel qui a écrit la case)
  path(a, b) {
    const n = this.nav, s = this.cell(a), t = this.cell(b); if (s < 0 || t < 0) return []; const N = n.K.length, W = n.w ||= { g: new Float64Array(N), T: new Uint32Array(N), D: new Uint32Array(N), f: new Int32Array(N), J: new Uint8Array(N), k: [], v: [], n: 0 }, { g, T, D, f, J, k: hk, v: hv } = W, m = ++W.n, C = n.C, K = n.K, nx = n.nx, tx = n.x0 + (K[t] % nx + .5) * C, tz = n.z0 + (Math.floor(K[t] / nx) + .5) * C; let L = 1, ok = false; g[s] = 0; T[s] = m; f[s] = -1; hk[0] = 0; hv[0] = s;
    while (L) {
      const i = hv[0]; if (--L) { const q = hk[L], w = hv[L]; let e = 0; for (;;) { let c = 2 * e + 1; if (c >= L) break; if (c + 1 < L && hk[c + 1] < hk[c]) c++; if (q <= hk[c]) break; hk[e] = hk[c]; hv[e] = hv[c]; e = c; } hk[e] = q; hv[e] = w; }
      if (i === t) { ok = true; break; } if (D[i] === m) continue; D[i] = m; const gi = g[i], E = n.E[i];
      for (let y = 0; y < E.length; y++) {
        const o = E[y], j = o[0], q = gi + o[1]; if (q >= (T[j] === m ? g[j] : 1e9)) continue; g[j] = q; T[j] = m; f[j] = i; J[j] = o[2] ? 1 : 0;
        const r = q + Math.hypot(n.x0 + (K[j] % nx + .5) * C - tx, n.z0 + (Math.floor(K[j] / nx) + .5) * C - tz); let e = L++; while (e) { const p = e - 1 >> 1; if (hk[p] <= r) break; hk[e] = hk[p]; hv[e] = hv[p]; e = p; } hk[e] = r; hv[e] = j;
      }
    }
    if (!ok || s === t) return []; const out = []; for (let i = t; i !== s; i = f[i]) { const p = this.pos(i); p.jump = !!J[i]; out.push(p); } return out.reverse();
  }
}
const _r = new THREE.Ray(), _a = v3(), _b = v3(), _c = v3(), _n = v3(), _s = new THREE.Line3(), _bx = new THREE.Box3(), DOWN = v3(0, -1, 0);
const lumiere = t => { t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const _p2 = v3(), _p = v3(), UP = v3(0, 1, 0), FEET = [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3], [.21, .21], [-.21, .21], [.21, -.21], [-.21, -.21]], DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// fichier allégé (tools/alleger.py puis tools/legers.py) : gzip et géométrie Draco, ou nombres sur 16 bits rangés en écarts
export const V = '?v=4';   // à augmenter quand le format des fichiers change
export async function colis(url, onp) {
  const b = await encore(async i => { const r = await fetch(url + V, i ? { cache: 'reload' } : {}); if (!r.ok) throw new Error('Fichier introuvable : ' + url); const tot = +r.headers.get('content-length') || 0; let n = 0;
    return new Response(r.body.pipeThrough(new TransformStream({ transform(c, k) { n += c.length; onp?.(tot ? Math.min(n / tot, 1) : .5); k.enqueue(c); } })).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }, url), g = await gltf.parseAsync(b, ''), vu = new Set();
  g.scene.traverse(o => { if (o.isMesh && o.geometry.userData.p && !vu.has(o.geometry)) { vu.add(o.geometry); deplie(o.geometry); } }); return g;
}
function deplie(g) {
  const E = g.userData, f = (a, L, n) => { const m = a.itemSize, s = a.array, c = a.count, o = new Float32Array(c * n); for (let k = 0; k < n; k++) { let v = 0; const lo = L[k], q = L[k + n]; for (let i = 0; i < c; i++) { v = v + s[i * m + k] & 65535; o[i * n + k] = lo + v * q; } } return new THREE.BufferAttribute(o, n); }, A = g.attributes;
  g.setAttribute('position', f(A.position, E.p, 3)); if (E.u0) g.setAttribute('uv', f(A.uv, E.u0, 2)); if (E.u1) g.setAttribute('uv1', f(A.uv1, E.u1, 2));
  if (A.normal) { const s = A.normal.array, c = A.normal.count, m = A.normal.itemSize, o = new Float32Array(c * 3); for (let i = 0; i < c; i++) { const x = s[i * m], y = s[i * m + 1], z = s[i * m + 2], l = Math.hypot(x, y, z) || 1; o[i * 3] = x / l; o[i * 3 + 1] = y / l; o[i * 3 + 2] = z / l; } g.setAttribute('normal', new THREE.BufferAttribute(o, 3)); }
  const d = g.index.array, I = new Uint32Array(d.length); let v = 0; for (let i = 0; i < d.length; i++) I[i] = v = v + d[i] | 0; g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = g.boundingSphere = null; g.userData = {};
}
// l'index sert au BVH : on garde les triangles d'origine pour retrouver la matière
export function merge(L) {
  let n = 0; for (const [, q] of L) n += q.index ? q.index.count : q.attributes.position.count;
  const P = new Float32Array(n * 3), surf = [], g = new THREE.BufferGeometry(); let k = 0;
  for (const [s, q] of L) { const a = q.attributes.position, ix = q.index, c = ix ? ix.count : a.count; for (let i = 0; i < c; i++) { const j = ix ? ix.getX(i) : i; P[k++] = a.getX(j); P[k++] = a.getY(j); P[k++] = a.getZ(j); } surf.push([k / 9, s]); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1));
  return { g, surf, bvh: new MeshBVH(g, { targetLeafSize: 6 }) };
}

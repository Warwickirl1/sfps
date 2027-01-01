// Accessoires à débloquer : un par mission et par mission de Survie. Couleur normale en Normal ou Difficile, en or au niveau maximum.
// Formes sculptées par tools/accessoires.py, un fichier par accessoire, chargé seulement s'il est porté.
import { _t } from './lang.js';
import * as THREE from 'three';
import { paquet } from './paquet.js'; import { store, v3, lerp, clamp, smooth, damp, toward, Q, TEST } from './core.js'; import { mobile } from './ombres.js'; import { encore, texl } from './world.js'; import { coupe } from './plastique.js';
// z : places occupées sur le corps ; deux accessoires qui se gênent ne se portent pas ensemble
export const ACC = {
  selle: { n: _t('Selle de fourmi'), de: 'cou', k: 'fourmilier', m: _t('Course à dos de fourmi'), z: ['dos'] },
  sang: { n: _t('Chaussures bactéries'), de: 'cou', k: 'sang', m: _t('Dans le sang'), z: ['pieds'] },
  terre: { n: _t('Chapeau demi-Terre'), de: 'cou', k: 'geant', m: _t('Le géant'), z: ['tete'] },
  bombe: { n: _t('Ceinture d\'explosifs'), de: 'cou', k: 'bombe', m: _t('Au cœur de la bombe'), z: ['taille'] },
  fourmi: { n: _t('Masque de fourmi'), de: 'mis', k: 'fourmis', m: _t('Premier contact'), z: ['tete'] },
  cafard: { n: _t('Antennes de cafard'), de: 'mis', k: 'cafard', m: _t('Derrière les murs'), z: ['tete'] },
  araignee: { n: _t('Costume d\'araignée'), de: 'mis', k: 'araignee', m: _t('Silence radio'), z: ['corps'] },
  abeille: { n: _t('Ailes d\'abeille'), de: 'mis', k: 'guepes', m: _t('Supériorité aérienne'), z: ['dos'] },
  ver: { n: _t('Déguisement de ver de terre'), de: 'mis', k: 'ver', m: _t('Sous la surface'), z: ['corps', 'tete', 'taille', 'dos'] },
  pattes: { n: _t('Jambes d\'araignée'), de: 'mis', k: 'invasion', m: _t('Dernière ligne'), z: ['jambes'] },
  lune: { n: _t('Masque de lune'), de: 'mis', k: 'jardin', m: _t('La longue nuit'), z: ['tete'] }
};
export const IDS = Object.keys(ACC), deMission = (de, k) => IDS.find(i => ACC[i].de === de && ACC[i].k === k);
// 0 : à gagner, 1 : couleur normale, 2 : or aussi. Se lit dans les missions déjà réussies : ce qui a été gagné avant compte.
export const acquis = id => { const A = ACC[id], d = store.get(A.de, {})?.[A.k], n = A.de === 'cou' ? d?.[0] : d; return n >= 2 ? 2 : n >= 0 ? 1 : 0; };
export const okAcc = x => { const o = {}, pris = new Set(); if (x && typeof x === 'object') for (const id of IDS) { const v = x[id]; if (v !== 1 && v !== 2 || ACC[id].z.some(z => pris.has(z))) continue; o[id] = v; ACC[id].z.forEach(z => pris.add(z)); } return o; };
const FORCE = TEST && Q.has('acc') ? Object.fromEntries(Q.get('acc').split(',').filter(Boolean).map(s => { const [a, b] = s.split(':'); return [a, +b || 1]; })) : null;
export const portes = () => { if (FORCE) return okAcc(FORCE); const x = store.get('acc', {}), o = {}; for (const id of IDS) if (x?.[id] && acquis(id)) o[id] = Math.min(x[id], acquis(id)); return okAcc(o); };
// v : 0 enlève, 1 couleur normale, 2 or
export function porte(id, v) { const x = portes(); delete x[id]; if (v) { for (const o of Object.keys(x)) if (ACC[o].z.some(z => ACC[id].z.includes(z))) delete x[o]; x[id] = Math.min(v, acquis(id)); } store.set('acc', okAcc(x)); }
export const neufs = () => { const vu = store.get('accvu', {}); return IDS.filter(i => acquis(i) > (vu[i] || 0)); };
export const vu = id => { const d = store.get('accvu', {}); d[id] = acquis(id); store.set('accvu', d); };
export const vus = () => store.set('accvu', Object.fromEntries(IDS.map(i => [i, acquis(i)])));

// ---------- matières ----------
const T = { value: 0 };
const BRUIT = `
float ah(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float an(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ah(i),ah(i+vec3(1,0,0)),f.x),mix(ah(i+vec3(0,1,0)),ah(i+vec3(1,1,0)),f.x),f.y),mix(mix(ah(i+vec3(0,0,1)),ah(i+vec3(1,0,1)),f.x),mix(ah(i+vec3(0,1,1)),ah(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 ag(vec3 p){vec2 e=vec2(.1,0.);float a=an(p);return vec3(an(p+e.xyy)-a,an(p+e.yxy)-a,an(p+e.yyx)-a)/e.x;}
`;
// 0 chitine, 1 cuir, 2 velours, 3 poil, 4 métal, 5 carton, 6 œil, 7 roche, 8 peau humide, 9 gelée, 10 lumière
function matiere(or) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, metalness: or ? 1 : 0, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: or ? 1.35 : 1.05 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = T; s.vertexShader = 'uniform float uT;attribute vec4 aM;varying vec4 vM;varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 vM=aM*vec4(12.75,1.,1.,1.);vO=position;{float k=aM.z*aM.z;transformed+=vec3(sin(uT*2.3+position.y*5.+position.x*9.),sin(uT*1.9+position.z*7.+position.x*3.)*.7,cos(uT*2.7+position.y*6.-position.x*7.))*k*.022;}`);
    s.fragmentShader = `uniform mat3 normalMatrix;varying vec4 vM;varying vec3 vO;
const vec4 AR[11]=vec4[11](vec4(.34,.75,.35,60.),vec4(.56,.12,1.,70.),vec4(.95,0.,1.3,110.),vec4(.62,0.,0.,40.),vec4(.30,0.,.35,120.),vec4(.62,.10,.55,90.),vec4(.06,1.,0.,40.),vec4(.96,0.,1.5,55.),vec4(.36,.85,.30,45.),vec4(.24,.9,.35,30.),vec4(.5,0.,0.,40.));
` + BRUIT + s.fragmentShader
      .replace('#include <color_fragment>', `int mi=int(vM.x+.5);vec4 ar=AR[clamp(mi,0,10)];float ao=vColor.a,bo=vM.y,a1=an(vO*ar.w),a2=an(vO*ar.w*4.3);vec3 alb=pow(max(vColor.rgb,0.),vec3(2.2));
 bool noir=mi==6,lum=mi==10;float us=smoothstep(.62,.92,bo)*smoothstep(.35,.7,a1*.6+a2*.4);
 ${or ? `float l=dot(alb,vec3(.3,.5,.2));l=l/(l+.10);bool so=mi==1&&l<.265;
 vec3 au=mix(vec3(.72,.33,.055),vec3(1.,.70,.27),clamp(.25+l*1.05+.15*(a1-.5),0.,1.));
 diffuseColor.rgb=noir?vec3(.012,.008,.006):lum?alb:so?mix(vec3(.020,.012,.008),vec3(.16,.08,.03),us*.5):mix(au*mix(vec3(.30,.16,.07),vec3(1.),smoothstep(.15,.95,ao)),vec3(1.,.78,.40),us*.6);`
        : `alb*=.86+.28*a1;if(mi==1||mi==5)alb=mix(alb,alb*1.9+.03,us*.55);if(mi==4)alb=mix(alb*mix(.35,1.,ao),vec3(.75,.72,.66),us*.6);
 diffuseColor.rgb=alb*mix(.30,1.,ao);`}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${or ? 'noir?.08:so?.55:clamp(.17+ar.x*.20+(a1-.5)*.14+(a2-.5)*.08+(1.-ao)*.25-us*.06,.10,.62)' : 'clamp(ar.x+(a1-.5)*.16+(a2-.5)*.08-us*.12+(1.-ao)*.12,.05,1.)'};`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=${or ? '(noir||so||lum)?0.:1.' : 'mi==4?1.:0.'};`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 {float px=length(fwidth(vO)),kf=clamp(1.-px*ar.w*1.4,0.,1.),k2=clamp(1.-px*ar.w*6.,0.,1.);vec3 g=ag(vO*ar.w)*.10*ar.z*kf+ag(vO*ar.w*4.3)*.055*ar.z*k2;
 if(mi==2)g+=ag(vO*vec3(260.,46.,260.))*.16*clamp(1.-px*300.,0.,1.);
 if(mi==6){vec3 q=vO*170.;vec2 h=vec2(q.x+q.z*.6,q.y);h.x+=mod(floor(h.y/.866),2.)*.5;vec2 c=vec2(fract(h.x)-.5,fract(h.y/.866)-.5);g+=vec3(c,0.)*.30*clamp(1.-px*170.*1.5,0.,1.)*step(vM.w,.5);}
 normal=normalize(normal-normalMatrix*g*${or ? '.45' : '1.'});}`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n clearcoatNormal=normalize(mix(clearcoatNormal,normal,.45));')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
 material.clearcoat=${or ? 'noir?1.:0.' : 'ar.y*mix(.35,1.,ao)'};material.clearcoatRoughness=${or ? '.05' : 'mi==6?.04:mi==8?.16:mi==9?.09:.22'};`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance*=mix(.35,1.,ao);radiance*=mix(.18,1.,ao);')
      .replace('#include <opaque_fragment>', `float fr=pow(max(1.-abs(dot(normal,normalize(vViewPosition))),0.),2.4);
 ${or ? '' : `if(mi==9)outgoingLight=outgoingLight*(1.+.9*fr)+alb*(.10+.55*fr)*dot(outgoingLight,vec3(.6));
 if(mi==8)outgoingLight+=vec3(.55,.12,.07)*fr*dot(outgoingLight,vec3(.45));
 if(mi==2||mi==3)outgoingLight+=(alb*1.6+.012)*fr*dot(irradiance,vec3(.3));`}
 if(lum)outgoingLight=alb*2.6;
 #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'acc' + or; return m;
}
function voile(or) { return new THREE.MeshPhysicalMaterial({ vertexColors: true, color: or ? 0xffb63c : 0xffffff, transparent: true, side: THREE.DoubleSide, roughness: or ? .22 : .16, metalness: or ? .75 : 0, iridescence: or ? .15 : .9, iridescenceIOR: 1.45, iridescenceThicknessRange: [180, 420], envMapIntensity: 1.5, specularIntensity: 1 }); }
const cartes = [], TX = {};   // le chapeau attend sa carte, sinon il apparaîtrait noir ; une seule copie pour toutes les matières
function sol(or) {
  const t = (n, s) => TX[n] ||= (() => { let x; cartes.push(new Promise(r => x = texl.load('assets/acc/' + n, r, undefined, r))); x.flipY = false; x.anisotropy = 8; if (s) x.colorSpace = THREE.SRGBColorSpace; return x; })(), m = new THREE.MeshPhysicalMaterial({ map: t('terre.webp', true), normalMap: t('terre_n.webp'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: .6, metalness: or ? 1 : 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: or ? 1.35 : 1 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 vec3 tc=diffuseColor.rgb;float mer=smoothstep(.0,.05,tc.b-max(tc.r,tc.g)*1.05),nei=smoothstep(.45,.75,min(tc.r,min(tc.g,tc.b)));${or ? 'float l=dot(tc,vec3(.3,.5,.2));diffuseColor.rgb=mix(mix(vec3(.86,.50,.13),vec3(1.,.74,.32),clamp(l*3.,0.,1.)),vec3(.42,.17,.025),mer);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.86,.56),nei);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${or ? 'mix(mix(.20,.36,mer),.14,nei)' : 'mix(mix(.78,.22,mer),.55,nei)'};`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n material.clearcoat=${or ? '0.' : 'mer*.9'};`); };
  m.customProgramCacheKey = () => 'accterre' + or; return m;
}
// costume : velours noir posé sur le vrai corps, bagues orange aux articulations. b : 0 rien, 1 bague en haut, 2 en bas, 3 buste
function velours(or, b, nm) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92, metalness: or ? 1 : 0, normalMap: nm || null, envMapIntensity: or ? 1.3 : .9 }); if (nm) m.normalScale = new THREE.Vector2(1.2, 1.2);
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vO,vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position;vP=normal;');
    s.fragmentShader = 'uniform mat3 normalMatrix;varying vec3 vO,vP;\n' + BRUIT + s.fragmentShader.replace('#include <color_fragment>', `float f1=an(vO*vec3(240.,42.,240.)),f2=an(vO*34.),or_=0.;
 ${b === 1 ? 'or_=smoothstep(-.115,-.085,vO.y+.02*(f2-.5));' : b === 2 ? 'or_=smoothstep(-.215,-.245,vO.y+.02*(f2-.5));' : b === 3 ? 'if(vP.z>.1){float x=abs(vO.x),y=vO.y-.05;or_=smoothstep(.012,.0,abs(x-(.105-.16*y)*(.62+.38*abs(sin(y*24.))))-.010)*step(.0,y)*step(y,.36);or_*=.85;}else if(vP.z<-.1){float x=abs(vO.x),y=vO.y;or_=smoothstep(.010,.0,abs(x-.035-.16*abs(y-.22))-.012)*step(.07,y)*step(y,.37)*.9;}' : ''}
 vec3 ve=mix(vec3(.016,.012,.011),vec3(.50,.13,.016),or_)*(.5+1.*f1);diffuseColor.rgb=${or ? 'mix(vec3(.50,.215,.035),vec3(1.,.72,.29),or_)*(.7+.5*f1)' : 've'};`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${or ? 'mix(.46,.22,or_)+(f1-.5)*.12' : '.92'};`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal-normalMatrix*(ag(vO*vec3(240.,42.,240.))*.20*clamp(1.-length(fwidth(vO))*260.,0.,1.)+ag(vO*30.)*.05));')
      .replace('#include <opaque_fragment>', `float fr=pow(max(1.-abs(dot(normal,normalize(vViewPosition))),0.),2.2);${or ? '' : 'outgoingLight+=(ve*1.8+vec3(.020,.017,.016))*fr*dot(irradiance,vec3(.33))*1.4;'}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'velours' + or + b + !!nm; return m;
}
const MA = new Map(), mat = (n, f) => { let m = MA.get(n); if (!m) MA.set(n, m = f()); return m; };
// VRAI : 1 pendant qu'on habille le vrai soldat des films. Le faisceau de la machine l'efface en montant, et fait apparaître les mêmes accessoires sur le jouet.
let VRAI = 0; const faisceau = m => coupe(m, VRAI);
const M1 = or => mat('m' + or + VRAI, () => faisceau(matiere(or))), MV = or => mat('v' + or + VRAI, () => faisceau(voile(or))), MT = or => mat('t' + or + VRAI, () => faisceau(sol(or))), MC = (or, b, nm) => mat('c' + or + b + (nm?.uuid || '') + VRAI, () => faisceau(velours(or, b, nm)));

// ---------- fichiers ----------
const F = {}, P = {};
export const charge = (id, c) => P[id + c] ||= paquet(`assets/acc/${id}_${c}.bin`).then(r => { for (const g of Object.values(r.G)) { const m = g.userData.m; g.userData = {}; if (m) g.setAttribute('aM', new THREE.BufferAttribute(m, 4, true)); g.computeBoundingSphere(); } return F[id + c] = r; }).catch(e => { P[id + c] = null; throw e; });
// les accessoires de tous les joueurs d'une partie, avant qu'elle commence
export const precharge = L => Promise.all(L.flatMap(k => { if (!k || !Object.hasOwn(AJ.terre, k.c)) return []; const x = okAcc(k.x); return Object.entries(x).map(([i, v]) => pret(i, k.c, v).catch(() => {})); }));
const pret = async (id, c, v) => { if (id === 'terre') { MT(v === 2 ? 1 : 0); await Promise.all(cartes); } return charge(id, c); };

// ---------- pose sur le personnage ----------
// taille et place des formes communes, selon le personnage : [échelle x, y, z], [place]
const AJ = {
  fourmi: { soldat: [[1, 1, 1], [0, .005, 0]], briko: [[1.02, 1.04, 1.02], [0, .015, 0]], kosmo: [[1.12, 1.12, 1.12], [0, .012, 0]] },
  araignee: { soldat: [[1.04, 1.02, 1.05], [0, -.012, -.006]], briko: [[1.16, 1.06, .95], [0, .030, .004]], kosmo: [[1.42, 1.32, 1.42], [0, .010, -.012]] },
  lune: { soldat: [[.96, .96, .98], [0, -.005, -.012]], briko: [[1.13, 1.16, 1.12], [0, .034, -.055]], kosmo: [[1.22, 1.24, 1.18], [0, .014, -.024]] },
  terre: { soldat: [[.206, .206, .206], [0, .150, .004]], briko: [[.222, .195, .222], [0, .299, 0]], kosmo: [[.246, .236, .246], [0, .200, 0]] },
  sang: { soldat: [[1, 1, 1], [0, 0, -.03]], briko: [[1, 1, 1], [0, 0, -.02]], kosmo: [[1, 1, 1], [0, 0, -.01]] }
};
const X = v3(1, 0, 0), Y = v3(0, 1, 0), m4 = new THREE.Matrix4();
const mesh = (g, m, o, s) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.userData.acc = 1; o.add(q); if (s) { q.scale.set(...s[0]); q.position.set(...s[1]); } return q; };
// une pièce du corps recouverte disparaît, sans emporter ce qui y est accroché
function cache(S, n) { let o = S.p[n]; if (!o || o.userData.cache) return; if (o.isMesh) { const a = new THREE.Group(); a.name = o.name; a.position.copy(o.position); a.quaternion.copy(o.quaternion); for (const c of [...o.children]) if (c.userData.acc) a.add(c); const p = o.parent; p.add(a); o.position.set(0, 0, 0); o.quaternion.identity(); a.add(o); S.p[n] = a; o.visible = false; o = a; } else for (const c of o.children) if (!c.userData.acc) c.visible = false; o.userData.cache = 1; }
// le gilet du vrai soldat est plus épais : les sangles passent par-dessus
const sangles = (S, m) => { if (S.c === 'moderne') { m.scale.set(1.03, 1.02, 1.20); m.position.y = -.005; } };
const POSE = {
  tete(S, id, or) { if (id === 'fourmi' || id === 'lune') cache(S, 'Head'); mesh(F[id + S.ca].G[id], M1(or), S.p.Head, AJ[id][S.ca]); },
  fourmi(S, or) { POSE.tete(S, 'fourmi', or); },
  lune(S, or) { POSE.tete(S, 'lune', or); mesh(F['lune' + S.ca].G.luneO, M1(or), S.p.Head, AJ.lune[S.ca]); },
  cafard(S, or) { mesh(F['cafard' + S.ca].G.cafard, M1(or), S.p.Head); },
  terre(S, or) { const g = new THREE.Group(); g.userData.acc = 1; const [s, p] = AJ.terre[S.ca]; g.scale.set(...s); g.position.set(...p); g.rotation.set(-.07, 0, .10); mesh(F['terre' + S.ca].G.globe, MT(or), g); mesh(F['terre' + S.ca].G.coupe, M1(or), g); S.p.Head.add(g); },
  bombe(S, or) { mesh(F['bombe' + S.ca].G.bombe, M1(or), S.p.Pelvis); },
  sang(S, or) { for (const c of ['L', 'R']) { cache(S, 'Foot' + c); const m = mesh(F['sang' + S.ca].G.sang, M1(or), S.p['Foot' + c], AJ.sang[S.ca]); if (c === 'L') m.scale.x *= -1; } },
  selle(S, or) { const p = F['selle' + S.ca].x.dos, g = mesh(F['selle' + S.ca].G.selle, M1(or), S.p.Torso); g.position.set(p[0], p[1], p[2] - .004); if (S.ca === 'briko') g.scale.setScalar(.94); sangles(S, mesh(F['selle' + S.ca].G.selleB, M1(or), S.p.Torso)); if (S.ant) S.ant.visible = false; },
  ver(S, or) { for (const [n, k] of [['Head', 'T'], ['Torso', 'B'], ['Pelvis', 'P']]) { if (n !== 'Head') cache(S, n); mesh(F['ver' + S.ca].G['ver' + k], M1(or), S.p[n]); } },
  abeille(S, or) {
    const p = F['abeille' + S.ca].x.dos, h = new THREE.Group(); h.userData.acc = 1; h.position.set(...p); S.p.Torso.add(h); mesh(F['abeille' + S.ca].G.harnais, M1(or), h); sangles(S, mesh(F['abeille' + S.ca].G.bretelles, M1(or), S.p.Torso)); if (S.ant) S.ant.visible = false; const L = [];
    for (const s of [1, -1]) for (const [n, y, z] of [['aileA', .040, 0], ['aileP', -.034, -.004]]) { const a = new THREE.Group(); a.position.set(s * .078, y, .054 + z); a.rotation.order = 'YZX'; const i = new THREE.Group(); i.scale.x = s; mesh(F['abeille' + S.ca].G[n + '_n'], M1(or), i); const v = mesh(F['abeille' + S.ca].G[n + '_m'], MV(or), i); v.castShadow = false; v.renderOrder = 2; a.add(i); h.add(a); L.push({ a, s, b: n === 'aileP' }); }
    let e = 0, ph = 0, bat = 0, pro = 2; return dt => { const f = S.f; pro -= dt; if (pro < 0) { bat = .35; pro = 2.5 + Math.random() * 4; } bat -= dt; const vif = !f.grounded || f.dash > 0 ? 1 : bat > 0 ? .5 : f.sprint > .5 ? .35 : 0; e = lerp(e, vif, damp(12, dt)); ph += dt * lerp(2, 62, Math.min(e * 1.6, 1)); const w = Math.sin(ph); for (const { a, s, b } of L) { const o = lerp(.42 + .05 * Math.sin(ph * (e < .1 ? 1 : 0)), .30 + w * .62, e) + (b ? .06 : 0); a.rotation.set(0, -s * o, s * ((b ? -.34 : .50) + .10 * e * (b ? -1 : 1))); } };
  },
  araignee(S, or) {
    const nm = S.ca === 'soldat' ? 1 : 0; S.costume = 1; if (S.heros) for (const o of S.heros.O) o.visible = false; for (const n in S.p) { const o = S.p[n], b = n.startsWith('UpperArm') ? 2 : n.startsWith('ForeArm') ? 1 : n.startsWith('Shin') ? 1 : n === 'Torso' ? 3 : 0, L = []; o.traverse(q => { if (q.isMesh && !q.userData.acc && !q.name.startsWith('Team') && !q.parent?.name.startsWith('Team')) L.push(q); }); for (const q of L) { const v = (q.userData.m || q.material).normalMap, m = MC(or, b, nm && v || null); q.userData.m = m; q.material = m; } if (L[0]) { const h = mesh(duvet(S.c + n, L[0].geometry, b, n), M1(or), o); if (L[0] !== o) h.applyMatrix4(L[0].matrix); } }
    mains(S.rig, or); mesh(F['araignee' + S.ca].G.araignee, M1(or), S.p.Head, AJ.araignee[S.ca]);
  },
  pattes(S, or) { mesh(F['pattes' + S.ca].G.patH, M1(or), S.p.Pelvis); return huit(S, or); }
};
export const mains = (rig, or) => { for (const h of [rig.hl, rig.hr]) h.traverse(q => { if (!q.isMesh || !q.material.visible) return; const m = MC(or, 0, null); if (q.userData.m) q.userData.m = m; q.material = m; }); };
export const manches = (L, or) => { for (const a of L) a.traverse(q => { if (q.isMesh) q.material = MC(or, 1, null); }); };
// poils semés sur la vraie surface de chaque pièce du corps, une seule fois par personnage
const DUV = new Map(); function duvet(k, geo, b, nom) {
  let g = DUV.get(k); if (g) return g; const p = geo.attributes.position, q = geo.attributes.normal, ix = geo.index, n = (ix ? ix.count : p.count) / 3, at = i => ix ? ix.getX(i) : i, C = new Float32Array(n), a = v3(), c = v3(), d = v3(), e = v3(); let s = 0, r = 7; const al = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { a.fromBufferAttribute(p, at(i * 3)); c.fromBufferAttribute(p, at(i * 3 + 1)).sub(a); d.fromBufferAttribute(p, at(i * 3 + 2)).sub(a); C[i] = s += c.cross(d).length(); }
  const N = Math.min(Math.round(s * 1500), nom === 'Torso' ? 700 : 330), PO = [], NO = [], CO = [], ID = [], MM = [];
  for (let i = 0; i < N; i++) { const x = al() * s; let l = 0, h = n - 1; while (l < h) { const m = l + h >> 1; if (C[m] < x) l = m + 1; else h = m; } let u = al(), v = al(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [i0, i1, i2] = [at(l * 3), at(l * 3 + 1), at(l * 3 + 2)]; a.fromBufferAttribute(p, i0).multiplyScalar(1 - u - v).addScaledVector(c.fromBufferAttribute(p, i1), u).addScaledVector(c.fromBufferAttribute(p, i2), v); d.fromBufferAttribute(q, i0).multiplyScalar(1 - u - v).addScaledVector(c.fromBufferAttribute(q, i1), u).addScaledVector(c.fromBufferAttribute(q, i2), v).normalize(); d.y -= .75; d.x += (al() - .5) * .5; d.z += (al() - .5) * .5; d.normalize(); const L = .020 + .016 * al(), or = b === 1 ? a.y > -.10 : b === 2 ? a.y < -.23 : 0, col = or ? [.74, .40, .15] : [.27, .24, .23], o = PO.length / 3; e.set(al() - .5, al() - .5, al() - .5).cross(d).normalize(); c.crossVectors(d, e); for (let j = 0; j < 3; j++) { const w = j * 2.094, cw = Math.cos(w), sw = Math.sin(w), nx = e.x * cw + c.x * sw, ny = e.y * cw + c.y * sw, nz = e.z * cw + c.z * sw; PO.push(a.x + nx * .0015, a.y + ny * .0015, a.z + nz * .0015); NO.push(nx, ny, nz); CO.push(...col, .6); MM.push(60, 128, 0, 0); ID.push(o + j, o + (j + 1) % 3, o + 3); } PO.push(a.x + d.x * L, a.y + d.y * L, a.z + d.z * L); NO.push(d.x, d.y, d.z); CO.push(...col, 1); MM.push(60, 128, 0, 0); }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(PO, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NO, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(CO, 4)); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(MM), 4, true)); g.setIndex(ID); g.computeBoundingSphere(); DUV.set(k, g); return g;
}
// huit pattes articulées : chaque pied reste planté au sol, puis fait un pas quand le corps s'est éloigné
const LA = .50, LB = .46, LC = .36, ANG = [-62, -22, 22, 60];
function huit(S, or) {
  const G3 = ['patA', 'patB', 'patC'].map(n => { const m = new THREE.InstancedMesh(F['pattes' + S.ca].G[n], M1(or), 8); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.acc = 1; S.g.add(m); return m; }), at = F['pattes' + S.ca].x.hanches;
  const L = at.map((h, i) => ({ h: v3(h[0], h[1], h[2]), a: (i < 4 ? 1 : -1), t: ANG[i % 4] * Math.PI / 180, g: (i % 4 + (i < 4 ? 0 : 1)) % 2, p: null, q: v3(), d: v3(), k: 1 })), H = v3(), R = v3(), W = v3(), u = v3(), K = v3(), C = v3(), D = v3(), PO = v3(), q = new THREE.Quaternion(), un = v3(1, 1, 1), b = v3(), z = v3(), x = v3(); let air = 0;
  const seg = (m, i, a, c, pole) => { b.subVectors(a, c).normalize(); z.copy(pole).addScaledVector(b, -pole.dot(b)).normalize(); x.crossVectors(b, z); m4.makeBasis(x, b, z).setPosition(a); m.setMatrixAt(i, m4); };
  return dt => {
    const f = S.f, g = S.g, s = S.s, ya = g.rotation.y, w = f.g?.world, pel = S.p.Pelvis, v = f.v, sp = Math.hypot(v.x, v.z); air = toward(air, f.grounded ? 0 : 1, dt * 6); const pr = f.prone || 0, ray = (1 + .12 * pr) * .84, occ = [0, 0]; for (const l of L) if (l.k < 1) occ[l.g]++;
    L.forEach((l, i) => {
      // point d'appui voulu, un peu en avant du mouvement
      const ox = l.a * Math.cos(l.t) * ray, oz = Math.sin(l.t) * ray, cy = Math.cos(ya), sy = Math.sin(ya); R.set(ox * cy + oz * sy, 0, -ox * sy + oz * cy).multiplyScalar(s).add(g.position); W.copy(R).addScaledVector(v, Math.min(.10, .5 / (sp + .1)));
      if (!l.p) { l.p = W.clone(); l.p.y = pied(w, W, g.position.y); l.q.copy(l.p); }
      const e = Math.hypot(l.p.x - R.x, l.p.z - R.z) / s;
      if (l.k >= 1 && air < .5 && (e > .62 || e > (sp > .4 ? .24 : .10) && !occ[1 - l.g])) { l.q.copy(l.p); l.d.copy(W); l.d.y = pied(w, W, g.position.y); l.k = 0; occ[l.g]++; }
      if (l.k < 1) { l.k = Math.min(1, l.k + dt / clamp(.20 - sp * .014, .075, .20)); if (sp > .4) { l.d.x = W.x; l.d.z = W.z; } const k = smooth(0, 1, l.k); l.p.lerpVectors(l.q, l.d, k); l.p.y += Math.sin(k * Math.PI) * .20 * s; } if (e > 1.4) l.p = null;
      // tout se calcule dans le repère du corps
      H.copy(l.h).applyQuaternion(pel.quaternion).add(pel.position); C.copy(l.p || W).sub(g.position).applyAxisAngle(Y, -ya).divideScalar(s); if (air > 0) { D.set(l.a * Math.cos(l.t) * .62, H.y - .62 + .05 * Math.sin(T.value * 7 + i), Math.sin(l.t) * .62 + .12); C.lerp(D, smooth(0, 1, air)); }
      u.set(C.x - H.x, 0, C.z - H.z); const r = u.length() || 1; u.divideScalar(r); const inc = .34 + .10 * Math.sin(i * 2.1); K.copy(C).addScaledVector(Y, LC * Math.cos(inc)).addScaledVector(u, -LC * Math.sin(inc)); D.subVectors(K, H); let n = D.length(); const max = LA + LB - .01; if (n > max) { K.copy(H).addScaledVector(D, max / n); n = max; const t = v3().subVectors(C, K); if (t.length() > .001) C.copy(K).addScaledVector(t.normalize(), LC); } if (n < .12) n = .12; D.normalize(); const a = (LA * LA - LB * LB + n * n) / (2 * n), hh = Math.sqrt(Math.max(LA * LA - a * a, 0)); PO.copy(Y).addScaledVector(D, -Y.dot(D)).normalize(); const ge = v3().copy(H).addScaledVector(D, a).addScaledVector(PO, hh);
      seg(G3[0], i, H, ge, u); seg(G3[1], i, ge, K, u); seg(G3[2], i, K, C, u);
    });
    for (const m of G3) m.instanceMatrix.needsUpdate = true;
  };
}
const _o = v3(), _d = v3(0, -1, 0); const pied = (w, p, y) => { if (!w?.ray) return y; _o.set(p.x, y + .75, p.z); const h = w.ray(_o, _d, 1.7); return h ? h.p.y : y - .12; };
// habille un personnage ; ce qui n'est pas encore chargé arrive juste après
export function habille(S, x) {
  // le vrai soldat des films a la carrure du soldat jouet : il porte les mêmes formes
  const vrai = S.c === 'moderne'; S.ca = vrai ? 'soldat' : S.c; if (!AJ.terre[S.ca]) return; x = okAcc(x); S.anim = []; const met = id => { VRAI = vrai ? 1 : 0; let a; try { a = POSE[id](S, x[id] === 2 ? 1 : 0); } finally { VRAI = 0; } if (a) S.anim.push(a); };
  // le costume d'abord : il repeint le corps, le reste se pose dessus
  const L = Object.keys(x).sort((a, b) => (b === 'araignee') - (a === 'araignee')), tard = L.filter(i => !F[i + S.ca]); for (const i of L) if (F[i + S.ca]) met(i);
  if (tard.length) Promise.all(tard.map(i => pret(i, S.ca, x[i]))).then(() => { if (S.dead || S.parti) return; tard.forEach(met); mobile(S.g); S.ghost(S.isGhost); S.pose?.(0); }).catch(() => {});
}
export function anime(S, dt) { T.value = performance.now() / 1000 % 3600; for (const a of S.anim) a(dt); }

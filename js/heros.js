// Personnages des films, vus de près : têtes, bustes et bras plus fins (tools/heros.py), vrais yeux derrière un vrai verre, trame de tissu. Chargés avec les films seulement.
import * as THREE from 'three';
import { colis, V } from './world.js'; import { mobile } from './ombres.js'; import { coupe } from './plastique.js';
let H = null, T = null, IRIS = null; const MAT = {}, PEAU = new THREE.Color(.31, .172, .115);
// l'image est dépliée hors du fil principal : l'envoi à la carte graphique ne coûte presque plus rien
const image = async (n, srgb) => { const r = await fetch('assets/film/' + n + (V || '')); if (!r.ok) throw new Error(n); const t = new THREE.Texture(await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
export const heros = () => H ||= Promise.all([colis('assets/film/heros.bin'), ...['A', 'B'].flatMap(k => [image(`heros${k}_albedo.webp`, true), image(`heros${k}_normal.webp`), image(`heros${k}_orm.webp`)])]).then(([g, ...t]) => { const G = {}; g.scene.traverse(o => { if (o.isMesh) G[o.name] = o.geometry; }); T = { G, A: t.slice(0, 3), B: t.slice(3) }; }).catch(() => { H = null; });
// les images partent vers la carte graphique avant le film, pas au premier gros plan
export const herosCarte = r => { if (T && !T.vu) { T.vu = true; for (const t of [...T.A, ...T.B]) r.initTexture(t); } };
// trame : relief de fil tissé posé sur la forme, effacé quand il devient plus petit qu'un point de l'écran
const TRAME = `
{ float ti=texture2D(roughnessMap,vRoughnessMapUv).r; vec3 an=abs(vNo); vec2 q=an.y>max(an.x,an.z)?vPo.xz:an.x>an.z?vPo.zy:vPo.xy; q*=620.; float fw=max(length(dFdx(q)),length(dFdy(q))), k=ti*(1.-smoothstep(.22,.75,fw));
 if(k>.01){ vec2 c=fract(q)-.5; float s=step(.5,fract((floor(q.x)+floor(q.y))*.5)); vec2 g=s>.5?vec2(c.x*1.7,c.y*.5):vec2(c.x*.5,c.y*1.7); vec3 a=dFdx(vVp),b=dFdy(vVp); vec2 da=dFdx(q),db=dFdy(q); float de=da.x*db.y-da.y*db.x; if(abs(de)>1e-9){ vec3 tx=normalize((a*db.y-b*da.y)/de), ty=normalize((b*da.x-a*db.x)/de); normal=normalize(normal+(tx*g.x+ty*g.y)*k*.62); } } }`;
function matiere(k, hab, jo) {
  if (jo) return MAT[k + '_jo'] ||= coupe(neuve(k), 1); return MAT[k + (hab ? hab[0] : '')] ||= neuve(k, hab);
}
function neuve(k, hab) {
  const cle = k + (hab ? hab[0] : ''); return (() => {
    const [map, normalMap, orm] = T[k], m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(.95, .95) }), C = new THREE.Color(...(hab ? hab[1] : [1, 1, 1])), [lo, hi] = hab ? hab.slice(2) : [0, 1];
    m.onBeforeCompile = s => {
      s.uniforms.uT = { value: C }; s.vertexShader = 'varying vec3 vPo,vNo,vVp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPo=position;vNo=normal;').replace('#include <project_vertex>', '#include <project_vertex>\nvVp=mvPosition.xyz;');
      s.fragmentShader = 'uniform vec3 uT;varying vec3 vPo,vNo,vVp;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
float peau=${k === 'A' ? 'vPo.z<-.04&&length((vPo.xy-vec2(0.,.0985))/vec2(.060,.0245))<1.?smoothstep(.02,.07,diffuseColor.r-diffuseColor.b*1.5):0.' : '0.'};
${hab ? `{float y=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(mix(vec3(y),uT,smoothstep(${lo.toFixed(3)},${hi.toFixed(3)},y))*mix(.8,1.12,smoothstep(.04,.3,y)),diffuseColor.rgb,peau);}` : ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.44);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=.35;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + TRAME)
        // duvet du tissu : un peu de lumière accrochée sur la tranche ; peau : le bord s'éclaire en chaud
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{float f=pow(1.-saturate(dot(normal,geometryViewDir)),3.);float ti=texture2D(roughnessMap,vRoughnessMapUv).r;reflectedLight.directDiffuse*=1.+f*(ti*.55+peau*.6);reflectedLight.directDiffuse+=peau*vec3(.05,.012,.006)*reflectedLight.directDiffuse.g*4.;}`);
    }; m.customProgramCacheKey = () => 'heros' + cle; return m;
  })();
}
// œil : iris peint une fois, assez sombre, avec un bord net
function iris() {
  if (IRIS) return IRIS; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#b9aea6'; x.fillRect(0, 0, 256, 256); let g = x.createRadialGradient(128, 128, 40, 128, 128, 128); g.addColorStop(0, 'rgba(150,70,60,0)'); g.addColorStop(1, 'rgba(140,60,50,.55)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.save(); x.translate(128, 128); g = x.createRadialGradient(0, 0, 10, 0, 0, 58); g.addColorStop(0, '#4a3a22'); g.addColorStop(.55, '#52616a'); g.addColorStop(.88, '#2c383f'); g.addColorStop(1, '#0c1013'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 58, 0, 7); x.fill(); for (let i = 0; i < 150; i++) { const a = i / 150 * 6.283, r = 24 + (i * 37 % 13), R = 44 + (i * 53 % 11); x.strokeStyle = i % 3 ? 'rgba(170,190,200,.20)' : 'rgba(10,12,16,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a + .05) * R, Math.sin(a + .05) * R); x.stroke(); }
  x.fillStyle = '#020202'; x.beginPath(); x.arc(0, 0, 23, 0, 7); x.fill(); x.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return IRIS = t;
}
const RO = .0122, RL = RO * 1.075; let GO = null, GP = null, VERRE = null, MO = null, MP = null, ECU = null, ZO = 0;
// paupières : une coque de peau ouverte en amande ; l'ouverture se referme quand l'œil cligne
function paupiere() {
  const m = new THREE.MeshStandardMaterial({ color: PEAU, roughness: .52, side: THREE.DoubleSide }), u = m.userData.o = { value: 1 }; m.onBeforeCompile = s => { s.uniforms.uO = u; s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position/' + RL.toFixed(6) + ';'); s.fragmentShader = 'uniform float uO;varying vec3 vE;\n' + s.fragmentShader.replace('#include <map_fragment>', `float am=1.-pow(abs(vE.x)/.80,2.2),ha=.25*am*uO-.10*(1.-uO),ba=-.23*am*mix(.55,1.,uO)-.02,eh=vE.y-ha,eb=ba-vE.y;if(vE.z<0.&&am>0.&&eh<0.&&eb<0.)discard;
diffuseColor.rgb*=mix(1.,.10,smoothstep(.13,.0,eh)*step(0.,eh)*step(-.05,am));diffuseColor.rgb*=mix(1.,.55,smoothstep(.10,.0,eb)*step(0.,eb));diffuseColor.rgb*=1.-.35*smoothstep(.05,.0,abs(eh-.34*max(am,.0)-.05));`); }; m.customProgramCacheKey = () => 'paupiere'; return m;
}
function oeil(s) {
  if (!GO) {
    GO = new THREE.SphereGeometry(RO, 40, 28); { const p = GO.attributes.position, u = GO.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / RO, y = p.getY(i) / RO, z = p.getZ(i) / RO; if (z < 0) u.setXY(i, .5 + x * .5, .5 + y * .5); else u.setXY(i, .02, .5); } }
    GP = new THREE.SphereGeometry(RL, 40, 28); MO = new THREE.MeshPhysicalMaterial({ map: iris(), color: 0xb8b2ae, roughness: .25, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.1 });
    // fond de l'orbite, mesuré sur le modèle : l'œil est enfoncé, seule l'amande dépasse
    const p = T.G.Head.attributes.position; for (let i = 0; i < p.count; i++) if (Math.hypot(Math.abs(p.getX(i)) - .0325, p.getY(i) - .0985) < .004) ZO = Math.min(ZO, p.getZ(i));
  }
  const g = new THREE.Group(), b = new THREE.Mesh(GO, MO), h = new THREE.Mesh(GP, paupiere()); g.position.set(s * .0318, .0975, ZO - .0052 + RL); g.add(b, h); h.rotation.z = -s * .07; g.userData = { b, o: h.material.userData.o }; return g;
}
// remplace les pièces d'un personnage « moderne » ; hab : [nom, couleur, seuil bas, seuil haut] ; jo : c'est un joueur, le faisceau de la machine l'efface
export function habille(m, hab, jo) {
  if (!T || m.heros || m.costume) return false; const F = {};
  for (const n of ['Head', 'Torso', 'UpperArmL', 'UpperArmR', 'ForeArmL', 'ForeArmR']) { const o = m.p[n], g = T.G[n]; if (!o || !g) continue; const M = matiere(n === 'Head' ? 'A' : 'B', hab, jo); let q = null; if (o.isMesh) q = o; else o.traverse(c => { if (!q && c.isMesh && !c.userData.acc && !c.name.startsWith('Team')) q = c; }); q.geometry = g; q.material = q.userData.m = M; }
  // l'écusson lumineux des joueurs devient un écusson de tissu
  for (const c of ['L', 'R']) m.p['UpperArm' + c].traverse(q => { if (q.isMesh && q.name.startsWith('Team')) q.material = q.userData.m = ECU ||= new THREE.MeshStandardMaterial({ color: 0x2a3338, roughness: .95 }); });
  VERRE ||= new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: .035, metalness: 0, transparent: true, opacity: .42, envMapIntensity: 1.5, depthWrite: false, specularIntensity: 1 });
  const v = new THREE.Mesh(T.G.Verre, VERRE), L = oeil(-1), R = oeil(1); v.renderOrder = 3; m.p.Head.add(v, L, R); for (const o of [L, R]) o.traverse(q => { if (q.isMesh) { q.receiveShadow = true; q.userData.m = q.material; } }); v.userData.m = VERRE; if (m.p.Head.userData.cache) for (const o of [v, L, R]) o.visible = false; mobile(m.p.Head); m.heros = { L, R, O: [v, L, R], t: Math.random() * 4, x: 0, y: 0, nx: 0, ny: 0, c: 0 }; return true;
}
// les yeux bougent par petits sauts et clignent ; appelé à chaque image du film
export function vivant(m, dt, lac = 0, tan = 0) {
  const e = m.heros; if (!e) return; e.t -= dt; e.c -= dt; if (e.t < 0) { e.t = .5 + Math.random() * 1.9; e.nx = (Math.random() - .5) * .22; e.ny = (Math.random() - .5) * .10; if (Math.random() < .5) e.c = .20; } const k = 1 - Math.exp(-dt * 38); e.x += (e.nx + lac - e.x) * k; e.y += (e.ny + tan - e.y) * k; const f = e.c > 0 ? Math.sin(Math.min(1, (.20 - e.c) / .20) * Math.PI) : 0;
  for (const o of [e.L, e.R]) { const u = o.userData; u.b.rotation.set(e.y, e.x, 0, 'YXZ'); u.o.value = Math.max(0, (1 + e.y * 1.2) * (1 - f)); }
}

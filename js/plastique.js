// Matières des jouets : plastique vert un peu cireux, et ABS brillant (ondulations de moulage, micro-rayures, usure). Tout est calculé dans le repère de la pièce.
import * as THREE from 'three';
// hauteur du faisceau qui change un vrai soldat en jouet : le plastique n'existe qu'en dessous, le tissu qu'au-dessus
export const COUPE = { value: 1e6 };
const LISERE = 'float dc=(vWy-uCoupe);outgoingLight+=vec3(.6,3.2,5.)*exp(-dc*dc*6.);\n';
// n'importe quelle matière, coupée par le faisceau. vrai : visible au-dessus (avant la machine), sinon en dessous (le jouet)
export function coupe(m, vrai) {
  const f = m.onBeforeCompile, k = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = function (s, r) {
    f?.call(this, s, r); s.uniforms.uCoupe = COUPE; s.vertexShader = 'varying float vWy;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wp=instanceMatrix*wp;\n#endif\n vWy=(modelMatrix*wp).y;}');
    s.fragmentShader = 'uniform float uCoupe;varying float vWy;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(vWy${vrai ? '<' : '>'}uCoupe)discard;`).replace('#include <opaque_fragment>', LISERE + '#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'f' + (vrai ? 1 : 0) + k; return m;
}
const NOISE = `
uniform float uCoupe; varying float vWy;
uniform mat3 normalMatrix; varying vec3 vOb; varying vec3 vOn; varying vec4 vLu;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 gn(vec3 p){vec2 e=vec2(.08,0.);float a=n3(p);return vec3(n3(p+e.xyy)-a,n3(p+e.yxy)-a,n3(p+e.yyx)-a)/e.x;}
// ligne de moulage : une arête fine là où les deux moitiés du moule se rejoignent (z = 0)
vec3 joint(float w,float k){float z=vOb.z+(n3(vOb*9.)-.5)*.004,f=fwidth(z);w=max(w,f*.8);return vec3(0.,0.,k*(z/w)*exp(-z*z/(w*w))*clamp(.012/(f+.004),0.,1.));}
`;
const VERT = s => { s.uniforms.uCoupe = COUPE; s.vertexShader = 'attribute vec4 _lum; varying float vWy; varying vec3 vOb; varying vec3 vOn; varying vec4 vLu;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOb=position; vOn=normal; vLu=_lum; vWy=(modelMatrix*vec4(position,1.)).y;'); };
// soldat : reflets gras et larges, bords un peu translucides, terre dans les creux, arêtes blanchies
// lum : creux et arêtes dans les sommets ; carte : dans une image cuite depuis le modèle fin
export function cire(o = {}, lum = true, carte = null) {
  const m = new THREE.MeshStandardMaterial({ color: 0x4f8c45, roughness: .32, metalness: 0, envMapIntensity: 2.1, ...o });
  m.onBeforeCompile = s => {
    VERT(s); if (carte) s.uniforms.uMq = { value: carte }; s.fragmentShader = (carte ? 'uniform sampler2D uMq;\n' : '') + NOISE + s.fragmentShader
      .replace('#include <color_fragment>', `if(vWy>uCoupe)discard;
#include <color_fragment>
 float ao=${carte ? 'texture2D(uMq,vNormalMapUv).r' : lum ? 'pow(vLu.x,2.2)' : '1.'},ar=${carte ? 'texture2D(uMq,vNormalMapUv).g*.8' : lum ? 'pow(vLu.z,2.2)' : '0.'},nz=n3(vOb*23.),nf=n3(vOb*90.);
 float terre=smoothstep(.80,.35,ao)*smoothstep(.25,.75,nz+.25*nf);
 float use=smoothstep(.34,.70,ar)*smoothstep(.45,.85,nz*.7+nf*.45);
 diffuseColor.rgb*=.93+.14*n3(vOb*5.);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.56,.33),use*.5);
 diffuseColor.rgb=mix(diffuseColor.rgb*mix(.32,1.,smoothstep(.1,.92,ao)),vec3(.060,.040,.022),terre*.75);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(nz-.5)*.12+terre*.4+use*.1,.05,1.);')
      // les creux ne reçoivent ni ciel ni reflets
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance*=mix(.35,1.,ao); radiance*=mix(.15,1.25,ao*ao);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+normalMatrix*(gn(vOb*13.)*.045+gn(vOb*150.)*.012+joint(.0045,.75)));')
      .replace('#include <opaque_fragment>', ' float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);\n outgoingLight*=mix(vec3(1.),vec3(1.32,1.4,1.0),fr*(1.-terre));\n outgoingLight+=outgoingLight*vec3(.5,.6,.1)*vLu.y+diffuseColor.rgb*vec3(.10,.09,.05)*ao*ao;\n' + LISERE + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'cire' + lum + !!carte; return m;
}
// armes taillées dans Blender ; _lum : creux, numéro de matière sur 10, arêtes usées
export function metal() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 1 });
  m.onBeforeCompile = s => {
    VERT(s); s.fragmentShader = NOISE + `// couleur et rugosité, puis métal, usure des arêtes et grain
const vec4 MC[10]=vec4[10](vec4(.060,.062,.066,.46),vec4(.014,.014,.014,.82),vec4(.62,.62,.62,.7),vec4(.030,.031,.032,.62),vec4(.36,.365,.37,.30),vec4(.105,.042,.018,.42),vec4(.62,.40,.14,.30),vec4(.082,.088,.046,.58),vec4(.36,.030,.018,.5),vec4(.52,.33,.15,.55));
const vec3 MD[10]=vec3[10](vec3(.72,1.,0.),vec3(0.,0.,.4),vec3(0.,0.,0.),vec3(0.,.12,1.),vec3(1.,.5,0.),vec3(0.,.25,0.),vec3(1.,.4,0.),vec3(.15,1.,.35),vec3(0.,.1,.3),vec3(0.,.1,0.));
` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
 int mi=clamp(int(pow(vLu.y,2.2)*10.+.5),0,9); vec4 mc=MC[mi]; vec3 md=MD[mi];
 float ao=pow(vLu.x,2.2),ar=pow(vLu.z,2.2),nz=n3(vOb*160.),nf=n3(vOb*900.),bois=float(mi==5||mi==9);
 float use=smoothstep(.30,.75,ar)*smoothstep(.42,.72,nz*.7+nf*.4)*md.y;
 float ve=mi==9?n3(vec3(vOb.xy*620.,vOb.z*5.))*.6+n3(vec3(vOb.xy*1500.,vOb.z*11.))*.4:n3(vec3(vOb.x*330.,vOb.y*210.,vOb.z*26.)+n3(vOb*30.)*2.2);
 vec3 mcol=mc.rgb*(.86+.28*nz); mcol=mix(mcol,mc.rgb*(mi==9?mix(.72,1.2,ve):mix(.42,1.45,smoothstep(.2,.8,ve))),bois);
 diffuseColor.rgb=mix(mcol,mi==5||mi==9?mc.rgb*1.7:vec3(.42,.41,.39),use*.8)*mix(.35,1.,ao);`)
      // repères de visée phosphorescents : visibles dans le noir, imperceptibles au soleil
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(mi==2)totalEmissiveRadiance+=vec3(.10,.34,.14);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(mc.a+(nz-.5)*.14+(nf-.5)*.08-use*.14+(1.-ao)*.12+bois*(.5-ve)*.25,.05,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=mix(md.x,.85,use*step(.5,md.y));')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance*=mix(.3,1.,ao); radiance*=mix(.12,1.,ao);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+normalMatrix*(gn(vOb*700.)*.02+gn(vOb*1500.)*.16*md.z));');
  };
  m.customProgramCacheKey = () => 'viseur'; return m;
}
// ABS : vernis net, reflets légèrement déformés, rayures en toile d'araignée visibles seulement près des reflets
// _lum.x (aPt) : 1 bout de pied blanchi, 2 trace de doigt, 3 poussière au fond du tenon, 4 main mate, 5 œil ou sourire imprimé
export function abs() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: 0, clearcoat: .85, clearcoatRoughness: .07, envMapIntensity: 1.05 });
  m.onBeforeCompile = s => {
    s.uniforms.uCoupe = COUPE; s.vertexShader = 'attribute float aPt; varying float vWy; varying vec3 vOb; varying vec3 vOn; varying vec4 vLu; varying float vPt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOb=position; vOn=normal; vLu=vec4(0.); vPt=aPt; vWy=(modelMatrix*vec4(position,1.)).y;');
    s.fragmentShader = 'varying float vPt;\n' + NOISE + `
float is(float a){return step(abs(vPt-a),.4);}
// une famille de rayures : traits fins, courts, d'orientation propre à chaque case
vec3 raie(vec2 u,float k,vec3 A,vec3 B){vec2 c=floor(u*k),f=fract(u*k)-.5;float r=h3(vec3(c,k)),a=r*6.283,w=fwidth(u.x+u.y)*k;vec2 d=vec2(cos(a),sin(a));float x=dot(f,vec2(-d.y,d.x))+(h3(vec3(c,k+3.))-.5)*.6+.08*dot(f,d)*dot(f,d);float l=smoothstep(.012+w*.6,.0,abs(x))*step(.45,h3(vec3(c,k+7.)))*clamp(.10/(w+.02),0.,1.);return (A*-d.y+B*d.x)*l*sign(x+.0001);}
` + s.fragmentShader
      .replace('#include <color_fragment>', `if(vWy>uCoupe)discard;
#include <color_fragment>
 float nz=n3(vOb*19.),nf=n3(vOb*80.),us=is(1.)*smoothstep(-.10,-.19,vOb.z+.03*nz)*smoothstep(.3,.75,nz*.6+nf*.5);
 float po=is(3.)*(.55+.45*nf)*step(.5,vOn.y)+.10*smoothstep(.75,1.,vOn.y)*smoothstep(.5,.8,nz);
 vec2 du=vec2(vOb.x-.012,vOb.y+.12)*vec2(1.,.72);float dr=length(du),doigt=is(2.)*smoothstep(.046,.030,dr+.006*nz)*step(vOn.z,-.4);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.77,.74),us*.65);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.36,.30),clamp(po,0.,1.)*.7);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float strie=doigt*(.45+.55*sin((dr+.010*n3(vOb*28.))*1900.));\n roughnessFactor=clamp(roughnessFactor+us*.3+po*.5+is(4.)*.16+strie*.3,.05,1.);')
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
 {vec3 q=abs(vOn),g=gn(vOb*7.)*.030+gn(vOb*21.)*.010+joint(.0030,.35);
 vec3 r=q.y>q.x&&q.y>q.z?raie(vOb.xz,17.,vec3(1,0,0),vec3(0,0,1))+raie(vOb.xz+.37,31.,vec3(1,0,0),vec3(0,0,1)):q.x>q.z?raie(vOb.yz,17.,vec3(0,1,0),vec3(0,0,1))+raie(vOb.yz+.37,31.,vec3(0,1,0),vec3(0,0,1)):raie(vOb.xy,17.,vec3(1,0,0),vec3(0,1,0))+raie(vOb.xy+.37,31.,vec3(1,0,0),vec3(0,1,0));
 vec3 d=normalMatrix*g;normal=normalize(normal+d);d+=normalMatrix*r*.11;
 #ifdef USE_CLEARCOAT
 clearcoatNormal=normalize(clearcoatNormal+d);
 #endif
 }`)
      .replace('#include <opaque_fragment>', LISERE + '#include <opaque_fragment>')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
 #ifdef USE_CLEARCOAT
 material.clearcoatRoughness=clamp(material.clearcoatRoughness+us*.4+po*.5+is(4.)*.18+strie*.35,.03,1.);material.clearcoat*=1.-.8*clamp(po,0.,1.)-.5*is(5.);
 #endif`);
  };
  m.customProgramCacheKey = () => 'abs'; return m;
}
// le vrai soldat, avant la machine : tissu et métal, effacés par le faisceau
export function chair(o) {
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1, ...o }); m.onBeforeCompile = s => { s.uniforms.uCoupe = COUPE; s.vertexShader = 'varying float vWy;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWy=(modelMatrix*vec4(position,1.)).y;'); s.fragmentShader = 'uniform float uCoupe; varying float vWy;\n' + s.fragmentShader.replace('#include <color_fragment>', 'if(vWy<uCoupe)discard;\n#include <color_fragment>').replace('#include <opaque_fragment>', LISERE + '#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'chair'; return m;
}
// socle : petite plaque aux contours irréguliers, un peu voilée, blanchie sur ses bords
export function socle(rx, rz, h, seed, warp = .006) {
  const N = 30, P = [], L = [], I = [], w = (x, z) => warp * Math.sin(x * 7 + seed) * Math.cos(z * 6 + seed * 2), rings = [[0, 0, 0], [1, 0, .9], [1.0, .55, .9], [.965, .9, 1], [.90, 1, .55], [.45, 1.02, 0], [0, 1.0, 0]];
  for (const [k, y, u] of rings) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = 1 + .07 * Math.sin(a * 3 + seed) + .05 * Math.sin(a * 5 + seed * 3) + .025 * Math.sin(a * 9 + seed), c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .8, s = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .8, x = c * r * rx * k, z = s * r * rz * k; P.push(x, y * h + (y ? w(x, z) : 0), z); L.push(1, 0, u, 1); }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('_lum', new THREE.Float32BufferAttribute(L, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}

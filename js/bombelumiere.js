// Lumière de la bombe : chaque pièce a son volume de lumière calculé d'avance (outils/bombe/cuit.js) : ce que chaque lampe voit (ombres douces), la lumière qui rebondit, et la part de vide autour.
// Les matières le lisent à la place des lampes ordinaires ; la brume le traverse pas à pas ; chaque pièce se reflète dans ses propres métaux.
import * as THREE from 'three';
import { v3 } from './core.js';
const V3 = THREE.Vector3, un = f => Array.from({ length: f }, () => new V3());
const vide3 = (r, g, b, a) => { const t = new THREE.Data3DTexture(new Uint8Array([r, g, b, a]), 1, 1, 1); t.needsUpdate = true; return t; };
const VN = { a: vide3(255, 255, 255, 255), b: vide3(20, 20, 20, 255), c: vide3(128, 128, 128, 255) }, CN = (() => { const c = document.createElement('canvas'); c.width = c.height = 1; const t = new THREE.CubeTexture([c, c, c, c, c, c]); t.needsUpdate = true; return t; })();
// deux pièces à la fois : a (indice 0) puis b, plus loin
export const U = { bA0: { value: VN.a }, bB0: { value: VN.b }, bC0: { value: VN.c }, bA1: { value: VN.a }, bB1: { value: VN.b }, bC1: { value: VN.c }, bE0: { value: CN }, bE1: { value: CN }, bm: { value: un(2) }, bi: { value: un(2) }, blp: { value: un(8) }, blc: { value: un(8) }, bld: { value: new Array(8).fill(1) }, bz: { value: -1e9 }, bk: { value: un(2) }, bec: { value: un(2) }, bon: { value: 0 }, bre: { value: 1 }, bto: { value: v3() }, btd: { value: v3() }, bth: { value: v3() }, btk: { value: v3(0, -1, 1) } };
export const PAS = 18;
export const TUNNEL = [[.35, .65, 1], [1, .42, .18]];
// ce qui est commun aux matières et à la brume
export const LIRE = `
uniform highp sampler3D bA0,bB0,bC0,bA1,bB1,bC1;uniform vec3 bm[2],bi[2],blp[8],blc[8],bk[2],bto,btd,bth,btk;uniform float bld[8],bz,bon;
float bAtt(float d,float D){float w=clamp(1.-pow(d/D,4.),0.,1.);return w*w/max(pow(d,1.7),.05);}
int bPiece(vec3 p){return p.z<bz?1:0;}
vec3 bUv(vec3 p,int r){return (p-bm[r])*bi[r];}
float bDans(vec3 u){vec3 e=abs(u-.5);return step(max(e.x,max(e.y,e.z)),.5);}
vec4 bVis(vec3 u,int r){return r==0?textureLod(bA0,u,0.):textureLod(bA1,u,0.);}
vec4 bCol(vec3 u,int r){vec4 c=r==0?textureLod(bB0,u,0.):textureLod(bB1,u,0.);return vec4(c.rgb*c.rgb*bk[r],c.a);}
// dans le conduit en pente : une lampe tous les 18, une fois à gauche, une fois à droite
float bTun(vec3 p,int r){return btk.x>.5&&r==int(btk.y+.5)?dot(p-bto,btd):-1.;}
void bLampeT(float s,int i,out vec3 lp,out vec3 lc){float k=floor(s/18.+.5)+float(i-1),o=mod(k,2.);lp=bto+btd*k*18.+bth*3.+vec3(o>.5?4.6:-4.6,0.,0.);lc=(o>.5?vec3(.35,.65,1.):vec3(1.,.42,.18))*110.*btk.z*step(-.5,k);}
float bH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float bN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(bH(i),bH(i+vec3(1,0,0)),f.x),mix(bH(i+vec3(0,1,0)),bH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bH(i+vec3(0,0,1)),bH(i+vec3(1,0,1)),f.x),mix(bH(i+vec3(0,1,1)),bH(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
const VPARS = 'varying vec3 bWp,bWn;\n#ifdef BUS\nattribute float us;varying float bUs;\n#endif\n', VFIN = `
{vec4 q=vec4(transformed,1.);vec3 n=objectNormal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
#endif
bWp=(modelMatrix*q).xyz;bWn=mat3(modelMatrix)*n;}
#ifdef BUS
bUs=us;
#endif
`;
const FPARS = 'varying vec3 bWp,bWn;uniform samplerCube bE0,bE1;uniform vec3 bec[2];uniform float bre;\n#ifdef BUS\nvarying float bUs;\n#endif\n' + LIRE + `
#ifdef USE_ENVMAP
// reflet de la pièce, redressé : le rayon touche les vrais murs
vec3 bReflet(vec3 vd,vec3 n,float ro,int r,float tun){vec3 R=reflect(-vd,n);R=normalize(mix(R,n,pow4(ro)));R=transformDirectionByInverseViewMatrix(R,viewMatrix);if(tun<0.){vec3 a=(bm[r]-bWp)/R,b=(bm[r]+1./bi[r]-bWp)/R,m=max(a,b);float d=min(m.x,min(m.y,m.z));R=mix(R,normalize(bWp+R*max(d,0.)-bec[r]),step(0.,d));}float l=roughnessToMip(ro);return (r==0?textureLod(bE0,R,l):textureLod(bE1,R,l)).rgb*bre;}
#endif
`;
// ---------- lampes, rebonds et reflets, à la place de ceux de three ----------
const LB = THREE.ShaderChunk.lights_fragment_begin.replace('for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ )', 'for ( int i = 0; i < 1; i ++ )').replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', `
int bR=bPiece(bWp);float bT=bTun(bWp,bR);vec3 bNw=normalize(bWn)*(gl_FrontFacing?1.:-1.),bU=bUv(bWp+bNw*.32,bR);float bI=bon*(bT>0.?1.:bDans(bUv(bWp,bR)));
if(bI>.5){vec4 vi=bT>0.?vec4(1.):bVis(bU,bR);for(int i=0;i<4;i++){vec3 lp,lc;float D;if(bT>0.){if(i>2)break;bLampeT(bT,i,lp,lc);D=34.;}else{int j=bR*4+i;lp=blp[j];lc=blc[j];D=bld[j]*1.35;if(lc.r+lc.g+lc.b<=0.)continue;}
 vec3 e=lp-bWp;float d=length(e);float k=bAtt(d,D)*(i==0?vi.x:i==1?vi.y:i==2?vi.z:vi.w);if(k<1e-5)continue;directLight.direction=normalize((viewMatrix*vec4(e/d,0.)).xyz);directLight.color=lc*k;directLight.visible=true;RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )`);
const LM = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', `
if(bI>.5){vec3 nw=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix);if(bT>0.){vec3 a=mix(vec3(1.,.42,.18),vec3(.35,.65,1.),.5+.5*cos(3.14159*bT/18.+3.14159));bOu=.8;irradiance+=a*btk.z*(1.1+.5*nw.y);}
else{vec4 a=bCol(bU,bR);vec3 d=(bR==0?textureLod(bC0,bU,0.):textureLod(bC1,bU,0.)).xyz*2.-1.;bOu=a.a;irradiance+=PI*a.rgb*max(1.+2.*dot(d,nw),.12);}}
else irradiance += getIBLIrradiance( geometryNormal );`).replace('vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 iblRadiance = bI>.5?(bre>.5?bReflet(geometryViewDir,geometryNormal,material.roughness,bR,bT):bT>0.?vec3(.4):bCol(bU,bR).rgb)*smoothstep(-.05,.55,bOu):getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );');
export const MODES = { lumiere: 1 };
// o : couleur, rugo, norm : morceaux propres à la matière (js/bombeformes.js) ; us : usure des arêtes portée par la forme
export function eclaire(m, nom, o = {}) {
  if (o.us) m.defines = { ...m.defines, BUS: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uni || {}); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS).replace('#include <project_vertex>', '#include <project_vertex>\n' + VFIN);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + FPARS + (o.pars || '')).replace('#include <color_fragment>', '#include <color_fragment>\nfloat bOu=1.;' + (o.couleur || '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (o.rugo || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.norm || '')).replace('#include <lights_fragment_begin>', LB).replace('#include <lights_fragment_maps>', LM);
  };
  m.customProgramCacheKey = () => 'bombe' + nom; return m;
}
// ---------- brume : on avance du regard vers le décor, en comptant la lumière que l'air renvoie ----------
const FB = `varying vec2 u;uniform sampler2D d;uniform vec2 tf;uniform mat4 mw,mso;uniform highp sampler2DShadow so;uniform vec3 sp,sd,sc,ep,ec,o;uniform vec2 sa;uniform float t,sig,lon,sol,bas,j0;
` + LIRE + `
void main(){float z=ZZ(texture2D(d,u).x),D=min(z,lon),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+j0);vec3 v=vec3((u*2.-1.)*tf,-1.),w=mat3(mw)*v,S=vec3(0.);float lv=length(v);
 if(z>.75)for(int i=0;i<PASB;i++){float r=(float(i)+j)/float(PASB),k=D*r*r;vec3 p=o+w*k;int R=bPiece(p);float T=bTun(p,R);vec3 q=bUv(p,R),L=vec3(0.);float n=bN(p*.42+vec3(t*.10,-t*.05,t*.07))*.65+bN(p*1.15+vec3(-t*.12,-t*.10,t*.05))*.35,de=(.35+1.3*n*n)*(1.+bas*exp(-max(p.y-sol,0.)*.9));
  if(T>0.){for(int m=0;m<3;m++){vec3 a,b;bLampeT(T,m,a,b);L+=b*bAtt(max(distance(a,p),.7),34.);}L*=.5;}
  else if(bDans(q)>.5){vec4 vi=bVis(q,R);for(int m=0;m<4;m++){int e=R*4+m;L+=blc[e]*bAtt(max(distance(blp[e],p),.7),bld[e]*1.35)*(m==0?vi.x:m==1?vi.y:m==2?vi.z:vi.w);}L+=bCol(q,R).rgb*4.;}
  {vec3 e=p-sp;float l=length(e),c=smoothstep(sa.x,sa.y,dot(e,sd)/l);if(c>0.){vec4 h=mso*vec4(p,1.);L+=sc*c*texture(so,h.xyz/h.w)*bAtt(l,90.)*1.6;}}
  {float l=max(distance(p,ep),.5);L+=ec*bAtt(l,26.);}
  S+=min(L,vec3(60.))*de*exp(-sig*k*lv)*2.*D*r/float(PASB)*lv;}
 gl_FragColor=vec4(S*sig*.012,z);}`;
// flou en croix qui ne déborde pas des silhouettes
const FL = `varying vec2 u;uniform sampler2D t;uniform vec2 dir;void main(){vec4 c=texture2D(t,u);vec3 s=c.rgb*.3;float w=.3;for(int i=1;i<4;i++){float k=.26-.06*float(i);for(int e=-1;e<2;e+=2){vec4 q=texture2D(t,u+dir*float(i*e));float a=k*smoothstep(.12*c.a+.08,0.,abs(q.a-c.a));s+=q.rgb*a;w+=a;}}gl_FragColor=vec4(s/w,c.a);}`;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Brume {
  constructor(ZD, pas = 20) { const M = (f, un, d) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: un, defines: d, depthTest: false, depthWrite: false, toneMapped: false }), z = v => ({ value: v }); this.sig = .03; this.m = M(ZD + FB, { ...U, nf: z(new THREE.Vector2()), na: z(new THREE.Vector2()), d: z(null), tf: z(new THREE.Vector2()), mw: z(new THREE.Matrix4()), mso: z(new THREE.Matrix4()), so: z(null), sp: z(v3()), sd: z(v3()), sc: z(v3()), ep: z(v3()), ec: z(v3()), o: z(v3()), sa: z(new THREE.Vector2()), t: z(0), sig: z(.03), lon: z(70), sol: z(0), bas: z(.8), j0: z(0) }, { PASB: pas }); this.f = M(FL, { t: z(null), dir: z(new THREE.Vector2()) }); const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.a = rt(); this.b = rt(); }
  regle(cle, ec, t, sig, sol, bas) { const u = this.m.uniforms; this.cle = cle; u.sp.value.copy(cle.position); u.sd.value.subVectors(cle.target.position, cle.position).normalize(); u.sc.value.set(cle.color.r, cle.color.g, cle.color.b).multiplyScalar(cle.intensity); u.sa.value.set(Math.cos(cle.angle), Math.cos(cle.angle * (1 - cle.penumbra))); u.ep.value.copy(ec.position); u.ec.value.set(ec.color.r, ec.color.g, ec.color.b).multiplyScalar(ec.intensity * .5); u.t.value = t % 3600; u.sig.value = this.sig = sig; u.sol.value = sol; u.bas.value = bas; }
  passe(im, cam, na) { const u = this.m.uniforms, w = Math.max(2, Math.round(im.w / 3)), h = Math.max(2, Math.round(im.h / 3)), sm = this.cle.shadow, dt = sm.map?.depthTexture; if (!dt) return null; if (this.a.width !== w || this.a.height !== h) { this.a.setSize(w, h); this.b.setSize(w, h); } const t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; u.d.value = im.m.depthTexture; u.nf.value.set(cam.near, cam.far); u.na.value.set(...na); u.tf.value.set(t * cam.aspect, t); u.mw.value.copy(cam.matrixWorld); u.o.value.setFromMatrixPosition(cam.matrixWorld); u.mso.value.copy(sm.matrix); u.so.value = dt; im.pass(this.m, this.a); const f = this.f.uniforms; f.t.value = this.a.texture; f.dir.value.set(1 / w, 0); im.pass(this.f, this.b); f.t.value = this.b.texture; f.dir.value.set(0, 1 / h); im.pass(this.f, this.a); return this.a; }
  // de quoi préparer les deux programmes d'avance, en même temps que les autres
  scene() { const s = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2); s.add(new THREE.Mesh(g, this.m), new THREE.Mesh(g, this.f)); return s; }
  remove() { this.a.dispose(); this.b.dispose(); this.m.dispose(); this.f.dispose(); }
}
// ---------- les volumes des six pièces ----------
const tex3 = (d, n) => { const t = new THREE.Data3DTexture(d, ...n); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
export class Volumes {
  constructor(S) { this.S = S; this.V = S.map(() => null); this.E = S.map(() => null); this.a = this.b = -1; const g = S[3].gl; U.bto.value.copy(g.o); U.btd.value.copy(g.d); U.bth.value.copy(g.h); }
  // fichier : entête JSON sur 512 octets, puis visibilité des lampes, couleur, direction
  async charge() { await Promise.all(this.S.map(async (s, i) => { try { const r = await fetch(`assets/bombe/lum${i}.bin`); if (!r.ok) throw 0; const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), h = JSON.parse(new TextDecoder().decode(b.subarray(0, 512))); let o = 512; const p = n => { const k = n[0] * n[1] * n[2] * 4, d = b.slice(o, o + k); o += k; return tex3(d, n); }; this.V[i] = { h, a: p(h.na), b: p(h.nb), c: p(h.nb) }; } catch { console.warn('lumière de la pièce', i, 'absente'); } })); }
  boite(i) { const s = this.S[i], h = this.V[i]?.h; return h ? [v3(...h.min).add(s.o), v3(...h.t)] : [s.w(-s.W / 2, i === 2 ? -13 : -.5, -s.L - 1.4), v3(s.W, s.H + (i === 2 ? 13 : .5), s.L + 2.4)]; }
  oeil(i) { const s = this.S[i]; return s.oeil || s.w(0, i === 5 ? 9 : 3.4, i === 5 ? -11 : -s.L / 2); }
  // pièces a et b = a + 1 ; k : force des lampes, te : teinte
  met(a, b, k, te, ke = 1) {
    if (a !== this.a || b !== this.b) { this.a = a; this.b = b; [a, b].forEach((i, r) => { const s = this.S[i], v = s && this.V[i], [m, t] = s ? this.boite(i) : [v3(0, -1e6, 0), v3(1, 1, 1)]; U['bA' + r].value = v?.a || VN.a; U['bB' + r].value = v?.b || VN.b; U['bC' + r].value = v?.c || VN.c; U['bE' + r].value = this.E[i]?.texture || CN; U.bm.value[r].copy(m); U.bi.value[r].set(1 / t.x, 1 / t.y, 1 / t.z); if (s) U.bec.value[r].copy(this.oeil(i)); for (let j = 0; j < 4; j++) { const l = s?.lu[j]; if (l) { U.blp.value[r * 4 + j].copy(l.p); U.bld.value[r * 4 + j] = l.d; } } }); U.bz.value = this.S[b] ? this.S[b].o.z + .02 : -1e9; U.btk.value.set(a === 3 || b === 3 ? 1 : 0, b === 3 ? 1 : 0, 1); }
    [a, b].forEach((i, r) => { const s = this.S[i]; for (let j = 0; j < 4; j++) { const l = s?.lu[j], c = U.blc.value[r * 4 + j]; if (!l) { c.set(0, 0, 0); continue; } c.set(l.c.r, l.c.g, l.c.b); if (te) c.lerp(te.c, te.k); c.multiplyScalar(l.i * k); } const q = this.V[i]?.h.max || 1; U.bk.value[r].setScalar(q * k * ke); if (te) U.bk.value[r].multiply(V.set(1, 1, 1).lerp(te.b, te.k)); }); U.btk.value.z = k; U.bon.value = MODES.lumiere;
  }
  // chaque pièce est photographiée une fois tout autour, pour ses reflets
  reflets(r, sc, montre) { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), cc = new THREE.CubeCamera(.2, 160, rt), p = new THREE.PMREMGenerator(r), tm = r.toneMapping, sa = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; sc.add(cc); U.bre.value = 0; this.S.forEach((s, i) => { montre(i); if (i === 3) cc.position.copy(s.gl.o).addScaledVector(s.gl.d, 60).addScaledVector(s.gl.h, 3); else cc.position.copy(this.oeil(i)); cc.updateMatrixWorld(true); cc.update(r, sc); this.E[i]?.dispose(); this.E[i] = p.fromCubemap(rt.texture); this.a = -1; }); U.bre.value = 1; sc.remove(cc); rt.dispose(); p.dispose(); r.toneMapping = tm; r.shadowMap.autoUpdate = sa; }
  remove() { for (const v of this.V) if (v) { v.a.dispose(); v.b.dispose(); v.c.dispose(); } for (const e of this.E) e?.dispose(); for (const r of [0, 1]) { U['bA' + r].value = VN.a; U['bB' + r].value = VN.b; U['bC' + r].value = VN.c; U['bE' + r].value = CN; } U.bon.value = 0; }
}
const V = v3();

// La Terre vue par un géant de 50 km : sol, mer, villes, nuages et ciel, calculés sur la carte graphique à partir des contours de js/continents.js.
// 1 unité = 27,8 km. Le centre de la planète est à l'origine ; le point de départ est en haut (+Y), le nord vers -Z, l'est vers +X.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, rad, damp } from './core.js'; import { TERRES, EAUX, MONTS, VILLES } from './continents.js';
export const RT = 229, KM = 27.8, NUA = .46, DEP = [5.2, 44.9];
const geo = (lon, lat) => v3(Math.cos(rad(lat)) * Math.cos(rad(lon)), Math.sin(rad(lat)), -Math.cos(rad(lat)) * Math.sin(rad(lon)));
const U0 = geo(...DEP), E0 = v3(0, 1, 0).cross(U0).normalize(), N0 = U0.clone().cross(E0);
// direction dans le repère du jeu d'un lieu donné par sa longitude et sa latitude
export const lieu = (lon, lat, o = v3()) => { const g = geo(lon, lat); return o.set(g.dot(E0), g.dot(U0), -g.dot(N0)); };
export const CITES = VILLES.map(v => ({ ...v, d: lieu(v.lon, v.lat) }));
export const bruit = `
uint hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;return v.x^(v.z>>3u);}
float h3(ivec3 p){return float(hu(uvec3(p+ivec3(200000)))>>8u)*(1./16777216.);}
float vn(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*f*(f*(f*6.-15.)+10.);ivec3 p=ivec3(i);return mix(mix(mix(h3(p),h3(p+ivec3(1,0,0)),f.x),mix(h3(p+ivec3(0,1,0)),h3(p+ivec3(1,1,0)),f.x),f.y),mix(mix(h3(p+ivec3(0,0,1)),h3(p+ivec3(1,0,1)),f.x),mix(h3(p+ivec3(0,1,1)),h3(p+ivec3(1,1,1)),f.x),f.y),f.z);}
const mat3 RO=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*vn(p);w+=a;a*=.5;p=RO*p*2.03+17.3;}return s/w;}
float cre(vec3 p,int n){float a=.5,s=0.,w=0.,k=1.;for(int i=0;i<n;i++){float v=1.-abs(vn(p)*2.-1.);v*=v;s+=a*v*k;w+=a;k=clamp(v*1.6,0.,1.);a*=.5;p=RO*p*2.07+9.1;}return s/w;}
// choux-fleurs : des boules serrées de plus en plus petites
float wo(vec3 p){vec3 i=floor(p),f=p-i;float m=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);ivec3 c=ivec3(i+g);vec3 o=g+vec3(h3(c),h3(c+ivec3(71,0,0)),h3(c+ivec3(0,137,0)))-f;m=min(m,dot(o,o));}return sqrt(max(1.-m,0.));}
float bou(vec3 p,int n){float a=.55,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*wo(p);w+=a;a*=.48;p=RO*p*2.2+5.7;}return s/w;}`;
// ---------- cartes de départ, dessinées une fois ----------
const ZE = [-18, 26, 48, 72];   // Europe, en plus fin
function carte(w, h, [a, b, c, d]) {
  const q = document.createElement('canvas'); q.width = w; q.height = h; const x = q.getContext('2d'), X = l => (l - a) / (c - a) * w, Y = l => (d - l) / (d - b) * h, S = w / (c - a), tr = P => { x.beginPath(); for (let i = 0; i < P.length; i += 2) x.lineTo(X(P[i]), Y(P[i + 1])); };
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#f00'; for (const P of TERRES) { tr(P); x.closePath(); x.fill(); } x.fillStyle = '#000'; for (const P of EAUX) { tr(P); x.closePath(); x.fill(); }
  x.globalCompositeOperation = 'lighter'; x.lineCap = x.lineJoin = 'round'; for (const [l, k, ...P] of MONTS) for (let i = 1; i <= 10; i++) { tr(P); x.lineWidth = 2 * l * S * 1.25 * i / 10; x.strokeStyle = `rgb(0,${Math.round(k * 25)},0)`; x.stroke(); }
  for (const v of VILLES) { const r = Math.max((.10 + .055 * v.t) * S * 1.5, 1.2), px = X(v.lon), py = Y(v.lat); if (px < -r || px > w + r || py < -r || py > h + r) continue; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgb(0,0,${120 + v.t * 13})`); g.addColorStop(.25, `rgb(0,0,${60 + v.t * 8})`); g.addColorStop(1, '#000'); x.fillStyle = g; x.beginPath(); x.ellipse(px, py, r, r, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; return t;
}
const SEC = [[8, 23, 29, 8, 1], [46, 23, 11, 9, 1], [57, 32, 9, 6, .9], [98, 41, 18, 6, .9], [70, 27, 5, 5, .8], [131, -25, 16, 9, .95], [-112, 34, 9, 8, .8], [18, -24, 6, 7, .8], [-69, -23, 4, 10, .9], [-69, -44, 5, 8, .7], [62, 44, 14, 6, .75], [-3, 39, 5, 3, .34], [46, 6, 7, 7, .8], [34, 38.5, 5, 2, .4]];
function secs() { const q = document.createElement('canvas'); q.width = 512; q.height = 256; const x = q.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); for (const [a, b, r, s, k] of SEC) { x.save(); x.translate((a + 180) / 360 * 512, (90 - b) / 180 * 256); x.scale(r / 360 * 512 * 1.35, s / 180 * 256 * 1.35); const g = x.createRadialGradient(0, 0, .35, 0, 0, 1); g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); } const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }
// ---------- fabrication d'une carte détaillée : le sol (couleur, relief, lumières) et les nuages ----------
const FAB = `precision highp float;precision highp int;varying vec2 u;uniform sampler2D mG,mE,mS;uniform mat3 uG;uniform vec3 cU,cE,cS;uniform float dem,glob;
${bruit}
vec3 dirige(){if(glob>.5){float lo=(u.x*2.-1.)*3.14159265,la=(u.y-.5)*3.14159265;vec3 g=vec3(cos(la)*cos(lo),sin(la),-cos(la)*sin(lo));return transpose(uG)*g;}vec2 q=(u*2.-1.)*dem/${RT}.;return normalize(cU+cE*q.x+cS*q.y);}
vec3 cherche(vec2 l){vec2 e=(l-vec2(${ZE[0]}.,${ZE[1]}.))/vec2(${ZE[2] - ZE[0]}.,${ZE[3] - ZE[1]}.);vec2 b=min(e,1.-e);float k=smoothstep(.0,.03,min(b.x,b.y));vec3 a=vec3(0.);if(k<1.){vec2 g=vec2((l.x+180.)/360.,(l.y+90.)/180.);for(int i=0;i<4;i++)a+=texture2D(mG,g+(vec2(i&1,i>>1)-.5)*vec2(.0008,.0016)).rgb*.25;}if(k>0.){vec3 c=vec3(0.);for(int i=0;i<8;i++){float t=float(i)*2.4;c+=texture2D(mE,e+vec2(cos(t),sin(t))*sqrt((float(i)+.5)/8.)*vec2(.0024,.0034)).rgb*.125;}a=mix(a,c,k);}return a;}`;
const FSOL = FAB + `layout(location=1) out highp vec4 o1;
void main(){vec3 d=dirige(),P=d*${RT}.;vec3 g=uG*d;float la=asin(clamp(g.y,-1.,1.))*57.29578,lo=atan(-g.z,g.x)*57.29578;
 vec2 w=(vec2(fbm(P*.55+3.1,6),fbm(P*.55+41.7,6))-.5)*vec2(1.15,.85);vec3 m=cherche(vec2(lo,la)+w);float f=m.r+(fbm(P*1.9+7.,6)-.5)*.42,terre=smoothstep(.47,.53,f);
 float n1=fbm(P*.35+11.,5),n2=fbm(P*3.1+5.,6),mo=clamp(m.g*1.15+(n1-.5)*.14,0.,1.),cr=cre(P*1.05+2.,8);
 float col=smoothstep(.45,.8,n1)*.10*cre(P*2.2+31.,6);float h=terre*(.006+.012*n2+col*.35+mo*(.10+.90*cr)*.30);h*=smoothstep(.47,.62,f);
 float sec=clamp(texture2D(mS,vec2((lo+w.x*3.+180.)/360.,(la+w.y*3.+90.)/180.)).r+(n1-.5)*.35,0.,1.);
 float ch=vn(P*16.),ch2=vn(P*37.+9.),fo=smoothstep(.44,.60,fbm(P*1.3+60.,7)+mo*.25);
 vec3 pre=mix(vec3(.105,.125,.045),vec3(.215,.195,.085),smoothstep(.35,.7,ch));pre=mix(pre,vec3(.075,.105,.035),smoothstep(.5,.75,ch2)*.7);vec3 c=mix(pre,vec3(.028,.052,.022)*(.75+.6*n2),fo*.92);
 float nord=smoothstep(54.,64.,abs(la)+w.y*4.);c=mix(c,vec3(.040,.055,.034)*(.7+.7*n2),nord*.8);float trop=1.-smoothstep(8.,20.,abs(la));c=mix(c,vec3(.018,.050,.014)*(.7+.8*n2),trop*.85);
 vec3 des=mix(vec3(.46,.31,.165),vec3(.60,.45,.27),fbm(P*.8+90.,6));des=mix(des,vec3(.27,.17,.10),smoothstep(.55,.75,cre(P*.7+14.,6))*.8);c=mix(c,des,smoothstep(.25,.7,sec));
 float ro=smoothstep(.10,.20,h);c=mix(c,vec3(.165,.140,.115)*(.6+.8*n2),ro*.85);
 float nei=mix(.205,.0,smoothstep(38.,71.,abs(la)));float ne=smoothstep(nei-.012,nei+.03,h+(n2-.5)*.09+(vn(P*11.)-.5)*.03);ne*=step(.5,terre);ne=max(ne,smoothstep(70.,76.,abs(la)+(n1-.5)*12.));c=mix(c,vec3(.72,.78,.84),ne);
 float pf=smoothstep(.10,.47,f);vec3 mer=mix(vec3(.0035,.013,.030),vec3(.010,.052,.066),pf*pf);mer+=vec3(.0,.012,.010)*smoothstep(.55,.8,fbm(P*.5+70.,5))*pf;c=mix(mer,c,terre);
 // villes : cœur dense, banlieues en grains, routes entre elles
 float v=m.b,gr=vn(P*46.),g2=vn(P*95.+3.),rt=pow(1.-abs(vn(P*2.6+20.)*2.-1.),26.)+pow(1.-abs(vn(P*5.7+33.)*2.-1.),30.)*.6,peu=(1.-sec*.8)*(1.-nord*.6)*(1.-smoothstep(.12,.3,mo))*smoothstep(.35,.6,fbm(P*.16+8.,3)+v);
 float li=v*v*1.0*(.25+1.4*smoothstep(.35,.8,gr))+v*1.1*smoothstep(.52,.8,gr)*(.4+g2)+peu*(smoothstep(.80,.93,gr)*.40*(.3+g2)+rt*(.10+.8*v)*(.4+.8*g2));li*=terre*(1.-ne*.8);c=mix(c,vec3(.16,.155,.15),clamp(v*v*1.5,0.,.55)*terre);
 gl_FragColor=vec4(sqrt(c),terre);o1=vec4(h,li,n2,sec);}`;
const FNUA = FAB + `uniform float T;
vec3 tourne(vec3 p,vec3 a,float t){float c=cos(t),s=sin(t);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
void main(){vec3 d=dirige();for(int i=0;i<3;i++){vec3 a=i==0?normalize(vec3(-.30,.92,-.26)):i==1?normalize(vec3(.34,.90,-.30)):normalize(vec3(-.55,.2,.8));float r=length(d-a)*${RT}.;d=tourne(d,a,5.2*exp(-r*r/(i==0?320.:180.)));}
 vec3 P=d*${RT}.;vec3 q=P*.040+vec3(fbm(P*.06,4),fbm(P*.06+9.,4),fbm(P*.06+27.,4))*1.7;float w=fbm(q,6),big=fbm(P*.17+30.,5),cov=smoothstep(.455,.64,w*.72+big*.32);
 vec3 Q=P+(vec3(vn(P*2.),vn(P*2.+7.),vn(P*2.+13.))-.5)*.35;float cu=mix(bou(Q*1.15+4.,5),bou(Q*2.7+9.,4),.42),fi=fbm(P*7.+2.,4),x=cu*.62+fi*.12+cov*.66;float t=smoothstep(.74,1.26,x);t=t*(.45+.55*smoothstep(.5,.95,cu));
 float tour=smoothstep(.56,.70,fbm(P*.24+77.,3))*smoothstep(.55,.9,cu)*cov;t=clamp(t*.62+tour*.40,0.,1.);
 float ci=smoothstep(.50,.80,fbm(vec3(P.x*.30,P.y*.30,P.z*1.6)+fbm(P*.35,4)*2.6,6))*smoothstep(.35,.6,1.-w)*mix(.55,.22,glob);gl_FragColor=vec4(t,ci,cu,1.);}`;
// ---------- lecture des cartes, commune au sol et aux nuages ----------
const LIT = `uniform sampler2D s0,s1,sg,r0,r1,rg,n0,n1,ng;uniform mat3 uG;uniform vec3 cU0,cE0,cS0,cU1,cE1,cS1;uniform float dem0,dem1,uT;uniform vec3 S,eS;
vec2 uvc(vec3 d,vec3 U,vec3 E,vec3 Z,float de){return vec2(dot(d,E),dot(d,Z))/max(dot(d,U),.02)*${RT}./de*.5+.5;}
vec2 uvg(vec3 d){vec3 g=uG*d;return vec2(atan(-g.z,g.x)/6.2831853+.5,asin(clamp(g.y,-1.,1.))/3.14159265+.5);}
float bord(vec2 q){vec2 b=min(q,1.-q);return smoothstep(0.,.05,min(b.x,b.y));}
vec3 rotN(vec3 d){float t=uT*.00016;float c=cos(t),s=sin(t);return vec3(d.x*c-d.y*s,d.x*s+d.y*c,d.z);}
// couleur du soleil à travers l'air, selon sa hauteur et l'altitude du point
vec3 sol(float mu,float alt){float z=max(mu,-.06),am=1./(max(z,0.)+.025*exp(-11.*max(z,0.)));vec3 t=vec3(.050,.118,.290)*exp(-alt/.36)+.022*exp(-alt/.12);return exp(-t*min(am,34.)*.62)*smoothstep(-.075,.03,mu+alt*.05);}`;
const LIRE = (A, B, G) => `vec4 lire${A}(vec3 d){vec2 a=uvc(d,cU0,cE0,cS0,dem0);float k=dot(d,cU0)>.3?bord(a):0.;vec4 c=vec4(0.);if(k>0.)c=textureLod(${A},a,0.);if(k<1.){vec2 b=uvc(d,cU1,cE1,cS1,dem1);float j=dot(d,cU1)>.05?bord(b):0.;vec4 e=vec4(0.);if(j>0.)e=textureLod(${B},b,0.);if(j<1.)e=mix(textureLod(${G},uvg(d),0.),e,j);c=mix(e,c,k);}return c;}\n`;
const AIRL = `uniform sampler2D lut;uniform vec3 camP;
vec4 air(vec3 d){vec3 U=normalize(camP);float r=length(camP),eh=-acos(clamp(${RT}./r,0.,1.)),el=asin(clamp(dot(d,U),-1.,1.));vec3 a=d-U*dot(d,U),b=S-U*dot(S,U);float ph=acos(clamp(dot(a,b)/max(length(a)*length(b),1e-5),-1.,1.))/3.14159265;float v=el>=eh?.5+.5*sqrt((el-eh)/(1.5707963-eh)):.5-.5*sqrt((eh-el)/(1.5707963+eh));v=el>=eh?clamp(v,.5+.5/256.,1.-.5/256.):clamp(v,.5/256.,.5-.5/256.);return textureLod(lut,vec2(sqrt(ph)*(127./128.)+.5/128.,v),0.);}
vec3 voile(vec3 c,vec3 d){vec4 a=air(d);return c*pow(vec3(max(a.a,1e-3)),vec3(.36,.85,2.05))+a.rgb;}`;
const LUM = `uniform vec4 uL[10];uniform vec3 uC[10];uniform vec4 uI[16];uniform vec4 uJ[16];uniform vec4 uA[12];uniform vec4 uB[12];uniform int nA,nL,nI,nP;
// ombre des géants : capsules entre le point et le soleil
float ombre(vec3 p){float o=1.;for(int i=0;i<nA;i++){vec3 a=uA[i].xyz-p,ab=uB[i].xyz-uA[i].xyz;float r=uA[i].w;vec3 m=a+ab*.5;float al=dot(m,S);if(al<0.)continue;vec3 z=m-S*al;if(dot(z,z)>4.)continue;vec3 u=ab-S*dot(ab,S),v=a-S*dot(a,S);float t=clamp(-dot(v,u)/max(dot(u,u),1e-6),0.,1.);float l=length(v+u*t),q=dot(a+ab*t,S);if(q>0.)o=min(o,smoothstep(r*.72,r*1.05+q*.012,l));}return o;}
vec3 lampes(vec3 p,vec3 n,float en){vec3 s=vec3(0.);for(int i=0;i<nL;i++){float w=uL[i].w;vec3 l=uL[i].xyz-p;float q=dot(l,l);s+=uC[i]*mix(max(dot(n,l)/sqrt(q),0.),1.,en)*w*w/(w*w*.12+q)*exp(-q/(w*w*30.));}return s;}`;
const VERT = `uniform vec3 pU,pE,pS;uniform float tm,alt0;varying vec3 vP;void main(){float th=pow(position.x,1.55)*tm;vec3 d=pU*cos(th)+(pE*cos(position.y)+pS*sin(position.y))*sin(th);`;
const unis = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const passe = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
export class Terre {
  constructor(sc, r, qual) {
    this.r = r; this.sc = sc; this.t = 0; this.n = [1024, 1536, 1792][qual]; this.file = null; this.lam = []; this.imp = []; this.pieds = []; this.omb = []; this.sn = v3(-.96, .2, .1).normalize();
    this.mG = carte(2048, 1024, [-180, -90, 180, 90]); this.mE = carte(2048, 1428, ZE); this.mS = secs(); const G = new THREE.Matrix3().set(E0.x, U0.x, -N0.x, E0.y, U0.y, -N0.y, E0.z, U0.z, -N0.z);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const fu = () => unis({ mG: this.mG, mE: this.mE, mS: this.mS, uG: G, cU: v3(0, 1, 0), cE: v3(1, 0, 0), cS: v3(0, 0, 1), dem: 1, glob: 0, T: 0 }); this.fs = passe(FSOL, fu(), { glslVersion: THREE.GLSL3, fragmentShader: FSOL.replace('varying vec2 u;', 'in vec2 u;layout(location=0) out highp vec4 o0;').replace(/gl_FragColor/g, 'o0').replace(/texture2D/g, 'texture'), vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}' }); this.fn = passe(FNUA, fu());
    const cib = (w, h, mip) => { const o = { depthBuffer: false, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: mip }, s = new THREE.WebGLRenderTarget(w, h, { ...o, count: 2 }), n = new THREE.WebGLRenderTarget(mip ? w / 2 : w, mip ? h / 2 : h, o); s.textures[1].type = THREE.HalfFloatType; for (const t of [...s.textures, n.texture]) { t.generateMipmaps = mip; t.anisotropy = mip ? 4 : 1; } if (!mip) for (const t of [...s.textures, n.texture]) t.wrapS = THREE.RepeatWrapping; return { s, n }; };
    this.K = [cib(this.n, this.n, true), cib(this.n, this.n, true)]; this.dos = cib(this.n, this.n, true); this.gl = cib(2048, 1024, false); this.lut = new THREE.WebGLRenderTarget(128, 256, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.C = [0, 1].map(() => ({ U: v3(0, 1, 0), E: v3(1, 0, 0), S: v3(0, 0, 1), dem: 14 })); const vs = n => Array.from({ length: n }, () => new THREE.Vector4());
    this.L = Array.from({ length: 10 }, () => ({ p: new THREE.Vector4(), c: v3() }));
    const U = this.U = unis({ s0: null, s1: null, sg: this.gl.s.textures[0], r0: null, r1: null, rg: this.gl.s.textures[1], n0: null, n1: null, ng: this.gl.n.texture, uG: G, cU0: this.C[0].U, cE0: this.C[0].E, cS0: this.C[0].S, cU1: this.C[1].U, cE1: this.C[1].E, cS1: this.C[1].S, dem0: 14, dem1: 60, uT: 0, S: this.sn, eS: v3(1, .96, .9).multiplyScalar(5.2), lut: this.lut.texture, camP: v3(0, RT + 1.6, 0), uL: this.L.map(l => l.p), uC: this.L.map(l => l.c), uI: vs(16), uJ: vs(16), uA: vs(12), uB: vs(12), nA: 0, pU: v3(0, 1, 0), pE: v3(1, 0, 0), pS: v3(0, 0, 1), tm: .2, uP: vs(12), nuit: 1.0, nL: 0, nI: 0, nP: 0, lu: v3(.42, .30, -.86).normalize(), lr: .040, etoi: 1, uH: 1 });
    // atmosphère : une petite table refaite à chaque image, pour l'altitude et le soleil du moment
    this.fl = passe(`precision highp float;varying vec2 u;uniform vec3 camP,S,eS;const float R=${RT}.,H=3.4;
vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c;if(q<0.)return vec2(1.,-1.);q=sqrt(q);return vec2(-b-q,-b+q);}
vec2 dens(float h){return vec2(exp(-h/.34),exp(-h/.085));}
const vec3 bR=vec3(.115,.268,.655);const float bM=.115;
vec3 tr(vec2 o){return exp(-(bR*o.x+bM*1.1*o.y));}
void main(){float r=length(camP),eh=-acos(clamp(R/r,0.,1.)),ph=pow(clamp((u.x-.5/128.)*128./127.,0.,1.),2.)*3.14159265,el;bool bas=u.y<.5;float k=abs(u.y-.5)*2.;el=bas?eh-(1.5707963+eh)*k*k:eh+(1.5707963-eh)*k*k;
 vec3 U=normalize(camP),b=S-U*dot(S,U);vec3 E=length(b)<1e-3?normalize(cross(U,vec3(0.,0.,1.))):normalize(b),F=cross(U,E);vec3 d=U*sin(el)+(E*cos(ph)+F*sin(ph))*cos(el),o=U*r;
 vec2 a=sph(o,d,R+H);if(a.y<=0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}float t0=max(a.x,0.),t1=a.y;if(bas){vec2 g=sph(o,d,R);if(g.y>0.&&g.x>0.)t1=g.x;}
 const int N=30;vec3 s=vec3(0.),sm=s;vec2 od=vec2(0.);float mu=dot(d,S),pR=.0597*(1.+mu*mu),g=.78,pM=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*1.1;float lp=t0;
 float tm=clamp(-dot(o,d),t0,t1);for(int i=0;i<N;i++){float q=(float(i)+1.)/float(N);float e=q<.5?tm-(tm-t0)*pow(1.-2.*q,2.):tm+(t1-tm)*pow(2.*q-1.,2.);if(tm<=t0)e=t0+(t1-t0)*q*q;if(tm>=t1)e=t1-(t1-t0)*(1.-q)*(1.-q);float dt=e-lp;vec3 p=o+d*(lp+dt*.5);lp=e;float h=max(length(p)-R,0.);vec2 D=dens(h)*dt;od+=D*.5;
  vec2 os=vec2(0.);vec2 l=sph(p,S,R+H),z=sph(p,S,R-.02);float vis=z.y>0.&&z.x>0.?0.:1.;if(vis>0.){float ls=l.y/7.;for(int j=0;j<7;j++){vec3 w=p+S*(float(j)+.5)*ls;os+=dens(max(length(w)-R,0.))*ls;}vec3 T=tr(od+os);s+=T*D.x;sm+=T*D.y;}
  s+=tr(od)*D.x*vec3(.010,.012,.018)*smoothstep(-.22,.12,dot(normalize(p),S));od+=D*.5;}
 vec3 c=(s*bR*pR+sm*bM*pM)*eS*2.0;vec3 T=tr(od);gl_FragColor=vec4(c,T.g);}`, U);
    // maillage : anneaux serrés près du centre, jusqu'à l'horizon
    const na = [180, 240, 300][qual], nr = [120, 160, 190][qual], P = new Float32Array((nr + 1) * (na + 1) * 3), I = new Uint32Array(nr * na * 6); let k = 0; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { P[k++] = j / nr; P[k++] = i / na * Math.PI * 2; P[k++] = 0; } k = 0; for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I[k++] = a; I[k++] = a + 1; I[k++] = b; I[k++] = b; I[k++] = a + 1; I[k++] = b + 1; }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const fin = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    this.ms = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: LIT + LIRE('r0', 'r1', 'rg') + VERT + `float h=lirer0(d).r;vP=d*(${RT}.+h);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `precision highp int;varying vec3 vP;uniform float nuit,uH;uniform vec4 uP[12];` + bruit + LIT + LIRE('n0', 'n1', 'ng') + AIRL + LUM + `
void main(){vec3 d=normalize(vP),rd=vP-camP;float z=length(rd);rd/=z;vec2 a=uvc(d,cU0,cE0,cS0,dem0),b=uvc(d,cU1,cE1,cS1,dem1),ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b);float k=dot(d,cU0)>.3?bord(a):0.,j=dot(d,cU1)>.05?bord(b):0.;vec4 c=vec4(0.),r=c;vec3 nr=vec3(0.);
 // normale tirée du relief
 if(k>0.){c=textureGrad(s0,a,ax,ay);r=textureGrad(r0,a,ax,ay);float e=max(1.2/float(textureSize(r0,0).x),max(length(ax),length(ay))*.8),q=2.*dem0*e;nr=(cE0*(r.r-textureGrad(r0,a+vec2(e,0.),ax,ay).r)+cS0*(r.r-textureGrad(r0,a+vec2(0.,e),ax,ay).r))/q;}
 if(k<1.){vec4 c1=vec4(0.),r1_=c1;vec3 n1_=vec3(0.);if(j>0.){c1=textureGrad(s1,b,bx,by);r1_=textureGrad(r1,b,bx,by);float e=max(1.2/float(textureSize(r1,0).x),max(length(bx),length(by))*.8),q=2.*dem1*e;n1_=(cE1*(r1_.r-textureGrad(r1,b+vec2(e,0.),bx,by).r)+cS1*(r1_.r-textureGrad(r1,b+vec2(0.,e),bx,by).r))/q;}if(j<1.){vec2 g=uvg(d);c1=mix(textureLod(sg,g,0.),c1,j);r1_=mix(textureLod(rg,g,0.),r1_,j);}c=mix(c1,c,k);r=mix(r1_,r,k);nr=mix(n1_,nr,k);}
 vec3 al=c.rgb*c.rgb;float te=c.a;vec3 P=d*${RT}.;float pr=1.-smoothstep(2.,9.,z);
 if(pr>0.){float g=fbm(P*60.,3)-.5,g2=vn(P*190.)-.5;al*=1.+te*pr*(g*.9+g2*.45);}
 vec3 n=normalize(d+nr*1.25);float mu=dot(d,S);vec3 so=sol(mu,r.r);
 // ombre des nuages et des géants
 vec3 dn=rotN(normalize(vP+S*.55)),dm=rotN(normalize(vP+S*1.5));float no=max(lirer(dn),lirer(dm));float om=(1.-.82*no)*ombre(vP);
 vec3 L=eS*so*om,ci=vec3(.030,.052,.100)*eS*(smoothstep(-.16,.25,mu)*.9+.012);vec3 co=al*(L*max(dot(n,S),0.)+ci+lampes(vP,n,.15));
 if(te<.99){vec3 w=normalize(d+(vec3(vn(P*7.+uT*.05),vn(P*7.+9.),vn(P*7.-uT*.05+20.))-.5)*.030+(vec3(vn(P*31.+uT*.2),vn(P*31.+9.),vn(P*31.-uT*.2))-.5)*.035*pr);vec3 hv=normalize(S-rd);float nh=max(dot(w,hv),0.),nv=max(dot(d,-rd),0.),fr=.02+.98*pow(1.-nv,5.);float ru=mix(.012,.030,smoothstep(.3,.7,vn(P*.7+4.)));float dd=ru/(3.14159*pow(nh*nh*(ru-1.)+1.,2.));float sp=min(dd*(.02+.98*pow(1.-max(dot(hv,S),0.),5.))/max(4.*max(nv,.12),.05),60.);vec3 re=reflect(rd,w);re=normalize(re+d*max(0.,-dot(re,d))*1.4);vec3 me=co+L*sp*.8+air(re).rgb*fr*.65+lampes(vP,w,.0)*.03;co=mix(me,co,te);}
 // villes allumées le soir, éteintes là où tombe un astéroïde
 float bl=0.;vec3 feu=vec3(0.);for(int i=0;i<nI;i++){float l=distance(vP,uI[i].xyz),R=uJ[i].x*(1.-uJ[i].w),ag=uJ[i].y;if(l>max(R*4.,ag*uJ[i].z+3.+ag))continue;float n_=fbm(P*5.+float(i),4);float cr=smoothstep(R*1.5,R*.5,l+(n_-.5)*R*1.3);bl=max(bl,smoothstep(R*4.,R*1.2,l));co=mix(co,vec3(.012,.009,.008)*(L+ci*2.),cr*.92);float br=smoothstep(.47,.66,n_)*cr*exp(-ag*.035)+smoothstep(R*.75,0.,l)*exp(-ag*.10)*1.3;feu+=vec3(5.,1.15,.16)*br*2.2;float on=ag*uJ[i].z;feu+=vec3(1.,.55,.25)*exp(-pow((l-on)*3.2/(1.+ag*.4),2.))*exp(-ag*1.1)*1.4;}
 float so_=1.-smoothstep(-.03,.17,mu);vec3 vi=mix(vec3(1.,.50,.17),vec3(1.,.80,.55),clamp(r.g*.5,0.,1.))*r.g*so_*nuit*(1.-bl)*2.1;co+=vi*(1.-.55*no)+feu;
 gl_FragColor=vec4(voile(co,rd),1.);${fin}}`.replace('lirer(dn)', 'liren0(dn).r').replace('lirer(dm)', 'liren0(dm).r') });
    const pas = [14, 20, 26][qual]; this.ech = [.4, .5, .55][qual];
    this.mn = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, glslVersion: THREE.GLSL3, vertexShader: VERT.replace(/varying/g, 'out') + `vP=d*(${RT}.+${NUA});gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `precision highp int;in vec3 vP;layout(location=0) out highp vec4 o0;layout(location=1) out highp vec4 o1_;uniform vec4 uP[12];uniform float uH;` + LIT + bruit.split('float fbm')[0] + LIRE('n0', 'n1', 'ng') + AIRL + LUM + `
const float A=${NUA};
float haut(vec3 p,float l){vec3 d=p/l;vec4 q=liren0(rotN(d));float t=q.r;
 // les impacts soufflent les nuages, les jambes les écartent
 for(int i=0;i<nI;i++){float w=uI[i].w;float e=distance(p,uI[i].xyz),R=uJ[i].x,on=min(uJ[i].y*uJ[i].z,R*5.),tr=smoothstep(on*.72,on,e);t*=mix(1.,tr,w);t+=.55*w*exp(-pow((e-on)*2.6/(R*.5+.4),2.))*exp(-uJ[i].y*.28);}
 for(int i=0;i<nP;i++){float w=uP[i].w;float e=distance(p,uP[i].xyz);t*=1.-w*(1.-smoothstep(.16,.62,e));t+=w*.16*exp(-pow((e-.62)*6.,2.))*step(.02,t);}
 return t;}
void main(){vec3 ro=camP,rd=normalize(vP-camP);float R=${RT}.,ra=length(ro),t0=ra>R+A?distance(vP,ro):0.;float b=dot(ro,rd),c=dot(ro,ro)-(R+.06)*(R+.06),q=b*b-c,t1;if(q>0.&&-b-sqrt(q)>0.)t1=-b-sqrt(q);else{float c2=dot(ro,ro)-(R+A)*(R+A);t1=-b+sqrt(max(b*b-c2,0.));}t1=min(t1,t0+26.);if(t1<=t0)discard;
 float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);float a=0.,L=t1-t0,zf=-1.;
 for(int i=0;i<${pas};i++){float k0=(float(i)+jt)/${pas}.;float t=t0+L*k0;vec3 p=ro+rd*t;float l=length(p),h=l-R,to=haut(p,l)*A;float ba=.085+.02*to;if(t<9.&&to>.02&&to-h<.16&&to-h>-.05){float k=smoothstep(9.,3.,t);to-=k*(.075*vn(p*11.+uT*.01)+.045*vn(p*27.)-.035);}float de=smoothstep(0.,.075,to-h)*smoothstep(ba-.02,ba+.02,h);if(de>0.003){float ds=L/${pas}.;float al=1.-exp(-de*ds*mix(34.,15.,smoothstep(.1,.6,ds)));
   float o1=0.;for(int j=1;j<3;j++){vec3 w=p+S*(float(j)*float(j)*.10+.05*jt);float lw=length(w);o1+=smoothstep(-.02,.10,haut(w,lw)*A-(lw-R))*(j==1?.8:1.35);}
   float mu=dot(p,S)/l;vec3 so=sol(mu,h);float f=dot(rd,S);float ph=.72+1.5*pow(max(f,0.),7.);vec3 li=eS*so*(exp(-o1*1.55)*ph+.10)*ombre(p)*.30;li+=eS*vec3(.030,.050,.092)*(.25+.85*h/A)*(smoothstep(-.16,.22,mu)+.014);li+=lampes(p,normalize(p),.75)*.55;s+=(1.-a)*al*li;a+=(1.-a)*al;if(zf<0.&&a>.35)zf=t;if(a>.985)break;}}
 // voile de glace très haut
 vec3 pc=ro+rd*t0;float ci=liren0(rotN(normalize(pc))).g*.34;for(int i=0;i<nI;i++){ci*=smoothstep(.6,1.,distance(pc,uI[i].xyz)/max(min(uJ[i].y*uJ[i].z,uJ[i].x*5.),.01));}float m0=dot(normalize(pc),S);if(ra>R+A){vec3 cc=eS*(sol(m0,.4)*(.40+1.2*pow(max(dot(rd,S),0.),6.))+vec3(.03,.05,.09)*smoothstep(-.16,.2,m0))*ombre(pc);s=cc*ci+s*(1.-ci);a=ci+a*(1.-ci);}
 if(a<.002)discard;vec4 ar=air(rd);s=s*pow(vec3(max(ar.a,1e-3)),vec3(.30,.70,1.65))+ar.rgb*a;o0=vec4(s,a);o1_=vec4(zf<0.?t0:zf);}` });
    this.rn = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.HalfFloatType, count: 2 }); this.sn2 = new THREE.Scene(); U.tN = { value: this.rn.textures[0] }; U.tZ = { value: this.rn.textures[1] }; U.vF = { value: v3() }; U.vPV = { value: new THREE.Matrix4() };
    this.mp = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=position.xy*.5+.5;vec4 a=inverse(projectionMatrix)*vec4(position.xy,1.,1.);w=transpose(mat3(viewMatrix))*(a.xyz/a.w);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float;varying vec2 u;varying vec3 w;uniform sampler2D tN,tZ;uniform vec3 camP;uniform mat4 vPV;void main(){vec4 c=texture2D(tN,u);if(c.a<.003)discard;vec4 q=vPV*vec4(camP+normalize(w)*max(texture2D(tZ,u).r*.985-.06,.05),1.);gl_FragDepth=clamp(q.z/q.w*.5+.5,0.,1.);gl_FragColor=c;${fin}}` });
    this.mc = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}', fragmentShader: `precision highp int;varying vec3 vD;uniform vec3 lu;uniform float lr,etoi;` + bruit + LIT + AIRL + `
void main(){vec3 d=normalize(vD);vec4 a=air(d);float r=length(camP);bool sol_=asin(clamp(dot(d,normalize(camP)),-1.,1.))<-acos(clamp(${RT}./r,0.,1.));vec3 c=vec3(0.);if(!sol_){
 for(int k=0;k<2;k++){float f=k==0?90.:210.;vec3 q=d*f,i=floor(q);float h=h3(ivec3(i)+k*77);if(h>(k==0?.988:.985)){vec3 o=vec3(h3(ivec3(i)+7),h3(ivec3(i)+13),h3(ivec3(i)+29))*.6+.2;float l=length(q-i-o);float m=pow(fract(h*977.),5.)*2.6+.16;c+=mix(vec3(1.,.72,.5),vec3(.62,.78,1.),fract(h*331.))*m*smoothstep(.16,.02,l)*(k==0?1.5:.8);}}
 float vl=dot(d,normalize(vec3(.35,.45,.82)));float vo=exp(-vl*vl*(26.+30.*fbm(d*3.,3)))*(.45+.55*fbm(d*14.,5))*(1.-.75*smoothstep(.46,.60,fbm(d*11.+4.,6))*exp(-vl*vl*140.));c+=vec3(.0105,.0115,.016)*vo;c*=etoi;
 // la Lune, éclairée par le même soleil
 float cl=dot(d,lu);if(cl>cos(lr*1.05)){vec3 e=normalize(cross(lu,vec3(0.,1.,0.))),f=cross(e,lu);vec2 q=vec2(dot(d,e),dot(d,f))/sin(lr);float w=dot(q,q);if(w<1.){vec3 n=normalize(e*q.x+f*q.y-lu*sqrt(1.-w));vec3 g=vec3(q,sqrt(1.-w));float ma=smoothstep(.42,.62,fbm(g*2.1+5.,5)),cr=fbm(g*9.,5);float cc=cre(g*5.+3.,5);vec3 al=mix(vec3(.30,.29,.28),vec3(.115,.115,.122),ma)*(.65+.7*cr)*(.8+.4*cc);vec3 nn=normalize(n+(vec3(vn(g*14.),vn(g*14.+5.),vn(g*14.+9.))-.5)*.55);float aa=smoothstep(1.,.985,w);c=mix(c,al*eS*(max(dot(nn,S),0.)*.95+.006),aa);}}
 float cs=dot(d,S);c+=vec3(1.,.93,.82)*(smoothstep(.99990,.99995,cs)*160.+exp((cs-1.)*5200.)*7.+exp((cs-1.)*420.)*.42);}
 c=c*pow(vec3(max(a.a,1e-4)),vec3(.36,.85,2.05))+a.rgb;gl_FragColor=vec4(c,1.);${fin}}` });
    for (const m of [this.ms, this.mp, this.mn, this.mc]) m.extensions = {}; this.sol = new THREE.Mesh(g, this.ms); this.nua = new THREE.Mesh(this.q.geometry, this.mp); this.nm = new THREE.Mesh(g, this.mn); this.nm.frustumCulled = false; this.nm.matrixAutoUpdate = false; this.sn2.add(this.nm); this.ciel = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.mc); this.ciel.renderOrder = -20; this.nua.renderOrder = 1; for (const m of [this.ciel, this.sol, this.nua]) { m.frustumCulled = false; m.matrixAutoUpdate = false; sc.add(m); }
  }
  pose(m, to) { const r = this.r, a = r.getRenderTarget(), c = r.autoClear; r.autoClear = false; this.q.material = m; r.setRenderTarget(to); r.render(this.qs, this.qc); r.setRenderTarget(a); r.autoClear = c; }
  // une carte entière, ou seulement une bande (de a à b, entre 0 et 1)
  cuit(k, c, a = 0, b = 1) {
    const g = c === 'g'; for (const [m, t] of [[this.fs, k.s], [this.fn, k.n]]) { const u = m.uniforms; u.glob.value = g ? 1 : 0; if (!g) { u.cU.value.copy(c.U); u.cE.value.copy(c.E); u.cS.value.copy(c.S); u.dem.value = c.dem; } const y0 = Math.round(a * t.height), y1 = Math.round(b * t.height), T = t.textures || [t.texture]; t.scissorTest = true; t.scissor.set(0, y0, t.width, y1 - y0); if (!g) for (const x of T) x.generateMipmaps = b >= 1 || !t.pret; t.pret = true; this.pose(m, t); }
  }
  repere(c, d, dem) { c.U.copy(d).normalize(); c.E.set(0, 0, 1); if (Math.abs(c.U.z) > .9) c.E.set(1, 0, 0); c.S.copy(c.E).addScaledVector(c.U, -c.E.dot(c.U)).normalize(); c.E.crossVectors(c.U, c.S).normalize(); c.dem = dem; }
  branche() { const U = this.U; [0, 1].forEach(i => { const k = this.K[i]; U['s' + i].value = k.s.textures[0]; U['r' + i].value = k.s.textures[1]; U['n' + i].value = k.n.texture; U['dem' + i].value = this.C[i].dem; }); }
  // tout refaire d'un coup autour d'un point (chargement, cinématique)
  vise(d, a = 14, b = 60) { this.file = null; [a, b].forEach((x, i) => { this.repere(this.C[i], d, x); this.cuit(this.K[i], this.C[i]); }); this.d0 = [a, b]; this.branche(); }
  monte(d) { this.cuit(this.gl, 'g'); this.vise(d); }
  // suit le joueur : la carte suivante se prépare par bandes, sur plusieurs images
  suit(d) {
    if (!this.file) { for (const i of [0, 1]) { const c = this.C[i]; if (c.U.distanceTo(d) * RT > c.dem * (i ? .42 : .30)) { const n = { U: v3(), E: v3(), S: v3(), dem: c.dem }; this.repere(n, d, c.dem); this.file = { i, n, k: 0 }; break; } } if (!this.file) return; }
    const f = this.file, N = 24; this.cuit(this.dos, f.n, f.k / N, (f.k + 1) / N); if (++f.k < N) return; const o = this.K[f.i]; this.K[f.i] = this.dos; this.dos = o; const c = this.C[f.i]; c.U.copy(f.n.U); c.E.copy(f.n.E); c.S.copy(f.n.S); this.branche(); this.file = null;
  }
  tick(dt, cam) {
    this.t += dt; const U = this.U; U.uT.value = this.t; U.camP.value.copy(cam.position); const l = cam.position.length(), h = Math.max(l - RT, .02);
    // le maillage reste immobile entre deux cartes ; en altitude il suit la caméra
    const c = this.C[0], up = cam.position.clone().divideScalar(l), loin = h > 12, k = loin ? up : c.U; if (loin) { this.repere(this.P ||= { U: v3(), E: v3(), S: v3() }, up, 0); U.pU.value.copy(this.P.U); U.pE.value.copy(this.P.E); U.pS.value.copy(this.P.S); } else { U.pU.value.copy(c.U); U.pE.value.copy(c.E); U.pS.value.copy(c.S); }
    U.tm.value = Math.min(Math.acos(RT / (RT + h)) + Math.acos(RT / (RT + .6)) + k.angleTo(up) + .01, Math.PI); this.pose(this.fl, this.lut);
    // lumières, impacts, jambes et ombres du moment, dans les tableaux lus par la carte graphique
    const lim = (a, n) => Math.min(a.length, n); U.nL.value = lim(this.lam, 10); for (let i = 0; i < U.nL.value; i++) { const q = this.lam[i]; this.L[i].p.set(q.p.x, q.p.y, q.p.z, q.r); this.L[i].c.set(q.c.r, q.c.g, q.c.b); }
    U.nI.value = lim(this.imp, 16); for (let i = 0; i < U.nI.value; i++) { const q = this.imp[i]; U.uI.value[i].set(q.p.x, q.p.y, q.p.z, q.n ?? 1); U.uJ.value[i].set(q.r, q.t, q.v || 1.6, q.s || 0); }
    U.nP.value = lim(this.pieds, 12); for (let i = 0; i < U.nP.value; i++) U.uP.value[i].copy(this.pieds[i]); U.nA.value = lim(this.omb, 12); for (let i = 0; i < U.nA.value; i++) { const q = this.omb[i]; U.uA.value[i].set(q.a.x, q.a.y, q.a.z, q.r); U.uB.value[i].set(q.b.x, q.b.y, q.b.z, 0); }
    if (this.nua.visible) { const r = this.r, w = Math.round(r.domElement.width * this.ech), e = Math.round(r.domElement.height * this.ech), rt = r.getRenderTarget(), ac = r.autoClear, ca = r.getClearAlpha(), sm = r.shadowMap.autoUpdate; if (this.rn.width !== w || this.rn.height !== e) this.rn.setSize(w, e); cam.updateMatrixWorld(); U.vPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); r.shadowMap.autoUpdate = false; r.autoClear = false; r.setClearAlpha(0); r.setRenderTarget(this.rn); r.clear(); r.render(this.sn2, cam); r.setRenderTarget(rt); r.autoClear = ac; r.setClearAlpha(ca); r.shadowMap.autoUpdate = sm; }
  }
  // hauteur du soleil au point de départ, en degrés, et son azimut (270 : plein ouest)
  soleil(el, az = 262) { const e = rad(el), a = rad(az); this.sn.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize(); }
  // lumière du soleil reçue en un point, pour les objets du décor
  jour(p, o = new THREE.Color()) { const l = p.length(), mu = p.dot(this.sn) / l, h = Math.max(l - RT, 0), z = Math.max(mu, 0), am = Math.min(1 / (z + .025 * Math.exp(-11 * z)), 34) * .62, d = Math.acos(clamp(RT / l, 0, 1)), s = smooth(-.075, .03, mu + d * 1.05), f = Math.exp(-h / .36); return o.setRGB(Math.exp(-.05 * f * am), Math.exp(-.118 * f * am), Math.exp(-.29 * f * am)).multiplyScalar(s); }
  remove() { for (const k of [...this.K, this.dos, this.gl]) { k.s.dispose(); k.n.dispose(); } this.lut.dispose(); this.rn.dispose(); for (const t of [this.mG, this.mE, this.mS]) t.dispose(); for (const m of [this.ms, this.mn, this.mc, this.fs, this.fn, this.fl]) m.dispose(); this.g.dispose(); this.ciel.geometry.dispose(); this.q.geometry.dispose(); for (const m of [this.sol, this.nua, this.ciel]) m.removeFromParent(); }
}

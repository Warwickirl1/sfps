// Image finale : ombres de contact, halo des lumières vives, lointain crémeux comme en photo macro, léger vignettage.
import * as THREE from 'three';
import { Q } from './core.js';
// ?film=0 pour comparer avec l'ancienne image
const FILM = +(Q.get('film') ?? 1);
// couleurs sur 32 bits par point au lieu de 64 : deux fois moins de mémoire à déplacer. ?gros=1 pour comparer avec l'ancien format.
const LEGER = !Q.has('gros'), F11 = LEGER ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
// ce format a des paliers de 1,5 % (3 % pour le bleu) : un grain plus fin que l'oeil, ajouté avant l'arrondi, les fait disparaître
if (LEGER) THREE.ShaderChunk.dithering_fragment += '\n#ifdef STANDARD\n { float dg = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) - .5; gl_FragColor.rgb *= 1. + dg * vec3( .0155, .0155, .031 ); }\n#endif';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', HF = THREE.HalfFloatType, V2 = THREE.Vector2;
// l'arme en main est dessinée dans la même image que le décor, avec sa propre caméra : elle occupe la première tranche de la profondeur
const TR = .02, ZD = `uniform vec2 nf,na;float ZZ(float z){return z<(na.x>0.?${TR}:-1.)?na.x*na.y/(na.y-z*${1 / TR}.*(na.y-na.x)):nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}\n`;
const mk = (fs, uni, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fs, uniforms: Object.fromEntries(Object.entries(uni).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...o });
export class Image3 {
  constructor(r) {
    this.r = r; this.ZD = ZD; this.w = this.h = 0; this.sc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); this.sc.matrixWorldAutoUpdate = false;
    const rt = (n = 'LinearFilter', f = { type: HF }) => new THREE.WebGLRenderTarget(4, 4, { ...f, depthBuffer: false, minFilter: THREE[n], magFilter: THREE[n] });
    this.toile = photo => { this.m?.depthTexture.dispose(); this.m?.dispose(); this.ph = photo; this.w = 0; this.m = new THREE.WebGLRenderTarget(4, 4, { ...photo ? { type: HF } : F11, samples: 4 }); this.m.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.m.depthTexture.format = THREE.DepthFormat; }; this.toile(false); /* photo : décor léger des menus, il faut aussi la transparence */
    const g2 = LEGER ? { type: HF, format: THREE.RGFormat } : undefined, c = () => rt(undefined, F11); this.a = rt(undefined, g2); this.b = rt(undefined, g2); this.L = [c(), c(), c(), c()]; this.T = [c(), c(), c(), c()];
    // ombres de contact à demi-définition : R = lumière qui reste, G = distance
    this.ao = mk(ZD + `uniform sampler2D d;uniform vec2 px;uniform vec2 tf,ta;uniform float ray,ech0,kom;uniform highp sampler2DShadow so;uniform mat4 mso;uniform vec3 ds;
float Z(vec2 p){return ZZ(texture2D(d,p).x);}
vec3 P(vec2 p){p=(floor(p/px)+.5)*px;float q=texture2D(d,p).x,z=ZZ(q);return vec3((p*2.-1.)*(na.x>0.&&q<.02?ta:tf)*z,-z);}
void main(){vec2 u0=u;float ech=na.x>0.&&texture2D(d,(floor(u0/px)+.5)*px).x<.02?.085:ech0;vec2 u=(floor(u0/px)+.5)*px;float z=Z(u);if(z>70.*ech){gl_FragColor=vec4(1.,z/ech,0.,1.);return;}
 vec3 p=vec3((u*2.-1.)*tf*z,-z),a=P(u+vec2(px.x,0.))-p,a2=p-P(u-vec2(px.x,0.)),b=P(u+vec2(0.,px.y))-p,b2=p-P(u-vec2(0.,px.y));a=abs(a.z)<abs(a2.z)?a:a2;b=abs(b.z)<abs(b2.z)?b:b2;vec3 n=normalize(cross(a,b));
 float R=ray*ech*clamp(z/ech*.12,.55,2.2),rs=min(R/(z*tf.y*2.),.16),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;
 for(int i=0;i<11;i++){float t=(float(i)+j)/11.,g=(float(i)*2.399963)+j*6.283;vec2 o=vec2(cos(g),sin(g))*rs*(.08+.92*t);o.x*=tf.y/tf.x;vec3 q=P(u+o)-p;float l=length(q)+1e-4;s+=max(dot(n,q)/l-.12-.02*z/max(l*30.,ech),0.)*smoothstep(R*1.6,R*.2,l);}
 float L=pow(clamp(1.-s/11.*2.5,0.,1.),1.3);
 // ombre fine : on avance vers le soleil dans l'image ; ce que la carte d'ombre est trop grossière pour voir (miettes, pieds, brins) apparaît
 float nl=dot(n,ds);if(kom>0.&&ech==ech0&&nl>.02&&z<38.*ech){vec3 q=(mso*vec4(p+n*.03*ech,1.)).xyz;float lu=texture(so,vec3(q.xy,q.z-.0004));if(lu>.02){float o=0.,D=ech*clamp(z*.05,.22,.8);p+=n*(.004+z*.0012);
  for(int i=0;i<10;i++){float t=(float(i)+j)/10.;vec3 r=p+ds*D*t*t;vec2 v=r.xy/(-r.z*tf)*.5+.5;if(v.x<0.||v.x>1.||v.y<0.||v.y>1.)break;float e=-r.z-Z(v);if(e>.006*ech+z*.0008&&e<.22*ech+z*.004){o=1.-t*t*.8;break;}}
  L*=1.-o*lu*kom*smoothstep(.02,.2,nl)*smoothstep(38.*ech,24.*ech,z);}}
 gl_FragColor=vec4(L,z/ech,0.,1.);}`, { d: null, px: new V2(), nf: new V2(), na: new V2(), tf: new V2(), ta: new V2(), ray: .55, ech0: 1, kom: 0, so: null, mso: new THREE.Matrix4(), ds: new THREE.Vector3() });
    this.fl = mk(`uniform sampler2D t;uniform vec2 dir;void main(){vec2 c=texture2D(t,u).xy;float s=c.x*.3,w=.3;for(int i=1;i<4;i++){float k=.26-.06*float(i);for(int e=-1;e<2;e+=2){vec2 q=texture2D(t,u+dir*float(i*e)).xy;float a=k*smoothstep(.10*c.y+.05,0.,abs(q.y-c.y));s+=q.x*a;w+=a;}}gl_FragColor=vec4(s/w,c.y,0.,1.);}`, { t: null, dir: new V2() });
    // lumière dans l'air : on avance du regard vers le décor, en comptant les morceaux d'air éclairés par le soleil (quart de définition, bruit effacé ensuite)
    this.vo = mk(ZD + `uniform sampler2D d;uniform highp sampler2DShadow so;uniform mat4 mso;uniform vec2 tf;uniform float lon;
void main(){float z=ZZ(texture2D(d,u).x),D=min(z,lon),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;if(na.x>0.&&texture2D(d,u).x<.02)D=0.;vec3 v=vec3((u*2.-1.)*tf,-1.),a=(mso*vec4(0.,0.,0.,1.)).xyz,b=(mso*vec4(v,0.)).xyz;
 for(int i=0;i<14;i++){float t=(float(i)+j)/14.;t=D*t*t;vec3 q=a+b*t;vec2 e=abs(q.xy-.5);if(max(e.x,e.y)<.5&&q.z<1.)s+=(texture(so,q)-.62)*2.*D*(float(i)+j)/196.*exp(-t*.02);} // écart à la moyenne : l'air au soleil s'éclaire, l'air à l'ombre s'assombrit, sans voile gris
 gl_FragColor=vec4(s/lon,z,0.,1.);}`, { d: null, so: null, mso: new THREE.Matrix4(), tf: new V2(), nf: new V2(), na: new V2(), lon: 46 }); this.v1 = rt(undefined, g2); this.v2 = rt(undefined, g2);
    // la même chose dans le cône d'une lampe torche, avec de lentes nappes de brume
    this.vl = mk(ZD + `uniform sampler2D d;uniform highp sampler2DShadow so;uniform mat4 mso,mw;uniform vec2 tf,co;uniform vec3 lp,ld;uniform float t;
void main(){float x=texture2D(d,u).x,z=ZZ(x),D=min(z,24.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;if(na.x>0.&&x<.02)D=0.;vec3 v=vec3((u*2.-1.)*tf,-1.);
 for(int i=0;i<16;i++){float r=(float(i)+j)/16.,k=D*r*r;vec3 p=v*k,e=p-lp;float l=length(e),c=smoothstep(co.x,co.y,dot(e,ld)/l);if(c<=0.)continue;vec4 q=mso*vec4(p,1.);float o=texture(so,q.xyz/q.w);vec3 w=(mw*vec4(p,1.)).xyz*.55+vec3(t*.10,-t*.03,t*.06);
  float b=.62+.38*sin(w.x*1.3+sin(w.z*1.7+w.y))*sin(w.y*1.9+sin(w.x*1.1)+w.z*.7);s+=c*o*b*smoothstep(.2,2.2,l)/(1.+l*l*.05)*2.*D*r/16.;}
 gl_FragColor=vec4(s,z,0.,1.);}`, { d: null, so: null, mso: new THREE.Matrix4(), mw: new THREE.Matrix4(), tf: new V2(), co: new V2(), lp: new THREE.Vector3(), ld: new THREE.Vector3(), t: 0, nf: new V2(), na: new V2() });
    // réduction de l'image (13 lectures) et flou en croix
    this.dn = mk(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=(texture2D(t,u+o*px).rgb*.125+texture2D(t,u+vec2(o.x,0.)*px*2.*(o.y>0.?1.:0.)+vec2(0.,o.y)*px*2.*(o.y>0.?0.:1.)).rgb*.0625);}gl_FragColor=vec4(min(c,vec3(40.)),1.);}`, { t: null, px: new V2() });
    this.bl = mk(`uniform sampler2D t;uniform vec2 dir;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+dir*1.385).rgb+texture2D(t,u-dir*1.385).rgb)*.316;c+=(texture2D(t,u+dir*3.231).rgb+texture2D(t,u-dir*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`, { t: null, dir: new V2() });
    // vrai flou d'objectif pour les menus et les films : seuls les points lointains se mélangent, le premier plan ne bave pas
    // la part de flou de chaque point est calculée une fois et voyage avec sa couleur : une seule lecture par échantillon
    this.pre = mk(ZD + `uniform sampler2D t,d;uniform vec2 df,px;float F(vec2 p){float z=ZZ(texture2D(d,p).x);return smoothstep(df.x,df.y,z);}
void main(){vec4 s=vec4(0.);float m=0.;for(int i=0;i<4;i++){vec2 p=u+px*vec2(i<2?-.5:.5,(i==0||i==2)?-.5:.5);float f=F(p),w=f+.02;s+=vec4(min(texture2D(t,p).rgb,vec3(12.)),1.)*w;m+=f;}gl_FragColor=vec4(s.rgb/s.a,m*.25);}`, { t: null, d: null, nf: new V2(), na: new V2(), df: new V2(), px: new V2() });
    const bok = n => mk(`uniform sampler2D t;uniform vec2 px;uniform float ray;
void main(){vec4 c=texture2D(t,u);float f=c.a,j=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(f<=0.){gl_FragColor=c;return;}vec4 s=vec4(c.rgb,1.)*max(f,.02);
 for(int i=0;i<${n};i++){float q=sqrt((float(i)+.5)/${n}.),a=float(i)*2.399963+j;vec4 g=texture2D(t,u+vec2(cos(a),sin(a))*q*f*ray*px);s+=vec4(g.rgb,1.)*g.a*smoothstep(q*f-.12,q*f+.02,g.a);}
 gl_FragColor=vec4(s.rgb/s.a,f);}`, { t: null, px: new V2(), ray: 16 }); this.obj = bok(40); this.ob2 = bok(12); this.o1 = rt(); this.o2 = rt();
    this.fin = mk(ZD + `uniform sampler2D t,ao,b0,b1,b2,b3,d;uniform vec2 foy;uniform float kph,kbr,kz,kn,haze,kjour,kair,khal,kfilm,kao,kb,kf,kv,s,kc,ks,kd;uniform sampler2D bo,vo;uniform vec3 kvo,dvo;uniform vec2 tf,pv;uniform vec2 df,px;
// lissage des bords très contrastés, sur des valeurs déjà compressées
vec3 S(vec2 p){vec3 c=texture2D(t,p).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
float Zl(vec2 p){return ZZ(texture2D(d,p).x);}
float Y(vec3 c){return dot(c,vec3(.3,.59,.11));}
// part de lointain dans ce point, à pleine définition : le contour des objets proches reste net
float W(vec2 p){float z=ZZ(texture2D(d,p).x);return smoothstep(df.x,df.y,z)*(kd>0.?1.:step(z,700.));}
vec3 lisse(){vec3 m=S(u);float a=Y(S(u+px*vec2(-.5,-.5))),b=Y(S(u+px*vec2(.5,-.5))),c=Y(S(u+px*vec2(-.5,.5))),d=Y(S(u+px*.5)),e=Y(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
 if(hi-lo>max(.05,hi*.22)){vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004)),-8.,8.)*px;vec3 A=.5*(S(u+g*(1./3.-.5))+S(u+g*(2./3.-.5))),B=A*.5+.25*(S(u-g*.5)+S(u+g*.5));float l=Y(B);m=(l<lo||l>hi)?A:B;}
 // ailleurs, le détail est rendu plus net, sans liseré : jamais plus clair ni plus foncé que les points voisins
 else{vec3 v=(S(u+px*vec2(0.,1.))+S(u-px*vec2(0.,1.))+S(u+px*vec2(1.,0.))+S(u-px*vec2(1.,0.)))*.25;float n=clamp(e+(e-Y(v))*.55,lo*.94,hi*1.06);m*=n/max(e,.0005);}
 return m/max(1.-max(m.r,max(m.g,m.b)),.004);}
void main(){vec3 c=lisse();vec2 a=texture2D(ao,u).xy;float f=kf>0.?kf*.25*(W(u+px*vec2(-.5,-.5))+W(u+px*vec2(.5,-.5))+W(u+px*vec2(-.5,.5))+W(u+px*.5)):0.;vec3 l0=texture2D(b0,u).rgb;
 c*=mix(1.,a.x,kao*(1.-smoothstep(40.,70.,a.y))*(1.-.6*smoothstep(1.5,6.,max(c.r,max(c.g,c.b)))));c=mix(c,kd>0.?texture2D(bo,u).rgb:mix(l0,texture2D(b1,u).rgb,.5*f),kd>0.?smoothstep(0.,.35,f):f);
 c*=1.+kfilm*kjour*1.2*exp(-dot(c,vec3(.3,.6,.1))*30.);   // ombres ouvertes, sans jamais inverser clair et foncé
 if(kd<=0.){float z=Zl(u);c=mix(c,texture2D(b3,u).rgb*vec3(.97,1.,1.05)+.012,kair*(1.-exp(-max(z-3.,0.)*.016))*step(z,700.));}
 if(haze>0.){float z=Zl(u);c=mix(c,texture2D(b3,u).rgb*.75+vec3(.012,.018,.024),1.-exp(-z*haze*.05));}
 // rayons : mélange des quatre points voisins qui sont à la même distance, pour ne pas déborder des silhouettes
 if(kvo.x>0.){float z=Zl(u);vec2 e=u/pv-.5,g=fract(e);e=(floor(e)+.5)*pv;float s=0.,w=1e-4;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1),q=texture2D(vo,e+o*pv).xy;vec2 h=mix(1.-g,g,o);float k=(h.x*h.y+.001)/(.02+abs(q.y-z)/max(z,.1));s+=q.x*k;w+=k;}
  vec3 v=normalize(vec3((u*2.-1.)*tf,-1.));float m=dot(v,dvo),ph=.35+1.5*pow(max(m*.5+.5,0.),5.);s/=w;c+=kvo*ph*max(s,0.);c*=1.+min(s,0.)*.55;}
 // brume éclairée (js/bombelumiere.js) : même mélange, la distance voyage avec la couleur
 if(kbr>0.){float z=Zl(u);vec2 e=u/pv-.5,g=fract(e);e=(floor(e)+.5)*pv;vec3 s=vec3(0.);float w=1e-4;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 q=texture2D(vo,e+o*pv);vec2 h=mix(1.-g,g,o);float k=(h.x*h.y+.001)/(.02+abs(q.a-z)/max(z,.1));s+=q.rgb*k;w+=k;}if(z>.75)c=c*exp(-z*kbr)+s/w;}
 // flou de vitesse : chaque point file depuis le but, d'autant plus vite qu'il est proche ; la monture reste nette
 if(kz>0.){float z=Zl(u),m=smoothstep(kn,kn*1.9,z);if(m>0.){vec2 g=(u-foy)*kz/max(z,4.);float l=length(g);g*=min(1.,.13/max(l,1e-5));if(l>.0012){vec3 s=c;float w=1.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<10;i++){vec2 p=u+g*((float(i)+j)/10.-.5);float q=smoothstep(kn*.9,kn*1.45,Zl(p));s+=min(texture2D(t,p).rgb,vec3(9.))*q;w+=q;}c=mix(c,s/w,m);}}}
 vec3 h=max(texture2D(b1,u).rgb-1.4,0.)*.5+max(texture2D(b2,u).rgb-1.1,0.)*.35+max(texture2D(b3,u).rgb-.9,0.)*.25;c+=h*kb;{vec3 q=max(texture2D(b2,u).rgb-1.,0.);c+=vec3(1.,.28,.08)*dot(q,vec3(.4,.5,.1))*khal;}
 vec2 v=u-.5;c*=1.-kv*dot(v,v)*1.6;gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 // étalonnage : contraste autour du gris moyen, couleurs un peu plus franches
 {vec3 g=clamp(gl_FragColor.rgb,0.,1.);float y=dot(g,vec3(.25,.65,.10));g=max(mix(vec3(y),g,ks),0.);g=mix(g,g*g*(3.-2.*g),kc);y=dot(g,vec3(.25,.65,.10));
  // pellicule : les teintes vives s'assombrissent au lieu de crier, ombres un peu froides et jamais noires, lumières chaudes
  float sa=max(g.r,max(g.g,g.b))-min(g.r,min(g.g,g.b));g=mix(g,mix(vec3(y),g,.86)*(1.-.10*sa),kfilm*smoothstep(.15,.8,sa));
  g*=mix(vec3(1.),mix(vec3(.95,1.,1.06),vec3(1.035,1.,.95),smoothstep(.08,.72,y)),kfilm);g=mix(g,g*.965+vec3(.014,.017,.021),kfilm*kjour);gl_FragColor.rgb=g;}
 // menus : le décor est une image déjà finie (transparence 0), seules les figurines passent par ces réglages
 if(kph>0.){vec4 p=texture2D(t,u);gl_FragColor.rgb=mix(p.rgb*(1.-kv*dot(v,v)*.8),gl_FragColor.rgb,clamp(p.a,0.,1.));}
 {float n=fract(sin(dot(gl_FragCoord.xy+s,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy-s,vec2(39.346,11.135)))*24634.6345)-1.,y=dot(gl_FragColor.rgb,vec3(.3,.6,.1));gl_FragColor.rgb+=n*mix(.007,.022*(1.-.75*y),kfilm);}}`, { t: null, ao: null, d: null, nf: new V2(), na: new V2(), b0: null, b1: null, b2: null, b3: null, kao: .85, kb: .35, kf: .8, kv: .42, s: 0, foy: new V2(.5, .5), kbr: 0, kz: 0, kn: 3.4, haze: 0, kd: 0, bo: null, vo: null, kph: 0, kvo: new THREE.Vector3(), dvo: new THREE.Vector3(), tf: new V2(), pv: new V2(), kc: .30, ks: 1.06, kjour: 1, kair: FILM * .45, khal: FILM * .10, kfilm: FILM, px: new V2(), df: new V2(80, 190) }, { toneMapped: true });
  }
  size() { const s = this.r.getDrawingBufferSize(new V2()), w = s.x, h = s.y; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.m.setSize(w, h); const H = k => [Math.max(2, w >> k), Math.max(2, h >> k)]; this.a.setSize(...H(1)); this.v1.setSize(...H(2)); this.v2.setSize(...H(2)); this.b.setSize(...H(1)); this.o1.setSize(...H(1)); this.o2.setSize(...H(1)); this.L.forEach((t, i) => { t.setSize(...H(i + 2)); this.T[i].setSize(...H(i + 2)); }); }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, o) {
    const r = this.r, U = m => m.uniforms; if (this.ph !== !!o.photo) this.toile(!!o.photo); this.size(); o.avant?.(r, scene, cam); const arme = this.arme; this.arme = null; const na = arme ? [arme.cam.near, arme.cam.far] : [0, 0]; this.monde(scene, cam, arme); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const hw = this.a.width, hh = this.a.height;
    { const a = U(this.ao), t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; a.d.value = this.m.depthTexture; a.px.value.set(1 / this.w, 1 / this.h); a.nf.value.set(cam.near, cam.far); a.tf.value.set(t * cam.aspect, t); const so = o.soleil, om = so?.l.shadow.map, ic = om && so.k > 0 && om.depthTexture; a.kom.value = ic ? so.fin ?? .62 : 0; if (ic) { this.mso ||= new THREE.Matrix4(); this.mso.multiplyMatrices(so.l.shadow.matrix, cam.matrixWorld); this.ds ||= new THREE.Vector3(); this.ds.subVectors(so.l.position, so.l.target.position).normalize().transformDirection(cam.matrixWorldInverse); a.mso.value.copy(this.mso); a.ds.value.copy(this.ds); a.so.value = om.depthTexture; } else a.so.value = this.vide ||= Object.assign(new THREE.DepthTexture(1, 1), { compareFunction: THREE.LessEqualCompare, needsUpdate: true }); /* needsUpdate : sans carte envoyée, la passe n'est pas dessinée et l'image garde le fantôme de la scène précédente */ a.ech0.value = o.ech || 1; a.na.value.set(...na); if (arme) { const q = Math.tan(arme.cam.fov * Math.PI / 360); a.ta.value.set(q * arme.cam.aspect, q); } this.pass(this.ao, this.a); const f = U(this.fl); f.t.value = this.a.texture; f.dir.value.set(1 / hw, 0); this.pass(this.fl, this.b); f.t.value = this.b.texture; f.dir.value.set(0, 1 / hh); this.pass(this.fl, this.a); const k = U(this.fin).kvo.value.setScalar(0); const la = o.lampe?.l.shadow.map?.depthTexture && o.lampe.k > 0 ? o.lampe : null; if (la || ic && so.air > 0) { const M = la ? this.vl : this.vo, v = U(M); v.d.value = this.m.depthTexture; if (la) { const l = la.l; v.so.value = l.shadow.map.depthTexture; v.mso.value.multiplyMatrices(l.shadow.matrix, cam.matrixWorld); v.mw.value.copy(cam.matrixWorld); v.lp.value.copy(l.position).applyMatrix4(cam.matrixWorldInverse); v.ld.value.subVectors(l.target.position, l.position).normalize().transformDirection(cam.matrixWorldInverse); v.co.value.set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra))); v.t.value = performance.now() / 1000 % 3600; } else { v.so.value = om.depthTexture; v.mso.value.copy(this.mso); } v.tf.value.copy(a.tf.value); v.nf.value.set(cam.near, cam.far); v.na.value.set(...na); this.pass(M, this.v1); const e = 1 / this.v1.width, g = 1 / this.v1.height; f.t.value = this.v1.texture; f.dir.value.set(e, 0); this.pass(this.fl, this.v2); f.t.value = this.v2.texture; f.dir.value.set(0, g); this.pass(this.fl, this.v1); const F = U(this.fin); F.vo.value = this.v1.texture; F.pv.value.set(e, g); F.tf.value.copy(a.tf.value); const c = (la || so).l.color; k.set(c.r, c.g, c.b); if (la) { F.dvo.value.set(0, 0, 0); k.multiplyScalar(la.k * la.l.intensity); } else { F.dvo.value.copy(this.ds); k.multiplyScalar(so.air * so.l.intensity * so.k); } } }
    { const F = U(this.fin), b = o.brume?.passe(this, cam, na); F.kbr.value = b ? o.brume.sig : 0; if (b) { F.vo.value = b.texture; F.pv.value.set(1 / b.width, 1 / b.height); } }
    let src = this.m; this.L.forEach((t, i) => { const d = U(this.dn); d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); this.pass(this.dn, t); const b = U(this.bl); b.t.value = t.texture; b.dir.value.set(1 / t.width, 0); this.pass(this.bl, this.T[i]); b.t.value = this.T[i].texture; b.dir.value.set(0, 1 / t.height); this.pass(this.bl, t); src = t; });
    if (o.objectif) { const p = U(this.pre), R = this.h * (o.ray || .022); p.t.value = this.m.texture; p.d.value = this.m.depthTexture; p.nf.value.set(cam.near, cam.far); p.na.value.set(...na); p.df.value.set(...o.loin); p.px.value.set(1 / this.w, 1 / this.h); this.pass(this.pre, this.o2); for (const [m, a, b, k] of [[this.obj, this.o2, this.o1, 1], [this.ob2, this.o1, this.o2, .26]]) { const q = U(m); q.t.value = a.texture; q.px.value.set(1 / this.w, 1 / this.h); q.ray.value = R * k; this.pass(m, b); } }
    const f = U(this.fin); f.kd.value = o.objectif ? 1 : 0; f.haze.value = o.haze || 0; f.kz.value = o.vite || 0; f.kn.value = o.net || 3.4; if (o.vite) f.foy.value.copy(o.foyer); f.bo.value = this.o2.texture; f.px.value.set(1 / this.w, 1 / this.h); f.t.value = this.m.texture; f.ao.value = this.a.texture; f.d.value = this.m.depthTexture; f.nf.value.set(cam.near, cam.far); f.na.value.set(...na); this.L.forEach((t, i) => f['b' + i].value = t.texture); f.s.value = Math.random() * 100; f.kjour.value = 1 - (o.noir || 0); f.kfilm.value = FILM * (o.film ?? 1); f.khal.value = f.kfilm.value * .10; f.kair.value = (o.air ?? 1) * FILM * .45 * f.kjour.value; f.kf.value = o.flou; f.kph.value = o.photo ? 1 : 0; f.kb.value = o.halo ?? .22; f.kv.value = o.vig ?? .42; f.ks.value = o.ks ?? 1.06; f.kc.value = o.kc ?? .30; f.df.value.set(...(o.loin || [80, 190])); this.pass(this.fin, null); r.shadowMap.autoUpdate = sh;
  }
  // le décor, puis l'arme par-dessus. L'effacement se fait après la carte d'ombre, et l'image à 4 points par pixel n'est réduite qu'une fois, à la fin : la carte graphique garde tout sur place
  monde(scene, cam, arme) {
    const r = this.r, m = this.m, gl = r.getContext(), b = this.borne ||= Object.assign(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, colorWrite: false, fog: false, toneMapped: false })), { frustumCulled: false, renderOrder: 1e9, matrixAutoUpdate: false, onAfterRender: () => { m.samples = 0; } });
    if (arme) { arme.sc.updateMatrixWorld(); const s = arme.sun, SM = r.shadowMap; if (!this.om) { const o = SM.render; this.om = 1; SM.render = (l, sc, c) => { o.call(SM, l, sc, c); const f = this.ombre; if (f) { this.ombre = null; o.call(SM, ...f); } }; } this.ombre = s?.castShadow && s.intensity > .02 ? [[s], arme.sc, arme.cam] : null; if (b.parent !== scene) scene.add(b); } b.visible = !!arme;
    r.setRenderTarget(m); r.autoClear = true; r.render(scene, cam); r.autoClear = false; m.samples = 4; if (!arme) return;
    const a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; gl.depthRange(0, TR); try { r.render(arme.sc, arme.cam); } finally { gl.depthRange(0, 1); r.shadowMap.autoUpdate = a; }
  }
  // préparation des programmes : le monde est dessiné dans une image intermédiaire
  avant(fn) { this.size(); this.r.setRenderTarget(this.m); try { fn(); } finally { this.r.setRenderTarget(null); } }
}
export const IMG = !Q.has('direct');

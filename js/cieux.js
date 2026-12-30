// Ce qui tombe du ciel : astéroïdes, traînées de feu, explosions, impacts. Tout est calculé, aucune image chargée.
// Les trajectoires sont des droites : chaque joueur les rejoue à l'identique à partir du point d'entrée et de la vitesse.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, rnd } from './core.js'; import { RT, KM, bruit } from './terre.js';
// n : nom ; r : rayon (1 unité = 27,8 km) ; hp ; deg : dégâts pour la Terre ; or : golds ; vit : allure ; mor : morceaux libérés en se brisant ; ch : chaleur
export const AST = {
  petit: { n: 'Astéroïde', r: 0.688, hp: 40, deg: 4, or: 20, vit: 1, ch: .8 }, moyen: { n: 'Gros astéroïde', r: 1.38, hp: 150, deg: 8, or: 50, vit: .92, ch: .9 },
  ferreux: { n: 'Bloc de fer', r: 0.938, hp: 230, deg: 9, or: 60, vit: 1.35, ch: 1, fer: 1 }, comete: { n: 'Comète', r: 1.19, hp: 90, deg: 7, or: 45, vit: 1.12, ch: .5, glace: 1 },
  gros: { n: 'Astéroïde de 110 km', r: 2.5, hp: 460, deg: 16, or: 120, vit: .84, mor: ['petit', 3], ch: 1 }, geant: { n: 'Astéroïde de 180 km', r: 4.12, hp: 1250, deg: 28, or: 260, vit: .74, mor: ['moyen', 3], ch: 1 },
  tueur: { n: 'Le tueur', r: 6.2, hp: 9000, deg: 1000, or: 600, vit: 1, ch: 1, boss: 1 }
};
export const TYPES = Object.keys(AST);
export const FISSURES = [[0, -1, .25], [.8, -.5, .35], [-.75, -.45, .5], [.3, -.35, -.9], [-.55, .2, -.8], [.35, .55, .75], [.95, .25, -.2]].map(q => v3(...q).normalize());
const h1 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const n3 = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, k) => a + (b - a) * k; return L(L(L(h1(X, Y, Z), h1(X + 1, Y, Z), u), L(h1(X, Y + 1, Z), h1(X + 1, Y + 1, Z), u), v), L(L(h1(X, Y, Z + 1), h1(X + 1, Y, Z + 1), u), L(h1(X, Y + 1, Z + 1), h1(X + 1, Y + 1, Z + 1), u), v), w); };
// un rocher : boule cabossée, facettes, cratères
function rocher(se, det, n = 16) {
  const C = Array.from({ length: n }, (_, i) => { const z = h1(se, i, 1) * 2 - 1, a = h1(se, i, 2) * 6.283, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), z, q * Math.sin(a), .16 + .42 * h1(se, i, 3) ** 2]; }), e = [1, .78 + .14 * h1(se, 9, 9), .70 + .16 * h1(se, 8, 8)];
  const R = (x, y, z) => { const s = se * 7.3; let r = .92 + .52 * (n3(x * 1.3 + s, y * 1.3, z * 1.3) - .5) + .30 * (n3(x * 2.9 + s, y * 2.9 + 5, z * 2.9) - .5) + .15 * (n3(x * 6.5 + s, y * 6.5, z * 6.5 + 3) - .5) + .07 * (n3(x * 14 + s, y * 14, z * 14) - .5); for (const [a, b, c, w] of C) { const d = Math.acos(clamp(x * a + y * b + z * c, -1, 1)) / w; if (d < 1.35) r += w * (d < 1 ? -.34 * (1 - d * d) + .06 * d : .06 * (1.35 - d) / .35); } return r; };
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, N = new Float32Array(p.count * 3), a = v3(), b = v3(), c = v3(), pos = (d, o) => { const r = R(d.x, d.y, d.z); return o.set(d.x * r * e[0], d.y * r * e[1], d.z * r * e[2]); }, d = v3(), t = v3(), s = v3(), q = v3(), h = .02;
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); t.set(Math.abs(d.y) < .8 ? 0 : 1, Math.abs(d.y) < .8 ? 1 : 0, 0).cross(d).normalize(); s.crossVectors(d, t); pos(d, a); pos(q.copy(d).addScaledVector(t, h).normalize(), b).sub(a); pos(q.copy(d).addScaledVector(s, h).normalize(), c).sub(a); b.cross(c).normalize(); if (b.dot(d) < 0) b.negate(); p.setXYZ(i, a.x, a.y, a.z); b.toArray(N, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.deleteAttribute('uv'); return g;
}
const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', MAXF = 620, UP = v3();
// ---------- feux, fumées, éclats : des plans orientés vers la caméra, dessinés d'un seul coup ----------
export class Feux {
  constructor(sc) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = ['iP', 'iD', 'iC', 'iT'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.u = { T: { value: 0 } }; this.m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iP,iD,iC,iT;varying vec4 vC,vT;varying vec3 vU,vP;void main(){vC=iC;vT=iT;vec3 c=cameraPosition-iP.xyz;vec3 w;if(iT.x<.5){vec3 s=cross(iD.xyz,c);float l=length(s);s/=max(l,1e-4);float x=position.x;float fo=.55+.75*sqrt(x);w=iP.xyz+iD.xyz*(x*iD.w)+s*position.y*iP.w*fo;vU=vec3(x,position.y,iD.w/iP.w);vC.a*=smoothstep(.02,.22,l/length(c));}else{vec3 z=normalize(c),r=normalize(cross(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),z)),u=cross(z,r);vec2 q=vec2(position.x*2.-1.,position.y);float a=iT.x>1.5&&iT.x<3.5?iT.z*6.28:0.;q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));w=iP.xyz+(r*q.x+u*q.y)*iP.w;vU=vec3(position.x*2.-1.,position.y,0.);}vP=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform float T;varying vec4 vC,vT;varying vec3 vU,vP;precision highp int;${bruit.split('// choux')[0]}
vec3 feu(float t){return vec3(1.,.24,.035)*smoothstep(0.,.35,t)*1.7+vec3(1.,.50,.10)*smoothstep(.25,.75,t)*2.6+vec3(1.,.9,.7)*smoothstep(.75,1.25,t)*5.;}
void main(){float k=vT.x,a=vT.y,se=vT.z*37.;vec4 o=vec4(0.);
 if(k<.5){float x=clamp(vU.x,0.,1.),y=vU.y,L=vU.z;float n=fbm(vec3(x*L*.42-T*3.6,y*1.3,se),4),n2=fbm(vec3(x*L*1.3-T*7.,y*3.1,se+9.),3);float e=1.-smoothstep(.30,1.,abs(y)+(n-.5)*1.1*(.25+x));float co=exp(-y*y*(16.-7.*x)*(1.+x*3.));float tete=smoothstep(0.,.3/L,x);
  float f=(co*1.15+.35*e*n2)*exp(-x*(4.2+3.*n))*1.35*(1.-a);vec3 c=feu(f*(.75+.6*n2))*tete*vT.w;float fu=e*smoothstep(.02,.16,x)*pow(1.-x,1.4)*(.25+.75*n)*(1.-a);o=vec4(c+vC.rgb*fu*.55*vC.a,fu*.55*vC.a);}
 else if(k<1.5){float r=length(vU.xy);float g=max(1.-r,0.);o=vec4(vC.rgb*(g*g*g*g*.55+.5*exp(-r*r*30.)*g)*vC.a*(1.-a),0.);}
 else if(k<2.5){vec2 p=vU.xy;float r=length(p);vec3 q=vec3(p*2.1,se+a*1.6);float n=fbm(q+vec3(0.,0.,T*.1),5),n2=fbm(q*2.6+4.,4);float e=smoothstep(1.,.55,r+(n-.5)*1.25*(.5+a))*smoothstep(1.,.8,r);float t=e*(1.35-r*.6)*(1.-a*1.15)+(n2-.5)*.9;t-=a*.55;float al=e*(1.-smoothstep(.45,1.,a));vec3 c=feu(clamp(t,0.,1.3))*vT.w;vec3 s=vC.rgb*(.35+.8*n2);o=vec4((c*(1.-smoothstep(.2,.7,a))+s)*al,al*.92)*vC.a;}
 else if(k<3.5){vec2 p=vU.xy;float r=length(p);float n=fbm(vec3(p*2.3,se+a*.8),5);float e=smoothstep(1.,.35,r+(n-.5)*1.1);e*=smoothstep(1.,.72,r);float al=e*vC.a*smoothstep(0.,.08,a)*pow(1.-a,1.3);float b=.65+.7*(n-.35)+.25*p.y;o=vec4(vC.rgb*b*al,al);o.rgb+=feu(clamp((n-.45)*3.-a*4.,0.,1.))*al*vT.w;}
 else{float r=length(vU.xy);float q=(exp(-pow((r-.80)*22.,2.))+.10*smoothstep(.35,.80,r)*step(r,.80))*smoothstep(1.,.94,max(abs(vU.x),abs(vU.y)));o=vec4(vC.rgb*q*pow(1.-a,1.7)*vC.a,0.);}
 if(k>.5)o*=smoothstep(.0,.55,length(vP)-${RT.toFixed(1)}); // fondu près du sol, jamais de coupure nette
 if(max(max(o.r,o.g),max(o.b,o.a))<.002)discard;gl_FragColor=o;${FIN}}` });
    this.o = new THREE.Mesh(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 4; sc.add(this.o); this.L = []; this.n = 0;
  }
  // k : 0 traînée, 1 lueur, 2 boule de feu, 3 fumée, 4 onde ; s0→s1 : taille ; d : durée
  ajoute(q) { if (this.L.length > MAXF - 130) this.L.shift(); q.t = -(q.at || 0); q.se ??= Math.random(); this.L.push(q); return q; }
  pose(k, p, s, d, L, c, al, a, se, i) { if (this.n >= MAXF) return; const n = this.n++ * 4, [P, D, C, T] = this.A.map(x => x.array); P[n] = p.x; P[n + 1] = p.y; P[n + 2] = p.z; P[n + 3] = s; if (d) { D[n] = d.x; D[n + 1] = d.y; D[n + 2] = d.z; D[n + 3] = L; } C[n] = c[0]; C[n + 1] = c[1]; C[n + 2] = c[2]; C[n + 3] = al; T[n] = k; T[n + 1] = a; T[n + 2] = se; T[n + 3] = i; }
  avance(dt) { this.u.T.value += dt; let j = 0; for (const q of this.L) { q.t += dt; if (q.t >= q.d) continue; if (q.v && q.t > 0) { q.p.addScaledVector(q.v, dt); if (q.g) q.v.addScaledVector(UP.copy(q.p).normalize(), -q.g * dt); if (q.fr) q.v.multiplyScalar(Math.exp(-q.fr * dt)); if (q.k === 0 && q.p.lengthSq() < RT * RT) { q.sol?.(q); continue; } } this.L[j++] = q; } this.L.length = j; }
  dessine() { for (const q of this.L) { if (q.t < 0) continue; const a = q.t / q.d, s = lerp(q.s0, q.s1 ?? q.s0, q.li ? a : 1 - (1 - a) ** 3); if (q.k === 0) { let D = q.dir; if (!D) { const l = q.v.length(); D = q.D ||= v3(); D.copy(q.v).divideScalar(-Math.max(l, .01)); } this.pose(0, q.p, s, D, q.L, q.c || BRUN, q.al ?? 1, a, q.se, q.i ?? 1); } else this.pose(q.k, q.p, s, null, 0, q.c || BRUN, q.al ?? 1, a, q.se, q.i ?? 1); } for (const a of this.A) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.g.instanceCount = this.n; this.o.visible = this.n > 0; this.n = 0; }
  remove() { this.o.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}
const BRUN = [.20, .16, .13], CENDRE = [.10, .085, .075], OR = [6, 2.6, .8];
const Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S3 = v3(), D3 = v3(), E3 = v3();
export class Cieux {
  constructor(sc, terre) {
    this.sc = sc; this.te = terre; this.L = new Map(); this.f = new Feux(sc); this.lam = []; this.u = { S: { value: terre.sn }, uS: { value: new THREE.Color() }, uA: { value: new THREE.Color(.03, .05, .09) }, uF: { value: FISSURES }, T: { value: 0 }, uL: { value: v3() }, uLc: { value: new THREE.Color(0, 0, 0) }, fen: { value: 0 } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: `attribute vec4 iA,iB;varying vec4 vA,vB;varying vec3 vN,vO,vW;void main(){vA=iA;vB=iB;vO=position;mat3 m=mat3(instanceMatrix);vN=normalize(m*normal);vec4 w=instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `precision highp int;uniform vec3 S,uF[7],uL;uniform vec3 uS,uA,uLc;uniform float T,fen;varying vec4 vA,vB;varying vec3 vN,vO,vW;${bruit.split('// choux')[0]}
void main(){float se=vB.y*31.,bo=step(6.,vB.w);vec3 P=vO*(1.+bo*1.6)+se;float h=fbm(P*3.2,6),h2=fbm(P*11.,4);float px=length(fwidth(vO));vec3 N=normalize(vN);
 // relief fin
 float H=(h*.16+h2*.035*smoothstep(.12,.02,px))*vB.z;vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,N),r2=cross(N,dx);float de=dot(dx,r1);vec3 gr=sign(de)*(dFdx(H)*r1+dFdy(H)*r2);N=normalize(abs(de)*N-gr);
 vec3 V=normalize(cameraPosition-vW);float fer=step(1.5,vB.w)*step(vB.w,2.5),gl=step(2.5,vB.w)*step(vB.w,3.5);vec3 al=mix(vec3(.075,.062,.052),vec3(.21,.165,.13),smoothstep(.3,.7,h))*(.65+.7*h2)*(1.-.45*bo);al=mix(al,vec3(.17,.16,.155),fer);al=mix(al,vec3(.42,.50,.56)*(.6+.8*h),gl);
 float nl=max(dot(N,S),0.);vec3 c=al*(uS*nl+uA*(.6+.6*dot(N,normalize(vW))));vec3 l=uL-vW;c+=al*uLc*max(dot(N,normalize(l)),0.)/(1.+dot(l,l)*.02);c+=mix(.05,.7,fer)*uS*pow(max(dot(N,normalize(S+V)),0.),mix(14.,48.,fer));
 // avant chauffé à blanc, fissures incandescentes
 float av=dot(N,vA.xyz)*.5+.5,ch=vA.w;float t=pow(av,5.5)*ch*(.12+1.5*smoothstep(.30,.72,h2)*smoothstep(.25,.6,h))*(1.-bo*.35);vec3 rg=vec3(1.,.20,.03)*smoothstep(.10,.45,t)*1.6+vec3(1.,.55,.14)*smoothstep(.40,.85,t)*3.2+vec3(1.,.9,.7)*smoothstep(.8,1.25,t)*5.;c+=rg*(1.-gl*.5)*.32;
 float cr=pow(1.-abs(vn(P*2.3+3.)*2.-1.),22.)+.6*pow(1.-abs(vn(P*5.1)*2.-1.),26.);c+=vec3(3.6,.75,.09)*cr*(.25*ch+bo*fen*.55)*(1.-gl);
 // les points faibles du tueur battent comme des braises
 if(bo>.5){vec3 d=normalize(vO);for(int i=0;i<7;i++){float a=acos(clamp(dot(d,uF[i]),-1.,1.));float b=smoothstep(.46,.08,a+(h2-.5)*.25);float v=pow(1.-abs(vn(P*3.7+float(i)*5.)*2.-1.),5.);c+=vec3(7.,1.7,.22)*b*(v*1.1+.10+b*b*.35)*(1.+.35*sin(T*3.+float(i)));}}
 c+=vB.x*vec3(3.2,2.2,1.3);float fr=pow(1.-max(dot(N,V),0.),3.);c+=vec3(1.4,.45,.10)*fr*ch*av*(.9-bo*.5);gl_FragColor=vec4(c,1.);${FIN}}` });
    this.G = [rocher(1, 11), rocher(2, 11), rocher(3, 11), rocher(5, 46, 34)]; this.I = this.G.map((g, i) => { const n = i === 3 ? 1 : 60, o = new THREE.InstancedMesh(g, this.m, n); o.frustumCulled = false; for (const k of ['iA', 'iB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } o.count = 0; o.castShadow = false; sc.add(o); return o; });
    // un rocher qui tourne au loin donne la vie du ciel : petites étoiles filantes régulières
    this.ft = 0;
  }
  // o : { id, ty, p, v, hp, se, a (âge) }
  ne(o) { const Z = AST[o.ty], b = { ...o, Z, r: Z.r, p0: o.p.clone(), p: o.p.clone(), t: o.a || 0, max: o.max || o.hp, fl: 0, alive: true, cha: 0, ax: v3(h1(o.se * 999 | 0, 1, 1) - .5, h1(o.se * 999 | 0, 2, 1) - .5, h1(o.se * 999 | 0, 3, 1) - .5).normalize(), sp: Z.boss ? .10 : (.5 + 1.6 * o.se) / Math.sqrt(Z.r), q: new THREE.Quaternion(), sh: Z.boss ? 3 : (o.se * 997 | 0) % 3 }; b.dir = b.v.clone().normalize(); b.vv = b.v.length(); this.L.set(b.id, b); this.place(b); return b; }
  // deuxième combat : la gravité lui fait faire deux passages dans le ciel avant la chute droite. o : { u, n : axe du tour, k : allure }
  tour(b) {
    const o = b.orb, S = [[14, -.80, .78, 96], [3, .78, 5.55, 90], [13, -.74, .74, 68], [3, .74, 5.48, 92], [4, -.80, -.45, 104]]; let t = b.t / o.k, i = 0; while (i < 5 && t > S[i][0]) t -= S[i++][0]; const ou = (th, h, r) => r.copy(o.u).applyAxisAngle(o.n, th).multiplyScalar(RT + h); b.pas = i;
    if (i === 5) { const a = ou(-.45, 104, v3()), z = o.u.clone().multiplyScalar(RT); b.p0.copy(a); b.v.copy(z.sub(a)).divideScalar(24 * o.k); b.dir.copy(b.v).normalize(); b.vv = b.v.length(); b.t = t * o.k; b.orb = null; return false; }
    const [d, a, z, h] = S[i], x = i === 4 ? 1 - (1 - t / d) ** 2 : t / d, h0 = i ? S[i - 1][3] : 80; ou(lerp(a, z, x), lerp(i % 2 ? h0 : h, h, x), b.p); b.dir.copy(o.n).cross(b.p).normalize(); return true;
  }
  place(b) { if (b.orb && this.tour(b)) { b.q.setFromAxisAngle(b.ax, b.se * 6 + b.t * b.sp * 4); b.h = b.p.length() - RT; return; } b.p.copy(b.p0); if (!b.tenu) b.p.addScaledVector(b.v, b.t); b.q.setFromAxisAngle(b.ax, b.se * 6 + (b.tenu ? b.tq ??= b.t : b.t) * b.sp); if (b.qr) b.q.premultiply(b.qr); b.h = b.p.length() - RT; }
  // temps avant l'impact au sol
  reste(b) { if (b.orb) return 61 * b.orb.k - b.t; const B = b.p.dot(b.dir), r = RT + b.r * .35, C = b.p.lengthSq() - r * r, q = B * B - C; if (q < 0 || B > 0) return Infinity; return Math.max((-B - Math.sqrt(q)) / b.vv, 0); }
  touche(o, d, far = 600, marge = 1) { let m = null; for (const b of this.L.values()) { if (!b.alive || b.muet) continue; D3.subVectors(b.p, o); const k = D3.dot(d); if (k < 0 && D3.length() > b.r) continue; const g = b.Z.boss ? 0 : marge * Math.min(.14 + k * .0075, .85), r = b.r * .93 + g, l2 = D3.lengthSq() - k * k; if (l2 > r * r) continue; const t = Math.max(k - Math.sqrt(Math.max((b.r * .9) ** 2 - l2, 0)), 0); if (t < (m ? m.d : far)) m = { b, d: t }; } if (m) { m.p = o.clone().addScaledVector(d, m.d); if (m.b.Z.boss) { E3.subVectors(m.p, m.b.p).normalize().applyQuaternion(Q.copy(m.b.q).invert()); m.crit = FISSURES.some(f => f.angleTo(E3) < .40); } } return m; }
  // point du monde d'une fissure du tueur
  // la pointe la plus proche d'une direction : [direction, distance au centre]
  pointe(b, d) { const a = this.G[b.sh].attributes.position, q = Q.copy(b.q).invert(), l = d.clone().applyQuaternion(q), m = v3(); let k = -1; for (let i = 0; i < a.count; i++) { D3.fromBufferAttribute(a, i); const x = D3.dot(l); if (x > k && x > D3.length() * .8) { k = x; m.copy(D3); } } return [m.clone().normalize().applyQuaternion(b.q), m.length() * b.r]; }
  fissure(b, i, o = v3()) { return o.copy(FISSURES[i]).applyQuaternion(b.q).multiplyScalar(b.r * .95).add(b.p); }
  etincelle(p, n, k = 5, s = 1) { for (let i = 0; i < k; i++) this.f.ajoute({ k: 0, p: p.clone(), v: v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(4 * s).addScaledVector(n, rnd(3, 10) * s), g: 3, fr: 1.2, s0: rnd(.03, .07) * s, s1: .01, L: rnd(.5, 1.3) * s, d: rnd(.3, .8), al: 0, i: 1.2 }); this.f.ajoute({ k: 1, p: p.clone(), s0: .5 * s, s1: 1.3 * s, d: .16, c: OR, al: .8 }); }
  // destruction en vol
  eclate(b, dt0 = 0) {
    b.alive = false; const f = this.f, r = b.r, p = b.p.clone(), g = b.Z.glace, n = Math.round(8 + r * 7), v = b.v, c = g ? [1.6, 3.4, 5.5] : OR, sm = this.fumee(p);
    f.ajoute({ k: 1, p: p.clone(), s0: r * 10, s1: r * 13, d: .5, c, al: 1.5 }); f.ajoute({ k: 4, p: p.clone(), s0: r, s1: r * (g ? 11 : 7.5), d: .75, c: g ? [.9, 1.7, 2.4] : [2.2, 1.3, .7], al: .8 }); for (let i = 0; i < 3 + (r > 1.5 ? 3 : 0); i++) f.ajoute({ k: 2, p: p.clone().add(v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(r * .8)), v: v.clone().multiplyScalar(.12), fr: 1.4, s0: r * 1.2, s1: r * rnd(2.6, 4), d: rnd(.8, 1.7), at: i * .05, c: sm, i: g ? .35 : 1 }); for (let i = 0; i < 3; i++) f.ajoute({ k: 3, p: p.clone().add(v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(r)), v: v.clone().multiplyScalar(.05), s0: r * 2, s1: r * rnd(4, 6), d: rnd(3, 5.5), at: .25, c: g ? sm.map(x => x * 2.2) : sm, al: .55, i: .7 });
    for (let i = 0; i < n; i++) { const d = v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); f.ajoute({ k: 0, p: p.clone().addScaledVector(d, r * .5), v: v.clone().multiplyScalar(rnd(.15, .55)).addScaledVector(d, rnd(5, 17) * Math.sqrt(r)), g: 3.5, fr: .35, s0: rnd(.07, .22) * Math.sqrt(r), s1: .03, L: rnd(2, 6) * Math.sqrt(r), d: rnd(1.1, 3), c: sm, al: .8, i: g ? .5 : 1.1 }); }
    // la traînée reste un moment dans le ciel
    f.ajoute({ k: 0, p: b.p0.lengthSq() ? p.clone() : p, dir: b.dir.clone().negate(), s0: r * 1.5, s1: r * 2.6, L: this.long(b), d: 3.4, c: sm, al: .9, i: .5, li: 1 }); this.lam.push({ p, r: 1.2 + r * 1.3, c: new THREE.Color(...(g ? [3, 6, 9] : [9, 4.6, 1.6])), t: 0, d: .8 }); if (!b.garde) this.L.delete(b.id);
  }
  // impact au sol : boule de feu, colonne de fumée, onde dans les nuages et cicatrice
  tombe(b) {
    b.alive = false; const f = this.f, r = b.r, n = b.p.clone().normalize(), p = n.clone().multiplyScalar(RT + .05), sm = this.fumee(p); this.L.delete(b.id); const T = this.te; T.imp.push({ p: n.clone().multiplyScalar(RT), r: clamp(.55 + r * .75, .7, 4), t: 0, v: 1.7, n: 1 }); if (T.imp.length > 16) T.imp.shift();
    f.ajoute({ k: 1, p: p.clone().addScaledVector(n, r), s0: r * 16, s1: r * 22, d: .9, c: OR, al: 2 }); f.ajoute({ k: 1, p: p.clone(), s0: r * 6, s1: r * 5, d: 6, c: [4, 1.2, .25], al: .9 }); for (let i = 0; i < 7; i++) { const a = rnd(6.28), t = v3(Math.cos(a), 0, Math.sin(a)); t.addScaledVector(n, -t.dot(n)).normalize(); f.ajoute({ k: 2, p: p.clone().addScaledVector(t, r * rnd(0, 1.1)), v: n.clone().multiplyScalar(rnd(1, 3.4) * Math.sqrt(r)).addScaledVector(t, rnd(.4, 2)), fr: .9, s0: r * .9, s1: r * rnd(1.8, 2.9), d: rnd(1.5, 3.2), at: i * .06, c: sm }); }
    for (let i = 0; i < 11; i++) { const h = i / 10, w = i > 7 ? 1.6 : 1; f.ajoute({ k: 3, p: p.clone().addScaledVector(n, r * .3), v: n.clone().multiplyScalar(Math.sqrt(r) * lerp(.5, 4.6, h)).add(v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.35 * w)), fr: .55, s0: r * .8, s1: r * lerp(1.7, 2.7, h) * w, d: rnd(9, 14), at: .2 + h * .5, c: sm, al: .85, i: .9, li: 0 }); }
    for (let i = 0; i < 16; i++) { const a = rnd(6.28), t = v3(Math.cos(a), rnd(-1, 1), Math.sin(a)); t.addScaledVector(n, -t.dot(n)).normalize(); f.ajoute({ k: 0, p: p.clone(), v: n.clone().multiplyScalar(rnd(5, 12) * Math.sqrt(r)).addScaledVector(t, rnd(2, 7) * Math.sqrt(r)), g: 7, s0: rnd(.06, .18) * Math.sqrt(r), s1: .04, L: rnd(1.5, 4), d: rnd(1.5, 3.4), c: sm, al: .9 }); } this.lam.push({ p: p.clone().addScaledVector(n, .6 + r * .5), r: 1.6 + r * 1.5, c: new THREE.Color(10, 4.4, 1.2), t: 0, d: 2.6 });
  }
  long(b) { return clamp(b.r * (b.Z.boss ? 11 : 17) * clamp((b.t - .2) * 1.2, .15, 1), 1, 95); }
  fumee(p) { const c = this.te.jour(p, this.cj ||= new THREE.Color()); return [.05 + .42 * c.r, .05 + .36 * c.g, .06 + .32 * c.b]; }
  // une étoile filante sans danger, très haut
  filante(c) { const u = UP.copy(c).normalize().clone(), a = rnd(6.28), t = v3(Math.cos(a), rnd(-1, 1), Math.sin(a)); t.addScaledVector(u, -t.dot(u)).normalize(); const w = v3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); this.f.ajoute({ k: 0, p: c.clone().addScaledVector(t, rnd(40, 110)).addScaledVector(u, rnd(16, 60)), v: w.addScaledVector(u, -w.dot(u) - .35).normalize().multiplyScalar(rnd(40, 80)), s0: rnd(.05, .13), s1: .03, L: rnd(7, 18), d: rnd(.5, 1.2), al: 0, i: .8 }); }
  tick(dt, cam) {
    this.u.T.value += dt; const f = this.f, T = this.te, c = cam.position; this.vis = 0; if ((this.ft -= dt) < 0 && dt) { this.ft = rnd(.4, 2.2) / (this.pluie || 1); this.filante(c); }
    T.jour(D3.copy(c).setLength(RT + 4), this.u.uS.value).multiplyScalar(5.2); const amb = clamp(this.u.uS.value.g / 5, 0, 1); this.u.uA.value.setRGB(.03 + .16 * amb, .04 + .22 * amb, .07 + .36 * amb); for (const o of this.I) o.count = 0;
    f.avance(dt); let forte = null; for (const b of [...this.L.values()].sort((a, z) => z.r - a.r)) {
      b.t += dt; this.place(b); b.fl = Math.max(b.fl - dt * 7, 0); const Z = b.Z, o = this.I[b.sh], i = o.count, ha = clamp(1.15 - b.h / 150, 0, 1); b.cha = Z.ch * smooth(0, .8, b.t) * lerp(.35, 1, ha) * (b.tenu ? .5 : 1); if (i >= o.instanceMatrix.count) continue; o.count++; S3.setScalar(b.r); M4.compose(b.p, b.q, S3); o.setMatrixAt(i, M4); const A = o.geometry.attributes.iA.array, B = o.geometry.attributes.iB.array; A[i * 4] = b.dir.x; A[i * 4 + 1] = b.dir.y; A[i * 4 + 2] = b.dir.z; A[i * 4 + 3] = b.cha; B[i * 4] = b.fl * (Z.boss ? .06 : .35); B[i * 4 + 1] = b.se; B[i * 4 + 2] = b.r; B[i * 4 + 3] = Z.boss ? 6.5 : Z.fer ? 2 : Z.glace ? 3 : 1;
      const d = D3.copy(b.dir).negate(), sm = this.fumee(b.p), w = b.r, L = this.long(b), gl = Z.glace; f.pose(0, b.p, w * 1.5, d, L, gl ? [sm[0] * 1.6, sm[1] * 2, sm[2] * 2.6] : sm, 1, 0, b.se, gl ? .45 : lerp(.55, 1.25, ha)); f.pose(0, b.p, w * .75, d, L * .45, sm, .2, 0, b.se + .3, gl ? .5 : 1.3); f.pose(1, E3.copy(b.p).addScaledVector(b.dir, w * .5), w * (Z.boss ? 2.3 : 3.2), null, 0, gl ? [.7, 1.8, 3] : [2.6, 1.05, .28], b.cha * (b.tenu ? .10 : Z.boss ? .35 : .6), 0, 0, 0);
      const l = b.p.distanceTo(c); if (l < 60 && (!forte || b.r / l > forte.r / forte.l)) forte = { b, r: b.r, l };
    }
    for (const o of this.I) if (o.count) { o.instanceMatrix.needsUpdate = true; o.geometry.attributes.iA.needsUpdate = o.geometry.attributes.iB.needsUpdate = true; }
    f.dessine(); this.lam = this.lam.filter(l => (l.t += dt) < l.d); for (const i of T.imp) i.t += dt; T.imp = T.imp.filter(i => i.t < 90); for (const i of T.imp) i.n = 1 - smooth(60, 90, i.t);
    T.lam = this.lam.slice(-7).map(l => { const k = (1 - l.t / l.d) ** 2; return { p: l.p, r: l.r, c: { r: l.c.r * k, g: l.c.g * k, b: l.c.b * k } }; }); for (const b of this.L.values()) if (T.lam.length < 10 && b.h < 14) T.lam.push({ p: b.p, r: .7 + b.r * .6, c: { r: 3.4 * b.cha, g: 1.4 * b.cha, b: .4 * b.cha } });
    const l0 = this.lam.at(-1); this.u.uL.value.copy(l0 ? l0.p : c); const kl = l0 ? (1 - l0.t / l0.d) ** 2 * l0.r * .6 : 0; this.u.uLc.value.setRGB(9 * kl, 4.5 * kl, 1.6 * kl); return forte;
  }
  remove() { this.f.remove(); for (const o of this.I) { o.removeFromParent(); o.dispose(); } for (const g of this.G) g.dispose(); this.m.dispose(); this.L.clear(); }
}

// Le sol qui cède sous le géant : dalles soulevées en couronne, fissures brûlantes, pierres qui flottent. Tout est placé en coordonnées du monde, autour de la verticale u.
import * as THREE from 'three';
import { v3, clamp, lerp, smooth, damp, rnd } from './core.js'; import { RT } from './terre.js';
const M4 = new THREE.Matrix4(), P = v3(), S = v3(), Q = new THREE.Quaternion(), QT = new THREE.Quaternion(), QY = new THREE.Quaternion(), E = new THREE.Euler(), Y = v3(0, 1, 0), AX = v3();
// une dalle : prisme irrégulier à arêtes vives, dessus bosselé
function dalle(g0) { const g = g0.toNonIndexed(), a = g.attributes.position, h = (x, y, z, k) => { const s = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719 + k * 11.1) * 43758.5453; return s - Math.floor(s) - .5; }; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, x * (1 + .5 * h(x, 0, z, 1)) + .1 * h(x, y, z, 2), y + .16 * h(x, y, z, 3), z * (1 + .5 * h(x, 0, z, 4)) + .1 * h(x, y, z, 5)); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g; }
export class Cratere {
  // r0 : place libre au milieu, pour les pieds
  constructor(co, u, r0) {
    this.co = co; this.u = u.clone(); this.r0 = r0; this.k = 0; this.kv = 0; this.F = 0; this.bat = 0; this.t = 0; this.vole = -1; this.ch = 1; this.q = new THREE.Quaternion().setFromUnitVectors(Y, u); this.uL = { value: v3() }; this.uLc = { value: new THREE.Color() };
    this.m = new THREE.ShaderMaterial({ uniforms: { ...co.ci.u, uL: this.uL, uLc: this.uLc, fen: { value: 0 } }, vertexShader: co.ci.m.vertexShader, fragmentShader: co.ci.m.fragmentShader });
    this.D = []; for (let j = 0, r = -.08; r < 6.6; j++) { const s = lerp(.21, .62, clamp((r - r0) / 4, 0, 1)), n = j < 1 ? 1 : Math.ceil(6.283 * (r + s) / (s * 1.62)), a0 = rnd(6.28); for (let i = 0; i < n; i++) this.D.push({ r: j < 1 ? 0 : r + s * rnd(.7, 1.3), a: a0 + (i + rnd(-.2, .2)) / n * 6.283, s: s * rnd(.8, 1.25), y: rnd(6.28), ti: rnd(.16, .62) * smooth(7.2, 1.5, r) * smooth(r0 - .8, r0 + .8, r), h: rnd(.1, .62) * smooth(6.8, 2, r) * smooth(r0 - .4, r0 + 1.6, r), ro: rnd(-.3, .3), se: rnd(), ph: rnd() }); r += s * 1.55; }
    // petites dalles serrées autour de chaque jambe
    this.J = Array.from({ length: 88 }, (_, i) => ({ a: (i % 11 + rnd(-.25, .25)) / 11 * 6.283, r: rnd(.155, .20), s: rnd(.075, .13), ti: rnd(.5, 1.05), h: rnd(.0, .07), y: rnd(6.28), se: rnd() })); this.jambes = [];
    this.C = Array.from({ length: 90 }, () => ({ r: r0 + .75 + 5.2 * Math.random() ** 1.3, a: rnd(6.28), s: rnd(.035, .15) * (Math.random() < .15 ? 1.7 : 1), h: rnd(.4, 3.4), se: rnd(), w: rnd(-1.6, 1.6), ph: rnd(6.28), sp: rnd(-.10, .22), y: 0 }));
    const mk = (g, n) => { for (const k of ['iA', 'iB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } const o = new THREE.InstancedMesh(g, this.m, n); o.frustumCulled = false; o.count = 0; co.sc.add(o); return o; };
    this.o = mk(dalle(new THREE.CylinderGeometry(1, .74, .62, 7, 1)), this.D.length + 88); this.p = mk(dalle(new THREE.IcosahedronGeometry(1, 1)), this.C.length);
    // fissures : un disque posé sur la courbure de la Terre
    const g = new THREE.RingGeometry(.01, 12, 72, 30), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getY(i), l = RT + .02; P.set(x, Math.sqrt(l * l - x * x - z * z), z); a.setXYZ(i, P.x, P.y, P.z); } this.f = { fr: { value: 0 }, ch: { value: 1 }, ba: { value: 0 }, T: co.ci.u.T, se: { value: rnd(50) } };
    this.d = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.f, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;uniform float fr,ch,ba,T,se;vec2 h2(vec2 q){q=vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3)));return fract(sin(q)*43758.5453);}
float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+1.).x,f.x),f.y);}
float bord(vec2 x){vec2 n=floor(x),f=fract(x),mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h2(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=vec2(i,j),r=g+h2(n+g)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}
void main(){float r=length(p);vec2 q=p+(vec2(n2(p*2.3+se),n2(p*2.3+se+7.))-.5)*.5;float R=r+(n2(p*1.1+se)-.5)*2.4;float m=smoothstep(fr,fr*.55,R);if(m<.002)discard;
 float l=.10*m*(.4+.6*smoothstep(fr,0.,R)),a=bord(q*.75+se),b=bord(q*2.1+se*2.),e=max(smoothstep(l,l*.25,a),.75*smoothstep(l*1.5,l*.3,b)*smoothstep(.35,.9,m));float c=max(smoothstep(l*.55,0.,a),.6*smoothstep(l*.7,0.,b)*smoothstep(.5,1.,m));
 float pu=.65+.35*sin(T*5.-r*2.2)+ba*1.6;vec3 f=(vec3(1.,.20,.03)*1.1*c+vec3(1.,.55,.15)*2.0*c*c*c)*ch*pu*(.45+.55*smoothstep(.2,1.8,r))*smoothstep(fr,fr*.3,R);float al=clamp(e*m*.92+.85*smoothstep(fr*.8,fr*.15,R),0.,.96);gl_FragColor=vec4(vec3(.030,.022,.017)*(.4+1.2*n2(p*9.+se)*n2(p*3.7+se))*al+f*m,al);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); this.d.quaternion.copy(this.q); this.d.renderOrder = 1; this.d.frustumCulled = false; co.sc.add(this.d);
  }
  // un coup dans le sol ; f : force
  coup(f = 1) { this.bat = Math.min(this.bat + f, 1.6); }
  // tout part vers l'extérieur
  souffle() { if (this.vole >= 0) return; this.vole = 0; this.bat = 1.6; for (const c of this.C) { c.y0 = c.y; c.vr = rnd(5, 17); c.vy = rnd(3, 13); } }
  un(o, i, r, a, y, s, sy, ti, ro, ya, ch, se, ai = a) {
    const l = RT + y, th = r / RT; P.set(Math.sin(a) * Math.sin(th) * l, Math.cos(th) * l, Math.cos(a) * Math.sin(th) * l).applyQuaternion(this.q); QT.setFromAxisAngle(AX.set(Math.cos(ai), 0, -Math.sin(ai)), -ti); Q.copy(this.q).multiply(QT).multiply(QY.setFromEuler(E.set(ro, ya, 0))); S.set(s, sy, s); o.setMatrixAt(i, M4.compose(P, Q, S)); const A = o.geometry.attributes.iA.array, B = o.geometry.attributes.iB.array; A[i * 4] = -this.u.x; A[i * 4 + 1] = -this.u.y; A[i * 4 + 2] = -this.u.z; A[i * 4 + 3] = ch; B[i * 4] = 0; B[i * 4 + 1] = se; B[i * 4 + 2] = .22; B[i * 4 + 3] = 1;
  }
  tick(dt) {
    this.t += dt; this.kv = lerp(this.kv, this.k, damp(7, dt)); this.bat *= Math.exp(-6.5 * dt); if (this.vole >= 0) { this.vole += dt; this.ch = Math.exp(-this.vole * .16); this.F = Math.max(this.F - dt * 2, 0); } const fr = this.r0 + 6.2 * this.kv, ch = this.ch;
    this.f.fr.value = fr * 1.55 * smooth(0, .1, this.kv); this.f.ch.value = ch; this.f.ba.value = this.bat * ch; this.uL.value.copy(this.u).multiplyScalar(RT + 2.6); this.uLc.value.setRGB(1.25, .55, .19).multiplyScalar(this.vole < 0 ? .7 + this.F * .9 + this.bat * .7 : Math.exp(-this.vole * 2.2));
    this.D.forEach((d, i) => { const w = smooth(d.r - .4, d.r + 2.4, fr), b = this.bat * Math.abs(Math.sin(this.t * 21 + d.ph * 6)) * .10 * w; this.un(this.o, i, d.r + .16 * w, d.a, lerp(-.75, -.17, smooth(0, .3, w)) * d.s + d.h * d.s * .62 * w + b, w < .01 ? 0 : d.s, d.s, d.ti * w, d.ro * w, d.y, (.10 + .28 * this.F + .45 * this.bat) * ch, d.se); });
    let nd = this.D.length; this.jambes.forEach(([x, z], k) => { for (let i = k * 11; i < k * 11 + 11 && i < 88; i++) { const j = this.J[i], X = x + Math.sin(j.a) * j.r, Z = z + Math.cos(j.a) * j.r, w = smooth(0, .25, this.kv); this.un(this.o, nd++, Math.hypot(X, Z), Math.atan2(X, Z), lerp(-.3, j.h, w) + this.bat * .05, j.s, j.s * 1.1, j.ti * w, 0, j.y, (.15 + .3 * this.F + .5 * this.bat) * ch, j.se, j.a); } });
    let n = 0; for (const c of this.C) { const w = smooth(c.r - .2, c.r + 1, fr); if (w < .02) continue; let r = c.r, y; if (this.vole >= 0) { const t = this.vole; r += c.vr * t; y = c.y0 + c.vy * t - 7 * t * t; if (y < -.2) continue; } else { const h = c.h * (.12 + .88 * this.F) * w + this.bat * .22; c.y = lerp(c.y, h + .10 * Math.sin(this.t * 1.7 + c.ph), damp(3.2, dt)); c.a += c.sp * dt * (.4 + this.F * 1.6); y = c.y; } const l = RT + y, th = r / RT, sz = Math.min(c.s, P.set(Math.sin(c.a) * Math.sin(th) * l, Math.cos(th) * l, Math.cos(c.a) * Math.sin(th) * l).applyQuaternion(this.q).distanceTo(this.co.G.cam.position) * .032); this.un(this.p, n++, r, c.a, y, sz, sz * .75, this.t * c.w, this.t * c.w * .7, c.ph, .5 * ch, c.se); }
    this.o.count = nd; this.p.count = n; for (const o of [this.o, this.p]) { o.instanceMatrix.needsUpdate = true; o.geometry.attributes.iA.needsUpdate = o.geometry.attributes.iB.needsUpdate = true; }
  }
  remove() { for (const o of [this.o, this.p, this.d]) { o.removeFromParent(); o.geometry.dispose(); } this.o.dispose(); this.p.dispose(); this.m.dispose(); this.d.material.dispose(); }
}

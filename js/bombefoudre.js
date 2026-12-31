// Électricité de la bombe : arcs qui claquent, gerbes d'étincelles qui rebondissent, halos. Tout est réutilisé d'une image à l'autre.
import * as THREE from 'three';
import { v3, rnd } from './core.js'; import { tex } from './world.js';
const D = v3(), E = v3(), S = v3(), A = v3(), B = v3(), C = v3();
// ---------- arcs ----------
const GE = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
// chaque segment est un ruban tourné vers l'oeil : un filet blanc et sa lueur, calculés à la bonne distance du trait ; aucun joint visible (on garde la plus vive des deux lumières)
export class Foudre {
  constructor(sc, n = 1500) {
    this.n = n; const g = this.g = GE(), at = k => { const a = new Float32Array(n * 4); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); return a; }; this.pa = at('pa'); this.pb = at('pb'); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fog: false, toneMapped: false, vertexShader: `attribute vec4 pa,pb;varying vec2 q;varying float L,w,e,k;void main(){vec3 a=(viewMatrix*vec4(pa.xyz,1.)).xyz,b=(viewMatrix*vec4(pb.xyz,1.)).xyz;k=pb.w;float z=max(-.5*(a.z+b.z),.1);e=max(pa.w*.42,z*.00075);w=pa.w*8.+z*.004;L=distance(a,b);vec3 d=(b-a)/max(L,1e-4),n=normalize(cross(d,-(a+b)*.5)+vec3(0.,1e-5,0.));q=vec2(position.x>0.?L+w:-w,position.y*w);gl_Position=projectionMatrix*vec4(a+d*q.x+n*q.y,1.);}`, fragmentShader: 'varying vec2 q;varying float L,w,e,k;void main(){float d=length(vec2(q.x-clamp(q.x,0.,L),q.y)),h=max(1.-d/w,0.);vec3 c=vec3(9.,13.,18.)*smoothstep(e*1.5,e*.4,d)+vec3(.30,.62,1.7)*h*h*h*h*2.2+vec3(1.2,2.2,5.)*exp(-d*d/(e*e*7.));gl_FragColor=vec4(c*k,1.);}' });
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.renderOrder = 4; sc.add(this.o); this.i = 0; this.gr = 1; this.t = 0;
  }
  debut(dt) { this.i = 0; this.t += dt; this.gr = Math.floor(this.t * 26); }
  // un arc de p à q ; amp : écart, e : épaisseur, br : ramifications. L'allure générale ondule lentement, le détail change vingt-six fois par seconde
  trait(p, q, o = {}) {
    let s = (this.gr * 7919 + (o.id || 0) * 104729 + 1) % 2147483647 || 1; const h = () => (s = (s * 16807) % 2147483647) / 2147483647 * 2 - 1; h(); h(); const l = p.distanceTo(q), n = Math.min(Math.max((o.n || 4) * 2, Math.round(l / .34)), 34), am = (o.amp ?? .055) * l, e = o.e || .035, id = (o.id || 0) * 1.7, t = this.t, vif = .72 + .28 * h(); let sx = 0, sy = 0, sz = 0, bx = 0, by = 0, bz = 0; A.copy(p);
    for (let j = 1; j <= n; j++) {
      B.lerpVectors(p, q, j / n); if (j < n) { if (j % 4 === 1) { bx = h() * am * .75; by = h() * am * .75; bz = h() * am * .75; } sx = sx * .62 + bx * .38 + h() * am * .28; sy = sy * .62 + by * .38 + h() * am * .28; sz = sz * .62 + bz * .38 + h() * am * .28; const u = j / n, k = Math.min(j, n - j, 5) / 5, f = am * .8 * Math.sin(u * 3.1416); B.x += (sx + Math.sin(u * 7 + t * 5 + id) * f * .5) * k; B.y += (sy + Math.sin(u * 5 - t * 6.3 + id * 2) * f) * k; B.z += (sz + Math.cos(u * 6 + t * 4.4 + id) * f * .5) * k; }
      this.seg(A, B, e, vif);
      if (o.br && j < n - 2 && h() > .62) { C.copy(B); let r = e * .55; D.subVectors(B, A).normalize(); const L2 = 2 + (h() + 1) * 2.4 | 0; for (let m = 0; m < L2; m++) { E.copy(C).addScaledVector(D, l * .022).add(S.set(h(), h(), h()).multiplyScalar(l * .030)); this.seg(C, E, r, vif * (.55 - m * .10)); C.copy(E); r *= .75; } }
      A.copy(B);
    }
  }
  seg(a, b, e, k = 1) { if (this.i >= this.n) return; const o = this.i++ * 4, P = this.pa, Q = this.pb; P[o] = a.x; P[o + 1] = a.y; P[o + 2] = a.z; P[o + 3] = e; Q[o] = b.x; Q[o + 1] = b.y; Q[o + 2] = b.z; Q[o + 3] = k; }
  fin() { this.g.instanceCount = this.i; this.o.visible = this.i > 0; for (const k of ['pa', 'pb']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.i * 4); a.needsUpdate = true; } }
}
// ---------- étincelles : le processeur donne le départ, la carte graphique calcule le vol, les rebonds et le refroidissement ----------
export class Etincelles {
  constructor(sc, n = 3600) {
    this.n = n; this.i = 0; this.T = 0; this.N = []; this.dern = 0; const g = this.g = GE(), at = k => { const a = new Float32Array(n * 4).fill(-9); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); return a; }; this.p = at('ip'); this.v = at('iv'); this.s = at('is'); g.instanceCount = n;
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { T: { value: 0 } }, vertexShader: `attribute vec4 ip,iv,is;uniform float T;varying vec2 q;varying float c;
void main(){float t=T-ip.w,dur=iv.w;if(t<0.||t>dur){gl_Position=vec4(2.,2.,2.,1.);return;}c=1.-t/dur;vec3 p=ip.xyz,v=iv.xyz;
 for(int i=0;i<3;i++){float h=max(p.y-is.x,0.),b=(v.y+sqrt(v.y*v.y+42.*h))/21.;if(t<b||b<.002){if(b<.002){v.y=0.;p.y=is.x+.02;float k=(1.-exp(-3.*t))/3.;p.xz+=v.xz*k;v.xz*=exp(-3.*t);t=-1.;}break;}float k=(1.-exp(-.7*b))/.7;p.xz+=v.xz*k;v.xz*=exp(-.7*b)*.62;p.y=is.x+.004;v.y=-(v.y-21.*b)*(.30+.22*is.z);t-=b;}
 if(t>0.){float k=(1.-exp(-.7*t))/.7;p.xz+=v.xz*k;v.xz*=exp(-.7*t);p.y+=v.y*t-10.5*t*t;v.y-=21.*t;}
 q=position.xy;vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(p-v*(.020+.022*is.z),1.);vec2 d=a.xy/-a.z-b.xy/-b.z;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);float w=clamp(is.y*(.55+.45*c),.0008*-a.z,.0030*-a.z);vec4 m=q.x>0.?a:b;m.xy+=n*q.y*w+d*q.x*w;gl_Position=projectionMatrix*m;}`, fragmentShader: 'varying vec2 q;varying float c;void main(){float e=(1.-q.y*q.y)*(.08+.92*pow(smoothstep(-1.,1.,q.x),1.6));vec3 k=mix(vec3(2.6,.22,.02),mix(vec3(9.,2.6,.35),vec3(17.,12.,6.5),smoothstep(.55,1.,c)),smoothstep(0.,.55,c));gl_FragColor=vec4(k*e*smoothstep(0.,.18,c),1.);}' })); this.o.frustumCulled = false; this.o.renderOrder = 4; sc.add(this.o);
  }
  // n étincelles depuis p, poussées vers d ; v : vitesse, e : éparpillement
  jet(n, p, d, v = 7, e = 1, dur = .8, r = .022) { n = Math.max(n, Math.round(n * 1.8)); for (let i = 0; i < n; i++) { S.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(e).add(d).normalize().multiplyScalar(v * rnd(.25, 1.2)); this.N.push([p.x, p.y, p.z, S.x, S.y, S.z, dur * rnd(.4, 1.5), r * rnd(.35, 1)]); } }
  // sol(x, z, y) : hauteur du sol sous un point
  tick(dt, sol) {
    this.T += dt; const L = this.N; if (L.length > this.n) L.length = this.n; const A2 = ['ip', 'iv', 'is'].map(k => this.g.attributes[k]); if (L.length) { const a0 = this.i; for (const q of L) { const o = this.i * 4; this.i = (this.i + 1) % this.n; this.p.set([q[0], q[1], q[2], this.T - Math.random() * dt], o); this.v.set([q[3], q[4], q[5], q[6]], o); this.s.set([Math.min(sol(q[0] + q[3] * .3, q[2] + q[5] * .3, q[1]), q[1]), q[7], Math.random(), 0], o); this.dern = Math.max(this.dern, this.T + q[6]); } for (const a of A2) { a.clearUpdateRanges(); if (a0 + L.length <= this.n) a.addUpdateRange(a0 * 4, L.length * 4); else { a.addUpdateRange(a0 * 4, (this.n - a0) * 4); a.addUpdateRange(0, this.i * 4); } a.needsUpdate = true; } L.length = 0; }
    this.o.material.uniforms.T.value = this.T; this.o.visible = this.T < this.dern;
  }
}
// ---------- halos : boules d'énergie et lueurs, toujours face à l'œil ----------
export class Halos {
  constructor(sc, n = 160) {
    this.n = n; this.i = 0; const g = GE(); this.p = new Float32Array(n * 4); this.c = new Float32Array(n * 4); g.setAttribute('ip', new THREE.InstancedBufferAttribute(this.p, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; this.g = g;
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, vertexShader: 'attribute vec4 ip,ic;varying vec2 q;varying vec4 c;void main(){q=position.xy;c=ic;vec4 m=viewMatrix*vec4(ip.xyz,1.);m.xy+=q*ip.w;m.z+=min(ip.w*.35,-m.z*.3);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 q;varying vec4 c;void main(){float d=length(q);if(d>1.)discard;float a=pow(1.-d,2.4)*.5+exp(-d*d*90.)*3.*c.a;gl_FragColor=vec4(c.rgb*a,1.);}' })); this.o.frustumCulled = false; this.o.renderOrder = 5; sc.add(this.o);
  }
  debut() { this.i = 0; }
  // k : force du point brûlant au centre
  met(p, r, c, k = 1, f = 1) { if (this.i >= this.n) return; this.p.set([p.x, p.y, p.z, r], this.i * 4); this.c.set([c[0] * f, c[1] * f, c[2] * f, k], this.i * 4); this.i++; }
  fin() { this.g.instanceCount = this.i; this.o.visible = this.i > 0; this.g.attributes.ip.needsUpdate = this.g.attributes.ic.needsUpdate = true; }
}
// ---------- poussière en suspension autour de l'œil ----------
export class Poussiere {
  constructor(sc, n = 420, B = 26) {
    const p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([rnd(B), rnd(B), rnd(B)], i * 3); a[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { o: { value: v3() }, t: { value: 0 }, h: { value: 900 }, c: { value: new THREE.Color(1, .8, .6) } }, vertexShader: `attribute float a;uniform vec3 o;uniform float t,h;varying float k;void main(){vec3 p=position+vec3(sin(t*.2+a*40.)*.8,t*(.10+a*.18),cos(t*.17+a*70.)*.8);p=mod(p-o,${B.toFixed(1)})-${(B / 2).toFixed(1)}+o;vec4 m=viewMatrix*vec4(p,1.);k=(.3+.7*a)*smoothstep(${(B / 2).toFixed(1)},4.,-m.z)*smoothstep(.4,1.6,-m.z)*(.55+.45*sin(t*1.3+a*60.));gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*.022*(.4+a)/-m.z,1.,7.);}`, fragmentShader: 'uniform vec3 c;varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*k*.30*smoothstep(.5,.05,d),1.);}' })); this.o.frustumCulled = false; sc.add(this.o);
  }
  tick(t, cam, h, c) { const u = this.o.material.uniforms; u.t.value = t; u.o.value.copy(cam.position); u.h.value = h; if (c) u.c.value.lerp(c, .05); }
}

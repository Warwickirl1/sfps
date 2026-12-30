// Poussière en suspension : des grains calculés par la carte graphique, qui n'apparaissent que là où passe le soleil (la carte d'ombre est lue pour chaque grain).
// La boîte de grains suit la caméra sans que rien ne saute : chaque grain reste à sa place dans le monde et ne change de côté qu'une fois éteint.
import * as THREE from 'three';
const N = 1500, B = 8;
export class Air {
  constructor(scene) {
    const p = new Float32Array(N * 3), a = new Float32Array(N); for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) p[i * 3 + j] = Math.random() * B * 2; a[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, uniforms: { t: { value: 0 }, h: { value: 1080 }, c: { value: new THREE.Vector3() }, so: { value: null }, mso: { value: new THREE.Matrix4() }, ds: { value: new THREE.Vector3() }, co: { value: new THREE.Color() } },
      vertexShader: `attribute float a;uniform float t,h;uniform vec3 c,ds,co;uniform mat4 mso;varying vec3 k,s;
void main(){float b=${B.toFixed(1)},e=a*61.;vec3 p=position+vec3(.10*t*(.4+a)+.30*sin(t*.23+e),-.035*t*(.3+a)+.16*sin(t*.31+e*1.7),.07*t*(1.2-a)+.30*cos(t*.19+e*2.3)),q=mod(p-c,2.*b)-b;
 vec3 w=c+q;vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;float z=-m.z,l=length(q);k=vec3(0.);s=k;gl_PointSize=1.;if(z<.3||l>b){gl_Position=vec4(2.,2.,2.,1.);return;}
 s=(mso*vec4(w,1.)).xyz;
 float d=h*mix(.010,.030,fract(a*17.))/z,f=max(dot(q/l,ds),0.),ph=.22+1.5*f*f*f*f;gl_PointSize=clamp(d,1.5,7.);d=min(d/1.5,1.);
 k=co*ph*d*d*smoothstep(b,b*.55,l)*smoothstep(.3,1.1,z)*(.55+.45*sin(t*(.6+a)+e*3.));}`,
      fragmentShader: '// l’ombre se lit ici et non pour chaque sommet : sinon la carte graphique attend la fin des ombres avant de commencer l’image (1 ms perdue)\nuniform highp sampler2DShadow so;varying vec3 k,s;void main(){float d=length(gl_PointCoord-.5);float lu=s.x<0.||s.y<0.||s.x>1.||s.y>1.?1.:textureLod(so,vec3(s.xy,s.z-.0004),0.);gl_FragColor=vec4(k*lu*smoothstep(.5,.08,d),1.);}' });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 4; this.o.visible = false; scene.add(this.o);
  }
  // k : force (0 = éteint, la nuit ou dans les films)
  suis(cam, sun, h, k) {
    const s = sun.shadow.map?.depthTexture; if (!(this.o.visible = !!s && k > .01)) return; const u = this.m.uniforms;
    u.t.value = performance.now() / 1000 % 36000; u.h.value = h / Math.tan(cam.fov * Math.PI / 360) / 2; cam.getWorldPosition(u.c.value); u.so.value = s; u.mso.value.copy(sun.shadow.matrix); u.ds.value.subVectors(sun.position, sun.target.position).normalize(); u.co.value.copy(sun.color).multiplyScalar(sun.intensity * k);
  }
}

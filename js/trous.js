// Trous de la fourmilière : un bourrelet de terre et un puits dont la profondeur est calculée dans le shader (aucun polygone en plus au fond).
import * as THREE from 'three';
// position, sens du sol, taille (relevés une fois sur la carte)
const OU = [[137, 4.59, 0, -.534, .845, .023, 1.1], [139, 4.19, -9, -.514, .835, -.198, .7], [140, 4.05, 10, -.572, .801, .179, .8], [148.4, 11.98, 0, -.05, .998, 0, .68, -2.3], [149, 1.26, -22, .11, .964, -.241, .6], [116, 2.18, 28, .225, .935, .274, .6], [108, 4.01, -24, -.147, .973, -.178, .6]];
const PROFIL = [[4.9, -.5], [4.3, .06], [3.7, .40], [3.15, .50], [2.75, .40], [2.45, .16], [2.3, -.1]], N = 72;
const bruit = (a, k) => Math.sin(a * 3 + k) * .5 + Math.sin(a * 7 + k * 2.3) * .3 + Math.sin(a * 13 + k * 4.1) * .2 + Math.sin(a * 23 + k * 1.7) * .14;
export function trous(x0, x1, terre) {
  const G = [], Z = new THREE.Vector3(0, 0, 1);
  for (const [x, h, y, nx, ny, nz, s, jupe] of OU) {
    if (x < x0 || x >= x1) continue;
    const g = new THREE.Group(); g.position.set(x, h, y); g.quaternion.setFromUnitVectors(Z, new THREE.Vector3(nx, ny, nz).normalize()); g.scale.setScalar(s); g.updateMatrixWorld(true);
    const P = [], U = [], I = []; PROFIL.forEach(([r, z], j) => { if (!j && jupe) z = jupe; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, b = bruit(a % (Math.PI * 2 - 1e-6), x), m = j > 4 ? .35 : 1, rr = r * (1 + b * .055 * m), zz = z + (j && j < 6 ? bruit(a % (Math.PI * 2 - 1e-6) + j, y + j * 1.9) * .11 : 0); P.push(Math.cos(a) * rr, Math.sin(a) * rr, zz); const d = (rr - zz) * s / 9; U.push(Math.cos(a) * d + x, Math.sin(a) * d + y); if (j && i) { const k = j * (N + 1) + i, l = k - N - 1; I.push(l - 1, l, k, l - 1, k, k - 1); } } });
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); b.computeVertexNormals();
    const bord = new THREE.Mesh(b, terre.bord); bord.castShadow = bord.receiveShadow = true;
    const fond = new THREE.Mesh(new THREE.CircleGeometry(2.62, 40), terre.fond); fond.position.z = .2; g.add(bord, fond); G.push(g);
  }
  return G;
}
export function terres(m, noir) {
  const bord = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, color: m.color.clone().multiplyScalar(.82), roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const fond = new THREE.ShaderMaterial({ uniforms: { t: { value: m.map }, uNoir: noir }, vertexShader: 'varying vec3 p, d; void main() { p = position; vec3 c = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; d = position - c; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D t; uniform float uNoir; varying vec3 p, d;
void main() { vec3 v = normalize(d); v.z = min(v.z, -.02); vec2 k = vec2(.35, .22), q = p.xy, u = v.xy - k * v.z; float R = 2.7, a = dot(u, u), b = dot(q, u), c = dot(q, q) - R * R, l = (-b + sqrt(max(b * b - a * c, 0.))) / max(a, 1e-4), z = -l * v.z;
 vec2 m = q + u * l; float an = atan(m.y, m.x), f = exp(-z * .62) * (.55 + .45 * smoothstep(-1., 1., dot(normalize(m), vec2(.6, .8)))); vec2 g = vec2(an * R / 6.5, z / 6.5);
 vec3 o = textureGrad(t, g, dFdx(q) / 6., dFdy(q) / 6.).rgb; gl_FragColor = vec4(o * vec3(.95, .82, .68) * f * .62 * uNoir, 1.); }` });
  return { bord, fond };
}
// L'ancien disque du sommet flottait au-dessus de la crête : ses sommets sont repliés sous la terre.
export function sommet(o) {
  const P = o.geometry.attributes.position, c = new THREE.Vector3(150, 11.8, 0), n = new THREE.Vector3(.423, .906, -.009), v = new THREE.Vector3(); let k = 0;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c); if (Math.abs(v.x) > 4 || v.lengthSq() > 11 || Math.abs(v.dot(n)) > .5) continue; P.setXYZ(i, 150, 5, 0); k++; }
  return k;
}

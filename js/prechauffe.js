// Dernière étape du chargement : tout ce qui apparaîtra en jeu (insectes, traces, éclairs, autres armes) est dessiné une fois, dans un seul point.
// Les images et les formes sont alors déjà dans la carte graphique : aucun accroc au premier tir ni à la première apparition.
import { tlog } from './core.js';
export function prechauffe(g) {
  const r = g.r, t0 = performance.now(), R = [], rendu = (sc, cam) => {
    const lum = new Set(); sc.traverse(o => { if (o.isLight) for (let p = o; p; p = p.parent) lum.add(p); }); const loin = new Set((g.world.sect || []).flatMap(s => s.far));
    sc.traverse(o => { if (lum.has(o) || loin.has(o) || o.isLight) return; const n = o.isInstancedMesh && !o.count ? 1 : 0; if (o.visible && !o.frustumCulled && !n) return; R.push([o, o.visible, o.frustumCulled, n]); o.visible = true; o.frustumCulled = false; if (n) { o.count = 1; o.setMatrixAt(0, VIDE); } });
    r.render(sc, cam);
  };
  const cible = g.im ? g.im.m : null; g.im?.size(); r.setRenderTarget(cible);
  const taille = cible || r.domElement, sc = cible ? cible.scissor : null; if (sc) { sc.set(0, 0, 1, 1); cible.scissorTest = true; } r.setRenderTarget(cible);
  try { rendu(g.scene, g.cam); if (g.view && cible) { g.view.soleil(true); rendu(g.view.scene, g.vcam); } else if (g.view) { r.setRenderTarget(null); r.setScissor(0, 0, 1, 1); r.setScissorTest(true); rendu(g.view.scene, g.vcam); r.setScissorTest(false); } } catch (e) { tlog('PRECHAUFFE', e.message); }
  finally { for (const [o, v, f, n] of R.reverse()) { o.visible = v; o.frustumCulled = f; if (n) o.count = 0; } if (sc) { sc.set(0, 0, taille.width, taille.height); cible.scissorTest = false; } r.setScissorTest(false); r.setRenderTarget(null); }
  g.tpre = Math.round(performance.now() - t0); tlog('PRECHAUFFE', Math.round(performance.now() - t0), 'ms', R.length);
}
import * as THREE from 'three'; const VIDE = new THREE.Matrix4().makeScale(0, 0, 0);

// Sons spatialisés (Web Audio). Les tests restent muets.
import { Q, TEST, rnd, store } from './core.js';
const N = 'plouf_0 plouf_1 clapot_0 clapot_1 clapot_2 goutte_0 goutte_1 caisse scan smg_0 smg_1 pump_0 pump_1 snipe_0 snipe_1 rack swap slide jump2 combo ads ambience body bolt casing_0 casing_1 dry flesh_0 flesh_1 flesh_2 go headshot hit_concrete_0 hit_concrete_1 hit_concrete_2 hit_metal_0 hit_metal_1 hit_metal_2 hit_wood_0 hit_wood_1 hit_wood_2 hitmarker kill land lose mag_in mag_out shot_0 shot_1 shot_2 shot_far_0 shot_far_1 step_concrete_0 step_concrete_1 step_concrete_2 step_concrete_3 step_metal_0 step_metal_1 step_metal_2 step_metal_3 tick whiz_0 whiz_1 whiz_2 win b_step_0 b_step_1 b_step_2 b_chit_0 b_chit_1 b_chit_2 b_bite_0 b_bite_1 b_hurt_0 b_hurt_1 b_die_0 b_die_1 b_die_2 b_spit b_splat b_web b_dart b_leap b_hiss b_roar b_slam b_buzz b_dive b_heal b_wave b_boss levier_0 levier_1 mouli_0 mouli_1 corde bouchon boum_0 boum_1 tourne porte machine helico h_nappe h_cordes h_boite h_traque h_choc_0 h_choc_1 h_choc_2 h_murmure_0 h_murmure_1 h_murmure_2 h_coeur h_souffle h_grince h_gratte h_cri h_tonnerre h_clic h_panne'.split(' ');
let cx, out, sourd, taux = 1; const lib = {}, films = {}, vus = new Set();
export const sfx = {
  start() {
    if (TEST || Q.has('muet') || cx) { cx?.resume(); return; }
    cx = new AudioContext(); const c = cx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; out = cx.createGain(); this.volume(store.get('vol', .6)); sourd = cx.createBiquadFilter(); sourd.type = 'lowpass'; sourd.frequency.value = 20000; sourd.Q.value = .4; out.connect(sourd).connect(c).connect(cx.destination);
    this.charge(N);
  },
  // sons propres à une mission : chargés avec elle, une seule fois
  charge(L) { if (cx) for (const n of L) { if (vus.has(n)) continue; vus.add(n); fetch(`assets/audio/${n}.m4a`).then(r => r.arrayBuffer()).then(b => cx.decodeAudioData(b)).then(b => { const k = n.replace(/_\d$/, ''); (lib[k] ||= []).push(b); }).catch(() => vus.delete(n)); } },
  // ralenti : les sons deviennent graves et étouffés
  lent(k) { taux = k ? .62 : 1; if (cx) sourd.frequency.setTargetAtTime(k ? 1500 : 20000, cx.currentTime, k ? .10 : .16); },
  volume(v) { store.set('vol', v); if (out) out.gain.value = v * v * 1.4; },
  ear(p, f) { if (!cx) return; const l = cx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } },
  play(n, db = 0, vr = 0, node) { const a = lib[n]; if (!cx || !a) return; const s = cx.createBufferSource(), g = cx.createGain(); s.buffer = a[Math.floor(Math.random() * a.length)]; s.playbackRate.value = rnd(1 - vr, 1 + vr) * taux; g.gain.value = 10 ** (db / 20); s.connect(g); if (node) g.connect(node).connect(out); else g.connect(out); s.start(); },
  // musique et ambiances : fondus d'entrée et de sortie ; en boucle, chaque passage recouvre la fin du précédent
  nappe(n, db = -10, fondu = 2, boucle) {
    const b = lib[n]?.[0]; if (!cx || !b) return null; const m = cx.createGain(), h = { mort: false }; m.gain.value = 1; m.connect(out); let id = 0, L = [];
    const un = () => { const s = cx.createBufferSource(), g = cx.createGain(), t = cx.currentTime, v = 10 ** (db / 20), D = b.duration; s.buffer = b; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + fondu); g.gain.setValueAtTime(v, t + D - fondu); g.gain.linearRampToValueAtTime(0, t + D); s.connect(g).connect(m); s.start(); L.push(s); if (L.length > 3) L.shift(); if (boucle) id = setTimeout(un, (D - fondu) * 1000); else s.onended = () => { h.mort = true; }; };
    h.fin = (d = 1) => { if (h.stop) return; h.stop = h.mort = true; clearTimeout(id); const t = cx.currentTime; m.gain.setValueAtTime(1, t); m.gain.linearRampToValueAtTime(0, t + d); setTimeout(() => { for (const s of L) try { s.stop(); } catch {} m.disconnect(); }, d * 1000 + 100); }; un(); return h;
  },
  // souffle continu qui monte avec la vitesse
  vent() {
    if (!cx) return null; const n = cx.sampleRate * 3, b = cx.createBuffer(1, n, cx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .72 + (Math.random() * 2 - 1) * .28; d[i] = l * Math.min(1, i / 4000, (n - i) / 4000); }
    const s = cx.createBufferSource(), f = cx.createBiquadFilter(), g = cx.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = .7; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start();
    return { cale(k) { const t = cx.currentTime; f.frequency.setTargetAtTime(260 + 1500 * k * k, t, .12); s.playbackRate.setTargetAtTime(.7 + .7 * k, t, .12); g.gain.setTargetAtTime(k * k * .85, t, .12); }, fin(d = 1) { g.gain.setTargetAtTime(0, cx.currentTime, d / 3); setTimeout(() => { try { s.stop(); } catch {} g.disconnect(); }, d * 1000 + 200); } };
  },
  // bande-son d'un film : chargée quand sa mission se prépare, calée sur l'horloge de l'image
  film(n) { if (cx) films[n] ||= fetch(`assets/film/${n}.m4a`).then(r => r.arrayBuffer()).then(b => cx.decodeAudioData(b)).then(b => { films[n] = b; }).catch(() => { delete films[n]; }); },
  piste(n) {
    if (!cx) return null; const g = cx.createGain(); g.connect(out); let s = null, t0 = 0, mort = false;
    return { cale(u) { const b = films[n]; if (mort || !b?.duration || u < 0 || u > b.duration - .1) return; if (s && Math.abs(cx.currentTime - t0 - u) < .25) return; s?.stop(); s = cx.createBufferSource(); s.buffer = b; s.connect(g); s.start(0, u); t0 = cx.currentTime - u; }, fin(d = 1) { if (mort) return; mort = true; const t = cx.currentTime; g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + d); setTimeout(() => { s?.stop(); g.disconnect(); delete films[n]; }, d * 1000 + 100); } };
  },
  at(n, p, db = 0, unit = 6, vr = .04) { if (!cx || this.muet) return; const k = cx.createPanner(); k.panningModel = 'HRTF'; k.distanceModel = 'inverse'; k.refDistance = unit; k.rolloffFactor = 1; k.positionX.value = p.x; k.positionY.value = p.y; k.positionZ.value = p.z; this.play(n, db, vr, k); }
};

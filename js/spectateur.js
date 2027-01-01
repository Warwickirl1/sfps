// Spectateur : éliminé, on suit un coéquipier de derrière, ou on voit ce qu'il voit. Un bouton passe de l'un à l'autre.
import { _t } from './lang.js';
import { v3, lerp, damp, wrap, store } from './core.js';
import { ViewModel } from './actors.js'; import { touche } from './touches.js';
const $ = i => document.getElementById(i);
export class Spectateur {
  // yeux : vue choisie, gardée d'une partie à l'autre ; f : joueur suivi ; on : on voit par ses yeux
  constructor(g) { this.g = g; this.yeux = !!store.get('yeux', 0); this.f = this.view = this.m = null; this.on = false; this.p = v3(); this.y = this.x = this.t = 0; this.T = []; $('specb').onclick = () => this.bascule(); }
  bascule() { if (!this.f || this.t < .35) return false; this.yeux = !this.yeux; store.set('yeux', +this.yeux); this.bandeau(); return true; }
  // à chaque image, avant la caméra : le joueur suivi, ou null. o.oeil : position des yeux si le mode la calcule lui-même ; o.net : position déjà adoucie par le mode
  suit(f, dt, o = {}) {
    if (f !== this.f) { this.quitte(); this.f = f; this.t = 0; this.bandeau(); } if (!f) return; this.t += dt;
    if (this.yeux !== this.on) this.yeux ? this.entre() : this.sort(); if (!this.on) return;
    if (f.model !== this.m || f.kit !== this.k) { this.m = f.model; this.k = f.kit; this.m?.ghost(true); }
    // la vue glisse vers celle du joueur : ni les à-coups du réseau ni les secousses de visée ne passent
    const e = o.oeil || f.eyePos(), bot = f.id >= 100, net = this.neuf || this.p.distanceTo(e) > 4, a = net || o.net ? 1 : damp(30, dt), b = net ? 1 : damp(o.net ? 24 : 18, dt), c = net ? 1 : damp(bot ? 11 : 26, dt), y0 = this.y, x0 = this.x;
    this.p.set(lerp(this.p.x, e.x, a), lerp(this.p.y, e.y, b), lerp(this.p.z, e.z, a)); this.y = wrap(this.y + wrap(f.aimYaw() - this.y) * c); this.x = lerp(this.x, f.aimPitch(), c); if (!net) this.view.look(-wrap(this.y - y0), -(this.x - x0)); this.neuf = false;
    // ses tirs partent quand la vue, un peu en retard, arrive sur la cible
    for (const q of this.T) q.d -= dt; while (this.T.length && this.T[0].d <= 0) this.joue(this.T.shift());
  }
  entre() {
    const f = this.f, o = this.g.view; this.on = this.neuf = true; if (!this.view) { this.view = new ViewModel(f); this.view.rig.setW(f.w); } const V = f.view = this.view, s = V.scene; V.reset();
    if (o) { s.environment = o.scene.environment; s.environmentIntensity = o.scene.environmentIntensity; V.sun.color.copy(o.sun.color); V.sun.intensity = o.sun.intensity; V.lit = o.lit; } this.m = null; document.body.classList.add('yeux');
  }
  sort() { if (!this.on) return; this.on = false; if (this.f?.view === this.view) this.f.view = null; if (this.m?.isGhost && !this.m.parti) this.m.ghost(false); this.m = null; for (const q of this.T.splice(0)) this.joue(q); document.body.classList.remove('yeux'); }
  quitte() { this.sort(); this.view?.sun.shadow.map?.dispose(); this.view = this.f = null; $('spec').hidden = true; }
  retient(f, e, w) { if (this.rejoue || !this.on || f !== this.f) return false; this.T.push({ f, e, w, d: f.kind === 'remote' ? .10 : .04 }); return true; }
  joue(q) { if (!q.f.alive) return; this.rejoue = true; try { this.g.showShot(q.f, q.e, q.w); } finally { this.rejoue = false; } }
  bandeau() { const f = this.f; $('spec').hidden = !f; if (!f) return; $('spec').querySelector('b').textContent = f.name; $('specb').firstChild.textContent = this.yeux ? _t('Voir de derrière') : _t('Voir par ses yeux'); $('specb').lastChild.textContent = _t`${touche('spec')} ou clic`; }
}

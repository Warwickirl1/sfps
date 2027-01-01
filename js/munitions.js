// Regain de munitions à chaque bactérie tuée : « +3 munitions ! » près du viseur, balles qui volent vers le compteur, son qui monte.
import { _t } from './lang.js';
import { v3, clamp, rnd } from './core.js'; import { sfx } from './sfx.js';
export const SONS_MUN = ['a', 'b', 'c', 'd', 'e', 'f'].map(k => 'sang_mun' + k), CSS_MUN = `#sa .mu{position:absolute;inset:0;overflow:hidden}#sa .mu b{position:absolute;left:calc(50% + 76px);top:57%;font-size:clamp(38px,5.4vh,64px);line-height:1;font-weight:850;font-style:italic;letter-spacing:-.01em;white-space:nowrap;color:#ffd21f;-webkit-text-stroke:7px #2a0d02;paint-order:stroke fill;text-shadow:0 4px 0 #2a0d02,0 0 22px #ff9d00;transform-origin:0 50%;opacity:0;will-change:transform,opacity}#sa .mu b.x{color:#fff3a0;text-shadow:0 4px 0 #2a0d02,0 0 30px #ff7a00}#sa .mu b.p{color:#8ff0ff;text-shadow:0 4px 0 #04222e,0 0 28px #1fb6ff;-webkit-text-stroke-color:#04222e}#sa .mu i{position:absolute;left:-4px;top:-10px;width:9px;height:21px;border-radius:5px 5px 1px 1px;background:linear-gradient(#e2703a 0 34%,#fff0a8 35% 48%,#f2b81c 49% 88%,#a86a08 89%);box-shadow:0 0 9px #ffb400;opacity:0;will-change:transform}#hud.sorti .mu{display:none}`;
const GARDE = .85, SUITE = 2.2, D = v3();
export class Munitions {
  constructor(h) {
    const m = this.m = document.createElement('div'); m.className = 'mu'; this.T = [0, 1].map(() => ({ e: m.appendChild(document.createElement('b')), n: 0, on: false, t: 0, der: 0, pop: 0 })); this.B = Array.from({ length: 30 }, () => ({ e: m.appendChild(document.createElement('i')), t: -1 })); h.append(m);
    this.k = 0; this.serie = 0; this.sd = 9; this.but = [0, 0]; this.doux = matchMedia('(prefers-reduced-motion:reduce)').matches;
  }
  // n balles gagnées en tuant ce qui se trouvait en p
  gagne(n, p, cam, plein) {
    if (n < 1) return; let q = this.T[this.k]; if (!q.on || q.t > SUITE || q.der > GARDE || q.plein || plein) { if (q.on) { q.der = Math.max(q.der, GARDE); q = this.T[this.k ^= 1]; } Object.assign(q, { n: 0, on: true, t: 0, plein: !!plein }); }
    q.n += n; q.der = 0; q.pop = 1; q.e.textContent = plein ? _t('Chargeur plein !') : _t`+${q.n} munition${q.n > 1 ? 's' : ''} !`; q.e.className = plein ? 'p' : q.n >= 12 ? 'x' : '';
    this.serie = this.sd < 1 ? Math.min(this.serie + 1, 5) : 0; this.sd = 0; sfx.play(SONS_MUN[plein ? 5 : this.serie], plein ? -6 : -10, .015);
    if (this.doux) return; const r = document.getElementById('ammo').firstChild.getBoundingClientRect(); this.but = [r.left + r.width / 2, r.top + r.height / 2]; D.copy(p).project(cam); const devant = D.z < 1, x = devant ? clamp((D.x + 1) / 2, .05, .95) * innerWidth : innerWidth / 2, y = devant ? clamp((1 - D.y) / 2, .05, .95) * innerHeight : innerHeight / 2;
    let c = Math.min(n, plein ? 12 : 5); for (const b of this.B) if (c && b.t < 0) { c--; b.t = 0; b.at = c * .035; b.d = rnd(.36, .5); b.x = x; b.y = y; b.cx = x + rnd(-150, 150); b.cy = y - rnd(60, 210); b.r = rnd(-3, 3); }
  }
  tick(dt) {
    this.sd += dt; for (const q of this.T) { if (!q.on) continue; q.t += dt; q.der += dt; q.pop = Math.max(q.pop - dt * 5, 0); const f = clamp((q.der - GARDE) / .3, 0, 1); if (f >= 1) { q.on = false; q.e.style.opacity = 0; continue; } const s = (q.plein ? 1.25 : 1 + Math.min(q.n, 40) * .012) * (1 + .5 * q.pop * q.pop); q.e.style.opacity = 1 - f; q.e.style.transform = `translate(${f * 10}px,${-95 * f - 20}px) rotate(${-4 - 3 * q.pop}deg) scale(${s.toFixed(3)})`; }
    let arrive = false; for (const b of this.B) { if (b.t < 0) continue; if ((b.at -= dt) > 0) continue; b.t += dt / b.d; if (b.t >= 1) { b.t = -1; b.e.style.opacity = 0; arrive = true; continue; } const u = b.t * b.t * (1.6 - .6 * b.t), v = 1 - u, x = v * v * b.x + 2 * v * u * b.cx + u * u * this.but[0], y = v * v * b.y + 2 * v * u * b.cy + u * u * this.but[1]; b.e.style.opacity = 1; b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(b.r * 3 * v + .5).toFixed(2)}rad) scale(${(1.5 - .6 * u).toFixed(2)})`; }
    if (arrive) { const a = document.getElementById('ammo').firstChild; this.an?.cancel(); this.an = a.animate([{ transform: 'scale(1.45)', color: '#ffd21f' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); a.style.display = 'inline-block'; a.style.transformOrigin = '100% 80%'; }
  }
  remove() { this.an?.cancel(); const a = document.getElementById('ammo').firstChild; a.style.display = a.style.transformOrigin = ''; this.m.remove(); }
}

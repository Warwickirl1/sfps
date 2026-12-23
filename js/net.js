// Liaison directe entre navigateurs (WebRTC). Le service public PeerJS sert seulement à se trouver grâce au code.
import { tlog } from './core.js';
const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PRE = 'mini-duel-v1-'; export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), x => AL[x % AL.length]).join('');
export class Net {
  constructor() { this.role = 'solo'; this.links = new Map(); this.on = {}; this.next = 1; this.ping = 0; }
  host(code) {
    return new Promise((ok, no) => {
      let n = 0; const go = () => {
        const c = code || newCode(), p = this.peer = new Peer(PRE + c, { debug: 0 }); let open = false;
        p.on('open', () => { open = true; this.role = 'host'; this.code = c; this.beat(); ok(c); });
        p.on('error', e => { tlog('peer', e.type); if (!open && e.type === 'unavailable-id' && ++n < 6) { p.destroy(); go(); } else if (!open) no(e); });
        p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1500); }); p.on('connection', c => this.accept(c));
      }; go();
    });
  }
  accept(c) {
    c.on('open', () => {
      if (c.label === 'r') { const id = this.next++, l = { id, r: c, u: null, seen: performance.now(), pid: c.peer }; this.links.set(id, l); c.on('data', d => { l.seen = performance.now(); this.got(id, d); }); c.on('close', () => this.drop(id)); }
      else { const l = [...this.links.values()].find(x => x.pid === c.peer); if (!l) { c.close(); return; } l.u = c; c.on('data', d => { l.seen = performance.now(); this.got(l.id, d); }); }
    });
  }
  join(code) {
    return new Promise((ok, no) => {
      const p = this.peer = new Peer({ debug: 0 }); const to = setTimeout(() => no({ type: 'timeout' }), 15000); let done = false;
      p.on('error', e => { tlog('peer', e.type); if (!done) { clearTimeout(to); no(e); } });
      p.on('open', () => {
        const r = p.connect(PRE + code, { label: 'r', reliable: true, serialization: 'json' });
        r.on('open', () => { const u = p.connect(PRE + code, { label: 'u', reliable: false, serialization: 'json' }); done = true; clearTimeout(to); this.role = 'client'; this.code = code; const l = { id: 0, r, u: null, seen: performance.now() }; this.links.set(0, l); u.on('open', () => l.u = u); for (const c of [r, u]) c.on('data', d => { l.seen = performance.now(); this.got(0, d); }); r.on('close', () => this.drop(0)); this.beat(); ok(); });
      });
    });
  }
  got(from, d) { if (!d || typeof d !== 'object' || typeof d.t !== 'string') return; if (d.t === 'ping') { this.to(from, { t: 'pong', k: d.k }); return; } if (d.t === 'pong') { if (Number.isFinite(d.k)) { const v = performance.now() - d.k, l = this.links.get(from); if (l) l.ms = v; if (!from) this.ping = v; } return; } try { this.on.msg?.(from, d); } catch (e) { tlog('MSG ERR', d.t, String(e.stack)); console.error(e); } }
  beat() { this.iv = setInterval(() => { for (const l of [...this.links.values()]) { this.to(l.id, { t: 'ping', k: performance.now() }); if (performance.now() - l.seen > 12000) this.drop(l.id); } }, 1500); }
  drop(id) { const l = this.links.get(id); if (!l) return; this.links.delete(id); try { l.r.close(); l.u?.close(); } catch {} this.on.gone?.(id); }
  to(id, m, fast) { const l = this.links.get(id); if (!l) return; const c = fast && l.u?.open ? l.u : l.r; if (fast && c.dataChannel?.bufferedAmount > 60000) return; try { if (c.open) c.send(m); } catch {} }
  all(m, fast, but) { for (const id of this.links.keys()) if (id !== but) this.to(id, m, fast); }
  close() { clearInterval(this.iv); this.on = {}; for (const l of this.links.values()) { try { l.r.close(); } catch {} } this.links.clear(); const p = this.peer; this.peer = null; setTimeout(() => p?.destroy(), 200); this.role = 'solo'; }
}

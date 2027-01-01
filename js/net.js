// Liaison directe entre navigateurs (WebRTC). Le service public PeerJS sert seulement à se trouver grâce au code.
import { tlog, TEST, Q } from './core.js';
const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PRE = 'sfps-v28-'; export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), x => AL[x % AL.length]).join('');
// second canal, sans ordre ni renvoi : un paquet perdu est oublié au lieu de retenir tous les suivants (le mode « non fiable » de PeerJS les renvoie quand même)
const rapide = (l, got) => { try { const c = l.v = l.r.peerConnection.createDataChannel('v', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); c.onmessage = e => { l.seen = performance.now(); let d; try { d = JSON.parse(e.data); } catch { return; } got(d); }; } catch (e) { tlog('CANAL', e.message); } };
// réseau difficile, pour les essais seulement : ?reseau=retard,gigue,perte
const DUR = TEST && Q.has('reseau') ? Q.get('reseau').split(',').map(Number) : null;
export class Net {
  constructor() { this.role = 'solo'; this.links = new Map(); this.on = {}; this.next = 1; this.ping = 0; }
  host(code) {
    return new Promise((ok, no) => {
      let n = 0, essais = 0; const go = () => {
        const c = code || newCode(), p = this.peer = new Peer(PRE + c, { debug: 0 }); let open = false;
        // connexion muette : on relance au lieu d'attendre sans fin
        const to = setTimeout(() => { if (open || this.peer !== p) return; p.destroy(); if (++essais < 4) go(); else no({ type: 'timeout' }); }, 7000);
        p.on('open', () => { open = true; clearTimeout(to); this.role = 'host'; this.code = c; this.beat(); ok(c); });
        p.on('error', e => { clearTimeout(to); if (!open && this.peer !== p) return; tlog('peer', e.type); if (!open && e.type === 'unavailable-id' && ++n < 6) { p.destroy(); go(); } else if (!open) no(e); });
        p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1500); }); p.on('connection', c => this.accept(c));
      }; go();
    });
  }
  accept(c) {
    c.on('open', () => {
      if (c.label === 'r') { const id = this.next++, l = { id, r: c, v: null, seen: performance.now(), pid: c.peer }; this.links.set(id, l); rapide(l, d => this.got(id, d)); c.on('data', d => { l.seen = performance.now(); this.got(id, d); }); c.on('close', () => this.drop(id)); }
      else c.close();
    });
  }
  join(code) {
    return new Promise((ok, no) => {
      const p = this.peer = new Peer({ debug: 0 }); const to = setTimeout(() => no({ type: 'timeout' }), 15000); let done = false;
      p.on('error', e => { tlog('peer', e.type); if (!done) { clearTimeout(to); no(e); } });
      p.on('open', () => {
        const r = p.connect(PRE + code, { label: 'r', reliable: true, serialization: 'json' });
        r.on('open', () => { done = true; clearTimeout(to); this.role = 'client'; this.code = code; const l = { id: 0, r, v: null, seen: performance.now() }; this.links.set(0, l); const g = d => DUR && (d?.t === 'bs' || d?.t === 's' || d?.t === 'ss') ? Math.random() * 100 < DUR[2] || setTimeout(() => this.got(0, d), DUR[0] + (Math.random() < .12 ? 2.5 : 1) * Math.random() * DUR[1]) : this.got(0, d); rapide(l, g); r.on('data', d => { l.seen = performance.now(); g(d); }); r.on('close', () => this.drop(0)); this.beat(); ok(); });
      });
    });
  }
  got(from, d) { if (!d || typeof d !== 'object' || typeof d.t !== 'string') return; if (d.t === 'ping') { this.to(from, { t: 'pong', k: d.k }); return; } if (d.t === 'pong') { if (Number.isFinite(d.k)) { const v = performance.now() - d.k, l = this.links.get(from); if (l) l.ms = v; if (!from) this.ping = v; } return; } try { this.on.msg?.(from, d); } catch (e) { tlog('MSG ERR', d.t, String(e.stack)); console.error(e); } }
  beat() { this.iv = setInterval(() => { for (const l of [...this.links.values()]) { this.to(l.id, { t: 'ping', k: performance.now() }); if (performance.now() - l.seen > 12000) this.drop(l.id); } }, 1500); }
  drop(id) { const l = this.links.get(id); if (!l) return; this.links.delete(id); try { l.r.close(); } catch {} this.on.gone?.(id); }
  to(id, m, fast, j) { const l = this.links.get(id); if (!l) return; const v = l.v; try { if (fast && v?.readyState === 'open') { if (v.bufferedAmount < 24000) v.send(j || JSON.stringify(m)); return; } if (fast && l.r.dataChannel?.bufferedAmount > 60000) return; if (l.r.open) l.r.send(m); } catch {} }
  all(m, fast, but) { const j = fast && this.links.size ? JSON.stringify(m) : ''; /* écrit une seule fois pour tous */ for (const id of this.links.keys()) if (id !== but) this.to(id, m, fast, j); }
  close() { clearInterval(this.iv); this.on = {}; for (const l of this.links.values()) { try { l.r.close(); } catch {} } this.links.clear(); const p = this.peer; this.peer = null; setTimeout(() => p?.destroy(), 200); this.role = 'solo'; }
}

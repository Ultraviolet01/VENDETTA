// Duels between two people: their browsers connect straight to each other (WebRTC data channel) and swap
// button presses. There is no game server: the public PeerJS broker only introduces the two browsers.
// pair() runs on the Matchmaking screen and agrees on a secret key; open() uses that key on the fight page.
const PEERJS = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm';
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] };
const LOBBY = 'vendetta-lobby-v1', FIGHTERS = ['VIPER', 'HAVOC', 'SIREN', 'GALLOWS'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');

/** A registered peer. Rejects with the broker's reason ('unavailable-id' when somebody holds that name). */
async function register(name) {
  const { Peer } = await import(PEERJS);
  const opts = { config: ICE, debug: 0, ...JSON.parse(localStorage.getItem('vd.peer') || '{}') };   // vd.peer: tests use their own broker
  return new Promise((ok, no) => {
    const p = name ? new Peer(name, opts) : new Peer(opts), t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 12000);
    p.on('open', () => { clearTimeout(t); ok(p); });
    p.on('error', e => { if (!p.open) { clearTimeout(t); p.destroy(); no(new Error(e.type)); } });
  });
}
const DIAL = { reliable: true, serialization: 'json' };

/**
 * Find the other player. kind 'friend' (code + role) or 'online' (whoever is waiting).
 * Resolves { key, role: 'host'|'guest', foe }, or null once cancelled.
 */
export function pair({ kind, code, role, fighter }, say = () => {}) {
  let off = false, peer = null;
  const drop = () => { try { peer && peer.destroy(); } catch (e) { /* gone */ } peer = null; };
  const foeOf = d => d && d.t === 'pair' && FIGHTERS.includes(d.fighter) ? d.fighter : null;

  const host = () => new Promise(done => {   // wait to be dialled; the first who answers is the opponent
    const key = hex(12); let taken = false;
    peer.on('connection', c => {
      c.on('open', () => { if (!taken) c.send({ t: 'pair', fighter, key }); });
      c.on('data', d => { const foe = foeOf(d); if (!foe || taken) return; taken = true; c.send({ t: 'go' }); setTimeout(() => done({ key, role: 'host', foe }), 600); });
    });
    peer.on('disconnected', () => { if (!off && !taken) try { peer.reconnect(); } catch (e) { done(null); } });
    peer.on('error', () => { if (!taken && peer && peer.destroyed) done(null); });
    const t = setInterval(() => { if (off || taken) { clearInterval(t); if (off) done(null); } }, 200);
  });
  const guest = to => new Promise(done => {
    const c = peer.connect(to, DIAL); let got = null;
    peer.on('error', () => done(null)); c.on('close', () => done(null)); setTimeout(() => done(null), 9000);
    c.on('data', d => {
      const foe = foeOf(d);
      if (foe && /^[0-9a-f]{24}$/.test(d.key || '')) { got = { key: d.key, role: 'guest', foe }; c.send({ t: 'pair', fighter }); }
      else if (d && d.t === 'go' && got) done(got);
    });
  });

  const run = async () => {
    const name = kind === 'friend' ? 'vendetta-room-' + code : LOBBY; let fails = 0;
    while (!off) {
      try {
        const wait = kind === 'friend' ? role === 'host' : true;
        if (wait) {
          try { peer = await register(name); } catch (e) { if (e.message !== 'unavailable-id') throw e; }
          if (peer) { fails = 0; say('waiting'); const r = await host(); drop(); if (r) return r; continue; }
          if (kind === 'friend') { say('busy'); await sleep(2500); continue; }   // our own name from a page just left, or a code in use
        }
        peer = await register(); fails = 0; say('dialling'); const r = await guest(name); drop(); if (r) return r;
        await sleep(500 + Math.random() * 1500);
      } catch (e) { drop(); if (++fails >= 3) say('offline'); await sleep(1500 * Math.min(4, fails)); }
    }
    return null;
  };
  return { done: run(), cancel() { off = true; drop(); } };
}

/**
 * The fight's own channel. `on` gets hello(d), input(first tick, bytes), look(o), seal(n), over().
 * It redials by itself if the line drops; every hello says how many presses each side already has.
 */
export function open(key, role, hello, on) {
  const side = role === 'host' ? 1 : 2, id = s => `vendetta-duel-${key}-${s}`;
  let peer = null, conn = null, stopped = false, up = false;
  const wire = c => {
    c.on('open', () => { if (stopped || (side === 2 && conn && conn !== c && conn.open)) return c.close(); const was = conn; conn = c; if (was && was !== c) was.close();   // the host takes the newest: only the opponent knows the key
      c.send({ t: 'hello', side, ...hello() }); });
    c.on('data', d => {
      if (stopped || c !== conn || !d || typeof d !== 'object') return;
      if (d.t === 'hello') { if (d.side === side) return c.close(); up = true; on.hello(d); if (d.o) on.look(Math.max(0, Math.min(3, d.o | 0))); }
      else if (!up) return;
      else if (d.t === 'in') { if (Number.isInteger(d.s) && d.s >= 0 && Array.isArray(d.b) && d.b.length <= 600) on.input(d.s, d.b); }
      else if (d.t === 'seal') on.seal(Math.max(0, Math.min(2, d.n | 0)));
      else if (d.t === 'over') on.over();
    });
    const lost = () => { if (c === conn) { conn = null; up = false; } };
    c.on('close', lost); c.on('error', lost);
  };
  (async () => {
    while (!stopped) {
      try {
        if (!peer || peer.destroyed) { peer = await register(id(side)); if (stopped) return peer.destroy(); peer.on('connection', wire); peer.on('error', () => {}); }
        else if (peer.disconnected && !up) peer.reconnect();
        if (side === 2 && !conn && peer.open) wire(peer.connect(id(1), DIAL));
      } catch (e) { /* tried again below */ }
      await sleep(side === 2 && !conn ? 2500 : 1000);
    }
  })();
  return {
    up: () => up && !!conn && conn.open,
    send(m) { if (this.up()) { conn.send(m); return true; } return false; },
    stop() { stopped = true; try { peer && peer.destroy(); } catch (e) { /* gone */ } },
  };
}

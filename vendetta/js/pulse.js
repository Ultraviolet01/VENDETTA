// Counts, not people: how many browsers open the game for the first time, come back the next day, finish
// their first fight, and play The Descent. Nothing that identifies anyone is sent, only the name of the
// event and (for a return) the day this browser first visited. Read it with GET /api/pulse?key=…
(() => {
  const day = () => new Date().toISOString().slice(0, 10), ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const off = /^(localhost|127\.|\[)/.test(location.hostname) || navigator.doNotTrack === '1';
  const send = (e, d) => { if (!off) try { navigator.sendBeacon('/api/pulse', JSON.stringify({ e, d })); } catch (x) { /* counting never gets in the way */ } };
  window.VDPulse = { send };
  const t = day(), known = ls('vd.first');
  if (!known) { const old = ls('vd.profile') || ls('vd.introSeen'); ls('vd.first', old ? 'before' : t); ls('vd.seen', t); send(old ? 'back' : 'new'); }
  else if (ls('vd.seen') !== t) {
    ls('vd.seen', t); const n = known === 'before' ? 0 : Math.round((Date.parse(t) - Date.parse(known)) / 864e5);
    send('back'); if (n === 1 || n === 7) send('back' + n, known);
  }
})();

// Counts, not people: how many browsers open the game, come back, and play, and which modes. Nothing that identifies anyone is sent, only the name of the
// event and (for a return) the day this browser first visited. Read it on stats.html.
(() => {
  const day = () => new Date().toISOString().slice(0, 10), ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const off = /^(localhost|127\.|\[)/.test(location.hostname) || navigator.doNotTrack === '1' || ls('vd.nocount') === '1';   // nocount: the owner's own browser (stats.html)
  const send = (e, d) => { if (!off) try { navigator.sendBeacon('/api/pulse', JSON.stringify({ e, d })); } catch (x) { /* counting never gets in the way */ } };
  /** A fight has started. A duel is counted by its host only, but both players count as players. */
  const play = (kind, duelGuest) => {
    if (off) return; const t = day(); if (!duelGuest) send('play_' + kind);
    if (ls('vd.playday') !== t) { if (!ls('vd.playday')) send('player1'); ls('vd.playday', t); send('player'); }
  };
  window.VDPulse = { send, play };
  const t = day(), known = ls('vd.first'), phone = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (off) return;
  if (phone && ls('vd.seen') !== t) send('phone');
  if (!known) { const old = ls('vd.profile') || ls('vd.introSeen'); ls('vd.first', old ? 'before' : t); ls('vd.seen', t); send(old ? 'back' : 'new'); }
  else if (ls('vd.seen') !== t) {
    ls('vd.seen', t); const n = known === 'before' ? 0 : Math.round((Date.parse(t) - Date.parse(known)) / 864e5);
    send('back'); if (n === 1 || n === 7) send('back' + n, known);
  }
})();

// Phones and tablets. Every screen is laid out for a computer, so on a touch device the game runs inside
// play.html, which shows it at computer size, scaled to fit (and asks for the phone to be turned sideways).
// Every mode works there.
(function () {
  const ua = navigator.userAgent || '', q = new URLSearchParams(location.search);
  const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  let shell = false; try { shell = parent !== window && !!parent.__vdShell; } catch (e) { /* embedded elsewhere */ }
  const touch = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua) || ipad || touchOnly;
  if (!touch) return;
  window.VDTouch = true;
  const page = (location.pathname.split('/').pop() || 'Title_Screen_3D').replace(/\.html$/, '');
  if (!shell) { if (parent === window) location.replace('play.html?go=' + encodeURIComponent(page + '.html' + location.search)); return; }
})();

// Phones and tablets: the game needs a computer, so every screen sends them to play.html, which says so and
// gives them the link to open on a PC.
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

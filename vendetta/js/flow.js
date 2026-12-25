// Room_Screen and Matchmaking: who fights whom. The room (code, role, key) lives in sessionStorage 'vd.room'.
import { pair } from './link.js';
const page = location.pathname.split('/').pop(), P = new URLSearchParams(location.search), $ = s => document.querySelector(s);
const setRoom = r => sessionStorage.setItem('vd.room', JSON.stringify(r)), room = () => JSON.parse(sessionStorage.getItem('vd.room') || 'null');

if (page.startsWith('Room_Screen')) {
  const enter = () => VD.go('Character_Select_3D.html?mode=friend');
  $('#copy').addEventListener('click', () => { setRoom({ code: [...document.querySelectorAll('#code span')].map(e => e.textContent).join(''), role: 'host' }); enter(); });
  addEventListener('roomJoin', e => { setRoom({ code: e.detail, role: 'guest' }); setTimeout(enter, 700); });
}

if (page.startsWith('Matchmaking')) {
  const online = P.get('mode') !== 'friend', me = (P.get('p1') || 'VIPER').toUpperCase(), r = room() || {};
  if (!online && !r.code) location.replace('Room_Screen.html');
  $('.radar .me').style.backgroundImage = `url(Face_${me[0] + me.slice(1).toLowerCase()}.png)`; $('#who').textContent = me;
  const s = $('#s'), t = $('#t');
  if (!online) { $('#kind').textContent = r.code; $('#kindl').textContent = 'ROOM CODE'; t.textContent = r.role === 'host' ? 'WAITING FOR YOUR FRIEND' : 'JOINING YOUR FRIEND'; $('#cancel').textContent = 'LEAVE ROOM'; }
  const SAY = { waiting: online ? 'YOU ARE NEXT IN LINE · THE NEXT FIGHTER WHO COMES IN IS YOURS' : 'SEND THEM THE CODE BELOW', dialling: online ? 'REACHING A FIGHTER WHO IS WAITING' : 'THE FIGHT STARTS AS SOON AS THE HOST IS IN THE ROOM',
    busy: 'OPENING THE ROOM', offline: 'COULD NOT REACH THE CONNECTION SERVICE · STILL TRYING' };
  const p = pair({ kind: online ? 'online' : 'friend', code: r.code, role: r.role, fighter: me }, k => { s.textContent = SAY[k]; });
  addEventListener('matchSearchCancel', () => p.cancel()); addEventListener('pagehide', () => p.cancel());
  p.done.then(x => {
    if (!x) return;
    setRoom({ code: r.code || '', role: x.role, key: x.key }); window.matchFound(x.foe);
    setTimeout(() => VD.go('Versus_Screen.html?' + new URLSearchParams({ mode: online ? 'online' : 'friend', p1: me, p2: x.foe })), 1400);
  });
}

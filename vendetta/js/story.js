// VENDETTA story: the Vendetta Trail. All text and voice lines live here.
// Voices: N narrator, V Viper, H Havoc, S Siren, G Gallows (files: sound/story/<id>.mp3).
export const VOICE = { N: 'ryan', V: 'alan', H: 'norman', S: 'jenny', G: 'northern' };
export const WHO = { N: 'THE LEDGER', V: 'VIPER', H: 'HAVOC', S: 'SIREN', G: 'GALLOWS' };
export const COLOR = { N: '#f3e9dc', V: '#e0a85a', H: '#7fb2ff', S: '#3fd6e0', G: '#57c98a' };
const KEY = { VIPER: 'V', HAVOC: 'H', SIREN: 'S', GALLOWS: 'G' };
export const key = n => KEY[n];

// id -> [voice, text, effect?]   effect 'shadow' = lowered, echoing copy of that fighter's voice
export const LINES = {
  h1: ['N', 'The first debt is called.'],
  h2: ['N', 'One debt paid. The second is called.'],
  h3: ['N', 'Two debts paid. The last is the one you carry.'],
  t_V_H: ['V', 'Your storm owes the desert a name. I came to collect it.'],
  t_V_S: ['V', 'The Ledger lists your shrine. I will be quick.'],
  t_H_V: ['H', 'Small knives, big debt. Let us see which weighs more.'],
  t_H_S: ['H', 'Drown me if you can, keeper. The storm drinks the sea.'],
  t_S_V: ['S', 'Sand forgets. The tide never does.'],
  t_S_H: ['S', 'You shout at the sky. I am what it answers to.'],
  t_H_G: ['H', 'Old man, no chain will ever hold a storm.'],
  t_S_G: ['S', 'The sea remembers every man you sent down to it.'],
  r_V: ['V', 'Then collect it.'],
  r_H: ['H', 'Come and try.'],
  r_S: ['S', 'Let the tide decide.'],
  r_G: ['G', 'Your account is open. I am here to close it.'],
  sh_V: ['V', 'You carry me everywhere. Today you pay me back.', 'shadow'],
  sh_H: ['H', 'You carry me everywhere. Today you pay me back.', 'shadow'],
  sh_S: ['S', 'You carry me everywhere. Today you pay me back.', 'shadow'],
  sh_G: ['G', 'You carry me everywhere. Today you pay me back.', 'shadow'],
  r3_V: ['V', 'Then I owe myself a reckoning.'],
  r3_H: ['H', 'Nothing hits harder than me.'],
  r3_S: ['S', 'I am the tide. I forgive nothing, not even myself.'],
  r3_G: ['G', 'I locked a thousand doors. This one is mine.'],
  retry: ['N', 'The Ledger does not forgive. Again.'],
  e0: ['N', 'The Ledger closes. Three debts, paid in full.'],
  e_V: ['N', 'Viper walks back into the dunes. The sand keeps no records.'],
  e_H: ['N', 'Havoc climbs into the storm. The sky is quiet, for now.'],
  e_S: ['N', 'Siren returns to the drowned shrine. The tide keeps the last word.'],
  e_G: ['N', 'Gallows drags his anchor back to the harbour. The last name is crossed out.'],
};

// Where each fighter's fights take place (same map the fight screen uses).
export const HOME = { VIPER: 'sandtemple', HAVOC: 'stormforge', SIREN: 'tidetemple', GALLOWS: 'blackharbour' };

// The trail for fighter p: two rivals, then your own shadow.
export function trail(p) {
  const rivals = p === 'GALLOWS' ? ['HAVOC', 'SIREN'] : ['VIPER', 'HAVOC', 'SIREN'].filter(f => f !== p);
  return [
    { opp: rivals[0], diff: 'easy' },
    { opp: rivals[1], diff: 'normal' },
    { opp: p, diff: 'hard', shadow: true },
  ];
}

// Camera presets. Positions are relative to the actors' x (a = first actor, b = second).
export const SHOT = {
  wide: ({ ax, bx }) => ({ pos: [(ax + bx) / 2, 1.5, 7.2], look: [(ax + bx) / 2, 1.2, 0] }),
  two: ({ ax, bx }) => ({ pos: [(ax + bx) / 2, 1.45, 4.6], look: [(ax + bx) / 2, 1.2, 0] }),
  A: ({ ax }) => ({ pos: [ax + 1.0, 1.3, 4.4], look: [ax, 1.15, 0] }),
  B: ({ bx }) => ({ pos: [bx - 1.0, 1.3, 4.4], look: [bx, 1.15, 0] }),
  low: ({ ax, bx }) => ({ pos: [(ax + bx) / 2, .45, 4.4], look: [(ax + bx) / 2, 1.5, 0] }),
};

// Scenes. actors: [id, x, faceDir, clip]; shots: {cam, push, line, hold}. A line's duration is its audio length.
export function scene(name, p) {
  const k = key(p);
  if (name === 'retry') return {
    arena: HOME[p], actors: [[p, -1.3, 1, 'ko']], shots: [{ cam: 'A', push: .05, line: 'retry', hold: .8 }],
  };
  if (name === 'end') return {
    arena: HOME[p], title: 'VENDETTA TRAIL CLEARED', actors: [[p, 0, 1, 'win']],
    shots: [{ cam: 'low', actor: 0, push: .08, line: 'e0', hold: .4 }, { cam: 'A', actor: 0, push: .1, line: 'e_' + k, hold: 1.8 }],
  };
  const n = +name.replace('fight', ''), st = trail(p)[n - 1];
  const o = key(st.opp), arena = HOME[st.opp];
  const shots = [{ cam: 'wide', push: .06, line: 'h' + n, hold: .4 }];
  if (st.shadow) shots.push({ cam: 'B', push: .1, line: 'sh_' + k, hold: .3 }, { cam: 'A', push: .1, line: 'r3_' + k, hold: .5 });
  else shots.push({ cam: 'B', push: .1, line: `t_${o}_${k}`, hold: .3 }, { cam: 'A', push: .1, line: 'r_' + k, hold: .5 });
  shots.push({ cam: 'two', push: .25, hold: .9 });
  return { arena, actors: [[p, -1.3, 1, 'idle'], [st.opp, 1.3, -1, 'idle', st.shadow]], shots };
}

export const fightURL = (p, n) => {
  const st = trail(p)[n - 1];
  return `Fight_HUD.html?p1=${p}&p2=${st.opp}&mode=ai&diff=${st.diff}&story=${n}`;
};

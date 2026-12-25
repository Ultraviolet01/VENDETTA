// The Descent's powers. Each one bends a rule of the fight; js/sim/core.js holds what they do (f.has[id]).
// They only exist in The Descent and in second styles: a duel never has them.
//   only  just this fighter can be offered it        not  never offered to this fighter
//   foe   the AI can carry it too                    glyph  the icon on the card
export const BOONS = {
  venom:     { name: 'VENOM EDGE', text: 'Every hit poisons. They keep losing health for 3 seconds.', glyph: '☠', foe: true },
  leech:     { name: 'LEECH GRIP', text: 'Every throw gives you 15 health.', glyph: '✚' },
  echo:      { name: 'ECHO STRIKE', text: 'Heavy and signature hits land a second time.', glyph: '⧉' },
  thunder:   { name: 'THUNDER STEP', text: 'Roll, and lightning strikes the spot you left.', glyph: 'ϟ', foe: true },
  glass:     { name: 'GLASS HEART', text: 'You hit half again as hard. You also take a quarter more.', glyph: '◈', foe: true },
  stone:     { name: 'STONE GUARD', text: 'Your guard never breaks, and blocked blows hurt the attacker.', glyph: '⬢', foe: true },
  second:    { name: 'SECOND DEBT', text: 'The first time you fall in each fight, you get up with 25 health.', glyph: '♺' },
  surge:     { name: 'OVERFLOW', text: 'Your powers come back twice as fast.', glyph: '✦', foe: true },
  blood:     { name: 'BLOOD PRICE', text: 'Powers have no wait at all, but each one costs 6 health.', glyph: '♦', not: 'SIREN' },
  wave:      { name: 'LONG SHADOW', text: 'Your heavy attack sends a wave along the floor. It reaches across the arena.', glyph: '≋', foe: true },
  avalanche: { name: 'AVALANCHE', text: 'Every hit in a combo hits harder than the last.', glyph: '⋀', foe: true },
  ghost:     { name: 'GHOST ROLL', text: 'Roll as often as you like. Nothing can touch you while you do.', glyph: '◌' },
  execute:   { name: 'FINAL NOTICE', text: 'Throw anyone under 30 health and the fight is over.', glyph: '✂' },
  wound:     { name: 'FIRST BREATH', text: 'Last Breath (H) works at any health, once a fight.', glyph: '✹' },
  storm:     { name: 'STORMSKIN', text: 'Anyone who hits you up close is shocked.', glyph: '✺', foe: true },
  reblade:   { name: 'ENDLESS BLADE', text: 'Land Blade Dash and it is ready again at once.', glyph: '➶', only: 'VIPER' },
  skyfall:   { name: 'SKYFALL', text: 'Lightning Strike brings down three bolts instead of one.', glyph: '☇', only: 'HAVOC' },
  undertow:  { name: 'BREAKING TIDE', text: 'When Water Shield ends, it bursts over everyone near you.', glyph: '◉', only: 'SIREN' },
  tow:       { name: 'LOADED CHAIN', text: 'Dredge hits three times as hard, and comes back twice as fast when it lands.', glyph: '⚓\uFE0E', only: 'GALLOWS' },
};
export const boonsFor = p => Object.keys(BOONS).filter(k => (!BOONS[k].only || BOONS[k].only === p) && BOONS[k].not !== p);

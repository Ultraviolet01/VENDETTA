# VENDETTA — Blood & Stakes

An original 3D fighting game that runs in the browser: four fighters, four arenas, a story, and duels between two people whose browsers connect straight to each other. Free, no account, no install.

**Play:** https://vendetta-game.vercel.app (on a computer with a keyboard; not available on phones)

## Modes

| Mode | What it is |
|---|---|
| Fight the AI | Easy, Normal or Hard |
| Challenge a friend | A private room with a 6-character code; the duel starts when both are in |
| Find a match | Pairs you with the next player who comes online |
| Story Mode | A run of fights with voiced cutscenes, different for each fighter |
| The Descent | Five one-round fights on one health bar, a new power after each win, a boss at the bottom. **Today's Descent** is the same run for everyone that UTC day |
| Practice | Eleven short lessons that teach every move |

### Fighters
| Fighter | Style | Powers (N / Z) |
|---|---|---|
| Viper — desert assassin, twin daggers | Rushdown | Dust Blind / Blade Dash |
| Havoc — lightning brute | Brawler | Lightning Strike / Stun Wave |
| Siren — water guardian, spear | Zoner | Healing Wave / Water Shield |
| Gallows — hooded jailer, anchor and chain | Grappler | Dredge / Dead Weight |

### Extra mechanics
- **Last Breath** (H): once per match, under 30 HP, one invulnerable lunge.
- **Seal the Vendetta** (H right after the winning KO): a finisher, three per fighter.
- **Second styles:** each fighter has one, for fights against the AI, practice and The Descent.
- **Outfits and Seals:** opened by one clear challenge each, never by chance or payment. Looks only.
- **Ranks, daily goals, streaks and a grudge record** per rival, kept in the browser.
- **Fight Cards:** a shareable picture after every match. Common: a win. Rare: a win over a person. Epic: UNTOUCHED, or a win with Last Breath. Legendary: a sealed UNTOUCHED win.

### Controls
A/D walk · S crouch · Space dash roll · L block (S+L blocks low) · J light · U combo · I thrust/cross · K kick · O heavy · S+K sweep · S+O overhead · S+U / S+I signature moves (different for each fighter) · G throw · N/Z powers · H Last Breath / Seal · M mute · F full screen (menus) · Esc / P pause (AI fights only). Best of 3 rounds of 90 s. A round that times out goes to more HP, then more damage dealt that round, then more clean hits; a fully level round or a double KO gives nobody the point. After round 6 the match ends anyway: more rounds won, then more total damage dealt, and if even that is level it is a draw. A gamepad (standard layout) also works in menus and fights. The in-game **How to Play** page is a 8-slide walkthrough, and **Practice** on the mode screen teaches every move in eleven short lessons.

## How it works

**The fight is a deterministic simulation** (`vendetta/js/sim/`): fixed 1/60 s ticks, a seeded random generator, no clock and no 3D code. The same presses and seed always give the same fight. The 3D view is drawn from it.

**Duels** (`js/link.js`, `js/duel.js`):
1. The public PeerJS broker introduces the two browsers, by room code or through an open queue. After that they talk over a direct WebRTC data channel.
2. Each side sends half of the random seed, then only its own button presses, one byte per tick.
3. Rollback netcode (`js/sim/rollback.js`) guesses what the opponent holds, then rewinds and replays the fight when the real presses land. The result counts only once both players' real presses confirm it.
4. A player who is silent for 15 seconds forfeits.

**Today's Descent** does not take scores on trust: the browser sends the keys pressed and `api/daily.js` fights the whole run again before storing anything.

### Limits
- No server judges a duel. Both browsers compute the same result from the same presses, but nothing is recorded, so duels are for fun, not for a ranking.
- There is no relay server: networks that block direct connections cannot duel.
- Progress stays in one browser.

## Repository layout

| Path | Contents |
|---|---|
| `vendetta/` | The game: HTML screens, models, sounds |
| `vendetta/js/` | Rendering, menus, duels; `js/sim/` is the simulation |
| `vendetta/api/` | Vercel functions: the daily scoreboard and anonymous daily counts (both need an Upstash Redis store; without one they are simply off) |
| `vendetta/tests/` | Node tests |

## Run locally

```bash
cd vendetta
python3 -m http.server 8765     # then open http://127.0.0.1:8765/Title_Screen_3D.html
node --test tests/*.test.mjs    # tests
```
No build step. three.js 0.160 and PeerJS load from jsDelivr.

## Credits
All characters, arenas, art, sound and UI are original to this project. Built with three.js and Blender.

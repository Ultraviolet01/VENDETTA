# VENDETTA — Blood & Stakes (project brief for Claude Code)

Read this first, then read `ASSET_HANDOFF.md` in this folder (the full asset + flow spec).

## What this is
An original 3D fighting game that runs in the browser: fights against the AI, duels between two people
(their browsers connect directly), Story Mode, The Descent and Practice. Everything is free.

## Division of work
- Art, characters, rigs, animations, arenas and all UI screens: DONE (made in a separate design session).
- **Your job (Claude Code):** the real game — fight scene, combat logic, AI opponent, sound, networking, wiring the UI screens to real data.
- Everything must stay ORIGINAL. Do not copy names, screens or text from Mortal Kombat or any other game
  (e.g. we use "UNTOUCHED", never "FLAWLESS").

## Fighters (glTF, Mixamo-style bone names `mixamorig:*`)
| Fighter | File | Style | Powers (Q / E) |
|---|---|---|---|
| Viper — desert assassin, twin curved daggers (forward grip) | Viper_animated.glb | Rushdown, fast & close | Dust Blind / Blade Dash |
| Havoc — lightning brute, bare-handed | Havoc_animated.glb | Brawler, heavy hits | Lightning Strike / Stun Wave |
| Siren — water guardian, spear held two-handed | Siren_animated.glb | Zoner, long reach | Healing Wave / Water Shield |
| Gallows — hooded jailer, anchor and chain | Gallows_animated.glb | Pulls you in, then throws | Q DREDGE: anchor thrown along the floor, drags them in (rules: HOOK in js/sim/core.js, poses: HOOKS in js/signature.js). E DEAD WEIGHT; signatures WIDE BERTH and DROP ANCHOR; hand attacks, E and throw are authored poses (STRIKES/CASTS/THROWS in js/signature.js, `ad`/`al` aim the anchor). Seals DEAD STOP / KEELHAUL / SIX FATHOMS and three outfits, result and versus screens done. Voice, mouth (GallowsMouth), second style TURNKEY and fight cards done; js/carry.js gives him coat, anchor and stance on screens outside a fight (versus and select screens, cutscenes); select, practice, Story Mode (rivals Havoc, Siren, his shadow), The Descent (power LOADED CHAIN; `roster` in js/descent.js keeps older seeds as they were), goals and unlocks; js/coat.js swings the coat (bones CoatFL/FR/BL/BR); js/anchor.js + Gallows_anchor.glb: chain round the right forearm, anchor in the hand |

Siren's spear is baked into her animations (two-hand grip). Clip names are listed in ASSET_HANDOFF.md.

Faces: each fighter has mouth bones (`Jaw`, `LipTop`, `LipLow`, `MouthL`, `MouthR`) and, except Viper (his mouth is behind cloth), a separate `<name>Mouth` mesh (teeth, tongue).
`js/mouth.js` moves them from `sound/lips.json`. After adding or changing a voice file, run `python tools/lips.py` to refresh it.

## Arenas
- Arena_SandTemple.glb (bounds empties Bound_L/R at x=±13, spawns SpawnP1/P2 at x=±1.3, GameCamera) + BG_Desert.jpg
- Arena_Stormforge.glb + BG_Storm.jpg
- Arena_TideTemple.glb + BG_Tide.jpg (Siren's stage)
- Arena_BlackHarbour.glb + BG_Harbour.jpg (Gallows' stage: prison quay, sea gate, hanging cages `Swing_1..4`, low fog; also his select-screen background)

## Screen flow (all HTML, three.js 0.160 via jsdelivr importmap, shared vendetta.css + vendetta.js)
Title_Screen_3D (PLAY only, HOW TO PLAY → Controls.html)
→ Mode_Select (3 cards: Fight the AI / Challenge a Friend / Find a Match; buttons: Story mode, Practice)
   - AI → Character_Select_3D.html?mode=ai → Versus → Fight
   - Friend → Room_Screen (create/join 6-character code) → Character_Select → Matchmaking (waits for the friend) → Versus → Fight
   - Online → Character_Select → Matchmaking → Versus → Fight
→ Fight_HUD → Victory_Screen (?w,vs,score,perfect) or Defeat_Screen (?me,w)

Hooks already exposed for you: `HUD.*` incl. `HUD.loading`, `HUD.combo` (fight HUD), `VD.toast`, `VD.error(failed|left)`,
`VD.brand(word, sub, ms)` (molten stamp for FIGHT / KO / UNTOUCHED), `VD.go(url)`,
Victory/Defeat fire `rematch` and `newFighter` events.

## Controls
A/D walk, S crouch, SPACE dash roll, L block, J light, U combo, I thrust/cross, K kick, O heavy, G throw, N/Z powers (Q/E aliases), H Last Breath. Best of 3 rounds.
S+K sweep (low), S+O overhead (high), S+L low guard, S+U / S+I the fighter's two signature moves (sig1 / sig2).

## Fight rules (js/sim/core.js; both players of a duel must run the same version)
- Lows beat a standing guard, overheads a crouching one, throws beat both; any strike beats a throw; two throws break apart.
- A strike that connects cancels into a stronger one only (RANK), so every string ends and a blocked heavy is punishable.
- Heavy, sweep, throw and lightning knock down: `down` then `getup`, both untouchable, no throw for 0.45 s after.
- Inputs are one byte per tick (byte < 128, code <= 9): crouch = left+right, throw = block+light.
- AI level `house` is the toughest one: tests/moves.test.mjs checks that no single repeated plan beats it.
- Duels: js/link.js finds the other player (room code, or the open queue) and carries the presses over a WebRTC data channel, introduced by the public PeerJS broker; js/duel.js runs the fight on js/sim/rollback.js. No server decides the result: both browsers compute it. Tests point `vd.peer` in localStorage at their own broker.
- After changing a clip or `hitAt` in js/fighters.js, run tools/calibrate.mjs to refresh js/sim/clips.js.
- Signature moves (`sig1`, `sig2`) and the three throws are hand-made key poses in js/signature.js (played by js/motion.js `signature`), not clips. Their timing is authored in js/fighters.js: keep the pose key at the strike on the same time as `hits`.
- View-only shapes (crouch, sweep line, hop, grab) are in js/motion.js `shape`; the slow final KO is in js/fight.js and never slows the simulation.
- js/practice.js: lessons and dummy (`practice=1`). js/profile.js: ranks, goals (`PLAN`: 92 days, no repeats two days running, then restarts), trails; Story Mode fights count through `VDProfile.story` (kept in this browser).

## Known issues / TODO
1. **Fight_HUD layout bug:** at ~800x600 the top is cut off (timer half hidden) and the VENDETTA brand mark overlaps
   P1's name. Fix the top offset and hide the brand mark on the HUD.
2. HUD has no scene behind it yet — the fight scene is yours to build.
3. Versus screen: once, names/VS didn't show for Viper vs Havoc at 2.5s — check.
4. Not done yet: sound (list in ASSET_HANDOFF.md), one shared GLB loader/cache, Draco compression
   (Siren GLB ~20 MB).

## Local dev
Files live in C:\Users\USER\Documents. Serve with `python -m http.server 8765` and open http://127.0.0.1:8765/Title_Screen_3D.html.
Fallback flat pages: Title_Screen_fallback.html, Character_Select_fallback.html.

## About the developer
ULTRAVIOLET — builder (TS/React/Next.js, Python). Prefers direct, honest audits.
- The Descent: js/descent.js (rules, shared with api/daily.js, which replays runs: no Math.random or clock), js/sim/boons.js (power names; effects are in js/sim/core.js behind `f.has`), Descent.html (its screens), run in localStorage `vd.run`. Second styles: `style2` in js/fighters.js, `vd.style` in sessionStorage. Never pass `sides` or `need` to a duel's Sim.
- First fight: `first=1` (js/first.js, AI level `first`). Phones and tablets: PC only. js/pcgate.js sends every screen to play.html, which shows "PLAY ON A PC" (js/touch.js is unused for now).
- api/daily.js and api/pulse.js need an Upstash Redis store (KV_REST_API_URL, KV_REST_API_TOKEN) and PULSE_KEY, the password of stats.html (private numbers page, not linked from the game; events are listed in api/pulse.js). Without the store both answer `{off:true}` and the game shows only your own best.
- Backup code: js/backup.js (panel on Title_Screen_3D, silent sync on the menu and after fights), api/backup.js, and js/savefile.js, the one list of what is saved and the check both ends run. A new `vd.*` progress key or field must be added there or it is not backed up. Copies: `vendetta:backup:<hash of the code>`, one year. Browser: `vd.code`.
- Outfits: js/outfit.js recolours each fighter's one texture in the shader (`dress(model, name, index)`, 0 = as made). Seals (finishers): js/seals.js, played by `seal()` in js/fight.js. Names, challenges and what is open: `UNLOCKS` in js/profile.js; picked on Character_Select_3D (`#vdLook`). View only: nothing under js/sim or api may read them. In duels js/link.js sends the outfit in `hello` and the finisher as `seal`.

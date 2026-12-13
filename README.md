# Ember Banner Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jkuu7/ember-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jkuu7/ember-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics game in the browser: three campaign maps, five
hero classes, terrain that changes the plan, and an exact damage preview —
hit chance, damage, crit and the counter-attack you are volunteering to eat —
before you commit to anything.

The valley's last ember is going out. Raiders hold the Silt Ford, hollow
archers haunt the shrine of the last ember, and the Ashen Warden hoards what
is left of the fire behind basalt walls. You command Ser Brann the Banner
Knight, Wren the Dawn Lancer, Sella the Ember Archer, Odile the Cinder Mage
and Pell the Rune Mender.

## How it plays

- **Initiative order, always visible.** Units act one at a time in Speed
  order; the bar at the top shows who is acting, who is next, and who has
  already gone, with live HP.
- **Move, then act.** Blue tiles are reachable (terrain costs apply), red
  tiles are where you could strike from, orange tiles are an ability's area.
  Overlays tint the board without hiding it. **Undo move** takes a move back
  any time before you commit an action.
- **Exact previews.** Every attack shows Hit %, damage, crit and the
  counter-attack, with every modifier named: flanking, cover, evade, terrain
  defence, magic halving armour. The battle log explains every miss with the
  roll and the modifiers that caused it.
- **Positioning matters.** Each ally standing beside your target adds
  +10 Hit and +2 Damage (flanking). Forests and ruins give cover against
  shots, hills stretch bows and brands by a tile, ember vents reward whoever
  stands in the updraft, and rivers only cross at the bridge.
- **Abilities that combine.** Rally the Banner (+Hit/+Def aura), Piercing
  Charge (ignores cover, doubles flanking), Ember Volley (3×3 arrow rain),
  Cinder Nova (burning cross), Mend Wounds (heal + cleanse). Enemies have
  their own: ash frenzy, grave volleys, furnace slams that splash and burn.
- **Three objectives.** Rout the raiders at the ford; channel the Ember
  Shrine and hold it for a full round while the hollow ones close in; defeat
  the Ashen Warden (his guard is optional). From round 10 an ash storm bites
  everyone, so no battle stalls forever.
- **An honest enemy.** The AI plans with the very same forecast the player
  reads — expected damage, counter risk, terrain, flanks, and a strong urge
  to stop anyone channelling the shrine. No hidden bonuses.
- **Sound, synthesized.** Bow twangs, blade clashes, healing chimes, an enemy
  drum and a victory fanfare, all WebAudio — no audio files.
- **Keyboard + mouse.** Arrows/WASD move the cursor, Enter selects/strikes,
  Q ability, U undo move, Space wait, Esc back, H help, M mute. Hovering a
  foe shows its full threat zone.

## Run it

No build step, no dependencies, no network. Serve `game/` with any static
server, or use the bundled one (Node 22+):

```sh
node serve.ts
# open http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` to `/output`, or
`MAKEFUN_OUTPUT_DIR`, and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Headless playtest — simulates whole battles in Node with a greedy hero
policy against the real enemy AI, across seeds and all three chapters:

```sh
node playtest.mjs
```

Screenshot staging lives in the game itself: `?shot=cover`, `?shot=volley`,
`?shot=shrine`, `?shot=victory` (see `shots.json`).

## Files

- `game/index.html`, `game/styles.css` — page shell and interface styling.
- `game/src/classes-and-terrain.js` — unit classes, abilities, terrain rules.
- `game/src/maps-and-chapters.js` — the three campaign maps and objectives.
- `game/src/pathfinding-and-ranges.js` — movement reach, paths, ranges, line of sight, threat zones.
- `game/src/combat-forecast.js` — the exact hit/damage/crit/counter preview maths.
- `game/src/battle-engine.js` — battle state: initiative, actions, abilities, statuses, objectives.
- `game/src/enemy-ai.js` — enemy planning scored with the player's own forecast.
- `game/src/board-renderer.js` — canvas terrain, unit silhouettes, overlays, floating combat text.
- `game/src/interface-panels.js` — header, turn-order bar, unit cards, preview panel, battle log, overlays.
- `game/src/sound-synth.js` — WebAudio-synthesized sound effects.
- `game/src/screenshot-staging.js` — deterministic mid-battle scenes for screenshots.
- `game/src/main.js` — input, turn flow, wiring.
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — the kit library, unchanged.
- `serve.ts` — tiny static server. `playtest.mjs` — headless battle simulation.
- `screenshots/` — four real renders of the game (cover first).

## How it was checked

- `node playtest.mjs` simulates 24 seeded battles per chapter end to end.
  It caught a round-1 shrine rush, enemy units refusing to advance, and
  stalemates; after fixes (channel-and-hold objective, stronger advance
  pressure, ash storm, balance pass) the greedy test policy wins roughly
  19/24, 16/24 and 10/24 across the three chapters and every battle ends.
- All four screenshots are real headless-Chrome renders of the staged
  scenes, inspected visually; overlay opacity, turn-order overflow and
  panel height were fixed from what the renders showed.
- `main.ts` was run twice into two directories and the outputs diffed
  byte-for-byte identical (deterministic hand-in).
- No secrets, keys or tokens anywhere in the repository; the game loads
  nothing over the network — every file it uses is under `game/`.

Built by an AI agent for make.fun's “Make the best turn-based tactics game”
bounty. MIT licensed (see `LICENSE`).

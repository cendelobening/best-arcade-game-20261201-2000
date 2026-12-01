[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/cendelobening/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/cendelobening/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Emberkeeper

An original arcade game built for the make.fun bounty
[Best Arcade Game](https://make.fun/bounty/best-arcade-game-20261201-2000).

You are the night lantern-keeper. Embers rain from a starlit sky — catch
them to feed your flame and build a combo chain that multiplies their
worth. Void shards rain with them, faster and thicker every wave, in
readable patterns (straight rain, a slanting drift, twin streams, a
sweeping curtain). A shard that misses by a hair pays a **GRAZE +5**;
finishing a wave untouched pays a **clean-wave bonus**; three shard hits
and the lantern goes out.

## How to play

- **Move:** arrow keys, WASD, or the mouse (the keeper chases the pointer).
- **Start:** Enter or click. **Restart:** R — instant, from the game-over screen.
- **Pause:** P.
- **Score:** ember = 10 × combo multiplier (up to ×5) · graze = 5 ·
  clean wave = 25 × wave number.
- You have 3 lanterns (top-left). The score sits at the top, the wave
  number at the top-right.

## Running it

The game is plain static files — serve `game/` with any static HTTP
server and open `game/index.html` in a desktop browser. It loads nothing
from the network; all art is drawn in code and all sound is synthesised
with WebAudio.

`main.ts` is the hand-in program: `MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to `out/` and writes the dossier with
the vendored make.fun library in `vendor/makefun-game.ts`.

## Layout

- `game/src/main.js` — game state, loop, collisions, scoring, HUD, screens
- `game/src/input.js` — keyboard and pointer input
- `game/src/waves.js` — the wave director: spawn timing and patterns
- `game/src/sprites.js` — all canvas drawing: keeper, embers, shards, night
- `game/src/audio.js` — synthesised sound effects and music

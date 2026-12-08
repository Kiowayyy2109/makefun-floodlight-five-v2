# makefun-floodlight-five-v2

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Kiowayyy2109/makefun-floodlight-five-v2/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Kiowayyy2109/makefun-floodlight-five-v2/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Floodlight Five — Neon Night League**: an original 5-a-side arcade soccer game played under stadium floodlights. The Cyan Comets (you) face the Magenta Meteors in one flowing 2:30 match: dribble with the mouse as your aim, pass with J, hold and release K to charge a rising shot, sprint on Shift while your stamina lasts, and poke the ball loose with a timed tackle. The Comets' keeper shades his line and dives at shots; the Meteors press in pairs, pass under pressure and shoot when they reach the box. Goals bring confetti, a groaning or roaring crowd (all sound is synthesized live, no audio files), a kickoff reset, and at full time a result banner and a rematch key. The game is plain static files — open `game/index.html` in a desktop browser and play, no build step and no network.

How it is put together: `game/src/` splits the game into one job per file — `config.js` (pitch, colours, formations), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `audio.js` (WebAudio synth), `ball.js` (rolling and flight physics), `players.js` (bodies, stamina, team AI), `match.js` (phases, clock, rules), `render.js` (stadium, pitch, kits, overlays) and `main.js` (boot, loop, HUD, screenshot scenes). `main.ts` is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `buildDossier`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
# WASD/arrows move · mouse aims · J pass / tackle · hold K to shoot · Shift sprint · P pause · R rematch
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=8b9bbsfs&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

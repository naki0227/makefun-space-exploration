# makefun-space-exploration

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/naki0227/makefun-space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/naki0227/makefun-space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Cartographer** — a lone survey ship, one uncharted star system, seven worlds
and three mysteries. Pilot the ship across a procedurally seeded system, scan every
planet, mine gold ore rocks in the asteroid belt, find hidden anomalies, and trade at
stations to keep flying. Chart the whole system (100% survey) before your fuel or
hull runs out.

- Thrust with WASD / arrow keys, click anywhere to set an autopilot waypoint, Space to brake.
- Hold **E** near a planet to scan it; press **E** near a station to dock and trade
  (refuel, repair, sell ore). **P** pauses, **M** mutes.
- Resources that matter: fuel, hull, credits, ore, and survey %. The discovery log
  records everything you find. Your best score is kept in the browser.
- No build step, no network: plain static files under `game/`, served by any static
  server. All art is vector canvas drawing; the blips are synthesized WebAudio.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

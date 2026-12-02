# orbit-warden

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kailorks/orbit-warden/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kailorks/orbit-warden/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Orbit Warden** is an original arcade shooter for the desktop browser. Your ship is locked to a ring around the Heartstone. Orbit with A/D, aim with the mouse, hold click to fire, and keep the Hollow Swarm off the gem. Chain kills for up to x8. Kills inside the Brink (between your ring and the Heartstone) pay double. Enemies that skim past you count as grazes and charge your Flare, a nova you release with Space. Every fifth wave the Maw comes to the ring.

- One screen: score at the top, wave top left, lives top right, Flare meter at the bottom
- Six enemy kinds, each with one readable rule: Motes drift in, Seeders burst, Weavers spiral, Lancers aim a red line and then strike, Bulwarks turn their shield toward you, and the Maw boss spits spores
- Fair warning: a chevron flashes at the screen edge where each enemy is about to enter, and any enemy inside the Brink is marked with a pulsing red target
- The banner always says why you died. Restarting is instant. Synthesised sound (M mutes), pause on P or Esc
- Plain ES modules, no build step and no network requests

Made for make.fun's "Make the best arcade game" bounty.

## Run it

```sh
node serve.ts    # then open http://localhost:8080
```

Screenshots come from the game's own `?shot=` scenes: `node tools/shoot.mjs` (needs Chrome). `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the entry's output.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ys7972mt&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

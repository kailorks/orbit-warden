# orbit-warden

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kailorks/orbit-warden/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kailorks/orbit-warden/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Orbit Warden** is an original arcade shooter for the desktop browser. Your ship is locked to a ring around the Heartstone. Orbit with A/D, aim with the mouse, hold click to fire, and keep the Hollow Swarm off the gem. Chain kills for up to x8. Kills inside the Brink (between your ring and the Heartstone) pay double. Enemies that skim past you count as grazes and charge your Flare, a nova you release with Space. After every wave you draft one of three boons, and every fifth wave a boss comes to the ring.

- One screen: score at the top, wave top left, lives top right, Flare meter at the bottom, your boons bottom right
- Seven enemy kinds, each with one readable rule: Motes drift in, Seeders burst, Weavers spiral, Lancers aim a red line and then strike, Bulwarks turn their shield toward you, and two bosses take turns:
  - **The Maw** (waves 5, 15, 25 ...) circles the ring spitting fans of spores
  - **The Wyrm** (waves 10, 20, 30 ...) is an armoured serpent. It rears, lights up the stretch of ring it will cross, then dives through the Brink with its whole body following. Sever its coils to wound it, and hit its head while its jaws are open
- 13 boons, drafted 1 of 3 after every wave (press 1/2/3, or click a card), most of them stackable: Twin Bolts, Rapid Coil, Long Lance, Piercer, Orbit Drone, Wide Flare, Quick Spark, Graze Halo, Heart Ward, Long Fuse, Brink Hunter, Thrusters and Mend. No two runs build the same warden
- Enemies gain armour every six waves, so the escalation never stops
- Fair warning: a chevron flashes at the screen edge where each enemy is about to enter, any enemy inside the Brink is marked with a pulsing red target, and the banner always says why you died
- The game over screen grades the run (D to S), shows the score the next grade needs, and lists the build that got you there. Restarting is instant
- Synthesised sound (M mutes), pause on P or Esc
- Plain ES modules, no build step and no network requests: `world.js` holds the rules, `boons.js` the draft, `wyrm.js` the second boss, and `render.js`, `hud.js`, `boon-cards.js` and `sprites.js` the look

Made for make.fun's "Make the best arcade game" bounty.

## Run it

```sh
node serve.ts    # then open http://localhost:8080
```

Screenshots come from the game's own `?shot=` scenes: `node tools/shoot.mjs` (needs Chrome). `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the entry's output.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ys7972mt&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

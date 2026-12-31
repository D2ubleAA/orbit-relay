# Orbit Relay

[![version](https://img.shields.io/github/v/release/D2ubleAA/orbit-relay.svg?style=flat&label=version&color=2563eb)](https://github.com/D2ubleAA/orbit-relay/releases/latest) [![downloads](https://img.shields.io/github/downloads/D2ubleAA/orbit-relay/total.svg?style=flat&label=downloads&color=0f766e)](https://github.com/D2ubleAA/orbit-relay/releases) [![tests](https://img.shields.io/github/actions/workflow/status/D2ubleAA/orbit-relay/test.yml?branch=main&style=flat&label=tests)](https://github.com/D2ubleAA/orbit-relay/actions/workflows/test.yml) [![license](https://img.shields.io/github/license/D2ubleAA/orbit-relay.svg?style=flat&label=license&color=6554c0)](https://github.com/D2ubleAA/orbit-relay/blob/main/LICENSE)

**One tap. Two planets. Do you take the easy point or go for gold?**

<p align="center">
  <a href="https://d2ubleaa.github.io/orbit-relay/"><img src=".github/play.svg" width="760" alt="Play Orbit Relay in your browser"></a>
</p>

A lighthouse is sending a faint signal across space. Fly Nova’s ship from planet to planet and bring thirty silent relays back online.

**[Play now](https://d2ubleaa.github.io/orbit-relay/) · [Player guide](GUIDE.md) · [Download the offline edition](https://github.com/D2ubleAA/orbit-relay/releases/latest)**

## Your first flight

Tap the sky once to launch. When a planet’s rim lights up, tap again. Blue is worth **1** and gold is worth **3**. A center hit adds a point. Score **5** to light the first relay.

| Mode | What to try |
| --- | --- |
| Campaign | Light 30 relays through drifting moons and pulsing suns. |
| Daily | Replay the UTC challenge and share your best result. |
| Endless | Keep jumping on one hull until the first miss. |
| Skins | Collect up to 90 stars to unlock all eight looks. |

Earn **◆ Golden orbit** by finishing a relay without a miss, landing only on gold planets and hitting at least one center. The big blue planet is a safer way to finish if you’re chasing a clear instead.

Tap the sky, click Jump or press **Space** with the play area focused. **P** pauses and resumes. You can turn on **Slow aim** in Help. **R** restarts and **M** toggles sound. The game also supports reduced motion.

## Play offline

Extract the ZIP from [Releases](https://github.com/D2ubleAA/orbit-relay/releases/latest) and open `index.html`. In a checkout, open [docs/index.html](docs/index.html). Keep the files together. There’s no build step, sign-in or runtime dependency.

Progress and settings live in browser storage when available. If you have two tabs open, changing sound in one keeps the stars and medals you earned in the other.

The downloads badge counts GitHub release assets, including offline ZIPs. It does not measure plays.

## Run the checks

Use the Node version in [.nvmrc](.nvmrc). Playwright is a development dependency.

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium firefox webkit
npm test
```

Geometry tests check that both target centers remain reachable as planets drift. The campaign test earns all 90 stars in Chromium. Browser checks cover touch at 320 pixels and keyboard and mouse at 1024 pixels in Chromium, Firefox and WebKit. Regression tests cover rotation, older saves and a long press in reduced motion.

CI extracts the offline ZIP and runs the full suite again with the browser offline, including the campaign and two-tab save tests. You can point the suite at your own extracted copy by setting `GAME_URL` to the file URL of its `index.html`. The release job checks the ZIP’s SHA-256 against the tested file before uploading it.

## License

[ISC](LICENSE) covers the original code and artwork.

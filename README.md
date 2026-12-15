# Patchsteroids

"Asteroids"-inspirert, vibbekoda spill, med CVE/patch-tema

A minimalistic, pun-driven Asteroids-style browser game: your Red Hat Satellite, taken literally as a satellite in orbit, patches incoming vulnerabilities with errata.

[![The Satellite firing errata at PHP2Shell while a Friday 9.9 asks "Are we affected?"](docs/screenshot.png)](https://martinlillebo.github.io/patchsteroids/)

## Play

- **Keyboard:** ←/→ or A/D to turn, ↑ or W to thrust, hold Space to fire, P or Esc to pause, M to toggle sound.
- **Touch (landscape):** left thumb steers and thrusts, right thumb fires.

## Develop

Needs Node 26 and npm.

```sh
npm install
npm run dev      # local server
npm test         # game logic tests
npm run build    # typecheck and build to dist/
```

Commits run Prettier, typecheck and tests through a pre-commit hook (installed by `npm install`). Pushes to `main` deploy to GitHub Pages.

The design, build plan and domain language are in [docs/design.md](docs/design.md) and [GLOSSARY.md](GLOSSARY.md).

## Licence

MIT for code and text. The bundled [Red Hat Mono](https://github.com/RedHatOfficial/RedHatFont) font is under the SIL Open Font License 1.1 (`src/fonts/OFL.txt`).

Not affiliated with or endorsed by Red Hat or Atari. Red Hat and Satellite are trademarks of Red Hat; Asteroids is a trademark of Atari. Terminal2Shell: [terminal2shell.com](https://terminal2shell.com).

# Patchsteroids

Minimalistic, pun-driven Asteroids-style browser game: a Red Hat Satellite in orbit patches incoming vulnerabilities with errata. Vite + TypeScript + Canvas 2D, hosted on GitHub Pages.

## Docs

- `docs/design.md`: the spec and the build plan. Read it before building anything; tick off build-plan steps as their checks pass.
- `GLOSSARY.md`: the domain language. Name code, tests and player-facing text with its terms.
- `docs/adr/`: decisions that look surprising in the code. Read before changing rendering; add one for any new hard-to-reverse decision.
- `docs/research/`: facts and sources behind the vulnerability roster. Read before adding or updating vulnerabilities.

## Conventions

- Use npm on Node 26 for installs and scripts.
- Game logic is pure TypeScript with no DOM or browser APIs, and every rule in it has a Vitest test.
- All player-facing text lives in the content file.

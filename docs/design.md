# Patchsteroids: design

A minimalistic, pun-driven Asteroids-style browser game: the player's Red Hat Satellite, taken literally as a satellite in orbit, patches incoming vulnerabilities with errata. Terms follow [GLOSSARY.md](../GLOSSARY.md). Design agreed on 2026-12-12; progress is tracked in the [build plan](#build-plan).

## Audience and tone

- RHEL-flavoured jokes any Linux user gets, with Red Hat Satellite deep cuts as easter eggs.
- Minimal: the classic core plus jokes. The humour lives in labels, messages and screens, not in extra mechanics.
- Public repo: Red Hat product names appear in text only, never logos or trade dress. Red Hat's own security incidents are never used as material.
- Accuracy: a real vulnerability appears only at its real Red Hat severity. The audience will notice a wrong rating.

## Gameplay

### Satellite and Capsules

- The Satellite turns and thrusts, then drifts and slows gradually. Everything wraps around the screen edges.
- No hyperspace and no shield.
- A game starts with the Satellite plus 2 Capsules. Every 10,000 points adds a Capsule ("New Capsule provisioned").
- Touching a Vulnerability, the Friday 9.9 or an Escalation destroys the Satellite. The Vulnerability stays intact: exploiting it does not patch it.
- The next Capsule appears at the centre once no Vulnerability is near it, showing "Promoting Capsule to Satellite… (unsupported procedure)" while it waits. With no Capsules left, the game is over.

### Errata

- Holding fire shoots Errata at a steady rate, with a cap on Errata on screen. Each fades after travelling about one play-area width.
- Errata hit Vulnerabilities and the Friday 9.9.
- Each Erratum is drawn as the green word "erratum", trailing its course, with a bright head where it hits. The word grows out of the Satellite's dish as it is fired, never trailing behind the Satellite. This teaches the term without a tutorial.

### Vulnerabilities

- Severity sets size and colour: Critical (largest), Important, Moderate.
- An Erratum hit is an incomplete fix: a Critical becomes 2 Important Follow-ups, an Important becomes 2 Moderate Follow-ups, and a Moderate disappears with a grey floating "Patched!".
- Criticals carry their name with their CVE beneath, inside the outline.
- A Follow-up is labelled under its outline with a related CVE when Red Hat rates it at the Follow-up's Severity (orange `CVE-2025-55184`), otherwise with `↳` and its Critical's name (`↳ java4shell`). The arrow marks descent, so an orange `java4shell` never reads as "java4shell is Important". Terminal2Shell's Follow-ups keep their prompt characters (see [Terminal2Shell](#terminal2shell)).

### Waves

- Each Wave sends in Criticals just inside the screen edges, fully visible, so none is shot before the player can see it. The next Wave starts once the screen is clear, with more Criticals up to a cap. A Wave repeats no roster name until every name is on screen, no Critical starts close to the Satellite, and no Wave starts after game over.
- Each Wave opens with a large "ROUND n" banner above the centre that fades after about 2 seconds. Waves have no names.

### Friday 9.9

- Drawn as a magenta flying-saucer outline labelled `CVSS 9.9 · Fri 16:59`. It crosses the screen, drifting up and down and wrapping top to bottom (not left to right), fires Escalations only while on screen, and leaves. None appears after game over. Each Escalation is an email with a worried question written beside it: "Are we affected?" (most often), "Is there a patch yet?", "Can you confirm by EOD?" and others in the content file.
- Its aim improves as the score rises.
- It appears about every 30 seconds, and twice as often when the player's local clock says Friday after 16:00.
- One Erratum destroys it: 990 points and a floating "Patched. Enjoy the rest of the weekend."
- It and its Escalations pass through Vulnerabilities.

### Scoring

| Target | Points |
|---|---|
| Critical | 20 |
| Important | 50 |
| Moderate | 100 |
| Friday 9.9 | 990 |

Smaller pays more, as in the 1979 original: it rewards cleaning up the fast Follow-ups, which is what makes the screen safer. The best score is kept in the browser.

### Pause

The game pauses when the tab or app loses focus, on P or Esc, and via a pause button on touch screens. The pause screen shows `systemctl suspend`, with a small "P, Esc or tap to resume" hint.

### Audio

- Synthesised in code with the Web Audio API, in the spirit of the 1979 original: no asset files.
- Effects: an Erratum fired, a Vulnerability patched (a noise burst, deeper for higher Severity), the Satellite lost, the Friday 9.9 patched, and a new Capsule.
- A heartbeat of two alternating low notes during a Wave, quickening from about one beat a second as the Erratum hits left to clear it run out. Silent between Waves.
- M toggles sound, as does a speaker icon at the top of every screen except the rotate hint, which shows the state. The choice is kept in the browser. Sound starts with the first key press or tap, as browsers require.
- Not in v1: music, thrust rumble, a Friday 9.9 siren, joke sounds.

## Content

All player-facing text lives in one typed content file, so adding next year's vulnerabilities or renaming the game is a one-file change.

### Critical roster

Real entries are among the most famous vulnerabilities of the past year, all rated Critical by Red Hat. Background, sources and alternatives: [docs/research/vulnerabilities-2026-12.md](research/vulnerabilities-2026-12.md).

| Name | CVE shown in the Boot log | Related CVEs for Follow-ups | Red Hat source | Checked |
|---|---|---|---|---|
| PHP2Shell | CVE-2026-115560 | Important: CVE-2026-109618, CVE-2026-109619 | RHSB-2026-013 | ✓ 2026-12-12 |
| React2Shell | CVE-2025-55182 | Important: CVE-2025-55184; Moderate: CVE-2025-55183 | CVE pages | ✓ 2026-12-12 |
| java4shell | CVE-2026-114938 | | RHSB-2026-018 | ✓ 2026-12-12 |
| NGINX2Root | CVE-2026-123007 | Important: CVE-2026-123634 | RHSB-2026-019 | ✓ 2026-12-12 |
| NFS2ROOT | CVE-2026-99362 | | CVE page | ✓ 2026-12-12 |
| ruby2shell | CVE-2026-132825 | | RHSB-2026-021 | ✓ 2026-12-12 |

- ruby2shell affected Satellite 6.16–6.19: the Satellite deep cut. React2Shell does not affect RHEL; it is in for its fame.
- Before an entry ships, confirm every CVE's rating with Red Hat's security data (`https://access.redhat.com/hydra/rest/securitydata/cve/<CVE>.json`, field `threat_severity`) and store the Red Hat link in the content file.
- A related CVE labels a Follow-up's Boot log line only when its Red Hat rating equals the Follow-up's Severity.

### Classics

Famous older Criticals, rare: about 1 in 12 Critical spawns, at most one per Wave, in place of a roster entry.

| Name | CVE shown in the Boot log | Related CVEs for Follow-ups | Checked |
|---|---|---|---|
| Shellshock | CVE-2014-6271 | Important: CVE-2014-7169 (the incomplete first fix); Moderate: CVE-2014-7186, CVE-2014-7187 | ✓ 2026-12-12 |
| xz backdoor | CVE-2024-3094 | | ✓ 2026-12-12 |

CVE-2014-6277 and CVE-2014-6278 have no Red Hat rating, so they are left out. The other classics in the research doc are Important, not Critical.

### Terminal2Shell

- Satire from [terminal2shell.com](https://terminal2shell.com) (November 2026): a "vulnerability" where opening a terminal gives you a shell.
- Rare: it replaces a Critical spawn, at most once per Wave.
- Labelled "Terminal2Shell" with "CVSS 11.0". Its Follow-ups are labelled with one of the prompt characters `$ % > ❯ #`, the site's "indicators of compromise".
- Credit the site in the README and write our own text rather than copying its jokes.

### Boot log

Shows the last few lines, each fading after a few seconds:

```
[  OK  ] Patched PHP2Shell (CVE-2026-115560)
[  OK  ] Patched CVE-2025-55184 (React2Shell)
[  OK  ] Patched follow-up to NFS2ROOT
[  OK  ] Patched Friday 9.9
[FAILED] Infrastructure compromised by ruby2shell
[FAILED] Infrastructure compromised by "Are we affected?"
```

The lines are, in order: a Critical, a Follow-up with a related CVE, a Follow-up without one, the Friday 9.9, a loss to a Vulnerability, and a loss to an Escalation, which quotes that Escalation's question.

### Other text

- Title screen: "Patchsteroids", "Press Space or tap to start", the controls for the current device, and "best <n>".
- Control hints during play, for players who skipped the title screen; see [Controls](#controls).
- Credits line, in the README only (the title screen stays uncluttered): "Not affiliated with or endorsed by Red Hat or Atari. Red Hat and Satellite are trademarks of Red Hat; Asteroids is a trademark of Atari. Terminal2Shell: terminal2shell.com."
- Floating messages: "Patched!", "Patched. Enjoy the rest of the weekend.", "New Capsule provisioned", "Promoting Capsule to Satellite… (unsupported procedure)".
- Pause: `systemctl suspend`.
- Game over, with a plain "new best" marker when the score beats the best:

  ```
  Kernel panic - not syncing: Out of Capsules
  ---[ end Kernel panic - not syncing: Out of Capsules ]---
  uptime 3m12s · 47 Vulnerabilities patched · 2 Friday 9.9s
  score 4210 · best 13370
  Press Space or tap to reboot
  ```

- Space or a tap reboots only after about a second, so fire held through the final loss doesn't skip the game-over screen.
- Portrait on touch devices: "Rotate your phone".

## Screens

- **Title:** "Patchsteroids" in large text over a looping animation. Stars stream past, the Satellite flies along with its thruster flickering, and every few seconds a Vulnerability drifts in and is patched into Follow-ups. Below it: the start prompt, the controls and the best score. Stars appear only on this screen. With the system's "reduce motion" setting on, a still frame replaces the loop.
- **Play:** score, best score, Capsule icons, the Boot log, the speaker icon, a "ROUND n" banner as each Wave starts, and a pause button on touch screens. The bottom corners stay clear for thumbs.
- **Pause** and **game over:** as in [Other text](#other-text).
- **Portrait** on touch devices: the rotate hint. The game runs in landscape only.

## Look

- Background: tinted near-black with a faint static grid, drawn once. No nebula and no stars during play.
- Colours: Critical red, Important orange, Moderate yellow, Satellite cyan, Errata green, Friday 9.9 and Escalations magenta, "Patched!" grey. Size already encodes Severity, so colour-blind players lose nothing.
- Glow follows [ADR 0001](adr/0001-glow-without-blur-filters.md). Each hit gives a small burst of sparks. No screen shake and no flashes.
- Shapes:
  - Satellite: a body with two solar panels and a dish on the nose showing its heading.
  - Capsule icons: small cone-shaped space capsules; past 10, a "+n" count.
  - Vulnerabilities: lumpy outlines, labelled as under [Vulnerabilities](#vulnerabilities).
  - Friday 9.9: a classic flying-saucer outline.
  - Escalations: small envelopes with their question beside them.
- Font: Red Hat Mono, self-hosted from [RedHatOfficial/RedHatFont](https://github.com/RedHatOfficial/RedHatFont) (SIL OFL 1.1, which allows unmodified redistribution).
- Visual reference: Asteroids: Recharged (Atari, 2021), stripped down to coloured, glowing outlines.

## Controls

- **Keyboard:** ←/→ or A/D to turn, ↑ or W to thrust, hold Space to fire, P or Esc to pause, M to toggle sound, Space to start or reboot.
- **Touch**, part of v1:
  - On the left half, a joystick appears where the thumb lands. The Satellite turns toward its direction at normal turning speed, and pushing past a threshold thrusts.
  - Holding anywhere on the right half fires.
  - Tap to start or reboot.
- **Control hints:** until the player has steered and fired once since the page loaded, play shows a hint for each unused control. On touch screens: a ghost joystick circling bottom left, "Drag here to steer", and a pulsing green ring bottom right, "Hold here to fire Errata". On keyboards: the keys at the bottom centre. Space held from the start prompt does not count as firing.
- Landscape only, 16:9, with black bars where the screen shape differs.
- **Compact play area** on small screens, per [ADR 0002](adr/0002-compact-play-area-on-small-screens.md): where the full play area would show at under 0.6 CSS pixels per unit (phones), a game uses a smaller one (1120 × 630), drawn zoomed in so outlines and labels are bigger. Sizes and speeds stay the same in game units, except Erratum speed, which scales with the width so the word stays readable; Waves send proportionally fewer Criticals. The choice is made as each game starts.
- **Readable text:** labels in the play area never show below a minimum on-screen size (about 13 CSS px for names, 12 for the Erratum word, 10.5 for CVEs), so on phones they can spill past their outlines. HUD, Boot log, pause and game over text scale up on small screens; the Boot log wraps long lines and keeps clear of the buttons.
- The game logic accepts either a turn direction (keyboard) or a target heading (touch), plus thrust and fire.

## Tech

- Vite + TypeScript and Canvas 2D, with no runtime dependencies besides the font. npm on Node 26.
- Game logic is pure TypeScript with no DOM or browser APIs: a fixed timestep, seeded randomness, and an injected clock for the Friday rule. Rendering and input sit on top of it.
- Vitest covers the game logic (splitting, wrap-around, collisions, scoring, Waves, respawn, the Friday clock, Terminal2Shell and Classic rarity, labels, Boot log, game over stats, screen flow, the compact play area, which controls the player has used), the heartbeat tempo, and validates the content file (every real entry has a Red Hat link and a valid Severity). Rendering has no tests. `tsconfig.game.json` typechecks the game logic without DOM types, so a browser API there fails the build.
- Rendering guardrails, on top of ADR 0001:
  - Cap `devicePixelRatio` at 2.
  - Draw particles from a fixed pool with a hard cap.
  - Stroke each shape as one path per glow pass; separately stroked segments look beaded.
  - Multiply blur sizes by `devicePixelRatio` when baking sprites, since `shadowBlur` ignores the canvas transform.
  - Clip long glowing paths to the viewport; an off-screen glowing path has crashed Safari tabs on iPhone. Today every glowing path is short and off-screen copies are skipped, so nothing is clipped yet; add clipping with the first long path.
  - Bake glowing text labels into cached sprites rather than stroking text every frame (`src/render/labels.ts`).
  - Test on a real iPhone: desktop profilers hide Safari's GPU cost.
- Best score and the sound setting in `localStorage`.
- Deploy: GitHub Actions to GitHub Pages, with Vite `base: './'`.
- Browsers: current Chrome, Firefox and Safari, including on iPhone.
- Licence: MIT for code and text; the font keeps the SIL OFL.

## Starting values

Tune these by playtesting.

| Setting | Value |
|---|---|
| Criticals in Wave 1 / added per Wave / cap | 4 / 1 / 10 |
| Errata on screen at once | 5 |
| Erratum range | about one screen width |
| Respawn clearance | no Vulnerability within 1/5 of the play-area height of the centre |
| Friday 9.9 interval | ~30 s, ~15 s on Friday after 16:00 local time |
| Friday 9.9 aim error | ±30° at 0 points, narrowing to ±5° at 40,000 |
| Terminal2Shell | ~1 in 15 Critical spawns, max 1 per Wave |
| Extra Capsule | every 10,000 points |
| Boot log | 4 lines, each fading after ~4 s |
| Play area | 16:9, 1600 × 900 game units; compact 1120 × 630 below 0.6 CSS px per unit |
| Criticals per Wave, compact play area | scaled by width: 3, 4, 4, 5, 6, 6, then 7 |
| Particles | ~200 max |
| Vulnerability radius: Critical / Important / Moderate | 64 / 41 / 22 |
| Erratum fire interval | ~0.12 s |
| Erratum speed | 950 units/s, scaled by play-area width (665 compact) |
| Escalation speed / range | 280 units/s / half the play-area width |
| Classics (Shellshock, xz backdoor) | ~1 in 12 Critical spawns, max 1 per Wave |

## Decided against

Recorded so they are not proposed again:

- Hyperspace, and the Leapp joke for it. Leaving it out also keeps touch controls simple.
- Power-ups, settings (beyond the sound toggle), an online leaderboard, gamepad support.
- Wave names from Satellite lifecycle environments (Library → Dev → QA → Prod).
- A Vulnerability Scanner firing False Positives; the Friday 9.9 replaced it.
- Pun names for Follow-ups (`X.orig`, `X.rej`, `X-ng`, …): too niche.
- A login-prompt title screen, the "In space, no one can hear you reboot" tagline, and a "/dev/null" leaderboard joke.
- Screen shake, flashes, nebula and CRT effects.
- CVSS as Severity. Red Hat's scale only; the Friday 9.9's CVSS label is the one joke exception.
- Red Hat's own incidents as material.

## Open items

- Enable GitHub Pages: Settings → Pages → Source: "GitHub Actions", then re-run the latest deploy. Every push so far builds and tests cleanly and stops at the Pages step. The game will be at `https://martinlillebo.github.io/patchsteroids/`. Keep the repo name: GitHub does not redirect Pages project-site URLs after a rename.
- Ideas suggested on 2026-12-12 but not yet decided:
  - Respawn safety: wait for Escalations to clear too, or give a new Satellite a short grace period.
  - Show the ROUND banner during the gap between Waves, with Criticals arriving as it fades.
  - Guarantee one Terminal2Shell in Waves 2–4 so every player sees it.
  - A title-screen hint when the Friday rush is on.
  - Rebalance the title screen layout now that the credits line is gone.
  - Respect "reduce motion" during play too (calmer sparks and banner).
  - Open Graph tags and image for link previews; a web app manifest for full-screen play from the iPhone home screen; a "copy score" button on game over.

## Build plan

Each step is done when its check passes.

1. [x] **Scaffold:** Vite + TypeScript + Vitest with npm scripts, Red Hat Mono bundled, `base: './'`. Check: `npm run dev` shows a 16:9 canvas on the tinted background, and `npm test` passes.
2. [x] **Game logic with tests:** every rule under [Gameplay](#gameplay) is covered by a passing test, and the game logic uses no browser APIs.
3. [ ] **Rendering and glow:** every object is drawn as described under [Look](#look) and ADR 0001, smoothly at 60 fps in a desktop browser.
4. [x] **Keyboard:** a full game is playable from title to game over.
5. [ ] **Touch:** a full game is playable on a phone in landscape, with the rotate hint in portrait.
6. [x] **Screens and content:** title animation, pause, game over and Boot log are in place; every roster entry is checked against Red Hat; all text comes from the content file.
7. [ ] **Audio:** the effects and heartbeat under [Audio](#audio) play, and M or the speaker icon mutes them. Check by ear on desktop and iPhone.
8. [ ] **Deploy workflow:** a GitHub Actions workflow builds and deploys to Pages. Done so far: the workflow, the `patchsteroids` repo as `origin`, and pushes. Left: set Pages → Source to "GitHub Actions" and see the game live.

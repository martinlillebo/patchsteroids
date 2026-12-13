# Compact play area on small screens

On a landscape phone the full 1600 × 900 play area shows at about 0.43 CSS pixels per unit, so a Critical's name rendered at around 6 px and its CVE at 5 px. Where the full play area would show at under 0.6 CSS pixels per unit, a game now uses a compact play area of 1120 × 630, drawn zoomed in to fill the screen. Object sizes and speeds stay the same in game units, so everything looks about 1.4× bigger; each Wave sends Criticals in proportion to the width, so the screen is no more crowded. HUD, menus and touch zones stay on a fixed 1600 × 900 virtual screen, separate from the play area. The play area is part of the game state (`Game.world`) and is chosen as each game starts.

Zoom alone is not enough: at 1.4× a CVE still shows at about 7 px. Labels in the play area also have a minimum on-screen size, so on phones they spill past their outlines.

## Consequences

- Phones play a slightly different game: less room, and things cross the screen about 1.4× faster relative to its size. Best scores across device types are not strictly comparable; they are only kept per browser anyway.
- Tuning values tied to the screen (Erratum range, Escalation range, respawn clearance) are shares of the play area, not fixed units.
- Exception to "speeds stay the same": Erratum speed scales with the play-area width (950 → 665 units/s), so an Erratum crosses a phone screen in the same time as a desktop one. At full speed the word "erratum" was too fast to read on a phone. Escalations were already slow enough.
- Labels and glow sprites are baked at the play area's zoom so they stay sharp.

## Considered Options

- Enlarge text only and keep one play area: simplest and identical gameplay everywhere, but on a phone a readable CVE is nearly three times as wide as its Critical's outline.
- Shorten labels on phones (drop the CVE, or its prefix): loses the content the game is about.
- Scale object sizes up on phones instead of shrinking the play area: the same picture, but every collision radius would depend on the device.

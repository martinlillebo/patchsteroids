# Glow without blur filters

The neon glow is drawn in plain Canvas 2D by stroking each outline two or three times with additive blending (`'lighter'`), from wide and dim to thin and bright, with all shapes of one colour batched into one path per pass; small objects such as errata and sparks use glow sprites rendered once at startup. We do not use `ctx.filter = 'blur()'`, because Safari ships it disabled and silently ignores it (which covers every iPhone browser), and we do not use `shadowBlur` on moving objects, because its blur is paid per `fill()`/`stroke()` call and stalls phones.

## Considered Options

- `ctx.filter` blur on an offscreen canvas: no error and no effect on Safari and iOS, where it sits behind a disabled flag (as of December 2026).
- `shadowBlur` per object: one blur pass per draw call; acceptable only when baking sprites.
- WebGL bloom: real bloom, but a second rendering path and a few hundred lines of code; kept as a possible later upgrade.

## Later note (2026-12-12)

Glowing text labels follow the same sprite approach: each distinct label is baked once into a small canvas and reused (`src/render/labels.ts`), because stroking and filling text every frame showed the same per-call cost.

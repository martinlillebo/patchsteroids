// Glow per ADR 0001: each colour's shapes are batched into one path, then stroked
// from wide and dim to thin and bright with additive blending. No blur filters.

const PASSES = [
  { width: 12, alpha: 0.12 },
  { width: 5.5, alpha: 0.3 },
  { width: 2, alpha: 1 },
] as const;

/** Strokes one batched path in glowing passes. Widths are in world units. */
export function strokeGlow(ctx: CanvasRenderingContext2D, path: Path2D, colour: string, intensity = 1): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = colour;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const pass of PASSES) {
    ctx.globalAlpha = pass.alpha * intensity;
    ctx.lineWidth = pass.width;
    ctx.stroke(path);
  }
  ctx.restore();
}

/** Text with a soft halo from two additive passes; cheap enough for a few labels. */
export function glowText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  colour: string,
  alpha = 1,
): void {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.18 * alpha;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.globalAlpha = alpha;
  ctx.fillText(text, x, y);
  ctx.restore();
}

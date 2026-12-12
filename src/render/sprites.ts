// Glow sprites for small objects, baked once per resolution. shadowBlur is only used here,
// and it ignores the canvas transform, so blur sizes are multiplied by the device scale.

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** Size in world units. */
  size: number;
}

export function bakeDot(colour: string, radius: number, blur: number, scale: number): Sprite {
  const size = (radius + blur * 2) * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(size * scale));
  canvas.height = canvas.width;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.shadowColor = colour;
  ctx.shadowBlur = blur * scale;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = blur * 0.5 * scale;
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, radius * 0.5, 0, Math.PI * 2);
  ctx.fill();
  return { canvas, size };
}

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite.canvas, x - sprite.size / 2, y - sprite.size / 2, sprite.size, sprite.size);
}

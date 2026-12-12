import { FONT } from "./palette.ts";

// Glowing labels baked once into small canvases and reused every frame (the ADR 0001 sprite
// approach applied to text): stroking and filling text every frame is slow on phones.

export type Align = "left" | "center" | "right";

export interface LabelStyle {
  weight: number;
  size: number;
  colour: string;
}

interface Baked {
  canvas: HTMLCanvasElement;
  /** Size in world units, padding included. */
  width: number;
  height: number;
}

/** Room around the text for the glow stroke. */
const PAD = 4;

export class LabelCache {
  private baked = new Map<string, Baked>();
  private measure = document.createElement("canvas").getContext("2d")!;

  constructor(private scale: number) {}

  /** Width of the text alone, in world units. */
  width(text: string, style: LabelStyle): number {
    return this.get(text, style).width - PAD * 2;
  }

  /** Draws text centred vertically on y, in the glow style of glowText. */
  draw(
    ctx: CanvasRenderingContext2D,
    text: string,
    style: LabelStyle,
    x: number,
    y: number,
    align: Align,
    alpha = 1,
  ): void {
    const label = this.get(text, style);
    const textWidth = label.width - PAD * 2;
    const textLeft = align === "left" ? x : align === "right" ? x - textWidth : x - textWidth / 2;
    const prevAlpha = ctx.globalAlpha;
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(label.canvas, textLeft - PAD, y - label.height / 2, label.width, label.height);
    ctx.globalAlpha = prevAlpha;
    ctx.globalCompositeOperation = prevOp;
  }

  private get(text: string, style: LabelStyle): Baked {
    const key = `${style.weight}|${style.size}|${style.colour}|${text}`;
    let label = this.baked.get(key);
    if (!label) {
      label = this.bake(text, style);
      this.baked.set(key, label);
    }
    return label;
  }

  private bake(text: string, style: LabelStyle): Baked {
    const font = `${style.weight} ${style.size}px ${FONT}`;
    this.measure.font = font;
    const width = Math.ceil(this.measure.measureText(text).width) + PAD * 2;
    const height = Math.ceil(style.size * 1.6) + PAD * 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(width * this.scale));
    canvas.height = Math.max(1, Math.ceil(height * this.scale));
    const c = canvas.getContext("2d")!;
    c.scale(this.scale, this.scale);
    c.font = font;
    c.textBaseline = "middle";
    c.fillStyle = style.colour;
    c.strokeStyle = style.colour;
    c.lineJoin = "round";
    c.lineWidth = 4;
    c.globalAlpha = 0.18;
    c.strokeText(text, PAD, height / 2);
    c.globalAlpha = 1;
    c.fillText(text, PAD, height / 2);
    return { canvas, width, height };
  }
}

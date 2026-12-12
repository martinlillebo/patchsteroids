import { FULL_WORLD, type World } from "../game/world.ts";
import { drawSprite, type Sprite } from "./sprites.ts";

const MAX_PARTICLES = 200;
const DRAG = 2.2;

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  sprite: string;
}

/** Sparks from a fixed pool; new bursts reuse the oldest sparks when the pool is full. */
export class Sparks {
  private pool: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 1,
    sprite: "",
  }));
  private cursor = 0;
  /** The area sparks wrap around. */
  world: World = FULL_WORLD;

  burst(x: number, y: number, sprite: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor]!;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * s;
      p.vy = Math.sin(angle) * s;
      p.age = 0;
      p.life = 0.35 + Math.random() * 0.45;
      p.sprite = sprite;
    }
  }

  update(dt: number): void {
    const drag = Math.exp(-DRAG * dt);
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.vx *= drag;
      p.vy *= drag;
      const { width, height } = this.world;
      p.x = (p.x + p.vx * dt + width) % width;
      p.y = (p.y + p.vy * dt + height) % height;
    }
  }

  draw(ctx: CanvasRenderingContext2D, sprites: Record<string, Sprite>): void {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.pool) {
      if (!p.active) continue;
      const sprite = sprites[p.sprite];
      if (sprite) drawSprite(ctx, sprite, p.x, p.y, 1 - p.age / p.life);
    }
    ctx.restore();
  }

  clear(): void {
    for (const p of this.pool) p.active = false;
  }
}

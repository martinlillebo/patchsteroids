import { roster, text } from "../content.ts";
import { VULNERABILITY_RADIUS } from "../game/game.ts";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../game/world.ts";
import { glowText, strokeGlow } from "./glow.ts";
import { colours, FONT, severityColours } from "./palette.ts";
import type { Renderer } from "./scene.ts";
import { flamePath, satellitePath, vulnerabilityPath } from "./shapes.ts";
import { drawSprite } from "./sprites.ts";

const SAT = { x: 470, y: 470 };
const CYCLE = 5;
const CRITICAL_SPEED = 210;
const ERRATUM_SPEED = 950;
const FIRE_AT = 2;

interface Star {
  x: number;
  y: number;
  speed: number;
}

function creditLines(credits: string): string[] {
  const sentences = credits.split(/(?<=\.) /);
  const half = Math.ceil(sentences.length / 2);
  return [sentences.slice(0, half).join(" "), sentences.slice(half).join(" ")];
}

function lumpyShape(seed: number): number[] {
  return Array.from({ length: 11 }, (_, i) => {
    const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return 0.78 + 0.3 * (n - Math.floor(n));
  });
}

/**
 * Looping title animation: stars stream past the Satellite, and every few seconds
 * a Critical drifts in and is patched into Follow-ups.
 */
export class TitleAnimation {
  private stars: Star[] = Array.from({ length: 110 }, () => ({
    x: Math.random() * WORLD_WIDTH,
    y: Math.random() * WORLD_HEIGHT,
    speed: 40 + Math.random() * 260,
  }));
  private t = 3.2; // the still frame (reduced motion) shows the Follow-ups just after a patch
  private cycle = 0;
  private sparked = false;

  update(dt: number): void {
    for (const s of this.stars) {
      s.x -= s.speed * dt;
      if (s.x < 0) {
        s.x += WORLD_WIDTH;
        s.y = Math.random() * WORLD_HEIGHT;
      }
    }
    this.t += dt;
    if (this.t >= CYCLE) {
      this.t -= CYCLE;
      this.cycle += 1;
      this.sparked = false;
    }
  }

  draw(renderer: Renderer, best: number, touch: boolean, still: boolean): void {
    const ctx = renderer.view.ctx;
    const ui = renderer.view.ui;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const s of this.stars) drawSprite(ctx, renderer.sprites.star!, s.x, s.y, 0.25 + s.speed / 400);
    ctx.restore();

    const sat = new Path2D();
    satellitePath(sat, SAT.x, SAT.y, 0, 1.6);
    flamePath(sat, SAT.x, SAT.y, 0, still ? 12 : 8 + Math.random() * 10, 1.6);
    strokeGlow(ctx, sat, colours.satellite);

    this.drawPatchCycle(renderer, still);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 104px ${FONT}`;
    glowText(ctx, text.title, WORLD_WIDTH / 2, 230, colours.satellite);

    ctx.font = `500 26px ${FONT}`;
    const blink = still || Math.floor(performance.now() / 600) % 2 === 0;
    glowText(ctx, text.start, WORLD_WIDTH / 2, 660, colours.text, blink ? 1 : 0.45);
    ctx.font = `400 ${17 * ui}px ${FONT}`;
    glowText(ctx, touch ? text.controlsTouch : text.controlsKeyboard, WORLD_WIDTH / 2, 700 + 6 * ui, colours.dim);
    glowText(ctx, text.best(best), WORLD_WIDTH / 2, 720 + 20 * ui, colours.dim);

    ctx.font = `400 ${13 * ui}px ${FONT}`;
    ctx.fillStyle = colours.dim;
    const lines = ui > 1.2 ? text.credits.split(/(?<=\.) /) : creditLines(text.credits);
    lines.forEach((line, i) => {
      ctx.fillText(line, WORLD_WIDTH / 2, WORLD_HEIGHT - 18 - (lines.length - 1 - i) * 22 * ui);
    });
  }

  private drawPatchCycle(renderer: Renderer, still: boolean): void {
    const ctx = renderer.view.ctx;
    const entry = roster[this.cycle % roster.length]!;
    const shape = lumpyShape(this.cycle + 1);
    const t = this.t;
    const criticalX = (t: number) => WORLD_WIDTH + 90 - CRITICAL_SPEED * t;
    const nose = SAT.x + 28;
    const erratumX = (t: number) => nose + ERRATUM_SPEED * (t - FIRE_AT);
    // Solve for the moment the Erratum reaches the Critical's edge.
    const hitAt = (WORLD_WIDTH + 90 - VULNERABILITY_RADIUS.Critical - nose + ERRATUM_SPEED * FIRE_AT) / (ERRATUM_SPEED + CRITICAL_SPEED);
    const hitX = criticalX(hitAt);

    if (t < hitAt) {
      const path = new Path2D();
      vulnerabilityPath(path, criticalX(t), SAT.y, t * 0.3, VULNERABILITY_RADIUS.Critical, shape);
      strokeGlow(ctx, path, severityColours.Critical);
      ctx.font = `600 15px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      glowText(ctx, entry.name, criticalX(t), SAT.y - 9, severityColours.Critical);
      ctx.font = `500 11px ${FONT}`;
      glowText(ctx, entry.cve, criticalX(t), SAT.y + 10, severityColours.Critical, 0.85);
      if (t >= FIRE_AT) renderer.drawErratum(erratumX(t), SAT.y, 0);
      return;
    }

    if (!this.sparked && !still) {
      renderer.sparks.burst(hitX, SAT.y, "Critical", 16, 260);
      this.sparked = true;
    }
    const since = t - hitAt;
    const fade = Math.max(0, 1 - since / 2.2);
    const path = new Path2D();
    for (const dir of [-1, 1]) {
      vulnerabilityPath(
        path,
        hitX + since * 120,
        SAT.y + dir * since * 90,
        since * dir,
        VULNERABILITY_RADIUS.Important,
        lumpyShape(this.cycle * 3 + dir),
      );
    }
    strokeGlow(ctx, path, severityColours.Important, fade);
    const related = entry.related.filter((r) => r.severity === "Important");
    ctx.font = `500 12px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [-1, 1].forEach((dir, i) => {
      const label = related.length > 0 ? related[i % related.length]!.cve : text.followUpLabel(entry.name);
      const y = SAT.y + dir * since * 90 + VULNERABILITY_RADIUS.Important + 12;
      glowText(ctx, label, hitX + since * 120, y, severityColours.Important, fade * 0.9);
    });
  }
}

export function drawDim(ctx: CanvasRenderingContext2D, alpha: number): void {
  ctx.fillStyle = `rgba(2, 4, 8, ${alpha})`;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
}

export function drawPause(ctx: CanvasRenderingContext2D, ui: number): void {
  drawDim(ctx, 0.6);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 40px ${FONT}`;
  glowText(ctx, text.pause, WORLD_WIDTH / 2, WORLD_HEIGHT / 2, colours.text);
  ctx.font = `400 ${16 * ui}px ${FONT}`;
  glowText(ctx, text.pauseResume, WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 44, colours.dim);
}

export function drawGameOver(ctx: CanvasRenderingContext2D, score: number, best: number, newBest: boolean, ready: boolean): void {
  drawDim(ctx, 0.72);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const x = 160;
  let y = 360;
  ctx.font = `500 22px ${FONT}`;
  glowText(ctx, text.panic, x, y, colours.text);
  y += 34;
  glowText(ctx, text.panicEnd, x, y, colours.text);
  y += 58;
  ctx.font = `500 26px ${FONT}`;
  const scoreLine = text.finalScore(score, best);
  glowText(ctx, scoreLine, x, y, colours.text);
  if (newBest) {
    const w = ctx.measureText(scoreLine).width;
    ctx.font = `600 18px ${FONT}`;
    glowText(ctx, text.newBest, x + w + 20, y - 2, colours.ok);
  }
  y += 52;
  ctx.font = `400 20px ${FONT}`;
  glowText(ctx, text.reboot, x, y, colours.dim, ready ? 1 : 0.3);
}

export function drawRotateHint(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.width / 500, canvas.height / 300);
  ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 28px ${FONT}`;
  glowText(ctx, text.rotate, 0, 0, colours.satellite);
}

export function drawJoystick(ctx: CanvasRenderingContext2D, origin: { x: number; y: number }, knob: { x: number; y: number }, radius: number): void {
  const ring = new Path2D();
  ring.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
  const k = new Path2D();
  k.arc(knob.x, knob.y, radius * 0.38, 0, Math.PI * 2);
  strokeGlow(ctx, ring, colours.dim, 0.5);
  strokeGlow(ctx, k, colours.satellite, 0.5);
}

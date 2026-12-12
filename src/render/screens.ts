import { roster, text } from "../content.ts";
import { ERRATUM_SPEED, VULNERABILITY_RADIUS, type Game } from "../game/game.ts";
import { glowText, strokeGlow } from "./glow.ts";
import { colours, FONT, severityColours } from "./palette.ts";
import { MIN_PX, type Renderer } from "./scene.ts";
import { flamePath, satellitePath, vulnerabilityPath } from "./shapes.ts";
import { drawSprite } from "./sprites.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./view.ts";

const SAT = { x: 470, y: 470 };
const CYCLE = 5;
const CRITICAL_SPEED = 210;
const FIRE_AT = 2;

interface Star {
  x: number;
  y: number;
  speed: number;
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
    x: Math.random() * SCREEN_WIDTH,
    y: Math.random() * SCREEN_HEIGHT,
    speed: 40 + Math.random() * 260,
  }));
  private t = 3.2; // the still frame (reduced motion) shows the Follow-ups just after a patch
  private cycle = 0;
  private sparked = false;

  update(dt: number): void {
    for (const s of this.stars) {
      s.x -= s.speed * dt;
      if (s.x < 0) {
        s.x += SCREEN_WIDTH;
        s.y = Math.random() * SCREEN_HEIGHT;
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
    glowText(ctx, text.title, SCREEN_WIDTH / 2, 230, colours.satellite);

    ctx.font = `500 ${26 * Math.min(ui, 1.4)}px ${FONT}`;
    const blink = still || Math.floor(performance.now() / 600) % 2 === 0;
    glowText(ctx, text.start, SCREEN_WIDTH / 2, 660, colours.text, blink ? 1 : 0.45);
    ctx.font = `400 ${17 * ui}px ${FONT}`;
    glowText(ctx, touch ? text.controlsTouch : text.controlsKeyboard, SCREEN_WIDTH / 2, 692 + 14 * ui, colours.dim);
    glowText(ctx, text.best(best), SCREEN_WIDTH / 2, 706 + 36 * ui, colours.dim);
  }

  private drawPatchCycle(renderer: Renderer, still: boolean): void {
    const ctx = renderer.view.ctx;
    const entry = roster[this.cycle % roster.length]!;
    const shape = lumpyShape(this.cycle + 1);
    const t = this.t;
    const criticalX = (t: number) => SCREEN_WIDTH + 90 - CRITICAL_SPEED * t;
    const nose = SAT.x + 28;
    const erratumX = (t: number) => nose + ERRATUM_SPEED * (t - FIRE_AT);
    // Solve for the moment the Erratum reaches the Critical's edge.
    const hitAt =
      (SCREEN_WIDTH + 90 - VULNERABILITY_RADIUS.Critical - nose + ERRATUM_SPEED * FIRE_AT) /
      (ERRATUM_SPEED + CRITICAL_SPEED);
    const hitX = criticalX(hitAt);

    if (t < hitAt) {
      const path = new Path2D();
      vulnerabilityPath(path, criticalX(t), SAT.y, t * 0.3, VULNERABILITY_RADIUS.Critical, shape);
      strokeGlow(ctx, path, severityColours.Critical);
      const nameSize = renderer.readable(15, MIN_PX.name, 1);
      const cveSize = renderer.readable(11, MIN_PX.cve, 1);
      ctx.font = `600 ${nameSize}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      glowText(ctx, entry.name, criticalX(t), SAT.y - nameSize * 0.6, severityColours.Critical);
      ctx.font = `500 ${cveSize}px ${FONT}`;
      glowText(ctx, entry.cve, criticalX(t), SAT.y + cveSize * 0.9, severityColours.Critical, 0.85);
      if (t >= FIRE_AT) renderer.drawErratum(erratumX(t), SAT.y, 0, erratumX(t) - nose);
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
    const size = renderer.readable(12, MIN_PX.followUp, 1);
    ctx.font = `500 ${size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [-1, 1].forEach((dir, i) => {
      const label = related.length > 0 ? related[i % related.length]!.cve : text.followUpLabel(entry.name);
      const y = SAT.y + dir * since * 90 + VULNERABILITY_RADIUS.Important + size * 0.5 + 6;
      glowText(ctx, label, hitX + since * 120, y, severityColours.Important, fade * 0.9);
    });
  }
}

export function drawDim(ctx: CanvasRenderingContext2D, alpha: number): void {
  ctx.fillStyle = `rgba(2, 4, 8, ${alpha})`;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
}

export function drawPause(ctx: CanvasRenderingContext2D, ui: number): void {
  drawDim(ctx, 0.6);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 ${40 * Math.min(ui, 1.4)}px ${FONT}`;
  glowText(ctx, text.pause, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2, colours.text);
  ctx.font = `400 ${16 * ui}px ${FONT}`;
  glowText(ctx, text.pauseResume, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 28 + 16 * ui, colours.dim);
}

export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  game: Game,
  best: number,
  newBest: boolean,
  ready: boolean,
  ui: number,
): void {
  const score = game.score;
  drawDim(ctx, 0.72);
  ctx.save();
  // Laid out for 1280 units from x = 160 and 178 units from y = 360; scaled up on small screens.
  ctx.translate(Math.max(48, (SCREEN_WIDTH - 1280 * ui) / 2), SCREEN_HEIGHT / 2 - 90 * ui);
  ctx.scale(ui, ui);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const x = 0;
  let y = 0;
  ctx.font = `500 22px ${FONT}`;
  glowText(ctx, text.panic, x, y, colours.text);
  y += 34;
  glowText(ctx, text.panicEnd, x, y, colours.text);
  y += 34;
  ctx.font = `400 18px ${FONT}`;
  glowText(ctx, text.panicStats(game.stats.seconds, game.stats.patched, game.stats.fridays), x, y, colours.dim);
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
  ctx.restore();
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

export function drawJoystick(
  ctx: CanvasRenderingContext2D,
  origin: { x: number; y: number },
  knob: { x: number; y: number },
  radius: number,
  intensity = 0.5,
): void {
  const ring = new Path2D();
  ring.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
  const k = new Path2D();
  k.arc(knob.x, knob.y, radius * 0.38, 0, Math.PI * 2);
  strokeGlow(ctx, ring, colours.dim, intensity);
  strokeGlow(ctx, k, colours.satellite, intensity);
}

export interface HintOptions {
  learned: { steer: boolean; fire: boolean };
  touch: boolean;
  ui: number;
  /** Seconds, for the pulse. */
  time: number;
  joystickRadius: number;
}

const STEER_HINT = { x: 300, y: 690 };
const FIRE_HINT = { x: SCREEN_WIDTH - 300, y: 690 };

/**
 * Shows each control the player hasn't used yet. On touch screens, a ghost joystick on the left and a
 * pulsing fire zone on the right; on keyboards, the keys at the bottom.
 */
export function drawControlHints(ctx: CanvasRenderingContext2D, options: HintOptions): void {
  const { learned, touch, ui, time, joystickRadius: radius } = options;
  if (learned.steer && learned.fire) return;
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 ${17 * ui}px ${FONT}`;

  if (!touch) {
    const lines = [learned.steer ? null : text.hintSteerKeys, learned.fire ? null : text.hintFireKeys];
    let y = SCREEN_HEIGHT - 36;
    for (const line of lines.reverse()) {
      if (!line) continue;
      glowText(ctx, line, SCREEN_WIDTH / 2, y, line === text.hintFireKeys ? colours.errata : colours.text, pulse);
      y -= 30 * ui;
    }
    return;
  }

  const labelY = (y: number) => y - radius - 22;
  if (!learned.steer) {
    // The knob circles inside the ring, as a thumb would move it.
    const knob = {
      x: STEER_HINT.x + Math.cos(time * 1.6) * radius * 0.55,
      y: STEER_HINT.y + Math.sin(time * 1.6) * radius * 0.55,
    };
    drawJoystick(ctx, STEER_HINT, knob, radius, 0.45);
    glowText(ctx, text.hintSteerTouch, STEER_HINT.x, labelY(STEER_HINT.y), colours.text, 0.85);
  }
  if (!learned.fire) {
    const ring = new Path2D();
    ring.arc(FIRE_HINT.x, FIRE_HINT.y, radius, 0, Math.PI * 2);
    const core = new Path2D();
    core.arc(FIRE_HINT.x, FIRE_HINT.y, radius * (0.25 + 0.15 * pulse), 0, Math.PI * 2);
    strokeGlow(ctx, ring, colours.errata, 0.35 + 0.3 * pulse);
    strokeGlow(ctx, core, colours.errata, 0.5 * pulse);
    glowText(ctx, text.hintFireTouch, FIRE_HINT.x, labelY(FIRE_HINT.y), colours.errata, pulse);
  }
}

import { friday as fridayText, text, type Severity } from "../content.ts";
import { ESCALATION_RADIUS, FRIDAY_RADIUS, SATELLITE_RADIUS, VULNERABILITY_RADIUS, type Game } from "../game/game.ts";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../game/world.ts";
import { glowText, strokeGlow } from "./glow.ts";
import { LabelCache } from "./labels.ts";
import { colours, FONT, severityColours } from "./palette.ts";
import { Sparks } from "./particles.ts";
import {
  capsulePath,
  envelopePath,
  flamePath,
  pauseIconPath,
  satellitePath,
  saucerPath,
  speakerPath,
  vulnerabilityPath,
} from "./shapes.ts";
import { bakeDot, drawSprite, type Sprite } from "./sprites.ts";
import type { View } from "./view.ts";

const SEVERITY_ORDER: Severity[] = ["Moderate", "Important", "Critical"];
const SATELLITE_SCALE = 1.2;
const ROUND_SECONDS = 2.2;
export const PAUSE_BUTTON = { x: WORLD_WIDTH / 2 - 40, y: 44, size: 44 };
export const SOUND_BUTTON = { x: WORLD_WIDTH / 2 + 40, y: 44, size: 44 };

export function hitsButton(button: { x: number; y: number; size: number }, pos: { x: number; y: number }): boolean {
  return Math.abs(pos.x - button.x) < button.size / 2 + 8 && Math.abs(pos.y - button.y) < button.size / 2 + 8;
}

/** Calls draw for the object and for each wrapped copy that overlaps the play area. */
function wrapped(x: number, y: number, r: number, draw: (x: number, y: number) => void): void {
  const xs = [x];
  const ys = [y];
  if (x < r) xs.push(x + WORLD_WIDTH);
  if (x > WORLD_WIDTH - r) xs.push(x - WORLD_WIDTH);
  if (y < r) ys.push(y + WORLD_HEIGHT);
  if (y > WORLD_HEIGHT - r) ys.push(y - WORLD_HEIGHT);
  for (const wx of xs) for (const wy of ys) draw(wx, wy);
}

export class Renderer {
  readonly sparks = new Sparks();
  sprites: Record<string, Sprite> = {};
  private background: HTMLCanvasElement | null = null;
  private time = 0;
  private round: { text: string; age: number } | null = null;
  private labels: LabelCache;

  constructor(readonly view: View) {
    this.labels = new LabelCache(view.scale);
    this.bake();
  }

  /** Re-bakes the background and glow sprites for the current resolution. */
  bake(): void {
    const { scale } = this.view;
    const bg = document.createElement("canvas");
    bg.width = this.view.canvas.width;
    bg.height = this.view.canvas.height;
    const b = bg.getContext("2d")!;
    b.setTransform(scale, 0, 0, scale, 0, 0);
    b.fillStyle = colours.background;
    b.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    b.strokeStyle = colours.grid;
    b.lineWidth = 1;
    b.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 50) {
      b.moveTo(x, 0);
      b.lineTo(x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 50) {
      b.moveTo(0, y);
      b.lineTo(WORLD_WIDTH, y);
    }
    b.stroke();
    this.background = bg;
    this.labels = new LabelCache(scale);

    this.sprites = {
      erratumHead: bakeDot(colours.errata, 2.4, 5, scale),
      escalation: bakeDot(colours.friday, 2.2, 6, scale),
      Critical: bakeDot(severityColours.Critical, 1.6, 4, scale),
      Important: bakeDot(severityColours.Important, 1.6, 4, scale),
      Moderate: bakeDot(severityColours.Moderate, 1.6, 4, scale),
      satellite: bakeDot(colours.satellite, 1.8, 4, scale),
      friday: bakeDot(colours.friday, 1.8, 4, scale),
      star: bakeDot("#9fb8d0", 1, 2, scale),
    };
  }

  showRound(wave: number): void {
    this.round = { text: text.round(wave), age: 0 };
  }

  /** Advances effects that belong to play, so they hold still while paused. */
  update(dt: number): void {
    this.sparks.update(dt);
    if (this.round) {
      this.round.age += dt;
      if (this.round.age > ROUND_SECONDS) this.round = null;
    }
  }

  reset(): void {
    this.sparks.clear();
    this.round = null;
  }

  begin(dt: number): CanvasRenderingContext2D {
    this.time += dt;
    const { ctx, scale } = this.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (this.background) ctx.drawImage(this.background, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return ctx;
  }

  drawGame(game: Game, best: number, showPauseButton: boolean): void {
    const ctx = this.view.ctx;
    this.drawVulnerabilities(game);
    this.drawSatellite(game);
    this.drawFriday(game);
    this.drawErrata(game);
    this.sparks.draw(ctx, this.sprites);
    this.drawMessages(game);
    this.drawRound();
    this.drawHud(game, best, showPauseButton);
  }

  private drawRound(): void {
    if (!this.round) return;
    const ctx = this.view.ctx;
    const { age } = this.round;
    const alpha = Math.min(age / 0.15, 1, (ROUND_SECONDS - age) / 0.7);
    ctx.font = `700 96px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    glowText(ctx, this.round.text, WORLD_WIDTH / 2, 280 - age * 10, colours.text, Math.max(0, alpha));
  }

  drawSoundButton(muted: boolean): void {
    const icon = new Path2D();
    speakerPath(icon, SOUND_BUTTON.x, SOUND_BUTTON.y, SOUND_BUTTON.size * 0.6, muted);
    strokeGlow(this.view.ctx, icon, colours.dim, 0.8);
  }

  private drawVulnerabilities(game: Game): void {
    const ctx = this.view.ctx;
    for (const severity of SEVERITY_ORDER) {
      const path = new Path2D();
      const r = VULNERABILITY_RADIUS[severity];
      for (const v of game.vulnerabilities) {
        if (v.severity !== severity) continue;
        wrapped(v.pos.x, v.pos.y, r * 1.1, (x, y) => vulnerabilityPath(path, x, y, v.angle, r, v.shape));
      }
      strokeGlow(ctx, path, severityColours[severity]);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const v of game.vulnerabilities) {
      if (!v.label) continue;
      const colour = severityColours[v.severity];
      const r = VULNERABILITY_RADIUS[v.severity];
      // Follow-up names are too wide for their outlines, so they hang underneath.
      wrapped(v.pos.x, v.pos.y, r + 60, (x, y) => {
        if (v.severity === "Critical") {
          this.labels.draw(ctx, v.label!, { weight: 600, size: v.terminal ? 12.5 : 15, colour }, x, y - 9, "center");
          if (v.sublabel)
            this.labels.draw(
              ctx,
              v.sublabel,
              { weight: 500, size: v.terminal ? 13 : 11, colour },
              x,
              y + 10,
              "center",
              0.85,
            );
        } else if (v.terminal) {
          this.labels.draw(ctx, v.label!, { weight: 700, size: Math.round(r * 0.8), colour }, x, y + 1, "center");
        } else {
          const size = v.severity === "Important" ? 12 : 11;
          this.labels.draw(ctx, v.label!, { weight: 500, size, colour }, x, y + r + 12, "center", 0.9);
        }
      });
    }
  }

  private drawSatellite(game: Game): void {
    const ctx = this.view.ctx;
    const sat = game.satellite;
    const path = new Path2D();
    if (sat) {
      wrapped(sat.pos.x, sat.pos.y, SATELLITE_RADIUS + 12, (x, y) => {
        satellitePath(path, x, y, sat.heading, SATELLITE_SCALE);
        if (sat.thrusting) flamePath(path, x, y, sat.heading, 8 + Math.random() * 9, SATELLITE_SCALE);
      });
      strokeGlow(ctx, path, colours.satellite);
    } else if (game.notice) {
      // The Capsule waiting to be promoted, blinking at the centre.
      satellitePath(path, WORLD_WIDTH / 2, WORLD_HEIGHT / 2, -Math.PI / 2, SATELLITE_SCALE);
      strokeGlow(ctx, path, colours.satellite, 0.25 + 0.2 * Math.sin(this.time * 6));
    }
  }

  private drawFriday(game: Game): void {
    const ctx = this.view.ctx;
    const path = new Path2D();
    const friday = game.friday;
    if (friday) {
      wrapped(friday.pos.x, friday.pos.y, FRIDAY_RADIUS + 4, (x, y) => saucerPath(path, x, y));
    }
    for (const e of game.escalations) {
      wrapped(e.pos.x, e.pos.y, ESCALATION_RADIUS + 2, (x, y) => envelopePath(path, x, y));
    }
    strokeGlow(ctx, path, colours.friday);
    const question = { weight: 500, size: 15 * this.view.ui, colour: colours.friday };
    for (const e of game.escalations) {
      // Write the question on whichever side of the envelope has room.
      const right = e.pos.x + 15 + this.labels.width(e.question, question) < WORLD_WIDTH - 8;
      this.labels.draw(
        ctx,
        e.question,
        question,
        right ? e.pos.x + 15 : e.pos.x - 15,
        e.pos.y + 1,
        right ? "left" : "right",
        0.9,
      );
    }
    if (friday) {
      const y = friday.pos.y < 60 ? friday.pos.y + 32 : friday.pos.y - 28;
      this.labels.draw(
        ctx,
        fridayText.label,
        { weight: 500, size: 13, colour: colours.friday },
        friday.pos.x,
        y,
        "center",
      );
    }
  }

  private drawErrata(game: Game): void {
    for (const e of game.errata) {
      const course = Math.atan2(e.vel.y, e.vel.x);
      // Fade the word in as it clears the Satellite's nose.
      const alpha = Math.min(1, e.travelled / 60);
      wrapped(e.pos.x, e.pos.y, 60, (x, y) => this.drawErratum(x, y, course, alpha));
    }
  }

  /** An Erratum is the word itself, trailing its course, with a bright head where it hits. */
  drawErratum(x: number, y: number, course: number, alpha = 1): void {
    const ctx = this.view.ctx;
    // Keep the word upright: when flying leftward, flip it and anchor it at the other end.
    const flipped = Math.abs(course) > Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(flipped ? course + Math.PI : course);
    const style = { weight: 600, size: 12, colour: colours.errata };
    this.labels.draw(ctx, text.erratum, style, flipped ? 5 : -5, 0, flipped ? "left" : "right", alpha);
    ctx.globalCompositeOperation = "lighter";
    drawSprite(ctx, this.sprites.erratumHead!, 0, 0);
    ctx.restore();
  }

  private drawMessages(game: Game): void {
    const ctx = this.view.ctx;
    const ui = this.view.ui;
    ctx.font = `500 ${17 * ui}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const toneColour = { grey: colours.grey, magenta: colours.friday, cyan: colours.satellite };
    for (const m of game.messages) {
      const t = m.age / m.ttl;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const half = ctx.measureText(m.text).width / 2;
      const x = Math.min(Math.max(m.pos.x, half + 12), WORLD_WIDTH - half - 12);
      const y = Math.min(Math.max(m.pos.y - m.age * 22, 20), WORLD_HEIGHT - 20);
      glowText(ctx, m.text, x, y, toneColour[m.tone], alpha);
    }
    if (game.notice) {
      ctx.font = `500 ${19 * ui}px ${FONT}`;
      glowText(ctx, game.notice, WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 70, colours.satellite);
    }
  }

  private drawHud(game: Game, best: number, showPauseButton: boolean): void {
    const ctx = this.view.ctx;
    const ui = this.view.ui;
    ctx.save();
    ctx.scale(ui, ui);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `600 32px ${FONT}`;
    glowText(ctx, text.hudScore(game.score), 32, 52, colours.text);
    ctx.font = `400 15px ${FONT}`;
    glowText(ctx, text.hudBest(Math.max(best, game.score)), 34, 76, colours.dim);

    const icons = new Path2D();
    const shown = Math.min(game.capsules, 10);
    for (let i = 0; i < shown; i++) capsulePath(icons, 44 + i * 24, 102, 18);
    strokeGlow(ctx, icons, colours.satellite, 0.8);
    if (game.capsules > shown) {
      ctx.font = `400 14px ${FONT}`;
      glowText(ctx, text.moreCapsules(game.capsules - shown), 44 + shown * 24, 108, colours.satellite);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(WORLD_WIDTH, 0);
    ctx.scale(ui, ui);
    this.drawBootLog(game);
    ctx.restore();

    if (showPauseButton) {
      const icon = new Path2D();
      pauseIconPath(icon, PAUSE_BUTTON.x, PAUSE_BUTTON.y, PAUSE_BUTTON.size * 0.6);
      strokeGlow(ctx, icon, colours.dim, 0.8);
    }
  }

  private drawBootLog(game: Game): void {
    const ctx = this.view.ctx;
    ctx.font = `400 14px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const x = -540;
    const prefixWidth = ctx.measureText(`${text.bootOk} `).width;
    game.bootLog.forEach((line, i) => {
      const y = 36 + i * 22;
      const alpha = line.age < 3 ? 1 : Math.max(0, 1 - (line.age - 3));
      const ok = line.status === "OK";
      const prefix = ok ? text.bootOk : text.bootFailed;
      // Colour only the status word, as systemd does.
      const inner = prefix.replace(/[[\] ]/g, "");
      const open = prefix.slice(0, prefix.indexOf(inner));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colours.text;
      ctx.fillText(open, x, y);
      const innerX = x + ctx.measureText(open).width;
      glowText(ctx, inner, innerX, y, ok ? colours.ok : colours.failed, alpha);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colours.text;
      ctx.fillText(prefix.slice(prefix.indexOf(inner) + inner.length), innerX + ctx.measureText(inner).width, y);
      ctx.fillText(line.text, x + prefixWidth, y);
      ctx.globalAlpha = 1;
    });
  }
}

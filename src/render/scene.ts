import { friday as fridayText, text, type Severity } from "../content.ts";
import { ESCALATION_RADIUS, FRIDAY_RADIUS, SATELLITE_RADIUS, VULNERABILITY_RADIUS, type Game } from "../game/game.ts";
import type { World } from "../game/world.ts";
import { glowText, strokeGlow } from "./glow.ts";
import { LabelCache } from "./labels.ts";
import { colours, FONT, severityColours } from "./palette.ts";
import { Sparks } from "./particles.ts";
import {
  capsulePath,
  envelopePath,
  flamePath,
  fridayPath,
  pauseIconPath,
  satellitePath,
  speakerPath,
  vulnerabilityPath,
} from "./shapes.ts";
import { bakeDot, drawSprite, type Sprite } from "./sprites.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH, type View } from "./view.ts";

const SEVERITY_ORDER: Severity[] = ["Moderate", "Important", "Critical"];
const SATELLITE_SCALE = 1.2;
const ROUND_SECONDS = 2.2;
export const PAUSE_BUTTON = { x: SCREEN_WIDTH / 2 - 40, y: 44, size: 44 };
export const SOUND_BUTTON = { x: SCREEN_WIDTH / 2 + 40, y: 44, size: 44 };
/** Room the Boot log keeps from the screen edge and the buttons. */
const BOOT_LOG_MARGIN = 24;

/** Smallest on-screen size, in CSS pixels, for each kind of text in the play area. */
export const MIN_PX = {
  name: 13,
  cve: 10.5,
  followUp: 11,
  erratum: 10,
  friday: 11,
  question: 12,
  message: 12.5,
  notice: 13,
} as const;

export function hitsButton(button: { x: number; y: number; size: number }, pos: { x: number; y: number }): boolean {
  return Math.abs(pos.x - button.x) < button.size / 2 + 8 && Math.abs(pos.y - button.y) < button.size / 2 + 8;
}

/** Calls draw for the object and for each wrapped copy that overlaps the play area. */
function wrapped(world: World, x: number, y: number, r: number, draw: (x: number, y: number) => void): void {
  const { width, height } = world;
  const xs = [x];
  const ys = [y];
  if (x < r) xs.push(x + width);
  if (x > width - r) xs.push(x - width);
  if (y < r) ys.push(y + height);
  if (y > height - r) ys.push(y - height);
  for (const wx of xs) for (const wy of ys) draw(wx, wy);
}

/** Splits text at spaces into lines no wider than maxWidth in the current font. */
function wrapWords(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export class Renderer {
  readonly sparks = new Sparks();
  sprites: Record<string, Sprite> = {};
  private background: HTMLCanvasElement | null = null;
  private time = 0;
  private round: { text: string; age: number } | null = null;
  private labels: LabelCache;
  /** Screen units per play-area unit; 1 on the title screen. */
  private zoom = 1;

  constructor(readonly view: View) {
    this.labels = new LabelCache(view.scale);
    this.bake();
  }

  /** Draws play in this area from now on, scaled to fill the screen. */
  setWorld(world: World): void {
    this.sparks.world = world;
    const zoom = SCREEN_WIDTH / world.width;
    if (zoom !== this.zoom) {
      this.zoom = zoom;
      this.bake();
    }
  }

  /** A text size, enlarged where needed to show at least minPx CSS pixels; zoom 1 is screen units. */
  readable(size: number, minPx: number, zoom = this.zoom): number {
    const cssPerUnit = this.view.cssScale * zoom;
    return Math.max(size, Math.ceil((minPx / cssPerUnit) * 2) / 2);
  }

  /** Re-bakes the background, labels and glow sprites for the current resolution and zoom. */
  bake(): void {
    const { scale } = this.view;
    // Labels and sprites are drawn inside the zoomed play area, so they are baked at its resolution.
    const detail = scale * this.zoom;
    const bg = document.createElement("canvas");
    bg.width = this.view.canvas.width;
    bg.height = this.view.canvas.height;
    const b = bg.getContext("2d")!;
    b.setTransform(scale, 0, 0, scale, 0, 0);
    b.fillStyle = colours.background;
    b.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    b.strokeStyle = colours.grid;
    b.lineWidth = 1;
    b.beginPath();
    for (let x = 0; x <= SCREEN_WIDTH; x += 50) {
      b.moveTo(x, 0);
      b.lineTo(x, SCREEN_HEIGHT);
    }
    for (let y = 0; y <= SCREEN_HEIGHT; y += 50) {
      b.moveTo(0, y);
      b.lineTo(SCREEN_WIDTH, y);
    }
    b.stroke();
    this.background = bg;
    this.labels = new LabelCache(detail);

    this.sprites = {
      erratumHead: bakeDot(colours.errata, 2.4, 5, detail),
      escalation: bakeDot(colours.friday, 2.2, 6, detail),
      Critical: bakeDot(severityColours.Critical, 1.6, 4, detail),
      Important: bakeDot(severityColours.Important, 1.6, 4, detail),
      Moderate: bakeDot(severityColours.Moderate, 1.6, 4, detail),
      satellite: bakeDot(colours.satellite, 1.8, 4, detail),
      friday: bakeDot(colours.friday, 1.8, 4, detail),
      star: bakeDot("#9fb8d0", 1, 2, detail),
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
    this.setWorld(game.world);
    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    this.drawVulnerabilities(game);
    this.drawSatellite(game);
    this.drawFriday(game);
    this.drawErrata(game);
    this.sparks.draw(ctx, this.sprites);
    this.drawMessages(game);
    ctx.restore();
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
    glowText(ctx, this.round.text, SCREEN_WIDTH / 2, 280 - age * 10, colours.text, Math.max(0, alpha));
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
        wrapped(game.world, v.pos.x, v.pos.y, r * 1.1, (x, y) => vulnerabilityPath(path, x, y, v.angle, r, v.shape));
      }
      strokeGlow(ctx, path, severityColours[severity]);
    }

    const nameSize = this.readable(15, MIN_PX.name);
    const terminalNameSize = this.readable(12.5, MIN_PX.name - 1);
    const cveSize = this.readable(11, MIN_PX.cve);
    const cvssSize = this.readable(13, MIN_PX.cve);
    for (const v of game.vulnerabilities) {
      if (!v.label) continue;
      const colour = severityColours[v.severity];
      const r = VULNERABILITY_RADIUS[v.severity];
      // Follow-up names are too wide for their outlines, so they hang underneath.
      wrapped(game.world, v.pos.x, v.pos.y, r + 100, (x, y) => {
        if (v.severity === "Critical") {
          const size = v.terminal ? terminalNameSize : nameSize;
          this.labels.draw(ctx, v.label!, { weight: 600, size, colour }, x, y - size * 0.6, "center");
          if (v.sublabel) {
            const subSize = v.terminal ? cvssSize : cveSize;
            const style = { weight: 500, size: subSize, colour };
            this.labels.draw(ctx, v.sublabel, style, x, y + subSize * 0.9, "center", 0.85);
          }
        } else if (v.terminal) {
          this.labels.draw(ctx, v.label!, { weight: 700, size: Math.round(r * 0.8), colour }, x, y + 1, "center");
        } else {
          const size = this.readable(v.severity === "Important" ? 12 : 11, MIN_PX.followUp);
          this.labels.draw(ctx, v.label!, { weight: 500, size, colour }, x, y + r + size * 0.5 + 6, "center", 0.9);
        }
      });
    }
  }

  private drawSatellite(game: Game): void {
    const ctx = this.view.ctx;
    const sat = game.satellite;
    const path = new Path2D();
    if (sat) {
      wrapped(game.world, sat.pos.x, sat.pos.y, SATELLITE_RADIUS + 12, (x, y) => {
        satellitePath(path, x, y, sat.heading, SATELLITE_SCALE);
        if (sat.thrusting) flamePath(path, x, y, sat.heading, 8 + Math.random() * 9, SATELLITE_SCALE);
      });
      strokeGlow(ctx, path, colours.satellite);
    } else if (game.notice) {
      // The Capsule waiting to be promoted, blinking at the centre.
      satellitePath(path, game.world.width / 2, game.world.height / 2, -Math.PI / 2, SATELLITE_SCALE);
      strokeGlow(ctx, path, colours.satellite, 0.25 + 0.2 * Math.sin(this.time * 6));
    }
  }

  private drawFriday(game: Game): void {
    const ctx = this.view.ctx;
    const path = new Path2D();
    const friday = game.friday;
    if (friday) {
      wrapped(game.world, friday.pos.x, friday.pos.y, FRIDAY_RADIUS + 4, (x, y) => fridayPath(path, x, y));
    }
    for (const e of game.escalations) {
      wrapped(game.world, e.pos.x, e.pos.y, ESCALATION_RADIUS + 2, (x, y) => envelopePath(path, x, y));
    }
    strokeGlow(ctx, path, colours.friday);
    const question = { weight: 500, size: this.readable(15, MIN_PX.question), colour: colours.friday };
    for (const e of game.escalations) {
      // Write the question on whichever side of the envelope has room.
      const right = e.pos.x + 15 + this.labels.width(e.question, question) < game.world.width - 8;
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
      const size = this.readable(13, MIN_PX.friday);
      const offset = 18 + size * 0.75;
      const y = friday.pos.y < 60 ? friday.pos.y + offset + 4 : friday.pos.y - offset;
      const style = { weight: 500, size, colour: colours.friday };
      this.labels.draw(ctx, fridayText.label, style, friday.pos.x, y, "center");
    }
  }

  private drawErrata(game: Game): void {
    for (const e of game.errata) {
      const course = Math.atan2(e.vel.y, e.vel.x);
      wrapped(game.world, e.pos.x, e.pos.y, 100, (x, y) => this.drawErratum(x, y, course, e.travelled));
    }
  }

  /**
   * An Erratum is the word itself, trailing its course, with a bright head where it hits. The word is cut
   * off where it was fired, travelled units back, so it grows out of the Satellite's dish instead of
   * trailing behind the Satellite.
   */
  drawErratum(x: number, y: number, course: number, travelled = Infinity): void {
    const ctx = this.view.ctx;
    // Keep the word upright: when flying leftward, flip it and anchor it at the other end.
    const flipped = Math.abs(course) > Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(flipped ? course + Math.PI : course);
    const style = { weight: 600, size: this.readable(12, MIN_PX.erratum), colour: colours.errata };
    const reach = this.labels.width(text.erratum, style) + 10;
    if (travelled < reach) {
      ctx.save();
      ctx.beginPath();
      if (flipped) ctx.rect(-reach, -reach, reach + travelled, reach * 2);
      else ctx.rect(-travelled, -reach, reach + travelled, reach * 2);
      ctx.clip();
    }
    this.labels.draw(ctx, text.erratum, style, flipped ? 5 : -5, 0, flipped ? "left" : "right");
    if (travelled < reach) ctx.restore();
    ctx.globalCompositeOperation = "lighter";
    drawSprite(ctx, this.sprites.erratumHead!, 0, 0);
    ctx.restore();
  }

  private drawMessages(game: Game): void {
    const ctx = this.view.ctx;
    const { width, height } = game.world;
    ctx.font = `500 ${this.readable(17, MIN_PX.message)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const toneColour = { grey: colours.grey, magenta: colours.friday, cyan: colours.satellite };
    for (const m of game.messages) {
      const t = m.age / m.ttl;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const half = ctx.measureText(m.text).width / 2;
      const x = Math.min(Math.max(m.pos.x, half + 12), width - half - 12);
      const y = Math.min(Math.max(m.pos.y - m.age * 22, 20), height - 20);
      glowText(ctx, m.text, x, y, toneColour[m.tone], alpha);
    }
    if (game.notice) {
      ctx.font = `500 ${this.readable(19, MIN_PX.notice)}px ${FONT}`;
      glowText(ctx, game.notice, width / 2, height / 2 + 70, colours.satellite);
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
    glowText(ctx, text.best(Math.max(best, game.score)), 34, 76, colours.dim);

    const icons = new Path2D();
    const shown = Math.min(game.capsules, 10);
    for (let i = 0; i < shown; i++) capsulePath(icons, 44 + i * 24, 102, 18);
    strokeGlow(ctx, icons, colours.satellite, 0.8);
    if (game.capsules > shown) {
      ctx.font = `400 14px ${FONT}`;
      glowText(ctx, text.moreCapsules(game.capsules - shown), 44 + shown * 24, 108, colours.satellite);
    }
    ctx.restore();

    // The Boot log keeps clear of the buttons at the top centre, wrapping long lines to fit.
    const left = Math.max(SCREEN_WIDTH - 540 * ui, SOUND_BUTTON.x + SOUND_BUTTON.size / 2 + BOOT_LOG_MARGIN);
    ctx.save();
    ctx.translate(left, 0);
    ctx.scale(ui, ui);
    this.drawBootLog(game, (SCREEN_WIDTH - left) / ui - BOOT_LOG_MARGIN);
    ctx.restore();

    if (showPauseButton) {
      const icon = new Path2D();
      pauseIconPath(icon, PAUSE_BUTTON.x, PAUSE_BUTTON.y, PAUSE_BUTTON.size * 0.6);
      strokeGlow(ctx, icon, colours.dim, 0.8);
    }
  }

  private drawBootLog(game: Game, maxWidth: number): void {
    const ctx = this.view.ctx;
    ctx.font = `400 14px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const x = 0;
    const prefixWidth = ctx.measureText(`${text.bootOk} `).width;
    let y = 36;
    for (const line of game.bootLog) {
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
      for (const part of wrapWords(ctx, line.text, maxWidth - prefixWidth)) {
        ctx.fillText(part, x + prefixWidth, y);
        y += 20;
      }
      y += 4;
      ctx.globalAlpha = 1;
    }
  }
}

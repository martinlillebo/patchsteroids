import {
  classics,
  friday as fridayText,
  roster,
  terminal2Shell,
  text,
  type RosterEntry,
  type Severity,
} from "../content.ts";
import { nextRandom } from "./random.ts";
import { FULL_WORLD, type World } from "./world.ts";

export const DT = 1 / 60;
const TURN_RATE = 4.5;
const THRUST = 600;
const DRAG = 0.45;
const MAX_SPEED = 560;
export const SATELLITE_RADIUS = 18;
const SATELLITE_HIT_RADIUS = 14;
const RESPAWN_DELAY = 1.5;
/** As a share of the play-area height. */
const RESPAWN_CLEARANCE = 1 / 5;
const FIRE_INTERVAL = 0.16 / 1.3;
const MAX_ERRATA = 5;
/** On the full play area; a smaller one scales it by width, so the word stays readable on phones. */
export const ERRATUM_SPEED = 950;
/** As a share of the play-area width. */
const ERRATUM_RANGE = 1;

export const VULNERABILITY_RADIUS: Record<Severity, number> = { Critical: 64, Important: 41, Moderate: 22 };
const VULNERABILITY_SPEED: Record<Severity, [number, number]> = {
  Critical: [35, 70],
  Important: [65, 120],
  Moderate: [100, 175],
};
const MESSAGE_SECONDS = 2;
const WAVE_FIRST = 4;
const WAVE_GROWTH = 1;
const WAVE_CAP = 10;
const WAVE_DELAY = 2;
const SPAWN_SAFE_DISTANCE = 260;
/** Range of a Vulnerability's lumpy outline, as multiples of its radius. */
const OUTLINE_MIN = 0.78;
const OUTLINE_MAX = 1.08;
/** How far past its outline a new Critical may sit from the edge. */
const EDGE_SPREAD = 40;
const TERMINAL2SHELL_CHANCE = 1 / 15;
const CLASSIC_CHANCE = 1 / 12;
const FRIDAY_INTERVAL = 30;
const FRIDAY_RUSH_INTERVAL = 15;
const FRIDAY_JITTER = 0.15;
export const FRIDAY_RADIUS = 30;
const FRIDAY_SPEED = 150;
const FRIDAY_DRIFT = 60;
const FRIDAY_FIRST_SHOT = 0.8;
const FRIDAY_FIRE_INTERVAL = 1.4;
const AIM_ERROR_START = 30;
const AIM_ERROR_BEST = 5;
const AIM_BEST_AT_SCORE = 40_000;
const ESCALATION_SPEED = 280;
/** As a share of the play-area width. */
const ESCALATION_RANGE = 1 / 2;
export const ESCALATION_RADIUS = 7;
const CAPSULE_EVERY = 10_000;
const POINTS: Record<Severity, number> = { Critical: 20, Important: 50, Moderate: 100 };
const FRIDAY_POINTS = 990;
const BOOT_LOG_LINES = 4;
const BOOT_LOG_SECONDS = 4;
const FOLLOW_UP: Record<Severity, Severity | null> = { Critical: "Important", Important: "Moderate", Moderate: null };

export interface Vec {
  x: number;
  y: number;
}

export interface Input {
  /** -1 turns anticlockwise, 1 clockwise (keyboard). */
  turn: -1 | 0 | 1;
  /** Heading to turn toward at the normal turning speed (touch), in radians. */
  targetHeading: number | null;
  thrust: boolean;
  fire: boolean;
}

export interface Satellite {
  pos: Vec;
  vel: Vec;
  heading: number;
  thrusting: boolean;
  fireCooldown: number;
}

export interface Erratum {
  pos: Vec;
  vel: Vec;
  travelled: number;
}

export interface Vulnerability {
  id: number;
  severity: Severity;
  pos: Vec;
  vel: Vec;
  angle: number;
  spin: number;
  /** Radius multipliers around the outline, giving each one its lumpy shape. */
  shape: number[];
  /** Roster name of the Critical it descends from, or Terminal2Shell. */
  origin: string;
  /** CVE named in the Boot log when patched. */
  cve: string | null;
  /** Its name: a roster name, a related CVE, a descent marker or a prompt character. */
  label: string | null;
  /** Smaller second line: a Critical's CVE, or Terminal2Shell's CVSS. */
  sublabel: string | null;
  terminal: boolean;
}

export interface Friday {
  pos: Vec;
  vel: Vec;
  fireIn: number;
  turnIn: number;
}

export interface Escalation {
  pos: Vec;
  vel: Vec;
  travelled: number;
  question: string;
}

export interface FloatingMessage {
  text: string;
  tone: "grey" | "magenta" | "cyan";
  pos: Vec;
  age: number;
  ttl: number;
}

export interface BootLogLine {
  status: "OK" | "FAILED";
  text: string;
  age: number;
}

export interface GameStats {
  patched: number;
  fridays: number;
  /** Game time until game over. */
  seconds: number;
}

export interface Game {
  world: World;
  rng: number;
  nextId: number;
  satellite: Satellite | null;
  capsules: number;
  score: number;
  errata: Erratum[];
  vulnerabilities: Vulnerability[];
  messages: FloatingMessage[];
  /** Text shown at the centre while a Capsule waits to be promoted. */
  notice: string | null;
  respawnIn: number;
  over: boolean;
  autoWaves: boolean;
  wave: number;
  nextWaveIn: number;
  clock: () => Date;
  friday: Friday | null;
  fridayIn: number;
  escalations: Escalation[];
  bootLog: BootLogLine[];
  stats: GameStats;
}

export interface GameOptions {
  seed: number;
  /** The full play area when left out. */
  world?: World;
  /** Sends Waves automatically; turned off to set up scenarios. */
  autoWaves?: boolean;
  /** The player's local clock, for the Friday rule. */
  clock?: () => Date;
}

export type GameEvent =
  | { type: "patched"; severity: Severity; pos: Vec }
  | { type: "fridayPatched"; pos: Vec }
  | { type: "satelliteLost"; pos: Vec }
  | { type: "gameOver" }
  | { type: "fired" }
  | { type: "capsuleProvisioned" }
  | { type: "waveStarted"; wave: number };

export function createGame(options: GameOptions): Game {
  const world = options.world ?? FULL_WORLD;
  const game: Game = {
    world,
    rng: options.seed | 0,
    nextId: 1,
    satellite: newSatellite(world),
    capsules: 2,
    score: 0,
    errata: [],
    vulnerabilities: [],
    messages: [],
    notice: null,
    respawnIn: 0,
    over: false,
    autoWaves: options.autoWaves ?? true,
    wave: 0,
    nextWaveIn: 0,
    clock: options.clock ?? (() => new Date()),
    friday: null,
    fridayIn: 0,
    escalations: [],
    bootLog: [],
    stats: { patched: 0, fridays: 0, seconds: 0 },
  };
  game.fridayIn = fridayInterval(game);
  return game;
}

export interface VulnerabilitySpec {
  severity: Severity;
  pos: Vec;
  /** Random drift at the Severity's speed when left out. */
  vel?: Vec;
  /** A roster name or Terminal2Shell; a random roster entry when left out. */
  origin?: string;
}

export function addVulnerability(game: Game, spec: VulnerabilitySpec): Vulnerability {
  const origin = spec.origin ?? pick(game, roster).name;
  const terminal = origin === terminal2Shell.name;
  const isCritical = spec.severity === "Critical";
  const entry = [...roster, ...classics].find((r) => r.name === origin);
  const cve = isCritical ? (entry?.cve ?? null) : relatedCve(game, entry, spec.severity);
  const points = 11;
  const shape = Array.from({ length: points }, () => OUTLINE_MIN + random(game) * (OUTLINE_MAX - OUTLINE_MIN));
  const v: Vulnerability = {
    id: game.nextId++,
    severity: spec.severity,
    pos: { ...spec.pos },
    vel: spec.vel ? { ...spec.vel } : randomVelocity(game, spec.severity),
    angle: random(game) * Math.PI * 2,
    spin: (random(game) - 0.5) * 0.8,
    shape,
    origin,
    cve,
    label: isCritical ? origin : terminal ? pick(game, terminal2Shell.prompts) : (cve ?? text.followUpLabel(origin)),
    sublabel: isCritical ? (terminal ? terminal2Shell.cvss : cve) : null,
    terminal,
  };
  game.vulnerabilities.push(v);
  return v;
}

function sendWaves(game: Game, events: GameEvent[]): void {
  if (!game.autoWaves || game.over || game.vulnerabilities.length > 0) return;
  game.nextWaveIn -= DT;
  if (game.nextWaveIn > 0) return;
  game.wave += 1;
  game.nextWaveIn = WAVE_DELAY;
  events.push({ type: "waveStarted", wave: game.wave });
  const full = Math.min(WAVE_FIRST + (game.wave - 1) * WAVE_GROWTH, WAVE_CAP);
  // A smaller play area gets proportionally fewer Criticals, so it isn't more crowded.
  const count = Math.max(1, Math.round((full * game.world.width) / FULL_WORLD.width));
  let terminalSent = false;
  let classicSent = false;
  let names: string[] = [];
  for (let i = 0; i < count; i++) {
    const terminal: boolean = !terminalSent && random(game) < TERMINAL2SHELL_CHANCE;
    terminalSent ||= terminal;
    const classic: boolean = !terminal && !classicSent && random(game) < CLASSIC_CHANCE;
    classicSent ||= classic;
    if (names.length === 0) names = roster.map((r) => r.name);
    const origin = terminal
      ? terminal2Shell.name
      : classic
        ? pick(game, classics).name
        : names.splice(Math.floor(random(game) * names.length), 1)[0];
    addVulnerability(game, { severity: "Critical", pos: edgePosition(game), origin });
  }
}

function fridayInterval(game: Game): number {
  const now = game.clock();
  const rush = now.getDay() === 5 && now.getHours() >= 16;
  const base = rush ? FRIDAY_RUSH_INTERVAL : FRIDAY_INTERVAL;
  return base * (1 + (random(game) * 2 - 1) * FRIDAY_JITTER);
}

function sendFriday(game: Game): void {
  if (game.over) return;
  game.fridayIn -= DT;
  if (game.fridayIn > 0 || game.friday) return;
  game.fridayIn = fridayInterval(game);
  const fromLeft = random(game) < 0.5;
  const { width, height } = game.world;
  game.friday = {
    pos: { x: fromLeft ? -FRIDAY_RADIUS : width + FRIDAY_RADIUS, y: 150 + random(game) * (height - 300) },
    vel: { x: fromLeft ? FRIDAY_SPEED : -FRIDAY_SPEED, y: 0 },
    fireIn: FRIDAY_FIRST_SHOT,
    turnIn: 0,
  };
}

function moveFriday(game: Game): void {
  const friday = game.friday;
  if (!friday) return;
  friday.turnIn -= DT;
  if (friday.turnIn <= 0) {
    friday.turnIn = 1 + random(game);
    friday.vel.y = (Math.floor(random(game) * 3) - 1) * FRIDAY_DRIFT;
  }
  friday.pos.x += friday.vel.x * DT;
  const { width, height } = game.world;
  friday.pos.y = (((friday.pos.y + friday.vel.y * DT) % height) + height) % height;
  const gone = friday.vel.x > 0 ? friday.pos.x > width + FRIDAY_RADIUS : friday.pos.x < -FRIDAY_RADIUS;
  if (gone) {
    game.friday = null;
    return;
  }
  friday.fireIn -= DT;
  const onScreen = friday.pos.x > 0 && friday.pos.x < width;
  if (friday.fireIn <= 0 && game.satellite && onScreen) {
    friday.fireIn = FRIDAY_FIRE_INTERVAL;
    escalate(game, friday, game.satellite);
  }
}

function escalate(game: Game, friday: Friday, sat: Satellite): void {
  const progress = Math.min(game.score / AIM_BEST_AT_SCORE, 1);
  const maxError = (AIM_ERROR_START + (AIM_ERROR_BEST - AIM_ERROR_START) * progress) * (Math.PI / 180);
  const aim = Math.atan2(sat.pos.y - friday.pos.y, sat.pos.x - friday.pos.x) + (random(game) * 2 - 1) * maxError;
  game.escalations.push({
    pos: { ...friday.pos },
    vel: { x: Math.cos(aim) * ESCALATION_SPEED, y: Math.sin(aim) * ESCALATION_SPEED },
    travelled: 0,
    question: pick(game, fridayText.questions),
  });
}

function moveEscalations(game: Game): void {
  for (const e of game.escalations) {
    e.pos.x += e.vel.x * DT;
    e.pos.y += e.vel.y * DT;
    e.travelled += ESCALATION_SPEED * DT;
    wrap(game.world, e.pos);
  }
  game.escalations = game.escalations.filter((e) => e.travelled < ESCALATION_RANGE * game.world.width);
}

/** A point just inside one of the screen edges, so a new Critical is fully visible. */
function edgePosition(game: Game): Vec {
  let pos: Vec = { x: 0, y: 0 };
  const { width, height } = game.world;
  for (let attempt = 0; attempt < 10; attempt++) {
    const inset = VULNERABILITY_RADIUS.Critical * OUTLINE_MAX + random(game) * EDGE_SPREAD;
    const side = Math.floor(random(game) * 4);
    const along = random(game);
    const x = inset + along * (width - 2 * inset);
    const y = inset + along * (height - 2 * inset);
    pos = [
      { x, y: inset },
      { x, y: height - inset },
      { x: inset, y },
      { x: width - inset, y },
    ][side]!;
    if (!game.satellite || distance(game.world, pos, game.satellite.pos) > SPAWN_SAFE_DISTANCE) break;
  }
  return pos;
}

function relatedCve(game: Game, entry: RosterEntry | undefined, severity: Severity): string | null {
  const matching = entry?.related.filter((r) => r.severity === severity) ?? [];
  return matching.length > 0 ? pick(game, matching).cve : null;
}

function randomVelocity(game: Game, severity: Severity): Vec {
  const [min, max] = VULNERABILITY_SPEED[severity];
  const speed = min + random(game) * (max - min);
  const dir = random(game) * Math.PI * 2;
  return { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed };
}

function random(game: Game): number {
  const [value, state] = nextRandom(game.rng);
  game.rng = state;
  return value;
}

function pick<T>(game: Game, items: readonly T[]): T {
  return items[Math.floor(random(game) * items.length)]!;
}

function newSatellite(world: World): Satellite {
  return {
    pos: { x: world.width / 2, y: world.height / 2 },
    vel: { x: 0, y: 0 },
    heading: -Math.PI / 2,
    thrusting: false,
    fireCooldown: 0,
  };
}

export function step(game: Game, input: Input): GameEvent[] {
  const events: GameEvent[] = [];
  if (!game.over) game.stats.seconds += DT;
  ageMessages(game);
  ageBootLog(game);
  promoteCapsule(game, events);
  sendWaves(game, events);
  sendFriday(game);
  moveEscalations(game);
  moveFriday(game);
  if (game.satellite) {
    steerSatellite(game.world, game.satellite, input);
    fire(game, game.satellite, input, events);
  }
  moveErrata(game);
  moveVulnerabilities(game);
  hitVulnerabilities(game, events);
  hitFriday(game, events);
  hitSatellite(game, events);
  return events;
}

function steerSatellite(world: World, sat: Satellite, input: Input): void {
  const maxTurn = TURN_RATE * DT;
  if (input.targetHeading !== null) {
    const diff = wrapAngle(input.targetHeading - sat.heading);
    sat.heading += Math.max(-maxTurn, Math.min(maxTurn, diff));
  } else {
    sat.heading += input.turn * maxTurn;
  }
  sat.heading = wrapAngle(sat.heading);

  sat.thrusting = input.thrust;
  if (input.thrust) {
    sat.vel.x += Math.cos(sat.heading) * THRUST * DT;
    sat.vel.y += Math.sin(sat.heading) * THRUST * DT;
  }
  const drag = Math.exp(-DRAG * DT);
  sat.vel.x *= drag;
  sat.vel.y *= drag;
  const speed = Math.hypot(sat.vel.x, sat.vel.y);
  if (speed > MAX_SPEED) {
    sat.vel.x *= MAX_SPEED / speed;
    sat.vel.y *= MAX_SPEED / speed;
  }
  sat.pos.x += sat.vel.x * DT;
  sat.pos.y += sat.vel.y * DT;
  wrap(world, sat.pos);
}

function fire(game: Game, sat: Satellite, input: Input, events: GameEvent[]): void {
  sat.fireCooldown = Math.max(0, sat.fireCooldown - DT);
  if (!input.fire || sat.fireCooldown > 0 || game.errata.length >= MAX_ERRATA) return;
  sat.fireCooldown = FIRE_INTERVAL;
  const dir = { x: Math.cos(sat.heading), y: Math.sin(sat.heading) };
  const speed = erratumSpeed(game.world);
  game.errata.push({
    pos: { x: sat.pos.x + dir.x * SATELLITE_RADIUS, y: sat.pos.y + dir.y * SATELLITE_RADIUS },
    vel: { x: dir.x * speed + sat.vel.x, y: dir.y * speed + sat.vel.y },
    travelled: 0,
  });
  events.push({ type: "fired" });
}

function erratumSpeed(world: World): number {
  return (ERRATUM_SPEED * world.width) / FULL_WORLD.width;
}

function moveErrata(game: Game): void {
  const speed = erratumSpeed(game.world);
  for (const e of game.errata) {
    e.pos.x += e.vel.x * DT;
    e.pos.y += e.vel.y * DT;
    e.travelled += speed * DT;
    wrap(game.world, e.pos);
  }
  game.errata = game.errata.filter((e) => e.travelled < ERRATUM_RANGE * game.world.width);
}

function moveVulnerabilities(game: Game): void {
  for (const v of game.vulnerabilities) {
    v.pos.x += v.vel.x * DT;
    v.pos.y += v.vel.y * DT;
    v.angle += v.spin * DT;
    wrap(game.world, v.pos);
  }
}

function hitVulnerabilities(game: Game, events: GameEvent[]): void {
  for (const erratum of [...game.errata]) {
    const target = game.vulnerabilities.find(
      (v) => distance(game.world, v.pos, erratum.pos) < VULNERABILITY_RADIUS[v.severity],
    );
    if (!target) continue;
    game.errata.splice(game.errata.indexOf(erratum), 1);
    patch(game, target);
    addScore(game, POINTS[target.severity], events);
    events.push({ type: "patched", severity: target.severity, pos: { ...target.pos } });
  }
}

function hitSatellite(game: Game, events: GameEvent[]): void {
  const sat = game.satellite;
  if (!sat) return;
  const vulnerability = game.vulnerabilities.find(
    (v) => distance(game.world, v.pos, sat.pos) < VULNERABILITY_RADIUS[v.severity] + SATELLITE_HIT_RADIUS,
  );
  const friday =
    game.friday && fridayDistance(game.world, game.friday.pos, sat.pos) < FRIDAY_RADIUS + SATELLITE_HIT_RADIUS;
  const escalation = game.escalations.find(
    (e) => distance(game.world, e.pos, sat.pos) < ESCALATION_RADIUS + SATELLITE_HIT_RADIUS,
  );
  if (escalation) game.escalations.splice(game.escalations.indexOf(escalation), 1);
  const cause = vulnerability
    ? vulnerability.origin
    : friday
      ? fridayText.name
      : escalation
        ? text.quoted(escalation.question)
        : null;
  if (cause) {
    log(game, "FAILED", text.compromisedBy(cause));
    loseSatellite(game, events);
  }
}

function hitFriday(game: Game, events: GameEvent[]): void {
  const friday = game.friday;
  if (!friday) return;
  const erratum = game.errata.find((e) => fridayDistance(game.world, e.pos, friday.pos) < FRIDAY_RADIUS);
  if (!erratum) return;
  game.errata.splice(game.errata.indexOf(erratum), 1);
  game.friday = null;
  game.stats.fridays += 1;
  log(game, "OK", text.patchedFriday);
  addScore(game, FRIDAY_POINTS, events);
  float(game, text.fridayPatched, "magenta", friday.pos);
  events.push({ type: "fridayPatched", pos: { ...friday.pos } });
}

function loseSatellite(game: Game, events: GameEvent[]): void {
  events.push({ type: "satelliteLost", pos: { ...game.satellite!.pos } });
  game.satellite = null;
  game.respawnIn = RESPAWN_DELAY;
}

function promoteCapsule(game: Game, events: GameEvent[]): void {
  if (game.satellite || game.over) return;
  game.respawnIn -= DT;
  if (game.respawnIn > 0) return;
  if (game.capsules === 0) {
    game.over = true;
    events.push({ type: "gameOver" });
    return;
  }
  const centre = { x: game.world.width / 2, y: game.world.height / 2 };
  const blocked = game.vulnerabilities.some(
    (v) =>
      distance(game.world, v.pos, centre) - VULNERABILITY_RADIUS[v.severity] < RESPAWN_CLEARANCE * game.world.height,
  );
  if (blocked) {
    game.notice = text.promoting;
    return;
  }
  game.notice = null;
  game.capsules -= 1;
  game.satellite = newSatellite(game.world);
}

function patch(game: Game, target: Vulnerability): void {
  game.stats.patched += 1;
  log(game, "OK", patchedLine(target));
  game.vulnerabilities.splice(game.vulnerabilities.indexOf(target), 1);
  const followUp = FOLLOW_UP[target.severity];
  if (!followUp) {
    float(game, text.moderatePatched, "grey", target.pos);
    return;
  }
  for (let i = 0; i < 2; i++) {
    addVulnerability(game, { severity: followUp, pos: target.pos, origin: target.origin });
  }
}

function patchedLine(v: Vulnerability): string {
  if (v.severity === "Critical") return text.patchedCritical(v.origin, v.cve ?? terminal2Shell.cvss);
  if (v.cve) return text.patchedRelated(v.cve, v.origin);
  return text.patchedFollowUp(v.origin);
}

function log(game: Game, status: BootLogLine["status"], line: string): void {
  game.bootLog.push({ status, text: line, age: 0 });
  if (game.bootLog.length > BOOT_LOG_LINES) game.bootLog.shift();
}

function ageBootLog(game: Game): void {
  for (const line of game.bootLog) line.age += DT;
  game.bootLog = game.bootLog.filter((l) => l.age < BOOT_LOG_SECONDS);
}

function addScore(game: Game, points: number, events: GameEvent[]): void {
  const before = Math.floor(game.score / CAPSULE_EVERY);
  game.score += points;
  const earned = Math.floor(game.score / CAPSULE_EVERY) - before;
  if (earned > 0) {
    game.capsules += earned;
    float(game, text.newCapsule, "cyan", { x: game.world.width / 2, y: 110 });
    events.push({ type: "capsuleProvisioned" });
  }
}

function float(game: Game, message: string, tone: FloatingMessage["tone"], pos: Vec): void {
  game.messages.push({ text: message, tone, pos: { ...pos }, age: 0, ttl: MESSAGE_SECONDS });
}

function ageMessages(game: Game): void {
  for (const m of game.messages) m.age += DT;
  game.messages = game.messages.filter((m) => m.age < m.ttl);
}

/** The Friday 9.9 wraps top to bottom but not left to right, as it crosses the screen and leaves. */
function fridayDistance(world: World, a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, minImage(a.y - b.y, world.height));
}

/** Distance across the wrapped screen edges. */
function distance(world: World, a: Vec, b: Vec): number {
  return Math.hypot(minImage(a.x - b.x, world.width), minImage(a.y - b.y, world.height));
}

function minImage(d: number, size: number): number {
  return d - size * Math.round(d / size);
}

function wrap(world: World, pos: Vec): void {
  pos.x = ((pos.x % world.width) + world.width) % world.width;
  pos.y = ((pos.y % world.height) + world.height) % world.height;
}

/** Maps an angle into (-π, π]. */
function wrapAngle(angle: number): number {
  let a = angle % (2 * Math.PI);
  if (a <= -Math.PI) a += 2 * Math.PI;
  if (a > Math.PI) a -= 2 * Math.PI;
  return a;
}

import { roster, terminal2Shell, text, type RosterEntry, type Severity } from "../content.ts";
import { nextRandom } from "./random.ts";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./world.ts";

export const DT = 1 / 60;
const TURN_RATE = 4.5;
const THRUST = 600;
const DRAG = 0.45;
const MAX_SPEED = 560;
export const SATELLITE_RADIUS = 18;
const SATELLITE_HIT_RADIUS = 14;
const RESPAWN_DELAY = 1.5;
const RESPAWN_CLEARANCE = WORLD_HEIGHT / 5;
const FIRE_INTERVAL = 0.16;
const MAX_ERRATA = 4;
const ERRATUM_SPEED = 950;
const ERRATUM_RANGE = WORLD_WIDTH;

export const VULNERABILITY_RADIUS: Record<Severity, number> = { Critical: 64, Important: 36, Moderate: 19 };
const VULNERABILITY_SPEED: Record<Severity, [number, number]> = {
  Critical: [35, 70],
  Important: [65, 120],
  Moderate: [100, 175],
};
const MESSAGE_SECONDS = 2;
const CAPSULE_EVERY = 10_000;
const POINTS: Record<Severity, number> = { Critical: 20, Important: 50, Moderate: 100 };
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
  /** Text drawn inside it; only Criticals and Terminal2Shell's Follow-ups have one. */
  label: string | null;
  terminal: boolean;
}

export interface FloatingMessage {
  text: string;
  tone: "grey" | "magenta" | "cyan";
  pos: Vec;
  age: number;
  ttl: number;
}

export interface Game {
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
}

export interface GameOptions {
  seed: number;
  /** Sends Waves automatically; turned off to set up scenarios. */
  autoWaves?: boolean;
}

export type GameEvent =
  | { type: "patched"; severity: Severity; pos: Vec }
  | { type: "satelliteLost"; pos: Vec }
  | { type: "gameOver" };

export function createGame(options: GameOptions): Game {
  return {
    rng: options.seed | 0,
    nextId: 1,
    satellite: newSatellite(),
    capsules: 2,
    score: 0,
    errata: [],
    vulnerabilities: [],
    messages: [],
    notice: null,
    respawnIn: 0,
    over: false,
  };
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
  const entry = roster.find((r) => r.name === origin);
  const points = 11;
  const shape = Array.from({ length: points }, () => 0.78 + random(game) * 0.3);
  const v: Vulnerability = {
    id: game.nextId++,
    severity: spec.severity,
    pos: { ...spec.pos },
    vel: spec.vel ? { ...spec.vel } : randomVelocity(game, spec.severity),
    angle: random(game) * Math.PI * 2,
    spin: (random(game) - 0.5) * 0.8,
    shape,
    origin,
    cve: isCritical ? (entry?.cve ?? null) : relatedCve(game, entry, spec.severity),
    label: isCritical ? origin : terminal ? pick(game, terminal2Shell.prompts) : null,
    terminal,
  };
  game.vulnerabilities.push(v);
  return v;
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

function newSatellite(): Satellite {
  return {
    pos: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
    vel: { x: 0, y: 0 },
    heading: -Math.PI / 2,
    thrusting: false,
    fireCooldown: 0,
  };
}

export function step(game: Game, input: Input): GameEvent[] {
  const events: GameEvent[] = [];
  ageMessages(game);
  promoteCapsule(game, events);
  if (game.satellite) {
    steerSatellite(game.satellite, input);
    fire(game, game.satellite, input);
  }
  moveErrata(game);
  moveVulnerabilities(game);
  hitVulnerabilities(game, events);
  hitSatellite(game, events);
  return events;
}

function steerSatellite(sat: Satellite, input: Input): void {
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
  wrap(sat.pos);
}

function fire(game: Game, sat: Satellite, input: Input): void {
  sat.fireCooldown = Math.max(0, sat.fireCooldown - DT);
  if (!input.fire || sat.fireCooldown > 0 || game.errata.length >= MAX_ERRATA) return;
  sat.fireCooldown = FIRE_INTERVAL;
  const dir = { x: Math.cos(sat.heading), y: Math.sin(sat.heading) };
  game.errata.push({
    pos: { x: sat.pos.x + dir.x * SATELLITE_RADIUS, y: sat.pos.y + dir.y * SATELLITE_RADIUS },
    vel: { x: dir.x * ERRATUM_SPEED + sat.vel.x, y: dir.y * ERRATUM_SPEED + sat.vel.y },
    travelled: 0,
  });
}

function moveErrata(game: Game): void {
  for (const e of game.errata) {
    e.pos.x += e.vel.x * DT;
    e.pos.y += e.vel.y * DT;
    e.travelled += ERRATUM_SPEED * DT;
    wrap(e.pos);
  }
  game.errata = game.errata.filter((e) => e.travelled < ERRATUM_RANGE);
}

function moveVulnerabilities(game: Game): void {
  for (const v of game.vulnerabilities) {
    v.pos.x += v.vel.x * DT;
    v.pos.y += v.vel.y * DT;
    v.angle += v.spin * DT;
    wrap(v.pos);
  }
}

function hitVulnerabilities(game: Game, events: GameEvent[]): void {
  for (const erratum of [...game.errata]) {
    const target = game.vulnerabilities.find(
      (v) => distance(v.pos, erratum.pos) < VULNERABILITY_RADIUS[v.severity],
    );
    if (!target) continue;
    game.errata.splice(game.errata.indexOf(erratum), 1);
    patch(game, target);
    addScore(game, POINTS[target.severity]);
    events.push({ type: "patched", severity: target.severity, pos: { ...target.pos } });
  }
}

function hitSatellite(game: Game, events: GameEvent[]): void {
  const sat = game.satellite;
  if (!sat) return;
  const killer = game.vulnerabilities.find(
    (v) => distance(v.pos, sat.pos) < VULNERABILITY_RADIUS[v.severity] + SATELLITE_HIT_RADIUS,
  );
  if (killer) loseSatellite(game, events);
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
  const centre = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  const blocked = game.vulnerabilities.some(
    (v) => distance(v.pos, centre) - VULNERABILITY_RADIUS[v.severity] < RESPAWN_CLEARANCE,
  );
  if (blocked) {
    game.notice = text.promoting;
    return;
  }
  game.notice = null;
  game.capsules -= 1;
  game.satellite = newSatellite();
}

function patch(game: Game, target: Vulnerability): void {
  game.vulnerabilities.splice(game.vulnerabilities.indexOf(target), 1);
  const followUp = FOLLOW_UP[target.severity];
  if (!followUp) {
    float(game, text.willNotFix, "grey", target.pos);
    return;
  }
  for (let i = 0; i < 2; i++) {
    addVulnerability(game, { severity: followUp, pos: target.pos, origin: target.origin });
  }
}

function addScore(game: Game, points: number): void {
  const before = Math.floor(game.score / CAPSULE_EVERY);
  game.score += points;
  const earned = Math.floor(game.score / CAPSULE_EVERY) - before;
  if (earned > 0) {
    game.capsules += earned;
    float(game, text.newCapsule, "cyan", { x: WORLD_WIDTH / 2, y: 110 });
  }
}

function float(game: Game, message: string, tone: FloatingMessage["tone"], pos: Vec): void {
  game.messages.push({ text: message, tone, pos: { ...pos }, age: 0, ttl: MESSAGE_SECONDS });
}

function ageMessages(game: Game): void {
  for (const m of game.messages) m.age += DT;
  game.messages = game.messages.filter((m) => m.age < m.ttl);
}

/** Distance across the wrapped screen edges. */
function distance(a: Vec, b: Vec): number {
  return Math.hypot(minImage(a.x - b.x, WORLD_WIDTH), minImage(a.y - b.y, WORLD_HEIGHT));
}

function minImage(d: number, size: number): number {
  return d - size * Math.round(d / size);
}

function wrap(pos: Vec): void {
  pos.x = ((pos.x % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
  pos.y = ((pos.y % WORLD_HEIGHT) + WORLD_HEIGHT) % WORLD_HEIGHT;
}

/** Maps an angle into (-π, π]. */
function wrapAngle(angle: number): number {
  let a = angle % (2 * Math.PI);
  if (a <= -Math.PI) a += 2 * Math.PI;
  if (a > Math.PI) a -= 2 * Math.PI;
  return a;
}

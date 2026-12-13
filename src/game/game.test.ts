import { describe, expect, test } from "vitest";
import { addVulnerability, createGame, step, VULNERABILITY_RADIUS, type Game, type Input } from "./game.ts";
import { classics, friday, roster } from "../content.ts";
import { COMPACT_WORLD, FULL_WORLD } from "./world.ts";

const WORLD_WIDTH = FULL_WORLD.width;
const WORLD_HEIGHT = FULL_WORLD.height;

const IDLE: Input = { turn: 0, targetHeading: null, thrust: false, fire: false };

function run(game: Game, input: Partial<Input>, seconds: number) {
  const ticks = Math.round(seconds * 60);
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...step(game, { ...IDLE, ...input }));
  return events;
}

function arena(): Game {
  return createGame({ seed: 1, autoWaves: false });
}

describe("Satellite and Capsules", () => {
  test("a game starts with the Satellite plus 2 Capsules", () => {
    const game = createGame({ seed: 1 });
    expect(game.satellite).not.toBeNull();
    expect(game.capsules).toBe(2);
  });

  test("turning right rotates the Satellite clockwise, turning left anticlockwise", () => {
    const right = arena();
    const start = right.satellite!.heading;
    run(right, { turn: 1 }, 0.25);
    expect(right.satellite!.heading).toBeGreaterThan(start);

    const left = arena();
    run(left, { turn: -1 }, 0.25);
    expect(left.satellite!.heading).toBeLessThan(start);
  });

  test("a target heading turns the Satellite the short way at turning speed, then holds it", () => {
    const game = arena(); // facing up
    run(game, { targetHeading: 0 }, 0.1);
    const partway = game.satellite!.heading;
    expect(partway).toBeGreaterThan(-Math.PI / 2);
    expect(partway).toBeLessThan(0);

    run(game, { targetHeading: 0 }, 1);
    expect(normalise(game.satellite!.heading)).toBeCloseTo(0, 5);

    const other = arena();
    run(other, { targetHeading: Math.PI }, 1);
    expect(normalise(other.satellite!.heading)).toBeCloseTo(Math.PI, 5);
    const viaLeft = arena();
    run(viaLeft, { targetHeading: Math.PI - 0.1 }, 0.05);
    expect(viaLeft.satellite!.heading).toBeLessThan(-Math.PI / 2);
  });

  test("thrust accelerates the Satellite along its heading; released, it drifts and slows gradually", () => {
    const game = arena(); // facing up
    const startY = game.satellite!.pos.y;
    run(game, { thrust: true }, 0.5);
    const sat = game.satellite!;
    expect(sat.vel.y).toBeLessThan(0);
    expect(sat.vel.x).toBeCloseTo(0, 5);
    expect(sat.pos.y).toBeLessThan(startY);

    const speedAtRelease = Math.hypot(sat.vel.x, sat.vel.y);
    run(game, {}, 1);
    const speedAfter = Math.hypot(sat.vel.x, sat.vel.y);
    expect(speedAfter).toBeLessThan(speedAtRelease);
    expect(speedAfter).toBeGreaterThan(speedAtRelease / 2);
  });

  test("thrust has a top speed", () => {
    const game = arena();
    run(game, { thrust: true }, 5);
    const sat = game.satellite!;
    const after5 = Math.hypot(sat.vel.x, sat.vel.y);
    run(game, { thrust: true }, 5);
    expect(Math.hypot(sat.vel.x, sat.vel.y)).toBeCloseTo(after5, 3);
  });

  test("the Satellite wraps around the screen edges", () => {
    const game = arena();
    const sat = game.satellite!;
    sat.pos = { x: 5, y: 3 };
    sat.vel = { x: -300, y: -300 };
    run(game, {}, 0.1);
    expect(sat.pos.x).toBeGreaterThan(WORLD_WIDTH - 40);
    expect(sat.pos.y).toBeGreaterThan(WORLD_HEIGHT - 40);
  });

  test("touching a Vulnerability destroys the Satellite and leaves the Vulnerability intact", () => {
    const game = arena();
    const centre = { ...game.satellite!.pos };
    addVulnerability(game, { severity: "Critical", pos: { x: centre.x + 70, y: centre.y }, vel: { x: 0, y: 0 } });
    run(game, {}, 0.1);
    expect(game.satellite).toBeNull();
    expect(game.vulnerabilities.map((v) => v.severity)).toEqual(["Critical"]);
    expect(game.score).toBe(0);
  });

  test("after a loss, the next Capsule is promoted to Satellite at the centre", () => {
    const game = arena();
    game.satellite!.pos = { x: 300, y: 300 };
    addVulnerability(game, { severity: "Moderate", pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 } });
    run(game, {}, 3);
    expect(game.satellite).not.toBeNull();
    expect(game.satellite!.pos).toEqual({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
    expect(game.capsules).toBe(1);
  });

  test("the Capsule waits, with a notice, until no Vulnerability is within 1/5 of the height of the centre", () => {
    const game = arena();
    const centre = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
    // Drifts right at 50/s: leaves the clearance zone (180 + its radius) about 4 s after the loss.
    addVulnerability(game, { severity: "Moderate", pos: { x: centre.x - 10, y: centre.y }, vel: { x: 50, y: 0 } });
    run(game, {}, 3);
    expect(game.satellite).toBeNull();
    expect(game.capsules).toBe(2);
    expect(game.notice).toBe("Promoting Capsule to Satellite… (unsupported procedure)");

    run(game, {}, 2);
    expect(game.satellite).not.toBeNull();
    expect(game.notice).toBeNull();
  });

  test("after game over, no new Wave or Friday 9.9 arrives", () => {
    const game = createGame({ seed: 3, clock: () => new Date(2026, 11, 11, 17) });
    step(game, IDLE);
    game.capsules = 0;
    game.vulnerabilities = [];
    game.friday = { pos: { ...game.satellite!.pos }, vel: { x: 0, y: 0 }, fireIn: 99, turnIn: 99 };
    run(game, {}, 2);
    game.friday = null;
    expect(game.over).toBe(true);
    const events = run(game, {}, 60);
    expect(events.filter((e) => e.type === "waveStarted")).toHaveLength(0);
    expect(game.vulnerabilities).toHaveLength(0);
    expect(game.friday).toBeNull();
  });

  test("losing the Satellite with no Capsules left ends the game", () => {
    const game = arena();
    game.capsules = 0;
    addVulnerability(game, { severity: "Critical", pos: { ...game.satellite!.pos }, vel: { x: 0, y: 0 } });
    const events = run(game, {}, 5);
    expect(game.over).toBe(true);
    expect(game.satellite).toBeNull();
    expect(events.filter((e) => e.type === "gameOver")).toHaveLength(1);
  });
});

describe("Errata", () => {
  test("each Erratum fired is reported as an event, for sound", () => {
    const game = arena();
    const events = run(game, { fire: true }, 0.1);
    expect(events.filter((e) => e.type === "fired")).toHaveLength(game.errata.length);
    expect(game.errata.length).toBeGreaterThan(0);
  });

  test("holding fire shoots Errata at a steady rate, never more than 5 on screen", () => {
    const game = arena();
    step(game, { ...IDLE, fire: true });
    expect(game.errata).toHaveLength(1);

    let most = 0;
    const counts: number[] = [];
    for (let i = 0; i < 120; i++) {
      step(game, { ...IDLE, fire: true });
      most = Math.max(most, game.errata.length);
      counts.push(game.errata.length);
    }
    expect(most).toBe(5);
    expect(counts[5]).toBeLessThan(5); // not a burst of 5 at once
  });

  test("an Erratum fades after travelling about one screen width", () => {
    const game = arena();
    step(game, { ...IDLE, fire: true });
    const erratum = game.errata[0]!;
    let distance = 0;
    let last = { ...erratum.pos };
    while (game.errata.includes(erratum)) {
      step(game, IDLE);
      distance += Math.hypot(
        minImage(erratum.pos.x - last.x, WORLD_WIDTH),
        minImage(erratum.pos.y - last.y, WORLD_HEIGHT),
      );
      last = { ...erratum.pos };
    }
    expect(distance).toBeGreaterThan(WORLD_WIDTH * 0.85);
    expect(distance).toBeLessThan(WORLD_WIDTH * 1.15);
  });
});

function minImage(d: number, size: number): number {
  return d - size * Math.round(d / size);
}

/** Places an Erratum just short of a target, flying at it. */
function aimErratumAt(game: Game, target: { x: number; y: number }): void {
  game.errata.push({ pos: { x: target.x - 80, y: target.y }, vel: { x: 950, y: 0 }, travelled: 0 });
}

const FAR_CORNER = { x: 100, y: 100 };

describe("Scoring", () => {
  test.each([
    ["Critical", 20],
    ["Important", 50],
    ["Moderate", 100],
  ] as const)("patching a %s scores %i", (severity, points) => {
    const game = arena();
    const v = addVulnerability(game, { severity, pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, v.pos);
    run(game, {}, 0.2);
    expect(game.score).toBe(points);
  });

  test("every 10,000 points provisions a new Capsule", () => {
    const game = arena();
    game.score = 9_950;
    const v = addVulnerability(game, { severity: "Moderate", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, v.pos);
    run(game, {}, 0.2);
    expect(game.capsules).toBe(3);
    expect(game.messages.map((m) => m.text)).toContain("New Capsule provisioned");

    game.score = 19_900;
    const next = addVulnerability(game, { severity: "Moderate", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, next.pos);
    run(game, {}, 0.2);
    expect(game.capsules).toBe(4);
  });

  test("a new Capsule is reported as an event, for sound", () => {
    const game = arena();
    game.score = 9_950;
    const v = addVulnerability(game, { severity: "Moderate", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, v.pos);
    const events = run(game, {}, 0.2);
    expect(events.filter((e) => e.type === "capsuleProvisioned")).toHaveLength(1);
  });
});

describe("Game over stats", () => {
  test("count every patched Vulnerability, Follow-ups included, and every patched Friday 9.9", () => {
    const game = arena();
    const critical = addVulnerability(game, { severity: "Critical", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, critical.pos);
    run(game, {}, 0.2);
    const followUp = game.vulnerabilities[0]!;
    followUp.vel = { x: 0, y: 0 };
    game.vulnerabilities = [followUp];
    aimErratumAt(game, followUp.pos);
    run(game, {}, 0.2);
    game.friday = { pos: { x: 300, y: 600 }, vel: { x: 0, y: 0 }, fireIn: 99, turnIn: 99 };
    aimErratumAt(game, game.friday.pos);
    run(game, {}, 0.2);
    expect(game.stats).toMatchObject({ patched: 2, fridays: 1 });
  });

  test("uptime runs until the game is over, then stops", () => {
    const game = arena();
    run(game, {}, 10);
    expect(game.stats.seconds).toBeCloseTo(10, 1);
    game.capsules = 0;
    addVulnerability(game, { severity: "Critical", pos: { ...game.satellite!.pos }, vel: { x: 0, y: 0 } });
    run(game, {}, 5);
    expect(game.over).toBe(true);
    const atGameOver = game.stats.seconds;
    run(game, {}, 5);
    expect(game.stats.seconds).toBe(atGameOver);
    expect(atGameOver).toBeLessThan(13);
  });
});

describe("Waves", () => {
  test("Wave 1 sends in 4 Criticals near the screen edges, fully on screen so they can be seen before they're hit", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const game = createGame({ seed });
      step(game, IDLE);
      expect(game.vulnerabilities).toHaveLength(4);
      for (const v of game.vulnerabilities) {
        expect(v.severity).toBe("Critical");
        const edgeGap = Math.min(v.pos.x, WORLD_WIDTH - v.pos.x, v.pos.y, WORLD_HEIGHT - v.pos.y);
        // Its lumpy outline reaches up to 1.08 × its radius.
        expect(edgeGap).toBeGreaterThanOrEqual(VULNERABILITY_RADIUS.Critical * 1.08);
        expect(edgeGap).toBeLessThan(VULNERABILITY_RADIUS.Critical + 60);
      }
    }
  });

  test("each Wave's start is reported with its number, for the round banner", () => {
    const game = createGame({ seed: 7 });
    const started: number[] = [];
    for (let wave = 0; wave < 3; wave++) {
      for (const e of run(game, {}, 3)) if (e.type === "waveStarted") started.push(e.wave);
      game.vulnerabilities = [];
    }
    expect(started).toEqual([1, 2, 3]);
  });

  test("no Critical starts close to the Satellite", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const game = createGame({ seed });
      game.satellite!.pos = { x: 800, y: 90 };
      step(game, IDLE);
      for (const v of game.vulnerabilities) {
        expect(Math.hypot(v.pos.x - 800, v.pos.y - 90)).toBeGreaterThan(VULNERABILITY_RADIUS.Critical * 3);
      }
    }
  });

  test("once the screen is clear, the next Wave sends one more Critical, up to 10", () => {
    const game = createGame({ seed: 7 });
    const sizes: number[] = [];
    for (let wave = 0; wave < 9; wave++) {
      run(game, {}, 3);
      sizes.push(game.vulnerabilities.length);
      game.vulnerabilities = [];
    }
    expect(sizes).toEqual([4, 5, 6, 7, 8, 9, 10, 10, 10]);
  });

  test("a Wave repeats no roster name until every name is on screen", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const game = createGame({ seed });
      for (let wave = 0; wave < 7; wave++) {
        run(game, {}, 2.1);
        const names = game.vulnerabilities.filter((v) => roster.some((r) => r.name === v.origin)).map((v) => v.origin);
        const distinct = new Set(names).size;
        expect(distinct).toBe(Math.min(names.length, roster.length));
        game.vulnerabilities = [];
      }
    }
  });
});

describe("Compact play area", () => {
  function compact(seed = 1, autoWaves = false): Game {
    return createGame({ seed, autoWaves, world: COMPACT_WORLD });
  }

  test("the Satellite starts at its centre and wraps at its edges", () => {
    const game = compact();
    const sat = game.satellite!;
    expect(sat.pos).toEqual({ x: COMPACT_WORLD.width / 2, y: COMPACT_WORLD.height / 2 });
    sat.pos = { x: COMPACT_WORLD.width - 2, y: COMPACT_WORLD.height - 2 };
    sat.vel = { x: 300, y: 300 };
    run(game, {}, 0.1);
    expect(sat.pos.x).toBeLessThan(40);
    expect(sat.pos.y).toBeLessThan(40);
  });

  test("Waves send proportionally fewer Criticals, just inside its edges", () => {
    const game = compact(7, true);
    const sizes: number[] = [];
    for (let wave = 0; wave < 9; wave++) {
      while (!step(game, IDLE).some((e) => e.type === "waveStarted"));
      for (const v of game.vulnerabilities) {
        const { x, y } = v.pos;
        const edgeGap = Math.min(x, COMPACT_WORLD.width - x, y, COMPACT_WORLD.height - y);
        expect(edgeGap).toBeGreaterThanOrEqual(VULNERABILITY_RADIUS.Critical * 1.08);
      }
      sizes.push(game.vulnerabilities.length);
      game.vulnerabilities = [];
    }
    expect(sizes).toEqual([3, 4, 4, 5, 6, 6, 7, 7, 7]);
  });

  test("an Erratum flies slower in proportion to its width, so it crosses it in the same time", () => {
    const full = arena();
    step(full, { ...IDLE, fire: true });
    const game = compact();
    step(game, { ...IDLE, fire: true });
    const speed = (g: Game) => Math.hypot(g.errata[0]!.vel.x, g.errata[0]!.vel.y);
    expect(speed(game) / speed(full)).toBeCloseTo(COMPACT_WORLD.width / FULL_WORLD.width, 5);
  });

  test("an Erratum fades after about its width, an Escalation after about half", () => {
    const game = compact();
    step(game, { ...IDLE, fire: true });
    const erratum = game.errata[0]!;
    const speed = Math.hypot(erratum.vel.x, erratum.vel.y);
    let ticks = 0;
    while (game.errata.includes(erratum)) {
      step(game, IDLE);
      ticks++;
    }
    expect((ticks / 60) * speed).toBeCloseTo(COMPACT_WORLD.width, -2);

    const e = { pos: { x: 100, y: 100 }, vel: { x: 280, y: 0 }, travelled: 0, question: "Quick call?" };
    game.escalations.push(e);
    ticks = 0;
    while (game.escalations.includes(e)) {
      step(game, IDLE);
      ticks++;
    }
    expect((ticks / 60) * 280).toBeCloseTo(COMPACT_WORLD.width / 2, -1);
  });

  test("a Capsule waits for 1/5 of its height to clear around its centre", () => {
    const game = compact();
    game.satellite = null;
    game.respawnIn = 0;
    const centre = { x: COMPACT_WORLD.width / 2, y: COMPACT_WORLD.height / 2 };
    const clearance = COMPACT_WORLD.height / 5 + VULNERABILITY_RADIUS.Moderate;
    const v = addVulnerability(game, {
      severity: "Moderate",
      pos: { x: centre.x + clearance - 5, y: centre.y },
      vel: { x: 0, y: 0 },
    });
    step(game, IDLE);
    expect(game.satellite).toBeNull();
    v.pos.x += 10;
    step(game, IDLE);
    expect(game.satellite!.pos).toEqual(centre);
  });

  test("the Friday 9.9 enters from just outside its sides", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const game = compact(seed);
      game.fridayIn = 0;
      step(game, IDLE);
      const x = game.friday!.pos.x;
      expect(x < 0 || x > COMPACT_WORLD.width).toBe(true);
      expect(x).toBeLessThan(COMPACT_WORLD.width + 40);
      expect(game.friday!.pos.y).toBeLessThan(COMPACT_WORLD.height);
    }
  });
});

describe("Terminal2Shell", () => {
  test("replaces about 1 in 15 Critical spawns, at most once per Wave", () => {
    let criticals = 0;
    let terminals = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const game = createGame({ seed });
      for (let wave = 0; wave < 8; wave++) {
        run(game, {}, 2.1);
        const inWave = game.vulnerabilities.filter((v) => v.origin === "Terminal2Shell").length;
        expect(inWave).toBeLessThanOrEqual(1);
        criticals += game.vulnerabilities.length;
        terminals += inWave;
        game.vulnerabilities = [];
      }
    }
    expect(terminals / criticals).toBeGreaterThan(1 / 25);
    expect(terminals / criticals).toBeLessThan(1 / 10);
  });
});

describe("Classics", () => {
  const classicNames = classics.map((c) => c.name);

  test("replace about 1 in 12 Critical spawns, at most once per Wave", () => {
    let criticals = 0;
    let classicCount = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const game = createGame({ seed });
      for (let wave = 0; wave < 8; wave++) {
        run(game, {}, 2.1);
        const inWave = game.vulnerabilities.filter((v) => classicNames.includes(v.origin)).length;
        expect(inWave).toBeLessThanOrEqual(1);
        criticals += game.vulnerabilities.length;
        classicCount += inWave;
        game.vulnerabilities = [];
      }
    }
    expect(classicCount / criticals).toBeGreaterThan(1 / 20);
    expect(classicCount / criticals).toBeLessThan(1 / 8);
  });

  test("Shellshock's Follow-ups carry its incomplete-fix CVE, as Red Hat rates it", () => {
    const game = arena();
    const shellshock = addVulnerability(game, {
      severity: "Critical",
      pos: FAR_CORNER,
      vel: { x: 0, y: 0 },
      origin: "Shellshock",
    });
    expect([shellshock.label, shellshock.sublabel]).toEqual(["Shellshock", "CVE-2014-6271"]);
    aimErratumAt(game, shellshock.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities.map((v) => v.label)).toEqual(["CVE-2014-7169", "CVE-2014-7169"]);
  });
});

describe("Friday 9.9", () => {
  const WEDNESDAY_NOON = () => new Date(2026, 11, 9, 12, 0);
  const FRIDAY_1559 = () => new Date(2026, 11, 11, 15, 59);
  const FRIDAY_1700 = () => new Date(2026, 11, 11, 17, 0);

  function secondsUntilFriday(clock: () => Date, seed = 1): number {
    const game = createGame({ seed, autoWaves: false, clock });
    for (let tick = 1; tick < 120 * 60; tick++) {
      step(game, IDLE);
      if (game.friday) return tick / 60;
    }
    return Infinity;
  }

  test("appears about every 30 seconds", () => {
    for (let seed = 1; seed <= 10; seed++) {
      expect(secondsUntilFriday(WEDNESDAY_NOON, seed)).toBeGreaterThan(24);
      expect(secondsUntilFriday(WEDNESDAY_NOON, seed)).toBeLessThan(36);
      expect(secondsUntilFriday(FRIDAY_1559, seed)).toBeGreaterThan(24);
    }
  });

  test("appears twice as often when the local clock says Friday after 16:00", () => {
    for (let seed = 1; seed <= 10; seed++) {
      expect(secondsUntilFriday(FRIDAY_1700, seed)).toBeGreaterThan(12);
      expect(secondsUntilFriday(FRIDAY_1700, seed)).toBeLessThan(18);
    }
  });

  function fridayArena(seed = 1): Game {
    const game = createGame({ seed, autoWaves: false, clock: WEDNESDAY_NOON });
    while (!game.friday) step(game, IDLE);
    return game;
  }

  test("crosses the screen and leaves", () => {
    const game = fridayArena();
    const entryX = game.friday!.pos.x;
    let lastX = entryX;
    let ticks = 0;
    while (game.friday && ticks++ < 30 * 60) {
      lastX = game.friday.pos.x;
      step(game, IDLE);
    }
    expect(game.friday).toBeNull();
    expect(Math.abs(lastX - entryX)).toBeGreaterThan(WORLD_WIDTH);
  });

  /** Angles, in degrees, between each new Escalation's course and the line to the Satellite. */
  function aimErrors(score: number): number[] {
    const errors: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const game = fridayArena(seed);
      game.score = score;
      const seen = new Set<object>();
      for (let tick = 0; tick < 6 * 60 && game.friday && game.satellite; tick++) {
        step(game, IDLE);
        for (const e of game.escalations) {
          if (seen.has(e) || !game.satellite) continue;
          seen.add(e);
          const toSatellite = Math.atan2(game.satellite.pos.y - e.pos.y, game.satellite.pos.x - e.pos.x);
          const course = Math.atan2(e.vel.y, e.vel.x);
          errors.push(Math.abs(normalise(course - toSatellite)) * (180 / Math.PI));
        }
      }
    }
    return errors;
  }

  test("fires Escalations at the Satellite within ±30° at 0 points", () => {
    const errors = aimErrors(0);
    expect(errors.length).toBeGreaterThan(20);
    expect(Math.max(...errors)).toBeLessThanOrEqual(30.5);
    expect(Math.max(...errors)).toBeGreaterThan(15);
  });

  test("aims better as the score rises, down to ±5° at 40,000 points", () => {
    const errors = aimErrors(40_000);
    expect(errors.length).toBeGreaterThan(20);
    expect(Math.max(...errors)).toBeLessThanOrEqual(5.5);
    const midway = aimErrors(20_000);
    expect(Math.max(...midway)).toBeLessThanOrEqual(18);
    expect(Math.max(...midway)).toBeGreaterThan(8);
  });

  test("each Escalation asks one of the worried questions, and they vary", () => {
    const asked = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      const game = fridayArena(seed);
      for (let tick = 0; tick < 6 * 60 && game.friday && game.satellite; tick++) {
        step(game, IDLE);
        for (const e of game.escalations) asked.add(e.question);
      }
    }
    for (const q of asked) expect(friday.questions).toContain(q);
    expect(asked.size).toBeGreaterThan(3);
  });

  test("a Satellite lost to an Escalation is logged with that Escalation's question", () => {
    const game = arena();
    game.escalations.push({
      pos: { ...game.satellite!.pos },
      vel: { x: 0, y: 0 },
      travelled: 0,
      question: "Can you confirm by EOD?",
    });
    step(game, IDLE);
    expect(game.bootLog.map((l) => l.text)).toEqual(['Infrastructure compromised by "Can you confirm by EOD?"']);
  });

  test("an Escalation fades after travelling about half a screen width", () => {
    const game = arena();
    const e = { pos: { x: 100, y: 100 }, vel: { x: 280, y: 0 }, travelled: 0, question: "Quick call?" };
    game.escalations.push(e);
    let ticks = 0;
    while (game.escalations.includes(e) && ticks < 600) {
      step(game, IDLE);
      ticks++;
    }
    const distance = (ticks / 60) * 280;
    expect(distance).toBeGreaterThan(WORLD_WIDTH * 0.4);
    expect(distance).toBeLessThan(WORLD_WIDTH * 0.6);
  });

  test("it only fires while on screen", () => {
    const game = fridayArena();
    Object.assign(game.friday!, { pos: { x: -29, y: 450 }, vel: { x: 30, y: 0 }, turnIn: 99, fireIn: 0 });
    run(game, {}, 0.9);
    expect(game.friday!.pos.x).toBeLessThan(0);
    expect(game.escalations).toHaveLength(0);
    run(game, {}, 0.2);
    expect(game.escalations).toHaveLength(1);
  });

  test("one Erratum destroys it for 990 points and a weekend message", () => {
    const game = fridayArena();
    game.friday!.pos = { x: 300, y: 200 };
    game.friday!.vel = { x: 0, y: 0 };
    game.friday!.turnIn = 99;
    aimErratumAt(game, game.friday!.pos);
    run(game, {}, 0.2);
    expect(game.friday).toBeNull();
    expect(game.score).toBe(990);
    expect(game.messages.map((m) => m.text)).toContain("Patched. Enjoy the rest of the weekend.");
  });

  test("touching it destroys the Satellite", () => {
    const game = fridayArena();
    game.friday!.pos = { ...game.satellite!.pos };
    step(game, IDLE);
    expect(game.satellite).toBeNull();
  });

  test("it wraps top to bottom, and hits still count across that edge", () => {
    const hitByErratum = fridayArena();
    Object.assign(hitByErratum.friday!, { pos: { x: 400, y: 3 }, vel: { x: 0, y: 0 }, turnIn: 99, fireIn: 99 });
    hitByErratum.errata.push({ pos: { x: 400, y: WORLD_HEIGHT - 60 }, vel: { x: 0, y: 950 }, travelled: 0 });
    run(hitByErratum, {}, 0.1);
    expect(hitByErratum.friday).toBeNull();

    const touching = fridayArena();
    Object.assign(touching.friday!, { pos: { x: 400, y: 3 }, vel: { x: 0, y: 0 }, turnIn: 99, fireIn: 99 });
    touching.satellite!.pos = { x: 400, y: WORLD_HEIGHT - 10 };
    step(touching, IDLE);
    expect(touching.satellite).toBeNull();
  });

  test("it does not wrap left to right: off one side, it cannot hit anything on the other", () => {
    const game = fridayArena();
    Object.assign(game.friday!, { pos: { x: -20, y: 450 }, vel: { x: 0, y: 0 }, turnIn: 99, fireIn: 99 });
    game.satellite!.pos = { x: WORLD_WIDTH - 10, y: 450 };
    step(game, IDLE);
    expect(game.satellite).not.toBeNull();
  });

  test("touching an Escalation destroys the Satellite", () => {
    const game = arena();
    const sat = game.satellite!;
    game.escalations.push({
      pos: { x: sat.pos.x - 40, y: sat.pos.y },
      vel: { x: 380, y: 0 },
      travelled: 0,
      question: "Are we affected?",
    });
    run(game, {}, 0.2);
    expect(game.satellite).toBeNull();
  });

  test("it and its Escalations pass through Vulnerabilities", () => {
    const game = fridayArena();
    game.friday!.pos = { x: 300, y: 200 };
    game.friday!.turnIn = 99;
    game.friday!.fireIn = 99;
    game.friday!.vel = { x: 150, y: 0 };
    addVulnerability(game, { severity: "Critical", pos: { x: 360, y: 200 }, vel: { x: 0, y: 0 } });
    game.escalations.push({
      pos: { x: 300, y: 600 },
      vel: { x: 380, y: 0 },
      travelled: 0,
      question: "Are we affected?",
    });
    addVulnerability(game, { severity: "Critical", pos: { x: 380, y: 600 }, vel: { x: 0, y: 0 } });
    run(game, {}, 0.6);
    expect(game.vulnerabilities.map((v) => v.severity)).toEqual(["Critical", "Critical"]);
    expect(game.friday).not.toBeNull();
    expect(game.escalations).toHaveLength(1);
    expect(game.escalations[0]!.pos.x).toBeGreaterThan(450);
  });
});

describe("Events for sparks and sound", () => {
  test("patching a Vulnerability, patching the Friday 9.9 and losing the Satellite are reported where they happen", () => {
    const game = arena();
    const v = addVulnerability(game, { severity: "Important", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, v.pos);
    game.friday = { pos: { x: 300, y: 600 }, vel: { x: 0, y: 0 }, fireIn: 99, turnIn: 99 };
    aimErratumAt(game, game.friday.pos);
    const sat = { ...game.satellite!.pos };
    game.escalations.push({ pos: { ...sat }, vel: { x: 0, y: 0 }, travelled: 0, question: "Quick call?" });
    const events = run(game, {}, 0.2);
    expect(events).toEqual(
      expect.arrayContaining([
        { type: "patched", severity: "Important", pos: { x: 100, y: 100 } },
        { type: "fridayPatched", pos: { x: 300, y: 600 } },
        { type: "satelliteLost", pos: sat },
      ]),
    );
  });
});

describe("Boot log", () => {
  function patchOne(game: Game, severity: "Critical" | "Important" | "Moderate", origin: string) {
    const v = addVulnerability(game, { severity, pos: FAR_CORNER, vel: { x: 0, y: 0 }, origin });
    aimErratumAt(game, v.pos);
    run(game, {}, 0.2);
    game.vulnerabilities = [];
  }

  const lines = (game: Game) => game.bootLog.map((l) => `${l.status} ${l.text}`);

  test("a patched Critical is logged with its CVE", () => {
    const game = arena();
    patchOne(game, "Critical", "PHP2Shell");
    expect(lines(game)).toEqual(["OK Patched PHP2Shell (CVE-2026-115560)"]);
  });

  test("a Follow-up is logged with a related CVE only when Red Hat rates it at the Follow-up's Severity", () => {
    const game = arena();
    patchOne(game, "Important", "React2Shell");
    patchOne(game, "Moderate", "React2Shell");
    patchOne(game, "Moderate", "PHP2Shell");
    expect(lines(game)).toEqual([
      "OK Patched CVE-2025-55184 (React2Shell)",
      "OK Patched CVE-2025-55183 (React2Shell)",
      "OK Patched follow-up to PHP2Shell",
    ]);
  });

  test("a patched Friday 9.9 is logged", () => {
    const game = arena();
    game.friday = { pos: { x: 300, y: 200 }, vel: { x: 0, y: 0 }, fireIn: 99, turnIn: 99 };
    aimErratumAt(game, game.friday.pos);
    run(game, {}, 0.2);
    expect(lines(game)).toEqual(["OK Patched Friday 9.9"]);
  });

  test("a lost Satellite is logged as FAILED with what compromised it", () => {
    const byVulnerability = arena();
    addVulnerability(byVulnerability, {
      severity: "Moderate",
      pos: byVulnerability.satellite!.pos,
      vel: { x: 0, y: 0 },
      origin: "ruby2shell",
    });
    step(byVulnerability, IDLE);
    expect(lines(byVulnerability)).toEqual(["FAILED Infrastructure compromised by ruby2shell"]);

    const byEscalation = arena();
    byEscalation.escalations.push({
      pos: { ...byEscalation.satellite!.pos },
      vel: { x: 0, y: 0 },
      travelled: 0,
      question: "Are we affected?",
    });
    step(byEscalation, IDLE);
    expect(lines(byEscalation)).toEqual(['FAILED Infrastructure compromised by "Are we affected?"']);

    const byFriday = arena();
    byFriday.friday = { pos: { ...byFriday.satellite!.pos }, vel: { x: 0, y: 0 }, fireIn: 99, turnIn: 99 };
    step(byFriday, IDLE);
    expect(lines(byFriday)).toEqual(["FAILED Infrastructure compromised by Friday 9.9"]);
  });

  test("shows the last 4 lines, each fading after about 4 seconds", () => {
    const game = arena();
    for (const name of ["PHP2Shell", "React2Shell", "java4shell", "NGINX2Root", "NFS2ROOT"]) {
      patchOne(game, "Critical", name);
    }
    expect(lines(game)).toEqual([
      "OK Patched React2Shell (CVE-2025-55182)",
      "OK Patched java4shell (CVE-2026-114938)",
      "OK Patched NGINX2Root (CVE-2026-123007)",
      "OK Patched NFS2ROOT (CVE-2026-99362)",
    ]);
    run(game, {}, 4.2);
    expect(game.bootLog).toEqual([]);
  });
});

describe("Vulnerabilities", () => {
  test("an Erratum hit turns a Critical into 2 Important Follow-ups and uses up the Erratum", () => {
    const game = arena();
    const critical = addVulnerability(game, { severity: "Critical", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, critical.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities.map((v) => v.severity)).toEqual(["Important", "Important"]);
    expect(game.errata).toHaveLength(0);
  });

  test("an Erratum hit turns an Important into 2 Moderate Follow-ups", () => {
    const game = arena();
    const important = addVulnerability(game, { severity: "Important", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, important.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities.map((v) => v.severity)).toEqual(["Moderate", "Moderate"]);
  });

  test("an Erratum hit makes a Moderate disappear with a grey floating 'Patched!'", () => {
    const game = arena();
    const moderate = addVulnerability(game, { severity: "Moderate", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, moderate.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities).toHaveLength(0);
    expect(game.messages).toEqual([
      expect.objectContaining({
        text: "Patched!",
        tone: "grey",
        pos: expect.objectContaining({ x: expect.closeTo(100, 0), y: expect.closeTo(100, 0) }),
      }),
    ]);
  });

  test("Vulnerabilities wrap around the screen edges", () => {
    const game = arena();
    const v = addVulnerability(game, {
      severity: "Moderate",
      pos: { x: WORLD_WIDTH - 2, y: 450 },
      vel: { x: 100, y: 0 },
    });
    run(game, {}, 0.1);
    expect(v.pos.x).toBeLessThan(20);
  });

  test("Severity sets size: Critical largest, then Important, then Moderate", () => {
    expect(VULNERABILITY_RADIUS.Critical).toBeGreaterThan(VULNERABILITY_RADIUS.Important);
    expect(VULNERABILITY_RADIUS.Important).toBeGreaterThan(VULNERABILITY_RADIUS.Moderate);
  });

  test("a Critical carries its name with its CVE beneath", () => {
    const game = arena();
    const critical = addVulnerability(game, {
      severity: "Critical",
      pos: FAR_CORNER,
      vel: { x: 0, y: 0 },
      origin: "NFS2ROOT",
    });
    expect([critical.label, critical.sublabel]).toEqual(["NFS2ROOT", "CVE-2026-99362"]);
    const t2s = addVulnerability(game, {
      severity: "Critical",
      pos: FAR_CORNER,
      vel: { x: 0, y: 0 },
      origin: "Terminal2Shell",
    });
    expect([t2s.label, t2s.sublabel]).toEqual(["Terminal2Shell", "CVSS 11.0"]);
  });

  test("a Follow-up shows its related CVE when Red Hat rates it at the Follow-up's Severity", () => {
    const game = arena();
    const important = addVulnerability(game, { severity: "Important", pos: FAR_CORNER, origin: "React2Shell" });
    const moderate = addVulnerability(game, { severity: "Moderate", pos: FAR_CORNER, origin: "React2Shell" });
    expect([important.label, moderate.label]).toEqual(["CVE-2025-55184", "CVE-2025-55183"]);
  });

  test("a Follow-up without a matching related CVE is marked as descending from its Critical", () => {
    const game = arena();
    const critical = addVulnerability(game, {
      severity: "Critical",
      pos: FAR_CORNER,
      vel: { x: 0, y: 0 },
      origin: "NFS2ROOT",
    });
    aimErratumAt(game, critical.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities.map((v) => [v.label, v.sublabel])).toEqual([
      ["↳ NFS2ROOT", null],
      ["↳ NFS2ROOT", null],
    ]);
  });

  test("Terminal2Shell's Follow-ups are labelled with a prompt character", () => {
    const game = arena();
    const t2s = addVulnerability(game, {
      severity: "Critical",
      pos: FAR_CORNER,
      vel: { x: 0, y: 0 },
      origin: "Terminal2Shell",
    });
    expect(t2s.label).toBe("Terminal2Shell");
    aimErratumAt(game, t2s.pos);
    run(game, {}, 0.2);
    for (const followUp of game.vulnerabilities) {
      expect(["$", "%", ">", "❯", "#"]).toContain(followUp.label);
    }
  });
});

function normalise(angle: number): number {
  const a = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return a > Math.PI + 1e-9 ? a - 2 * Math.PI : a;
}

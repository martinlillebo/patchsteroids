import { describe, expect, test } from "vitest";
import { addVulnerability, createGame, step, VULNERABILITY_RADIUS, type Game, type Input } from "./game.ts";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./world.ts";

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
  test("holding fire shoots Errata at a steady rate, never more than 4 on screen", () => {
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
    expect(most).toBe(4);
    expect(counts[5]).toBeLessThan(4); // not a burst of 4 at once
  });

  test("an Erratum fades after travelling about one screen width", () => {
    const game = arena();
    step(game, { ...IDLE, fire: true });
    const erratum = game.errata[0]!;
    let distance = 0;
    let last = { ...erratum.pos };
    while (game.errata.includes(erratum)) {
      step(game, IDLE);
      distance += Math.hypot(minImage(erratum.pos.x - last.x, WORLD_WIDTH), minImage(erratum.pos.y - last.y, WORLD_HEIGHT));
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

  test("an Erratum hit makes a Moderate disappear with a grey floating 'Low · Will not fix'", () => {
    const game = arena();
    const moderate = addVulnerability(game, { severity: "Moderate", pos: FAR_CORNER, vel: { x: 0, y: 0 } });
    aimErratumAt(game, moderate.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities).toHaveLength(0);
    expect(game.messages).toEqual([
      expect.objectContaining({ text: "Low · Will not fix", tone: "grey", pos: expect.objectContaining({ x: expect.closeTo(100, 0), y: expect.closeTo(100, 0) }) }),
    ]);
  });

  test("Vulnerabilities wrap around the screen edges", () => {
    const game = arena();
    const v = addVulnerability(game, { severity: "Moderate", pos: { x: WORLD_WIDTH - 2, y: 450 }, vel: { x: 100, y: 0 } });
    run(game, {}, 0.1);
    expect(v.pos.x).toBeLessThan(20);
  });

  test("Severity sets size: Critical largest, then Important, then Moderate", () => {
    expect(VULNERABILITY_RADIUS.Critical).toBeGreaterThan(VULNERABILITY_RADIUS.Important);
    expect(VULNERABILITY_RADIUS.Important).toBeGreaterThan(VULNERABILITY_RADIUS.Moderate);
  });

  test("only Criticals carry a name; their Follow-ups are unnamed", () => {
    const game = arena();
    const critical = addVulnerability(game, { severity: "Critical", pos: FAR_CORNER, vel: { x: 0, y: 0 }, origin: "NFS2ROOT" });
    expect(critical.label).toBe("NFS2ROOT");
    aimErratumAt(game, critical.pos);
    run(game, {}, 0.2);
    expect(game.vulnerabilities.map((v) => v.label)).toEqual([null, null]);
  });

  test("Terminal2Shell's Follow-ups are labelled with a prompt character", () => {
    const game = arena();
    const t2s = addVulnerability(game, { severity: "Critical", pos: FAR_CORNER, vel: { x: 0, y: 0 }, origin: "Terminal2Shell" });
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

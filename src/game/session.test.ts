import { describe, expect, test } from "vitest";
import type { Input } from "./game.ts";
import { addVulnerability } from "./game.ts";
import { createSession, pause, resume, start, tick } from "./session.ts";
import { COMPACT_WORLD } from "./world.ts";

const IDLE: Input = { turn: 0, targetHeading: null, thrust: false, fire: false };

describe("Session", () => {
  test("opens on the title screen and starts a game on start", () => {
    const session = createSession({ best: 0, seed: 1 });
    expect(session.screen).toBe("title");
    start(session);
    expect(session.screen).toBe("playing");
    expect(session.game?.capsules).toBe(2);
  });

  test("a paused game does not advance until resumed", () => {
    const session = createSession({ best: 0, seed: 1 });
    start(session);
    pause(session);
    expect(session.screen).toBe("paused");
    const before = session.game!.vulnerabilities.length;
    tick(session, { ...IDLE, fire: true });
    expect(session.game!.errata).toHaveLength(0);
    expect(session.game!.vulnerabilities.length).toBe(before);

    resume(session);
    expect(session.screen).toBe("playing");
    tick(session, { ...IDLE, fire: true });
    expect(session.game!.errata).toHaveLength(1);
  });

  test("pausing only applies to a game in play", () => {
    const session = createSession({ best: 0, seed: 1 });
    pause(session);
    expect(session.screen).toBe("title");
  });

  function loseAll(session: ReturnType<typeof createSession>, score: number): void {
    const game = session.game!;
    game.score = score;
    game.capsules = 0;
    addVulnerability(game, { severity: "Critical", pos: { ...game.satellite!.pos }, vel: { x: 0, y: 0 } });
    for (let i = 0; i < 5 * 60; i++) tick(session, IDLE);
  }

  test("running out of Capsules shows game over and keeps a beaten best score, marked new", () => {
    const session = createSession({ best: 1000, seed: 1 });
    start(session);
    loseAll(session, 4210);
    expect(session.screen).toBe("gameOver");
    expect(session.best).toBe(4210);
    expect(session.newBest).toBe(true);
  });

  test("a score below the best leaves the best alone and is not marked new", () => {
    const session = createSession({ best: 13370, seed: 1 });
    start(session);
    loseAll(session, 4210);
    expect(session.best).toBe(13370);
    expect(session.newBest).toBe(false);
  });

  test("rebooting after game over starts a fresh game", () => {
    const session = createSession({ best: 0, seed: 1 });
    start(session);
    loseAll(session, 500);
    start(session);
    expect(session.screen).toBe("playing");
    expect(session.game!.score).toBe(0);
    expect(session.game!.capsules).toBe(2);
    expect(session.newBest).toBe(false);
  });

  test("starts the game in the play area it is given", () => {
    const session = createSession({ best: 0, seed: 1 });
    start(session, COMPACT_WORLD);
    expect(session.game!.world).toEqual(COMPACT_WORLD);
    start(session);
    expect(session.game!.world).toEqual(COMPACT_WORLD); // still playing, so no restart
  });

  test("learns the controls the player uses during play, and only then", () => {
    const session = createSession({ best: 0, seed: 1 });
    start(session);
    pause(session);
    tick(session, { ...IDLE, fire: true, thrust: true });
    expect(session.learned).toEqual({ steer: false, fire: false });

    resume(session);
    tick(session, IDLE);
    expect(session.learned).toEqual({ steer: false, fire: false });
    tick(session, { ...IDLE, targetHeading: 1 });
    expect(session.learned).toEqual({ steer: true, fire: false });
    tick(session, { ...IDLE, fire: true });
    expect(session.learned).toEqual({ steer: true, fire: true });

    loseAll(session, 0);
    start(session);
    expect(session.learned).toEqual({ steer: true, fire: true });
  });

  test("Space held from the start prompt doesn't count as firing until it is pressed again", () => {
    const session = createSession({ best: 0, seed: 1 });
    start(session);
    tick(session, { ...IDLE, fire: true });
    expect(session.learned.fire).toBe(false);
    tick(session, IDLE);
    tick(session, { ...IDLE, fire: true });
    expect(session.learned.fire).toBe(true);
  });

  test("turning or thrusting alone counts as steering", () => {
    for (const input of [{ turn: 1 as const }, { thrust: true }]) {
      const session = createSession({ best: 0, seed: 1 });
      start(session);
      tick(session, { ...IDLE, ...input });
      expect(session.learned.steer).toBe(true);
    }
  });
});

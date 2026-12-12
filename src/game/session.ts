import { createGame, step, type Game, type GameEvent, type Input } from "./game.ts";
import { nextRandom } from "./random.ts";
import type { World } from "./world.ts";

export type Screen = "title" | "playing" | "paused" | "gameOver";

export interface Session {
  screen: Screen;
  game: Game | null;
  best: number;
  /** Set on game over when the score beat the previous best. */
  newBest: boolean;
  rng: number;
  clock?: () => Date;
  /** Controls the player has used since the page loaded; the others get an on-screen hint during play. */
  learned: { steer: boolean; fire: boolean };
  /** Fire has been released since the game started, so Space held from the start prompt doesn't count as firing. */
  fireReleased: boolean;
}

export interface SessionOptions {
  best: number;
  seed: number;
  clock?: () => Date;
}

export function createSession(options: SessionOptions): Session {
  return {
    screen: "title",
    game: null,
    best: options.best,
    newBest: false,
    rng: options.seed | 0,
    clock: options.clock,
    learned: { steer: false, fire: false },
    fireReleased: false,
  };
}

/** Starts a game from the title screen, or reboots after game over, in the given play area. */
export function start(session: Session, world?: World): void {
  if (session.screen !== "title" && session.screen !== "gameOver") return;
  const [value, rng] = nextRandom(session.rng);
  session.rng = rng;
  session.game = createGame({ seed: Math.floor(value * 2 ** 31), clock: session.clock, world });
  session.newBest = false;
  session.fireReleased = false;
  session.screen = "playing";
}

export function pause(session: Session): void {
  if (session.screen === "playing") session.screen = "paused";
}

export function resume(session: Session): void {
  if (session.screen === "paused") session.screen = "playing";
}

export function tick(session: Session, input: Input): GameEvent[] {
  if (!session.game || session.screen === "paused") return [];
  if (session.screen === "playing") {
    session.learned.steer ||= input.turn !== 0 || input.targetHeading !== null || input.thrust;
    session.fireReleased ||= !input.fire;
    session.learned.fire ||= input.fire && session.fireReleased;
  }
  const events = step(session.game, input);
  if (events.some((e) => e.type === "gameOver")) {
    session.screen = "gameOver";
    session.newBest = session.game.score > session.best;
    session.best = Math.max(session.best, session.game.score);
  }
  return events;
}

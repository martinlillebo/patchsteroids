import { createGame, step, type Game, type GameEvent, type Input } from "./game.ts";
import { nextRandom } from "./random.ts";

export type Screen = "title" | "playing" | "paused" | "gameOver";

export interface Session {
  screen: Screen;
  game: Game | null;
  best: number;
  /** Set on game over when the score beat the previous best. */
  newBest: boolean;
  rng: number;
  clock?: () => Date;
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
  };
}

/** Starts a game from the title screen, or reboots after game over. */
export function start(session: Session): void {
  if (session.screen !== "title" && session.screen !== "gameOver") return;
  const [value, rng] = nextRandom(session.rng);
  session.rng = rng;
  session.game = createGame({ seed: Math.floor(value * 2 ** 31), clock: session.clock });
  session.newBest = false;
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
  const events = step(session.game, input);
  if (events.some((e) => e.type === "gameOver")) {
    session.screen = "gameOver";
    session.newBest = session.game.score > session.best;
    session.best = Math.max(session.best, session.game.score);
  }
  return events;
}

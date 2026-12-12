import { describe, expect, test } from "vitest";
import { createGame } from "./game.ts";

describe("Satellite and Capsules", () => {
  test("a game starts with the Satellite plus 2 Capsules", () => {
    const game = createGame({ seed: 1 });
    expect(game.satellite).not.toBeNull();
    expect(game.capsules).toBe(2);
  });
});

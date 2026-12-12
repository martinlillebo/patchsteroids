import { WORLD_HEIGHT, WORLD_WIDTH } from "./world.ts";

export interface Vec {
  x: number;
  y: number;
}

export interface Satellite {
  pos: Vec;
  vel: Vec;
  heading: number;
  thrusting: boolean;
}

export interface Game {
  satellite: Satellite | null;
  capsules: number;
}

export interface GameOptions {
  seed: number;
}

export function createGame(_options: GameOptions): Game {
  return {
    satellite: {
      pos: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
      vel: { x: 0, y: 0 },
      heading: -Math.PI / 2,
      thrusting: false,
    },
    capsules: 2,
  };
}

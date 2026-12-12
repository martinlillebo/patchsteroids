/** The play area, in game units. Always 16:9. */
export interface World {
  width: number;
  height: number;
}

export const FULL_WORLD: World = { width: 1600, height: 900 };

/** A zoomed-in play area for small screens, so Vulnerabilities and their labels are big enough to read. */
export const COMPACT_WORLD: World = { width: 1120, height: 630 };

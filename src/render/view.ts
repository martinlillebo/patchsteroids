import { COMPACT_WORLD, FULL_WORLD, type World } from "../game/world.ts";

/** The virtual screen the HUD, menus and touch zones are laid out on; the play area is scaled to fill it. */
export const SCREEN_WIDTH = FULL_WORLD.width;
export const SCREEN_HEIGHT = FULL_WORLD.height;

export interface View {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Device pixels per screen unit. */
  scale: number;
  /** CSS pixels per screen unit, for mapping pointer positions. */
  cssScale: number;
  /** Enlarges HUD and menu text on small screens so it stays readable. */
  ui: number;
}

const MAX_DPR = 2;
/** Below this many CSS pixels per screen unit, HUD and menu text gets enlarged. */
const READABLE_SCALE = 0.8;
const MAX_UI = 1.8;
/** Below this many CSS pixels per unit of the full play area, games use the compact one. */
const COMPACT_BELOW = 0.6;

/** Fits a 16:9 screen into the window, with black bars where the shapes differ. */
export function createView(canvas: HTMLCanvasElement, onResize: (view: View) => void): View {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const view: View = { canvas, ctx, scale: 1, cssScale: 1, ui: 1 };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const cssScale = Math.min(window.innerWidth / SCREEN_WIDTH, window.innerHeight / SCREEN_HEIGHT);
    const cssWidth = Math.floor(SCREEN_WIDTH * cssScale);
    const cssHeight = Math.floor(SCREEN_HEIGHT * cssScale);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    view.cssScale = cssWidth / SCREEN_WIDTH;
    view.scale = canvas.width / SCREEN_WIDTH;
    view.ui = Math.min(Math.max(READABLE_SCALE / view.cssScale, 1), MAX_UI);
    onResize(view);
  };

  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize", resize);
  resize();
  return view;
}

/** The play area for a new game: the compact one where the full one would be too small to read. */
export function chooseWorld(): World {
  const long = Math.max(window.innerWidth, window.innerHeight);
  const short = Math.min(window.innerWidth, window.innerHeight);
  const fullScale = Math.min(long / FULL_WORLD.width, short / FULL_WORLD.height);
  return fullScale < COMPACT_BELOW ? COMPACT_WORLD : FULL_WORLD;
}

/** Maps a client (CSS pixel) position to screen units. */
export function toScreen(view: View, clientX: number, clientY: number): { x: number; y: number } {
  const rect = view.canvas.getBoundingClientRect();
  return { x: (clientX - rect.left) / view.cssScale, y: (clientY - rect.top) / view.cssScale };
}

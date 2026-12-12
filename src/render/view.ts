import { WORLD_HEIGHT, WORLD_WIDTH } from "../game/world.ts";

export interface View {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Device pixels per world unit. */
  scale: number;
  /** CSS pixels per world unit, for mapping pointer positions. */
  cssScale: number;
  dpr: number;
  /** Enlarges HUD and small text on small screens so it stays readable. */
  ui: number;
}

const MAX_DPR = 2;
/** Below this many CSS pixels per world unit, small text gets enlarged. */
const READABLE_SCALE = 0.75;

/** Fits a 16:9 play area into the window, with black bars where the shapes differ. */
export function createView(canvas: HTMLCanvasElement, onResize: (view: View) => void): View {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const view: View = { canvas, ctx, scale: 1, cssScale: 1, dpr: 1, ui: 1 };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const cssScale = Math.min(window.innerWidth / WORLD_WIDTH, window.innerHeight / WORLD_HEIGHT);
    const cssWidth = Math.floor(WORLD_WIDTH * cssScale);
    const cssHeight = Math.floor(WORLD_HEIGHT * cssScale);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    view.dpr = dpr;
    view.cssScale = cssWidth / WORLD_WIDTH;
    view.scale = canvas.width / WORLD_WIDTH;
    view.ui = Math.min(Math.max(READABLE_SCALE / view.cssScale, 1), 1.6);
    onResize(view);
  };

  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize", resize);
  resize();
  return view;
}

/** Maps a client (CSS pixel) position to world coordinates. */
export function toWorld(view: View, clientX: number, clientY: number): { x: number; y: number } {
  const rect = view.canvas.getBoundingClientRect();
  return { x: (clientX - rect.left) / view.cssScale, y: (clientY - rect.top) / view.cssScale };
}

import { WORLD_WIDTH } from "../game/world.ts";
import { toWorld, type View } from "../render/view.ts";

/** In world units. */
export const JOYSTICK_RADIUS = 90;
const DEAD_ZONE = 14;
const THRUST_THRESHOLD = 0.55;

export interface TouchActions {
  /** A tap anywhere: start, reboot or resume. Returns true if it was consumed. */
  onTap(pos: { x: number; y: number }): boolean;
}

interface Stick {
  id: number;
  origin: { x: number; y: number };
  knob: { x: number; y: number };
}

/**
 * Left half: a joystick appears where the thumb lands; the Satellite turns toward its
 * direction and thrusts past a threshold. Right half: holding fires.
 */
export class Touch {
  stick: Stick | null = null;
  private firing = new Set<number>();
  used = false;

  constructor(
    private view: View,
    actions: TouchActions,
  ) {
    const opts = { passive: false } as const;

    const start = (e: TouchEvent) => {
      e.preventDefault();
      this.used = true;
      for (const t of Array.from(e.changedTouches)) {
        const pos = toWorld(this.view, t.clientX, t.clientY);
        if (actions.onTap(pos)) continue;
        if (pos.x < WORLD_WIDTH / 2) {
          if (!this.stick) this.stick = { id: t.identifier, origin: pos, knob: pos };
        } else {
          this.firing.add(t.identifier);
        }
      }
    };
    const move = (e: TouchEvent) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (this.stick?.id !== t.identifier) continue;
        const pos = toWorld(this.view, t.clientX, t.clientY);
        const dx = pos.x - this.stick.origin.x;
        const dy = pos.y - this.stick.origin.y;
        const len = Math.hypot(dx, dy);
        const clamp = len > JOYSTICK_RADIUS ? JOYSTICK_RADIUS / len : 1;
        this.stick.knob = { x: this.stick.origin.x + dx * clamp, y: this.stick.origin.y + dy * clamp };
      }
    };
    const end = (e: TouchEvent) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (this.stick?.id === t.identifier) this.stick = null;
        this.firing.delete(t.identifier);
      }
    };

    // Listen on the document so thumbs on the black bars still count.
    document.addEventListener("touchstart", start, opts);
    document.addEventListener("touchmove", move, opts);
    document.addEventListener("touchend", end, opts);
    document.addEventListener("touchcancel", end, opts);
  }

  reset(): void {
    this.stick = null;
    this.firing.clear();
  }

  private get vector(): { dx: number; dy: number; len: number } | null {
    if (!this.stick) return null;
    const dx = this.stick.knob.x - this.stick.origin.x;
    const dy = this.stick.knob.y - this.stick.origin.y;
    return { dx, dy, len: Math.hypot(dx, dy) };
  }

  get targetHeading(): number | null {
    const v = this.vector;
    return v && v.len > DEAD_ZONE ? Math.atan2(v.dy, v.dx) : null;
  }

  get thrust(): boolean {
    const v = this.vector;
    return !!v && v.len > JOYSTICK_RADIUS * THRUST_THRESHOLD;
  }

  get fire(): boolean {
    return this.firing.size > 0;
  }
}

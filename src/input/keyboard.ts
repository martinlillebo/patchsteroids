const LEFT = new Set(["ArrowLeft", "KeyA"]);
const RIGHT = new Set(["ArrowRight", "KeyD"]);
const THRUST = new Set(["ArrowUp", "KeyW"]);
const FIRE = new Set(["Space"]);
const PAUSE = new Set(["KeyP", "Escape"]);
const MUTE = new Set(["KeyM"]);
const HANDLED = new Set([...LEFT, ...RIGHT, ...THRUST, ...FIRE, ...PAUSE, ...MUTE, "ArrowDown"]);

export interface KeyboardActions {
  /** Space pressed (not auto-repeat): start or reboot. */
  onStart(): void;
  onPause(): void;
  onMute(): void;
}

export class Keyboard {
  private down = new Set<string>();

  constructor(actions: KeyboardActions) {
    window.addEventListener("keydown", (e) => {
      if (HANDLED.has(e.code)) e.preventDefault();
      this.down.add(e.code);
      if (e.repeat) return;
      if (FIRE.has(e.code)) actions.onStart();
      if (PAUSE.has(e.code)) actions.onPause();
      if (MUTE.has(e.code)) actions.onMute();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
  }

  private any(keys: Set<string>): boolean {
    for (const k of keys) if (this.down.has(k)) return true;
    return false;
  }

  get turn(): -1 | 0 | 1 {
    return ((this.any(RIGHT) ? 1 : 0) - (this.any(LEFT) ? 1 : 0)) as -1 | 0 | 1;
  }

  get thrust(): boolean {
    return this.any(THRUST);
  }

  get fire(): boolean {
    return this.any(FIRE);
  }
}

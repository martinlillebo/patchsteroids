import "./style.css";
import { DT, type GameEvent, type Input } from "./game/game.ts";
import { createSession, pause, resume, start, tick } from "./game/session.ts";
import { Keyboard } from "./input/keyboard.ts";
import { JOYSTICK_RADIUS, Touch } from "./input/touch.ts";
import { Sound } from "./audio/sound.ts";
import { hitsButton, PAUSE_BUTTON, Renderer, SOUND_BUTTON } from "./render/scene.ts";
import {
  drawControlHints,
  drawGameOver,
  drawJoystick,
  drawPause,
  drawRotateHint,
  TitleAnimation,
} from "./render/screens.ts";
import { chooseWorld, createView, toScreen } from "./render/view.ts";
import { loadBest, saveBest } from "./storage.ts";

const REBOOT_GUARD = 1.2;
const MAX_FRAME = 0.1;

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
let renderer: Renderer | null = null;
const view = createView(canvas, () => renderer?.bake());
renderer = new Renderer(view);

const sound = new Sound();
const session = createSession({ best: loadBest(), seed: Date.now() % 2 ** 31 });
const title = new TitleAnimation();
const coarsePointer = matchMedia("(pointer: coarse)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let sinceGameOver = 0;

const isTouch = () => coarsePointer.matches || touch.used;
const isPortrait = () => isTouch() && window.innerHeight > window.innerWidth;
const canReboot = () => session.screen !== "gameOver" || sinceGameOver >= REBOOT_GUARD;

function begin(): void {
  if (!canReboot()) return;
  start(session, chooseWorld());
  renderer!.reset();
}

function togglePause(): void {
  if (session.screen === "playing") pause(session);
  else if (session.screen === "paused") resume(session);
}

const keyboard = new Keyboard({
  onStart: () => {
    if (session.screen === "title" || session.screen === "gameOver") begin();
  },
  onPause: togglePause,
  onMute: () => sound.toggleMute(),
});

// Mouse users can click the speaker too; touches are handled by Touch below.
canvas.addEventListener("click", (e) => {
  if (hitsButton(SOUND_BUTTON, toScreen(view, e.clientX, e.clientY))) sound.toggleMute();
});

const touch = new Touch(view, {
  onTap: (pos) => {
    if (isPortrait()) return true;
    if (hitsButton(SOUND_BUTTON, pos)) {
      sound.toggleMute();
      return true;
    }
    if (session.screen === "title" || session.screen === "gameOver") {
      begin();
      return true;
    }
    if (session.screen === "paused") {
      resume(session);
      return true;
    }
    if (hitsButton(PAUSE_BUTTON, pos)) {
      pause(session);
      touch.reset();
      return true;
    }
    return false;
  },
});

window.addEventListener("blur", () => pause(session));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause(session);
});

function readInput(): Input {
  const targetHeading = touch.targetHeading;
  return {
    turn: targetHeading === null ? keyboard.turn : 0,
    targetHeading,
    thrust: keyboard.thrust || touch.thrust,
    fire: keyboard.fire || touch.fire,
  };
}

function react(events: GameEvent[]): void {
  const sparks = renderer!.sparks;
  for (const e of events) {
    if (e.type === "fired") sound.fire();
    if (e.type === "patched") sound.patched(e.severity);
    if (e.type === "fridayPatched") sound.fridayPatched();
    if (e.type === "satelliteLost") sound.satelliteLost();
    if (e.type === "capsuleProvisioned") sound.capsuleProvisioned();
    if (e.type === "waveStarted") renderer!.showRound(e.wave);
    if (e.type === "patched") sparks.burst(e.pos.x, e.pos.y, e.severity, e.severity === "Critical" ? 18 : 12, 240);
    if (e.type === "fridayPatched") sparks.burst(e.pos.x, e.pos.y, "friday", 24, 280);
    if (e.type === "satelliteLost") sparks.burst(e.pos.x, e.pos.y, "satellite", 36, 300);
    if (e.type === "gameOver") {
      saveBest(session.best);
      sinceGameOver = 0;
    }
  }
}

let accumulator = 0;
let last = performance.now();
let playTime = 0;

function frame(now: number): void {
  const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  const r = renderer!;

  if (isPortrait()) {
    if (session.screen === "playing") pause(session);
    drawRotateHint(view.ctx, canvas);
    requestAnimationFrame(frame);
    return;
  }

  if (session.screen !== "paused") {
    accumulator += elapsed;
    while (accumulator >= DT) {
      accumulator -= DT;
      if (session.screen === "playing" || session.screen === "gameOver") react(tick(session, readInput()));
    }
    r.update(elapsed);
    sound.heartbeat(elapsed, session.game, session.screen === "playing");
    if (session.screen === "gameOver") sinceGameOver += elapsed;
    if (session.screen === "playing") playTime += elapsed;
  }

  const ctx = r.begin(elapsed);
  if (session.screen === "title") {
    const still = reducedMotion.matches;
    if (!still) title.update(elapsed);
    title.draw(r, session.best, isTouch(), still);
    r.sparks.draw(ctx, r.sprites);
  } else if (session.game) {
    const touchUi = isTouch();
    r.drawGame(session.game, session.best, touchUi && session.screen === "playing");
    if (session.screen === "playing") {
      drawControlHints(ctx, {
        learned: session.learned,
        touch: touchUi,
        ui: view.ui,
        time: playTime,
        joystickRadius: JOYSTICK_RADIUS,
      });
      if (touch.stick) drawJoystick(ctx, touch.stick.origin, touch.stick.knob, JOYSTICK_RADIUS);
    }
    if (session.screen === "paused") drawPause(ctx, view.ui);
    if (session.screen === "gameOver") {
      drawGameOver(ctx, session.game, session.best, session.newBest, canReboot(), view.ui);
    }
  }
  r.drawSoundButton(sound.muted);
  requestAnimationFrame(frame);
}

document.fonts.load(`32px 'Red Hat Mono'`).finally(() => {
  last = performance.now();
  requestAnimationFrame(frame);
});

// Exposed in development only, for testing from the console.
if (import.meta.env.DEV) Object.assign(window, { patchsteroids: { session } });

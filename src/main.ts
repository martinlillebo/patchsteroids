import "./style.css";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./game/world.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min(window.innerWidth / WORLD_WIDTH, window.innerHeight / WORLD_HEIGHT);
  const cssWidth = Math.floor(WORLD_WIDTH * scale);
  const cssHeight = Math.floor(WORLD_HEIGHT * scale);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  draw();
}

function draw(): void {
  ctx.setTransform(canvas.width / WORLD_WIDTH, 0, 0, canvas.height / WORLD_HEIGHT, 0, 0);
  ctx.fillStyle = "#05080d";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.strokeStyle = "rgba(80, 140, 170, 0.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 50) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_HEIGHT);
  }
  for (let y = 0; y <= WORLD_HEIGHT; y += 50) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
  }
  ctx.stroke();
  ctx.font = "48px 'Red Hat Mono'";
  ctx.fillStyle = "#5ff";
  ctx.textAlign = "center";
  ctx.fillText("CVEsteroids", WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
}

window.addEventListener("resize", resize);
resize();
document.fonts.ready.then(draw);

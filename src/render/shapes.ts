// Outline builders. Each adds closed subpaths to a Path2D so one colour is stroked as one path.

type Point = [number, number];

function polyline(path: Path2D, x: number, y: number, angle: number, points: Point[], close: boolean): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  points.forEach(([px, py], i) => {
    const wx = x + px * cos - py * sin;
    const wy = y + px * sin + py * cos;
    if (i === 0) path.moveTo(wx, wy);
    else path.lineTo(wx, wy);
  });
  if (close) path.closePath();
}

/** The Satellite: a body with two solar panels and a dish on the nose. Local +x is the heading. */
export function satellitePath(path: Path2D, x: number, y: number, heading: number, scale = 1): void {
  const s = (pts: Point[]) => pts.map(([a, b]) => [a * scale, b * scale] as Point);
  polyline(path, x, y, heading, s([[-9, -7], [5, -7], [5, 7], [-9, 7]]), true);
  // Panels with a strut and a middle seam.
  polyline(path, x, y, heading, s([[-7, -10], [1, -10], [1, -25], [-7, -25]]), true);
  polyline(path, x, y, heading, s([[-7, 10], [1, 10], [1, 25], [-7, 25]]), true);
  polyline(path, x, y, heading, s([[-3, -7], [-3, -10]]), false);
  polyline(path, x, y, heading, s([[-3, 7], [-3, 10]]), false);
  polyline(path, x, y, heading, s([[-7, -17.5], [1, -17.5]]), false);
  polyline(path, x, y, heading, s([[-7, 17.5], [1, 17.5]]), false);
  // Dish: a shallow bowl opening forward, with its feed.
  const dish: Point[] = [];
  for (let i = -4; i <= 4; i++) {
    const t = i / 4;
    dish.push([9 + 4 * t * t, 9 * t]);
  }
  polyline(path, x, y, heading, s(dish), false);
  polyline(path, x, y, heading, s([[5, 0], [17, 0]]), false);
}

export function flamePath(path: Path2D, x: number, y: number, heading: number, length: number, scale = 1): void {
  polyline(path, x, y, heading, [[-11 * scale, -4 * scale], [(-11 - length) * scale, 0], [-11 * scale, 4 * scale]], false);
}

/** A small cone-shaped space capsule, pointing up. */
export function capsulePath(path: Path2D, x: number, y: number, size: number): void {
  const h = size;
  const w = size * 0.8;
  polyline(path, x, y, 0, [[-w * 0.18, -h * 0.5], [w * 0.18, -h * 0.5], [w * 0.5, h * 0.38], [-w * 0.5, h * 0.38]], true);
  polyline(path, x, y, 0, [[-w * 0.36, h * 0.38], [-w * 0.3, h * 0.5], [w * 0.3, h * 0.5], [w * 0.36, h * 0.38]], false);
}

/** A lumpy outline: radius multipliers spaced evenly around the centre. */
export function vulnerabilityPath(path: Path2D, x: number, y: number, angle: number, radius: number, shape: number[]): void {
  const points = shape.map((m, i) => {
    const a = (i / shape.length) * Math.PI * 2;
    return [Math.cos(a) * radius * m, Math.sin(a) * radius * m] as Point;
  });
  polyline(path, x, y, angle, points, true);
}

/** The classic flying-saucer outline. */
export function saucerPath(path: Path2D, x: number, y: number): void {
  polyline(path, x, y, 0, [[-32, 2], [-14, -7], [14, -7], [32, 2], [14, 11], [-14, 11]], true);
  polyline(path, x, y, 0, [[-32, 2], [32, 2]], false);
  polyline(path, x, y, 0, [[-10, -7], [-6, -16], [6, -16], [10, -7]], false);
}

/** An "Are we affected?" email. */
export function envelopePath(path: Path2D, x: number, y: number): void {
  polyline(path, x, y, 0, [[-9, -6], [9, -6], [9, 6], [-9, 6]], true);
  polyline(path, x, y, 0, [[-9, -6], [0, 1.5], [9, -6]], false);
}

export function pauseIconPath(path: Path2D, x: number, y: number, size: number): void {
  const w = size * 0.22;
  const h = size * 0.5;
  path.rect(x - size * 0.3, y - h, w, h * 2);
  path.rect(x + size * 0.3 - w, y - h, w, h * 2);
}

import { describe, expect, test } from "vitest";
import { heartbeatInterval, hitsToClear } from "./heartbeat.ts";

describe("Heartbeat", () => {
  test("counts the Erratum hits left to clear the screen: a Critical takes 1 + 2 + 4", () => {
    expect(hitsToClear([{ severity: "Critical" }])).toBe(7);
    expect(hitsToClear([{ severity: "Important" }, { severity: "Moderate" }])).toBe(4);
    expect(hitsToClear([])).toBe(0);
  });

  test("beats about once a second at the start of a Wave and quickens as it is patched", () => {
    const start = heartbeatInterval(28, 28);
    const half = heartbeatInterval(14, 28);
    const last = heartbeatInterval(1, 28);
    expect(start).toBeGreaterThanOrEqual(0.9);
    expect(start).toBeLessThanOrEqual(1.1);
    expect(half).toBeLessThan(start);
    expect(last).toBeLessThan(half);
    expect(last).toBeLessThanOrEqual(0.35);
  });
});

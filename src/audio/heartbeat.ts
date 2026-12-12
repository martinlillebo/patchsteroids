import type { Severity } from "../content.ts";

const HITS: Record<Severity, number> = { Critical: 7, Important: 3, Moderate: 1 };
const SLOWEST = 1;
const FASTEST = 0.28;

/** Erratum hits left to clear these Vulnerabilities, Follow-ups included. */
export function hitsToClear(vulnerabilities: readonly { severity: Severity }[]): number {
  return vulnerabilities.reduce((sum, v) => sum + HITS[v.severity], 0);
}

/** Seconds between beats: slow at the start of a Wave, quickening as it is patched. */
export function heartbeatInterval(remaining: number, atWaveStart: number): number {
  const progress = atWaveStart > 0 ? 1 - Math.min(remaining / atWaveStart, 1) : 0;
  return SLOWEST + (FASTEST - SLOWEST) * progress;
}

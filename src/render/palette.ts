import type { Severity } from "../content.ts";

export const colours = {
  background: "#05080d",
  grid: "rgba(90, 150, 190, 0.06)",
  satellite: "#3ff0ff",
  errata: "#4dff7a",
  friday: "#ff3df2",
  grey: "#8a919c",
  text: "#d8e2ea",
  dim: "#6d7884",
  ok: "#4dff7a",
  failed: "#ff3b4a",
} as const;

export const severityColours: Record<Severity, string> = {
  Critical: "#ff3b4a",
  Important: "#ff6a00",
  Moderate: "#ffd000",
};

export const FONT = "'Red Hat Mono', ui-monospace, monospace";

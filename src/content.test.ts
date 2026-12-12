import { describe, expect, test } from "vitest";
import { classics, roster, SEVERITIES, text } from "./content.ts";

const RED_HAT = /^https:\/\/access\.redhat\.com\//;
const CVE = /^CVE-\d{4}-\d{4,}$/;

const everyCritical = [...roster, ...classics];

describe("Critical roster and classics", () => {
  test.each(everyCritical.map((entry) => [entry.name, entry] as const))(
    "%s has a Red Hat link and a well-formed CVE",
    (_, entry) => {
      expect(entry.redHatUrl).toMatch(RED_HAT);
      expect(entry.cve).toMatch(CVE);
      if (entry.bulletinUrl) expect(entry.bulletinUrl).toMatch(RED_HAT);
    },
  );

  test.each(everyCritical.map((entry) => [entry.name, entry] as const))(
    "%s's related CVEs each have a valid Severity and a Red Hat link",
    (_, entry) => {
      for (const related of entry.related) {
        expect(SEVERITIES).toContain(related.severity);
        expect(related.severity).not.toBe("Critical"); // Follow-ups are never Critical
        expect(related.redHatUrl).toMatch(RED_HAT);
        expect(related.cve).toMatch(CVE);
      }
    },
  );

  test("names are unique, so a Follow-up traces back to one entry", () => {
    const names = everyCritical.map((e) => e.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("every entry records when its ratings were checked against Red Hat", () => {
    for (const entry of everyCritical) expect(entry.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("Game over stats line", () => {
  test("reads like a kernel log: uptime in minutes and seconds, then the counts", () => {
    expect(text.panicStats(192, 47, 2)).toBe("uptime 3m12s · 47 Vulnerabilities patched · 2 Friday 9.9s");
  });

  test("uses the singular for one", () => {
    expect(text.panicStats(5.9, 1, 1)).toBe("uptime 0m05s · 1 Vulnerability patched · 1 Friday 9.9");
  });
});

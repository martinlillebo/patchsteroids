// All player-facing text. Adding next year's Vulnerabilities or renaming the game is a change to this file only.

export type Severity = "Critical" | "Important" | "Moderate";
export const SEVERITIES: readonly Severity[] = ["Critical", "Important", "Moderate"];

export interface RelatedCve {
  cve: string;
  /** Red Hat's threat_severity for this CVE. */
  severity: Severity;
  redHatUrl: string;
}

export interface RosterEntry {
  name: string;
  /** Shown in the Boot log; Red Hat rates it Critical. */
  cve: string;
  redHatUrl: string;
  /** Red Hat Security Bulletin, where there is one. */
  bulletinUrl?: string;
  /** Label Follow-ups' Boot log lines when their Severity matches. */
  related: RelatedCve[];
  /** Date the ratings were last confirmed against Red Hat's security data. */
  checked: string;
}

const cveUrl = (cve: string) => `https://access.redhat.com/security/cve/${cve.toLowerCase()}`;
const bulletinUrl = (id: string) => `https://access.redhat.com/security/vulnerabilities/${id}`;

export const roster: readonly RosterEntry[] = [
  {
    name: "PHP2Shell",
    cve: "CVE-2026-115560",
    redHatUrl: cveUrl("CVE-2026-115560"),
    bulletinUrl: bulletinUrl("RHSB-2026-013"),
    related: [
      { cve: "CVE-2026-109618", severity: "Important", redHatUrl: cveUrl("CVE-2026-109618") },
      { cve: "CVE-2026-109619", severity: "Important", redHatUrl: cveUrl("CVE-2026-109619") },
    ],
    checked: "2026-12-12",
  },
  {
    name: "React2Shell",
    cve: "CVE-2025-55182",
    redHatUrl: cveUrl("CVE-2025-55182"),
    related: [
      { cve: "CVE-2025-55184", severity: "Important", redHatUrl: cveUrl("CVE-2025-55184") },
      { cve: "CVE-2025-55183", severity: "Moderate", redHatUrl: cveUrl("CVE-2025-55183") },
    ],
    checked: "2026-12-12",
  },
  {
    name: "java4shell",
    cve: "CVE-2026-114938",
    redHatUrl: cveUrl("CVE-2026-114938"),
    bulletinUrl: bulletinUrl("RHSB-2026-018"),
    related: [],
    checked: "2026-12-12",
  },
  {
    name: "NGINX2Root",
    cve: "CVE-2026-123007",
    redHatUrl: cveUrl("CVE-2026-123007"),
    bulletinUrl: bulletinUrl("RHSB-2026-019"),
    related: [{ cve: "CVE-2026-123634", severity: "Important", redHatUrl: cveUrl("CVE-2026-123634") }],
    checked: "2026-12-12",
  },
  {
    name: "NFS2ROOT",
    cve: "CVE-2026-99362",
    redHatUrl: cveUrl("CVE-2026-99362"),
    related: [],
    checked: "2026-12-12",
  },
  {
    name: "ruby2shell",
    cve: "CVE-2026-132825",
    redHatUrl: cveUrl("CVE-2026-132825"),
    bulletinUrl: bulletinUrl("RHSB-2026-021"),
    related: [],
    checked: "2026-12-12",
  },
];

/** Satire from terminal2shell.com; not a real CVE. */
export const terminal2Shell = {
  name: "Terminal2Shell",
  cvss: "CVSS 11.0",
  /** The site's "indicators of compromise"; one labels each Follow-up. */
  prompts: ["$", "%", ">", "❯", "#"],
  url: "https://terminal2shell.com",
} as const;

export const friday = {
  name: "Friday 9.9",
  label: "CVSS 9.9 · Fri 16:59",
  /** Written beside each Escalation in flight. The classic is listed twice so it comes up most. */
  questions: [
    "Are we affected?",
    "Are we affected?",
    "Is there a patch yet?",
    "Can you confirm by EOD?",
    "Saw this on LinkedIn. Are we OK?",
    "Do we need to reboot?",
    "Does this affect Windows?",
    "Is this the one from the news?",
    "Quick call?",
    "Can we just block it at the firewall?",
  ],
} as const;

export const text = {
  title: "Patchsteroids",
  start: "Press Space or tap to start",
  controlsKeyboard: "←/→ or A/D turn · ↑ or W thrust · Space fire Errata · P pause · M sound",
  controlsTouch: "Left thumb: steer and thrust · Right thumb: fire Errata",
  /** Drawn as each Erratum in flight. */
  erratum: "erratum",
  best: (n: number) => `best ${n}`,
  credits:
    "Not affiliated with or endorsed by Red Hat or Atari. Red Hat and Satellite are trademarks of Red Hat; Asteroids is a trademark of Atari. Terminal2Shell: terminal2shell.com.",
  willNotFix: "Low · Will not fix",
  fridayPatched: "Patched. Enjoy the rest of the weekend.",
  newCapsule: "New Capsule provisioned",
  promoting: "Promoting Capsule to Satellite… (unsupported procedure)",
  pause: "systemctl suspend",
  pauseResume: "P, Esc or tap to resume",
  panic: "Kernel panic - not syncing: Out of Capsules",
  panicEnd: "---[ end Kernel panic - not syncing: Out of Capsules ]---",
  finalScore: (score: number, best: number) => `score ${score} · best ${best}`,
  newBest: "new best",
  reboot: "Press Space or tap to reboot",
  rotate: "Rotate your phone",
  hudScore: (n: number) => `${n}`,
  hudBest: (n: number) => `best ${n}`,
  moreCapsules: (n: number) => `+${n}`,
  bootOk: "[  OK  ]",
  bootFailed: "[FAILED]",
  patchedCritical: (name: string, cve: string) => `Patched ${name} (${cve})`,
  patchedRelated: (cve: string, origin: string) => `Patched ${cve} (${origin})`,
  patchedFollowUp: (origin: string) => `Patched follow-up to ${origin}`,
  /** Labels a Follow-up with no related CVE at its Severity. */
  followUpLabel: (origin: string) => `↳ ${origin}`,
  patchedFriday: `Patched ${friday.name}`,
  compromisedBy: (what: string) => `Satellite compromised by ${what}`,
  quoted: (question: string) => `"${question}"`,
} as const;

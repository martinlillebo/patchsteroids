# Vulnerability research, December 2026

Gathered on 2026-12-12 by a research agent. Items marked ✓ were also checked directly against the source that day; everything else must be checked against Red Hat before it ships, per the [roster rule](../design.md#critical-roster).

- Red Hat rating of a CVE: `https://access.redhat.com/hydra/rest/securitydata/cve/<CVE>.json`, field `threat_severity`.
- Red Hat bulletins: `https://access.redhat.com/security/vulnerabilities/RHSB-<year>-<nnn>`.
- Red Hat's ratings are often lower than NVD's or the headline CVSS score. The game uses Red Hat's.

## In the roster

### PHP2Shell ✓

- Disclosed 21 October 2026 in core PHP; found by OpenAI, Wiz and calif.io.
- CVE-2026-109618 (memory corruption when an allocation fails during request parsing) and CVE-2026-109619 (stale pointers reused after a fatal error interrupts cleanup). The bulletin rates them Important: RHEL 8 and later default to PHP-FPM, which makes remote code execution hard. RHEL 7–10 are affected; RHEL 7 by CVE-2026-109619 only.
- CVE-2026-115560 (session serializer mismatch), announced by PHP on 23 October as a third issue in the same feature: Red Hat `threat_severity` Critical, CVSS 8.1.
- Sources: [RHSB-2026-013](https://access.redhat.com/security/vulnerabilities/RHSB-2026-013), [CVE-2026-115560 security data](https://access.redhat.com/hydra/rest/securitydata/cve/CVE-2026-115560.json).

### React2Shell ✓

- CVE-2025-55182 in React Server Components 19.0–19.2.0, which also affects Next.js and similar frameworks. Disclosed 3 December 2025, CVSS 10.0, in CISA's Known Exploited Vulnerabilities catalog. Red Hat rates it Critical; no Red Hat product ships the affected packages.
- Follow-ups published 11 December 2025: CVE-2025-55184, denial of service (Important); CVE-2025-55183, source code exposure (Moderate); CVE-2025-67779, which completed the incomplete fix for CVE-2025-55184. A further denial of service, CVE-2026-23864, followed in January 2026.
- Sources: [react.dev, 3 Dec 2025](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components), [react.dev, 11 Dec 2025](https://react.dev/blog/2025/12/11/denial-of-service-and-source-code-exposure-in-react-server-components).

### Other Criticals ✓

Every CVE in this table, and NGINX2Root's Important CVE-2026-123634, was checked against Red Hat's `threat_severity` on 2026-12-12; all match. NGINX2Root uses CVE-2026-123007 in the Boot log.

| Name | CVEs | Component | Disclosed | Affected | Source |
|---|---|---|---|---|---|
| java4shell | CVE-2026-114938 | OpenJDK 17/21/25 Base64 decoder on AVX-512 CPUs | Nov 2026 | RHEL 8–10 | RHSB-2026-018 |
| NGINX2Root | CVE-2026-123007, CVE-2026-123633, CVE-2026-121810, CVE-2026-113425; CVE-2026-123634 is rated Important | nginx HTTP/2, HTTP/3, resolver, mail proxy | Nov 2026 | RHEL 8–10 | RHSB-2026-019 |
| NFS2ROOT | CVE-2026-99362 | Kernel NFS server, pre-auth remote root | Nov 2026 | RHEL 7 extended support, RHEL 8–10 | [CVE page](https://access.redhat.com/security/cve/cve-2026-99362) |
| ruby2shell | CVE-2026-132825 | Ruby string case conversion, one-byte heap overflow | Nov 2026 | RHEL 8–10; Satellite 6.16–6.19 (fixed); OpenShift, OpenStack | RHSB-2026-021 |

### Terminal2Shell ✓ (satire)

- [terminal2shell.com](https://terminal2shell.com), live from about 9 November 2026. No CVE.
- Its jokes: a CVSS score of 11.0 out of 10; "Open a terminal. There is no step 2."; indicators of compromise `$ % > ❯ #`; the fix `SHELL=/bin/false`; vendors replying "That is what a terminal is"; and the claim that every other *2Shell exploit depends on it.
- It parodies the 2026 wave of *2Shell names.

## Not in the roster

Not rated Critical by Red Hat, or not shipped by Red Hat. Candidates for future content updates.

| Name | CVEs | Red Hat rating | Notes |
|---|---|---|---|
| RediShell | CVE-2025-49844 | Important | Redis and Valkey Lua use-after-free, Oct 2025 |
| MongoBleed | CVE-2025-14847 | Not rated | MongoDB pre-auth memory leak, Dec 2025 |
| Copy Fail → Dirty Frag → Fragnesia | CVE-2026-31431 → CVE-2026-43284, CVE-2026-43500 → CVE-2026-46300 | Important | Kernel, Apr–May 2026; a real follow-up chain |
| CIFSwitch | CVE-2026-46243 | Important | Kernel CIFS client |
| GhostLock | CVE-2026-43499, CVE-2026-53166 | Important / Moderate | Kernel locking |
| HTTP/2 Bomb | CVE-2026-49975 (httpd), CVE-2026-47774 (Envoy) | Important | HTTP/2 header-compression denial of service, Jun 2026 |
| ipv6_frag_escape | CVE-2026-53362 | Important | Container escape, RHEL 10 only |
| wp2shell | CVE-2026-63030, CVE-2026-60137 | Not shipped by Red Hat | WordPress core |
| KindaRails2Shell | CVE-2026-66066 | Important | Rails Active Storage; Satellite not affected |
| Brotli2Shell (also Node2Shell, HTTP2Shell, Broccoli2Shell) | CVE-2026-111497 | Important | Brotli decoder; a Satellite 6 container listed as affected |
| Upload2Shell | CVE-2026-125396 | Important | Ghostscript sandbox escape |
| usb2shell | CVE-2026-98232 | Important | Kernel SCSI handling via a malicious USB stick |
| DirtyAH6, TUNderflow, PPPoEject, DiagSpill | CVE-2026-80844, CVE-2026-81000, CVE-2026-68121, CVE-2026-74469 | Important | Kernel network stack, local root |
| Shai-Hulud npm worm | None | n/a | npm supply chain, Sep and Nov 2025 |

### Excluded by decision

Red Hat's own incidents are never used as material:

- The Red Hat Consulting GitLab breach, October 2025.
- The "Mini Shai-Hulud" npm worm, which compromised packages under `@redhat-cloud-services` in May 2026 (RHSB-2026-006).

## Classics

Shellshock and the xz backdoor are in the game as rare Criticals. Their ratings were checked against Red Hat on 2026-12-12; CVE-2014-6277 and CVE-2014-6278 have no Red Hat rating.

| Name | CVE | Red Hat rating |
|---|---|---|
| Heartbleed | CVE-2014-0160 | Important |
| Shellshock | CVE-2014-6271, then CVE-2014-7169 for the incomplete first fix; also CVE-2014-7186, CVE-2014-7187, CVE-2014-6277, CVE-2014-6278 | Critical; Important; Moderate (7186, 7187) |
| Dirty COW | CVE-2016-5195 | Important |
| Dirty Pipe | CVE-2022-0847 | Important |
| PwnKit | CVE-2021-4034 (disclosed Jan 2022) | Important |
| Baron Samedit | CVE-2021-3156 | Important |
| Looney Tunables | CVE-2023-4911 | Important |
| regreSSHion | CVE-2024-6387 | Important (RHEL 9 only) |
| xz/liblzma backdoor | CVE-2024-3094 | Critical (no RHEL release affected) |

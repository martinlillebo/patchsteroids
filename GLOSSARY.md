# Game domain

A minimalistic, pun-driven Asteroids-style browser game themed on Linux security: a Red Hat Satellite in orbit fends off incoming vulnerabilities with errata.

## Language

### The player

**Satellite**:
The player's ship: a Red Hat Satellite server, taken literally as a satellite in orbit.
_Avoid_: ship, spaceship, player

**Capsule**:
A spare Satellite held in reserve; the game's equivalent of an extra life.
_Avoid_: life, extra ship

**Erratum** (plural **Errata**):
What the Satellite fires: always a security advisory (RHSA).
_Avoid_: bullet, shot, patch, laser

### Threats

**Vulnerability**:
A drifting hazard that destroys the Satellite on contact; the game's equivalent of an asteroid.
_Avoid_: asteroid, rock, CVE

**Severity**:
A Vulnerability's rank on Red Hat's scale, shown as its size: Critical (largest), Important, Moderate. Low is never a Vulnerability.
_Avoid_: size, level, CVSS score, High, Medium

**Follow-up**:
A Vulnerability left behind when an Erratum only partly fixes its parent; always one Severity below the parent.
_Avoid_: fragment, child, debris, split

**Wave**:
A batch of Critical Vulnerabilities; the next one arrives once the screen is clear. Shown to players as "ROUND n" when it starts.
_Avoid_: level, stage, lifecycle environment

**Classic**:
A famous older Critical (Shellshock, the xz backdoor) that rarely replaces a roster entry in a Wave.
_Avoid_: legacy, retro, oldie

**Friday 9.9**:
A hostile that crosses the screen and fires Escalations at the Satellite; the game's equivalent of the flying saucer. Not a Vulnerability: it never splits.
_Avoid_: saucer, UFO, Scanner, boss, enemy

**Escalation**:
What a Friday 9.9 fires: a worried email, most often "Are we affected?".
_Avoid_: enemy bullet, ping

### Screen

**Boot log**:
The systemd-style message log that reports each patched Vulnerability and each lost Satellite.
_Avoid_: kill feed, console, journal

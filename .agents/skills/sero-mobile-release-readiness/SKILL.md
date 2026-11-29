---
name: seroo-mobile-release-readiness
description: Evaluate whether a Seroo mobile build is ready for internal UAT or release based on functional acceptance, security, accessibility, device testing, dependencies, and operational readiness.
---

# Seroo Mobile Release Readiness

1. Read PRD, Definition of Done, Test Strategy, Security Baseline, Accessibility UX QA, and Open Decisions.
2. Inspect scripts and build profiles that actually exist; do not invent commands.
3. Separate static checks, automated tests, emulator tests, physical device tests, and outlet UAT.
4. Check unresolved P0/P1 issues, role/outlet isolation, POS duplicate submission, financial display, stock consistency, session handling, crash/error states, and dependency advisories.
5. Verify that release config does not include development endpoints, debug logs, test credentials, or unnecessary platform permissions.
6. Do not claim ready if critical flows have not been exercised on a representative Android tablet.
7. Do not perform release, upload, signing, production deployment, or destructive actions without explicit approval.

## Output

Return `READY`, `READY WITH RISKS`, or `NOT READY`, with evidence, blockers, risk owners, and exact missing verification. A passing Expo Doctor alone never means release-ready.

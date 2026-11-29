---
name: seroo-mobile-security-audit
description: Perform a read-only security review of the Seroo React Native Expo app and its backend integration, focusing on secrets, session storage, role/outlet isolation, IDOR, API handling, platform permissions, and data leakage.
---

# Seroo Mobile Security Audit

1. Read `AGENTS.md`, `mobile/AGENTS.md`, `docs/mobile/SECURITY-BASELINE.md`, `SECURITY-AUDIT-CHECKLIST.md`, `OPEN-DECISIONS.md`, and `API-CONTRACT.md`.
2. Default to read-only. Never print secret values or personal/financial records. Do not change files, install packages, reset databases, or run destructive/active tests without explicit approval.
3. Inspect authentication/session lifecycle, secure storage, logout, unauthorized handling, and protected navigation.
4. Inspect role/outlet authorization assumptions. Treat all client IDs and route parameters as attacker-controlled. Verify backend enforcement where code is available; otherwise report `Not verified`.
5. Inspect API transport, HTTPS configuration, headers, retries, timeout handling, error messages, logs, and data retention.
6. Inspect `.env` handling without reading values, `EXPO_PUBLIC_*`, deep links, platform permissions, and debug/release config.
7. Review dependency advisories using available read-only commands. Never apply `npm audit fix --force` automatically.
8. Separate confirmed vulnerabilities, potential risks, design gaps, and unverified backend controls.

## Severity

- Critical: likely compromise, cross-outlet financial data exposure, credential leakage, or unauthorized high-impact writes.
- High: exploitable auth/session weakness, IDOR/BOLA, privilege escalation, sensitive data leakage.
- Medium: meaningful weakness requiring conditions or limited impact.
- Low: defense-in-depth or limited exposure.
- Info: observation or hardening opportunity.

## Output

For each finding include ID, severity, file/line, evidence, scenario, impact, recommended fix, and status (`Confirmed`, `Potential`, `Not verified`). End with prioritized remediation. State explicitly that mobile code review is not a penetration test and cannot prove backend security.

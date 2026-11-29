---
name: seroo-mobile-feature
description: Implement or modify one feature in the Teh Tarik Seroo React Native Expo mobile app, following its PRD, role permissions, outlet scope, JavaScript conventions, and backend boundaries.
---

# Seroo Mobile Feature Workflow

Use this skill when implementing or changing a mobile feature such as POS, login, outlet selection, finance screens, stock, waste, or dashboards.

## Procedure

1. Read `AGENTS.md`, `mobile/AGENTS.md`, and the relevant sections of `docs/mobile/PRD.md`, `ARCHITECTURE.md`, `SCREEN-FLOW.md`, `API-CONTRACT.md`, and `OPEN-DECISIONS.md`.
2. Inspect the existing mobile routes, components, services, `package.json`, and current coding patterns before editing.
3. Identify the exact user role, outlet scope, entry point, successful flow, loading/empty/error states, and API dependency.
4. If a required business rule or API contract is unknown, do not invent it. Implement only a clearly labeled UI prototype or ask a focused question if the missing decision blocks implementation.
5. Propose a small implementation plan and list the files to change.
6. Implement one coherent vertical slice. Keep screens presentational; put API calls in service modules and reusable UI in shared components only when reuse is real.
7. Use JavaScript and installed packages. Do not add TypeScript, a new state manager, UI kit, styling framework, or data-fetching library without explicit approval.
8. Enforce role-aware navigation in the client for UX, while assuming the backend must independently authorize every request.
9. Add or update tests when the repo already has a test setup. Do not invent test commands; inspect `package.json` scripts.
10. Run relevant checks and report exact commands/results. Do not claim device verification if only static checks were run.

## Required implementation checks

- Outlet and role context are visible and correct.
- Loading, empty, success, validation, network, unauthorized, and server-error states are handled where relevant.
- Submit actions cannot be accidentally duplicated.
- Money/date/quantity formatting follows the API contract.
- No secrets are placed in mobile code or `EXPO_PUBLIC_*` variables.
- No direct Prisma/PostgreSQL access exists in mobile.
- No Majo, QRIS gateway, or delivery-service integration is added unless the scope changes explicitly.

## Final response

Summarize what changed, files touched, behavior implemented, checks run, test results, and any blockers/open decisions. Mention anything not verified on a physical device.

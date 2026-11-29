---
name: seroo-mobile-api-integration
description: Connect Seroo React Native/Expo screens to the Hono backend API, including authentication, outlet-scoped requests, loading and error handling, and safe mobile configuration.
---

# Seroo Mobile API Integration Workflow

Use this skill when adding or modifying API calls, API client configuration, session handling, or server-data flows in mobile.

## Procedure

1. Read `AGENTS.md`, `mobile/AGENTS.md`, `docs/mobile/ARCHITECTURE.md`, `docs/mobile/API-CONTRACT.md`, and relevant PRD/open-decision sections.
2. Inspect the actual Hono backend routes and response schemas before writing client code. The endpoint list in `API-CONTRACT.md` is a proposal until verified in backend source.
3. Confirm method, path, payload, auth requirement, role/outlet scope, success schema, error schema, pagination, money/date format, and write retry behavior.
4. If the backend route or contract does not exist, do not fake a production endpoint. Record the missing contract and either stop or build a clearly isolated mock-only prototype if requested.
5. Reuse or create one centralized API client. Keep base URL, authorization header, JSON parsing, timeout, and error normalization out of individual screens.
6. Read base URL from environment configuration. Use a LAN IP or tunnel for a physical device; `localhost` on Android points to the device, not the development laptop.
7. Never put API keys, DB credentials, service secrets, or private signing keys in `EXPO_PUBLIC_*` variables or mobile source.
8. Do not trust client-supplied user ID, role, creator ID, price, or outlet access. Backend must derive identity and permission from the authenticated session and validate all business values.
9. For order creation and other writes, inspect idempotency/retry support. Never add blind automatic retries for operations that can create duplicate records.
10. Handle 400/422, 401, 403, 404, 409, 429, 5xx, timeout, and network-unavailable states distinctly where useful.
11. Avoid logging access tokens, passwords, or sensitive payloads.
12. Run existing checks and, where possible, test against a known development API. Report the exact environment and endpoint used without exposing credentials.

## Domain-specific guardrails

- POS final totals and authoritative prices come from backend validation.
- Cash/QRIS are payment methods recorded by the application; no gateway settlement integration is assumed.
- Financial reports come from backend calculations. Do not compute or relabel net profit in the client.
- Stock balances and movements are controlled by backend transactions, not client-side arithmetic.
- Outlet selection must be limited to memberships returned/authorized by backend.

## Final response

Report actual backend routes verified, request/response shapes used, files changed, error cases handled, tests/commands run, and any contract gaps.

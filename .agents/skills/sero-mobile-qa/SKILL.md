---
name: seroo-mobile-qa
description: Review and test Seroo mobile features for role permissions, outlet isolation, POS correctness, responsive tablet/phone behavior, API failures, and regressions.
---

# Seroo Mobile QA Workflow

Use this skill when reviewing a feature, writing/running tests, preparing UAT, or checking a release candidate.

## Procedure

1. Read `docs/mobile/PRD.md`, `SCREEN-FLOW.md`, `DEFINITION-OF-DONE.md`, and `OPEN-DECISIONS.md` for the feature under test.
2. Inspect `package.json` and the test setup. Use existing scripts. Do not add a new test framework without explaining the need and obtaining approval when it adds significant dependencies.
3. Derive test cases from acceptance criteria, including a happy path, validation failure, permission denial, empty state, server error, and network interruption where applicable.
4. Test role boundaries: Crew, Manager, Owner. Also test outlet membership boundaries; do not assume a user can query all outlets.
5. For POS, verify product/variant/add-on selection, quantity, cart total preview, backend-confirmed total, payment method, duplicate-submit prevention, and failure recovery.
6. For finance, verify outlet/date/month filters, labels, currency formatting, and consistency with backend response. Do not validate an undefined net-profit formula.
7. For stock, verify units, positive quantities, statuses, and that the app never creates a balance change without backend confirmation.
8. For waste and expenses, verify required fields, actor permissions, timestamps, and selected outlet.
9. Check touch targets, keyboard, safe area, orientation, text scaling, and small/large screen layouts.
10. Run safe checks (for example `npx expo-doctor`, existing lint/test scripts). Do not run database reset, destructive migration, or production write operations.
11. Clearly distinguish automated checks, manual simulator checks, and physical-device UAT. Never claim testing that did not occur.

## Risk-focused test cases

- User from Outlet A attempts to access Outlet B by changing a route or request parameter.
- Owner attempts a write action.
- Crew attempts to create an expense.
- Double tap/timeout during order submission.
- Backend rejects a product/variant that became unavailable.
- Network fails after request submission but before the response arrives.
- Date boundary around midnight and monthly period boundaries.
- Decimal stock quantities and units.

## Final response

Provide a concise test matrix with scenario, expected behavior, result, and evidence/limitations. List all commands actually run and blockers that remain.

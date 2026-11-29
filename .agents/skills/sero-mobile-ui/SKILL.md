---
name: seroo-mobile-ui
description: Design, implement, or review UI components and responsive screens for Seroo's tablet-first Crew POS and mobile Manager/Owner views using React Native StyleSheet.
---

# Seroo Mobile UI Workflow

Use this skill when creating or refining screen layouts, forms, POS interactions, navigation presentation, or reusable UI components.

## Procedure

1. Read `mobile/AGENTS.md` and `docs/mobile/DESIGN-SYSTEM.md`; consult `PRD.md` and `SCREEN-FLOW.md` for the target role and task.
2. Inspect existing components, theme tokens, assets, and navigation. Reuse existing patterns before creating new ones.
3. Identify target device class: Crew Android tablet first; Manager/Owner smaller mobile layouts. Do not assume all users use the same screen size.
4. Design the primary task first. Crew POS should minimize repeated taps and keep product selection, cart, total, and payment status clear.
5. Use React Native `StyleSheet`; do not introduce a styling framework. Prefer system fonts until official brand typography is provided.
6. Use semantic theme tokens; do not scatter arbitrary color literals. The official Seroo color palette and final assets are not established by the PRD, so keep the theme easy to replace.
7. Ensure main touch actions are about 48x48 dp or larger where practical. Provide labels for important icon buttons.
8. Include loading, empty, error, disabled, and success states. Do not represent network-pending actions as completed.
9. Check safe areas, keyboard overlap, long labels, large text settings, landscape/portrait behavior, and responsive breakpoints.
10. Do not use color alone to communicate status. Pair status colors with text or icons.
11. Run the existing app/check commands where possible and report the device sizes actually checked.

## UI rules

- No emoji as primary UI icons.
- No fake live data. Demo fixtures must be clearly marked.
- No financial metric without a clear label, period, and unit.
- Never label an incomplete cashflow figure as net profit.
- Keep outlet and period context visible on operational and financial screens.
- Use confirmation for destructive/irreversible actions.

## Final response

Describe the screen/interaction changes, responsive behavior, states handled, accessibility considerations, files changed, and what remains unverified.

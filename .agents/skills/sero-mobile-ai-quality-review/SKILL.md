---
name: seroo-mobile-ai-quality-review
description: Review Seroo mobile code and UI for AI slop, generic screens, dead controls, mock-data leakage, overengineering, inconsistency, accessibility gaps, and maintainability issues.
---

# Seroo AI Quality / Anti-Slop Review

1. Read PRD, Design System, Screen Flow, AI Code Quality, Open Decisions, and Definition of Done.
2. Inspect actual repo patterns and package list before judging or recommending changes.
3. Review one feature/screen at a time. Default to read-only unless user asks for fixes.
4. Identify dead buttons, fake completion, placeholder content, unrealistic mock metrics, duplicate code, unnecessary abstractions/dependencies, inconsistent visual tokens, inaccessible controls, and client-side business rules.
5. Distinguish objective defects from subjective design preferences. Cite exact files/lines and explain user impact.
6. Do not recommend full rewrites where a local fix is sufficient. Do not invent Seroo business rules to make a screen look complete.

## Output

Use severity `P0` (data/security/critical workflow), `P1` (functional/UX quality), `P2` (polish/maintainability). Include evidence, user impact, and smallest reasonable fix. For read-only audits do not edit files.

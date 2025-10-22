# Plan: Experience Cohesion & Social Confidence

## Overview
Visual style, copy tone, and secondary feature polish vary widely across screens. Functional parity for social features (likes, follows, notifications) still needs validation, and accessibility guardrails are light. This plan delivers a cohesive experience pass while ensuring engagement features work as advertised.

## Objectives
1. Establish a consistent visual + copy style guide and enforce it across components.
2. Audit and shore up social/engagement functionality so likes, saves, follows, and notifications behave reliably.
3. Improve accessibility (contrast, spacing) and add guardrails to prevent future drift.
4. Capture QA evidence and documentation so the team can maintain the experience.

## Workstreams

### A. Brand System & Copy Standards
- Produce `/docs/brand/identity.md` outlining palette, typography scale, iconography, and tone; align `constants/colors.ts`, `global.css`, and `components/base` tokens.
- Build a UI copy table (`/docs/brand/ui-copy.md`) covering primary flows (auth, create, cookbook, diagnostics, errors) with approved tone + capitalization.
- Update shared components (`Text`, `Button`, `EmptyState`, `BannerNotification`) to consume tokens and theme spacing consistently.

### B. Screen-by-Screen Cohesion
- Run an audit across `app/(tabs)`, `app/settings`, `app/diagnostics`, recipe modals, and onboarding to replace ad-hoc styles with brand tokens.
- Normalize empty states and banners (icon + title + support copy + CTA) using reusable layouts.
- Capture before/after screenshots and store them in `/qa-evidence/brand-polish-checklist.md`.

### C. Social & Engagement Confidence
- Validate Supabase interactions for likes/saves/follows/comments (`services/recipes.ts`, `services/social.ts`, `stores/socialStore.ts`) with a QA matrix in `/qa-evidence/functional-parity-checklist.md`.
- Ensure notifications tab either functions end-to-end or is hidden until backend support lands.
- Add optimistic update guards (error handling, rollback) where missing and emit telemetry for key actions (`like_toggled`, `follow_failed`).
- Verify share/export buttons work or provide intentional messaging if deferred.

### D. Accessibility & Automation
- Run WCAG AA contrast checks for light/dark themes; adjust tokens or component styles as needed.
- Add lint/config checks to prevent inline hex usage and enforce spacing/typography tokens.
- Create a regression test harness (visual diff or storybook snapshot) for core components.
- Document accessibility guidelines and onboarding notes in `/docs/brand/accessibility.md`.

## Dependencies
- Platform resilience plan (telemetry, diagnostics).
- Content experience plan (shared helpers for captions/metadata).

## Acceptance Criteria
- Brand tokens drive all major screens; copy follows approved tone with documented references.
- Social features pass QA checklist with Supabase-backed verification.
- Accessibility criteria met (contrast, spacing, touch targets) and guardrails prevent regressions.
- Documentation + screenshots stored in `/docs/brand` and `/qa-evidence/` for future audits.

## References
- `constants/colors.ts`, `global.css`, `components/base/*`
- `app/(tabs)/*`, `app/settings/*`, `app/diagnostics.tsx`
- `components/recipe/RecipeCard.tsx`, `components/recipe/CommentList.tsx`
- `services/social.ts`, `stores/socialStore.ts`, `qa-evidence/*`

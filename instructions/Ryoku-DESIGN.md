# Ryoku 1.0 Amaterasu — a hand

## Mission
Create implementation-ready, token-driven UI guidance for Ryoku 1.0 Amaterasu — a hand that is optimized for consistency, accessibility, and fast delivery across documentation site.

## Brand
- Product/brand: Ryoku 1.0 Amaterasu — a hand
- URL: https://ryoku.dev/
- Audience: developers and technical teams
- Product surface: documentation site

## Style Foundations
- Visual style: clean, functional, implementation-oriented
- Main font style: `font.family.primary=Space Grotesk Variable`, `font.family.stack=Space Grotesk Variable, Space Grotesk, system-ui, sans-serif`, `font.size.base=16px`, `font.weight.base=400`, `font.lineHeight.base=25.92px`
- Typography scale: `font.size.xs=9px`, `font.size.sm=10px`, `font.size.md=10.56px`, `font.size.lg=11px`, `font.size.xl=11.2px`, `font.size.2xl=11.52px`, `font.size.3xl=11.84px`, `font.size.4xl=12px`
- Color palette: `color.text.primary=#b0a9a0`, `color.text.secondary=#cdc4ba`, `color.text.tertiary=#958f87`, `color.text.inverse=#807a73`, `color.surface.base=#000000`
- Spacing scale: `space.1=4.8px`, `space.2=5.44px`, `space.3=5.76px`, `space.4=8px`, `space.5=9.6px`, `space.6=9.92px`, `space.7=10.4px`, `space.8=10.88px`
- Radius/shadow/motion tokens: `radius.xs=2px` | `motion.duration.instant=90ms`, `motion.duration.fast=160ms`, `motion.duration.normal=210ms`

## Accessibility
- Target: WCAG 2.2 AA
- Keyboard-first interactions required.
- Focus-visible rules required.
- Contrast constraints required.

## Writing Tone
Concise, confident, implementation-focused.

## Rules: Do
- Use semantic tokens, not raw hex values, in component guidance.
- Every component must define states for default, hover, focus-visible, active, disabled, loading, and error.
- Component behavior should specify responsive and edge-case handling.
- Interactive components must document keyboard, pointer, and touch behavior.
- Accessibility acceptance criteria must be testable in implementation.

## Rules: Don't
- Do not allow low-contrast text or hidden focus indicators.
- Do not introduce one-off spacing or typography exceptions.
- Do not use ambiguous labels or non-descriptive actions.
- Do not ship component guidance without explicit state rules.

## Guideline Authoring Workflow
1. Restate design intent in one sentence.
2. Define foundations and semantic tokens.
3. Define component anatomy, variants, interactions, and state behavior.
4. Add accessibility acceptance criteria with pass/fail checks.
5. Add anti-patterns, migration notes, and edge-case handling.
6. End with a QA checklist.

## Required Output Structure
- Context and goals.
- Design tokens and foundations.
- Component-level rules (anatomy, variants, states, responsive behavior).
- Accessibility requirements and testable acceptance criteria.
- Content and tone standards with examples.
- Anti-patterns and prohibited implementations.
- QA checklist.

## Component Rule Expectations
- Include keyboard, pointer, and touch behavior.
- Include spacing and typography token requirements.
- Include long-content, overflow, and empty-state handling.
- Include known page component density: links (55), buttons (38), lists (23), navigation (19), inputs (1).

- Extraction diagnostics: Audience and product surface inference confidence is low; verify generated brand context.

## Quality Gates
- Every non-negotiable rule must use "must".
- Every recommendation should use "should".
- Every accessibility rule must be testable in implementation.
- Teams should prefer system consistency over local visual exceptions.

# Labe5 – redesign (Ryoku-editorial look)

Reference: screenshot "Snímek obrazovky 2026-12-07 v 20.28.29" (Ryoku landing page) plus the
existing `instructions/Ryoku-DESIGN.md`. Headings use Fraunces.

## Intent
Make the whole songbook look like the reference: calm, editorial, warm-black. It is a visual change only:
routing, unlock, crypto, search, transposition and data stay as they are.

## Goals
- Fraunces for headings (h1/h2, song title, group titles, unlock title), including italic for secondary headings.
- Space Grotesk for body and UI. It is bundled now (it was only named in the CSS before, never loaded).
- Uppercase, letter-spaced micro labels (nav, buttons, chips, status) in Space Grotesk.
- Numbered section label on a hairline: `02 AUTOŘI ────────` (shared helper, see below).
- Outline controls instead of filled ones (buttons, letter chips, mode switch); the active state is an inverted fill.
- Framed panels with corner marks (unlock dialog, song toolbar, empty/error states).
- Faint grain over the background, static, `pointer-events: none`, off under `prefers-reduced-motion` and `prefers-contrast: more`.
- Light theme keeps the same typography and shapes on warm paper.
- Applies to every view: home, song, authors/playlists/tags and their details, not-found, unlock dialog, header/footer.

## Non-goals / anti-goals
- No photo or hero illustration. No change to routes, data, crypto or SW logic.
- Song body (lyrics + chords) stays sans, chords bold in `--chord`. Contrast must not drop.
- No external requests: fonts are self-hosted and precached; the app must still work fully offline.

## Constraints
- Tap targets stay ≥ 44px. Visible focus ring stays (`--focus`).
- Color tokens stay plain `#rrggbb` literals (`tests/contrast.test.js` parses them); new tokens get contrast checks.
- 358 existing tests keep passing. Class names used by tests/JS are kept; new classes are additive.
- Fonts: `public/fonts/` (woff2, OFL, from Google Fonts), 324 KB total: Fraunces roman + italic and Space Grotesk, each in latin + latin-ext (Czech needs latin-ext for ě ř ů). `@font-face` with `font-display: swap`, variable axes.
  Fonts must be in the precache list. `scripts/lib/precache.js` must pick up `fonts/*.woff2`; a test pins that.

## Approaches considered
1. Restyle in place (CSS + light markup tweaks): safest, lacks the label/frame motifs.
2. **Restyle + a small shared UI helper (chosen by the user).** Same as 1 plus `public/app/ui/frame.js`
   with `sectionLabel(index, text)` and `frame(child)`; used by views for labels and framed panels.
3. Rebuild views: most faithful, high risk to tests/routing/unlock. Rejected.

## Shape of the work
- `tokens.css`: type scale (Fraunces display sizes with `clamp`), tracking token, grain, frame tokens.
- New `fonts.css` (the `@font-face` rules), linked from `index.html` before `tokens.css`.
- `app.css`: header (wordmark in Fraunces, uppercase nav with underline on the current item, outline buttons), home, lists, song page, unlock dialog, footer.
- `ui/frame.js` + unit test; views adopt it where a label or frame is wanted.
- Verification: contrast test extended, precache test for fonts, `npm test`, `npm run check`, and a visual check in Chrome (dark and light, mobile width and desktop, offline reload).

## Left to the builder
Exact sizes, spacing and the grain implementation (inline SVG feTurbulence data URI vs. none).
Which views get numbered section labels (numbers only where there are real sections, not decorative).

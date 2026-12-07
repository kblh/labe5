# Labe5 redesign (Ryoku-editorial look) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle every view of the songbook to the Ryoku-editorial look (Fraunces headings, Space Grotesk body, hairline section labels, outline controls, framed panels, faint grain) without changing behaviour.

**Architecture:** Pure CSS/token work plus one small shared DOM helper (`public/app/ui/frame.js`) that views call for section labels and frames. Fonts are self-hosted woff2 already downloaded to `public/fonts/`; the existing precache walker picks them up automatically. Logic, routing, crypto and data are untouched.

**Tech Stack:** Vanilla ESM/CSS, `node --test` (no jsdom: DOM code is tested with a stub `document`, visual work is verified in Chrome).

**Spec:** `docs/superpowers/specs/2026-12-07-labe5-redesign-design.md`

## Global Constraints

- Fonts: Fraunces (roman + italic) for headings, Space Grotesk for body/UI; both from `public/fonts/*.woff2` (latin + latin-ext each). No request to any other origin.
- Song text and chords stay sans; `.chord` stays bold and `--chord` coloured. Contrast of every text/surface pair stays ≥ 4.5:1 in dark and light.
- Colour tokens in `tokens.css` stay plain `#rrggbb` literals inside the `:root[data-theme=…]` blocks (parsed by `tests/contrast.test.js`). `app.css` contains no colour literals, only `var(--…)`.
- Tap targets ≥ 44px (`--tap-target`); `:focus-visible` ring stays.
- Grain is off under `prefers-reduced-motion: reduce`, `prefers-contrast: more` and `forced-colors: active`.
- Existing class names used by JS or tests stay; new classes are additive. All 358 existing tests keep passing.
- Czech UI copy, `lang="cs"`. Section numbers follow the nav order: Písně 01, Autoři 02, Playlisty 03, Tagy 04 (real sections only, never decorative numbering).

## Review Focus

- Czech diacritics (ě š č ř ž ý á í é ú ů ď ť ň) in headings must render in Fraunces, not a fallback: `fonts.css` has latin-ext faces covering U+011B, U+0159, U+016F (test in Task 1).
- Long song titles at 320px width with large Fraunces must wrap, not overflow horizontally (`overflow-wrap:anywhere`, `text-wrap:balance`; checked visually in Task 8).
- Offline: every font file and `fonts.css` is in `precache.json`; `dev/` stays excluded (test in Task 1).
- Grain or frames must never reduce legibility or intercept clicks (`pointer-events:none`; disabled in the three media queries; test in Task 2).
- Font loading slow or failing: fallback stacks (`Georgia`/`system-ui`) keep layout usable; `font-display: swap` (test in Task 1).

---

### Task 1: Self-hosted fonts and precache

**Files:**
- Create: `public/css/fonts.css`
- Modify: `public/index.html` (link `css/fonts.css` before `css/tokens.css`)
- Test: `tests/fonts.test.js`

**Interfaces:**
- Produces: font families `"Fraunces"` (normal + italic, weight 300–700, opsz 9–144) and `"Space Grotesk"` (weight 300–700) available to all CSS.

- [ ] **Step 1: Write the failing test** `tests/fonts.test.js`:
  - `fonts.css` has 6 `@font-face` blocks (3 families/styles × latin, latin-ext); every `src:url(../fonts/<file>)` file exists in `public/fonts/`; each block has `font-display: swap`.
  - the latin-ext blocks' `unicode-range` contain `U+0100-02BA` (covers ě, ř, ů).
  - `public/index.html` links `css/fonts.css` before `css/tokens.css`.
  - `buildPrecache('public').files` includes `css/fonts.css` and all six `fonts/*.woff2`, and nothing under `dev/`.
- [ ] **Step 2: Run** `node --test tests/fonts.test.js` → FAIL (`fonts.css` missing).
- [ ] **Step 3: Write `public/css/fonts.css`.** Use the exact unicode-ranges from Google's CSS (latin: `U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD`; latin-ext: `U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF`). File mapping: `fraunces-latin.woff2`, `fraunces-latin-ext.woff2` (style normal, `font-weight: 300 700`), `fraunces-italic-latin.woff2`, `fraunces-italic-latin-ext.woff2` (style italic), `space-grotesk-latin.woff2`, `space-grotesk-latin-ext.woff2` (`font-weight: 300 700`). Paths are `../fonts/…` (relative to `css/`). Add the `<link>` to `index.html`.
- [ ] **Step 4: Run** `node --test tests/fonts.test.js` → PASS; then `npm test` → all green.
- [ ] **Step 5: Commit** `git add public/fonts public/css/fonts.css public/index.html tests/fonts.test.js && git commit -m "feat(design): self-hosted Fraunces and Space Grotesk"`

### Task 2: Design tokens, contrast and CSS guard tests

**Files:**
- Modify: `public/css/tokens.css`, `tests/contrast.test.js`
- Create: `tests/design-css.test.js`

**Interfaces:**
- Produces tokens used by every later task: `--font-display` (`"Fraunces", "Iowan Old Style", Georgia, serif`), `--font-sans` (`"Space Grotesk", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; the old name `"Space Grotesk Variable"` is dropped), `--tracking-label: 0.14em`, `--font-size-label: 0.75rem`, `--font-size-display: clamp(2.25rem, 1.2rem + 5vw, 4.25rem)`, `--font-size-h2: clamp(1.5rem, 1.1rem + 1.6vw, 2.25rem)`, `--frame-mark: 12px`, `--hairline: var(--border)`.
- Colour tokens unchanged unless a new pair fails the contrast test.

- [ ] **Step 1: Extend tests.** In `contrast.test.js` add pairs `['--text-muted','--surface-raised']`, `['--accent','--surface-raised']`, `['--surface','--accent']` (inverted active state), `['--surface','--text']` (inverted primary button). In `tests/design-css.test.js` assert on the text of `app.css`: (a) no `#[0-9a-fA-F]{3,8}` literal; (b) the grain rule exists and contains `pointer-events: none`; (c) a media block each for `prefers-reduced-motion`, `prefers-contrast: more` and `forced-colors: active` that sets the grain to `display: none` (grain selector is `body::before`, class-free); (d) every `font-family:` declaration uses `var(--font-`.
- [ ] **Step 2: Run** both → the new contrast pairs may pass already; the design-css tests FAIL (no grain yet).
- [ ] **Step 3: Update `tokens.css`** with the tokens above. Adjust a colour only if a pair fails (keep Ryoku values for text and surface).
- [ ] **Step 4: Add the grain** to `app.css`: `body::before` fixed full-viewport, `pointer-events:none`, `z-index:0` below content (content wrappers `position:relative; z-index:1`), `opacity ~0.05`, background an inline SVG `feTurbulence` data-URI; the three media queries hide it. Replace any `font-family` literal in `app.css` with the tokens.
- [ ] **Step 5: Run** `npm test` → green. Commit `feat(design): type and frame tokens, grain, css guards`.

### Task 3: `ui/frame.js` shared helper

**Files:**
- Create: `public/app/ui/frame.js`, `tests/web-frame.test.js`

**Interfaces:**
- Produces (used by Tasks 5–7):
  - `formatIndex(n: number): string`: two digits, `1 → "01"`, `12 → "12"`.
  - `sectionLabel(index: number|null, text: string): HTMLElement`: `<div class="section-label" aria-hidden="true">` with `<span class="section-label-num">` (only if index given), `<span class="section-label-text">` (uppercase is done in CSS, text kept as given) and `<span class="section-label-rule">`. Decorative: `aria-hidden`, headings stay the accessible names.
  - `frame(child: Node, className?: string): HTMLElement`: `<div class="frame [className]">` containing `child`. Corner marks are pure CSS.
- Consumes: global `document` (textContent only).

- [ ] **Step 1: Write the failing test** with a stub `document` (createElement returning objects with `className`, `textContent`, `children`, `append`, `setAttribute`, `getAttribute`): `formatIndex(1)==='01'`, `formatIndex(12)==='12'`; `sectionLabel(2,'Autoři')` has `className 'section-label'`, `aria-hidden 'true'`, children classes `[section-label-num, section-label-text, section-label-rule]` with texts `'02'`, `'Autoři'`; `sectionLabel(null,'x')` has no num span; `frame(child,'toolbar')` has `className 'frame toolbar'` and child is its only child; text is set via `textContent` (a `<b>` in text stays literal).
- [ ] **Step 2: Run** → FAIL (module missing). **Step 3: Implement** the three functions. **Step 4: Run** → PASS, `npm test` green.
- [ ] **Step 5: Commit** `feat(design): section label and frame helper`.

### Task 4: App shell: header, nav, buttons, footer, toast

**Files:**
- Modify: `public/index.html`, `public/css/app.css` (header, nav, buttons, footer, toast, base typography)

**Interfaces:**
- Consumes: Task 2 tokens. Produces the base look other tasks inherit: `h1` in `--font-display` (weight 400, `font-optical-sizing:auto`, `line-height:1.05`, `text-wrap:balance`, size `--font-size-display`), `h2` smaller Fraunces, buttons outline + uppercase micro label (`--tracking-label`, `--font-size-label`), `.app-nav a[aria-current=page]` with a 1px underline offset 6px.

- [ ] **Step 1: index.html:** wordmark `<a class="app-title" href="#/">Labe5 <span class="app-title-sub">zpěvník</span></a>`; theme button text stays dynamic (set by `main.js`, do not change its ids/aria).
- [ ] **Step 2: CSS:** header on `--surface` with a hairline bottom border (no raised fill), wordmark in Fraunces, nav uppercase micro labels, centred on wide screens (`@media (min-width: 48rem)`), buttons outline with inverted fill on `:hover`-less active states (`aria-pressed="true"` keeps accent fill), footer status as micro label, toast outline. Keep `--tap-target`. Content wrappers above the grain.
- [ ] **Step 3: Run** `npm test` (green). **Step 4: Visual check** via `npm run serve` + Chrome at 390px and 1280px with `?fixture=1`: header does not overflow, nav wraps cleanly. **Step 5: Commit** `feat(design): header, nav, buttons, footer`.

### Task 5: Home and list views

**Files:**
- Modify: `public/css/app.css`, `public/app/views/home.js`, `public/app/views/lists-ui.js`, `public/app/ui/song-list.js`, `public/app/ui/letter-bar.js` (class names only if needed)

**Interfaces:**
- Consumes: `sectionLabel(index, text)` from Task 3.

- [ ] **Step 1: Markup:** home renders `sectionLabel(1, 'Písně')` above the controls (the visually-hidden `h1` stays); `indexView` renders `sectionLabel(n, title)` before the `h1` with n = 2 authors, 3 playlists, 4 tags (the caller passes `index`; add an `index` parameter to `indexView`/`detailView`, optional, default `null`); song group headings (`.song-group-title`) become hairline-led labels (CSS only, still `h2`).
- [ ] **Step 2: CSS:** search input outline on `--surface-raised`, 1px border (focus uses `--focus`), letter chips outline with inverted active state, mode switch as outline segmented control, song rows with hairline separators and Fraunces titles (`.song-title`), authors as micro label. Large-list `content-visibility` rule stays.
- [ ] **Step 3: Run** `npm test` (web-home, web-lists green). **Step 4: Visual check** (dark + light, 390px + 1280px). **Step 5: Commit** `feat(design): home and list views`.

### Task 6: Song page

**Files:**
- Modify: `public/css/app.css`, `public/app/views/song.js`

**Interfaces:**
- Consumes: `frame(child, className)` from Task 3.

- [ ] **Step 1: Markup:** wrap the toolbar element in `frame(toolbar, 'song-toolbar-frame')` and the locked-state panel (`.song-locked`) in `frame(…)`; the toolbar keeps its class and children so the control logic is untouched.
- [ ] **Step 2: CSS:** `.song-title` in Fraunces display size with `overflow-wrap:anywhere`; authors line and meta as micro labels; tags as outline chips (≥ 44px); toolbar buttons outline with inverted pressed state; `.part-chorus` keeps its accent left rule. Do not alter `.song-text`, `.seg`, `.chord`, `.lyric` rules.
- [ ] **Step 3: Run** `npm test` (web-song green). **Step 4: Visual check** on a fixture song incl. chords visible, transposed, chords hidden, 320px width with a long title. **Step 5: Commit** `feat(design): song page`.

### Task 7: Unlock dialog, not-found, error and empty states

**Files:**
- Modify: `public/css/app.css`, `public/app/views/unlock.js`, `public/app/views/not-found.js`

**Interfaces:**
- Consumes: `frame`, `sectionLabel` from Task 3.

- [ ] **Step 1: Markup:** wrap the unlock panel content in `frame(…)`; not-found and `.error-state` get a `sectionLabel(null, 'Chyba')`-style eyebrow where it fits (copy stays Czech and unchanged otherwise).
- [ ] **Step 2: CSS:** `.unlock-dialog` square corners, hairline border, framed corner marks (`.frame::before/::after` four corner marks via gradients, size `--frame-mark`); gesture dots keep size and states; backdrop unchanged.
- [ ] **Step 3: Run** `npm test` (unlock, web-gesture green). **Step 4: Visual check:** open the unlock dialog in Chrome (dark/light), draw gesture, error state. **Step 5: Commit** `feat(design): unlock, not-found and error states`.

### Task 8: Light theme, accessibility pass, verification, docs

**Files:**
- Modify: `public/css/app.css`, `public/css/tokens.css` (only if a pair fails), `docs/jak-to-funguje.md`

- [ ] **Step 1: Light theme:** check every earlier task in light mode (warm paper); grain opacity tuned for light; frame marks use `--text-muted`.
- [ ] **Step 2: A11y:** keyboard-tab through home, song, unlock: focus ring visible on all outline controls; `prefers-contrast: more` and `forced-colors` emulated in Chrome: grain gone, borders visible; zoom 200% no horizontal scroll at 390px.
- [ ] **Step 3: Offline/PWA:** `npm run build && npm run check`; serve, load once, go offline (DevTools), reload: fonts and layout intact; `precache.json` lists the six fonts; the sw cache version changed.
- [ ] **Step 4: Docs:** add a short "Písma a vzhled" note to `docs/jak-to-funguje.md` (fonts self-hosted in `public/fonts`, licence OFL, how to change tokens).
- [ ] **Step 5: Run** `npm test && npm run build && npm run check` → all green. **Step 6: Commit** `feat(design): light theme, a11y pass, docs`.

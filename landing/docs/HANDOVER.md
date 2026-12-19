# Handover: Kindlecare landing page

This document is for the developer taking over the landing page. Read it once end to end. After that, use it as a reference.

## 1. What this is

- A single-page marketing site for Kindlecare.
- It is **frontend only**: no backend, no database, no API calls, no cookies, no tracking.
- All people, centres, numbers and records shown on the page are **fictional sample data** in `src/app.js`.
- It links out to the clinical portal for sign-in (see [INTEGRATION.md](INTEGRATION.md)).

## 2. How the build works

`scripts/build.cjs` reads the sources and writes **one** HTML file, plus copies `public/`:

```
src/index.html ─┐
src/styles.css ─┤  + font, icons, GSAP, ScrollTrigger, Lenis from node_modules
src/app.js ─────┤ ───────────────────────────────────────────────────────────► dist/index.html
src/brand.json ─┘
public/* ─────────────────────────────────────────────────────────────────────► dist/*
```

Placeholders filled by the build:

| Token                                                 | Where    | Becomes                                                |
| ----------------------------------------------------- | -------- | ------------------------------------------------------ |
| `%%brand%%`, `%%tagline%%`, `%%meaning%%`, `%%hero%%` | HTML, JS | Values from `src/brand.json`                           |
| `%%css%%`, `%%code%%`, `%%libraries%%`                | HTML     | Inlined styles, app code, GSAP + ScrollTrigger + Lenis |
| `%%sprite%%`, `%%licenses%%`                          | HTML     | Icon sprite (only the icons used), third-party notices |
| `FONTFILE`                                            | CSS      | Base64 Plus Jakarta Sans                               |
| `@[icon-id]`, e.g. `@[video]`                         | HTML, JS | Inline Lucide icon (`<svg class=ico>`)                 |

To use a new icon, write its [Lucide](https://lucide.dev/icons) id as `@[id]` in the HTML or JS. The build adds it to the sprite automatically.

**Never edit `dist/`.** It is regenerated on every build.

## 3. Page map

The site has **two pages built from one template**:

- `/` (`dist/index.html`): for **parents/families**. Hero, `#journey` (4-step roadmap), `#remote` (care gap + remote map, merged), `#early`, `#platform` ("One connected system" with floating feature chips), `#benefits`, parent `#faq`, `.finish`.
- `/centres` (`dist/centres.html`): for **centres**. Hero, `#platform`, `#care`, `#ai`, `#languages`, `.strip`, `#workflow`, `#teams`, `#rbac`, team `#faq`, `.finish`.

In `src/index.html`, wrap markup in `<!-- @home -->…<!-- @end -->` or `<!-- @teams -->…<!-- @end -->` to put it on one page only; unwrapped markup appears on both. `scripts/build.cjs` strips the other page's blocks. `app.js` runs on both pages: `$()` returns a detached placeholder for missing sections, and code that measures or reads a section's children must check that the section exists (see `cast()` and `extras()`).

Sections in `src/index.html`, top to bottom, with the code that drives each one in `src/app.js`. In `app.js`, search for the `// ====` banner with the section id.

| Section                  | Purpose                                                                                                                                            | JS                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `header`                 | Sticky nav, theme toggle, Sign in, Request a demo                                                                                                  | Header navigation, mobile menu                               |
| `.hero`                  | Split layout: headline (tagline), intro and CTAs on the left, `#film` on the right (stacked on phones)                                             | Entrance at the end of `configure()` section                 |
| `#film` (inside `.hero`) | Product film: muted autoplay, unmute, click to zoom full screen                                                                                    | `#film` block (`enterTheater` / `exitTheater`)               |
| `#gap`                   | The care gap: switch between "without" and "with" Kindlecare                                                                                       | `showGap()`                                                  |
| `#remote`                | Remote therapy: family ↔ specialist route, live call card                                                                                         | `extras()`, choreography                                     |
| `#early`                 | Early-intervention screening pipeline (300+ parameters, expert review)                                                                             | `showEarly()`                                                |
| `#care`                  | Multidisciplinary care: notes from each therapist merge into one shared plan                                                                       | `showCare()`                                                 |
| `#ai`                    | AI Scribe: transcript → draft → clinician review                                                                                                   | `showScribe()`                                               |
| `#languages`             | Family messages in English / मराठी / हिंदी over WhatsApp, SMS, email                                                                               | `showMsg()`                                                  |
| `#platform`              | Sample centre dashboard                                                                                                                            | `dashboard()`                                                |
| `.strip #ribbon`         | Feature ribbon (leans with scroll speed)                                                                                                           | `#ribbon` in the header/feature-links block, `choreograph()` |
| `#workflow`              | Pinned scroll story: one visit, six steps                                                                                                          | `steps`, `showStory()`                                       |
| `#teams`                 | Six roles with illustrated characters and an animated-cursor portal simulation                                                                     | `journeys`, `machine()`, `persona()`, `cast()`               |
| `#rbac`                  | Role-based access matrix                                                                                                                           | `showAccess()`                                               |
| `#faq`                   | FAQ (native `<details>`)                                                                                                                           | n/a                                                          |
| `.finish`, `footer`      | Closing call to action, Pause motion toggle                                                                                                        | `configure()`                                                |
| `#contact`               | Footer demo form on both pages. "Request a demo" scrolls here; submit opens the visitor's email app addressed to `CONFIG.contactEmail` (no server) | `demoMailto()`                                               |
| `dialog#access`          | Sign-in dialog                                                                                                                                     | `popup()`                                                    |
| `dialog#tour`            | Interactive sample visit (in memory only)                                                                                                          | `openTour()`, `exercise()`                                   |

Animation lifecycle:

- `configure()` builds all scroll animations inside one `gsap.context`. It is reverted and rebuilt on resize, theme change and motion toggle.
- `quiet` is true when the user prefers reduced motion or has pressed **Pause motion**. Every animation must respect it.
- `choreograph()` handles scroll entrances. `phase2Motion()` runs the autoplay loops.

## 4. Styles

- `src/styles.css` grew in phases, so **later rules override earlier ones**. Before editing a selector, search for its last occurrence.
- Light mode is the default: `<html>` in `src/index.html` has no `dark` class. The `#theme` button in `app.js` toggles `dark` on and off.
- Desktop "one section per screen" sizing lives in `@media (min-width: 951px) and (min-height: 560px)`, with tighter tiers at `max-height: 860px` and `720px`.
- Breakpoint for phone/tablet layouts: 950px.

## 5. Testing

`npm test` builds, then loads `dist/index.html` in jsdom at three sizes:

- 1366×820
- 390×844
- 360×640 with reduced motion

At each size it clicks through every interactive section: roles, workflow, scribe, messages, gap, early, care, access, dialogs, sample visit, film and the theme and motion toggles.

jsdom does not render. After visual changes, also check in a real browser:

- desktop and phone widths
- dark mode
- reduced motion
- keyboard navigation

## 6. Content rules (important)

These come from the product owners. Keep them when editing copy.

- Brand is fixed: **Kindlecare** (capital K, lowercase c), tagline **"Ignite the potential within."**, brand meaning **"Lighting a small spark that keeps burning."** (kept separate from the tagline). Edit only via `src/brand.json`.
- Fictional examples only. No real patient, doctor or hospital names, and no internal reviews, on public pages.
- No diagnostic, accuracy or outcome claims without evidence. AI screening copy says it **supports expert review and does not diagnose**. "300+ clinically approved parameters" was confirmed by the product team.
- The portal currently writes the name as "KindleCare". The approved spelling for this site is "Kindlecare".

## 7. Known gaps / next steps

- Demo request form only builds a copyable draft. It needs a backend endpoint (see [INTEGRATION.md](INTEGRATION.md)).
- The intro film is `public/media/kindlecare-intro.mp4` (H.264, 1080p, ~28 MB, index at the start for fast streaming). It plays in `#film` and, very faintly, as the hero background (`.herobg`). To replace it, keep the file name or update both `data-src` attributes in `src/index.html`.
- No analytics or cookie banner (none needed until tracking is added).
- `app.js` is one large file, organised by section banners. If the page grows, splitting it into ES modules per section with a bundler (e.g. Vite) would be the natural next step.

# Kindlecare landing page

**Ignite the potential within.**

The public marketing site for Kindlecare, a platform for child development and rehabilitation centres. This repository is the **landing page only**. The clinical portal (app, backend, authentication) is a separate system. The landing page links to it for sign-in.

The page builds to one self-contained static file, `dist/index.html`. Fonts, icons, CSS, JavaScript and animation libraries are all inlined. The only other files it uses are the media files in `dist/media/`.

## Quick start

Requires Node.js 20 or newer.

```sh
npm ci          # install dependencies
npm run dev     # build, then preview at http://localhost:4173
npm test        # build, then run the smoke tests (desktop, phone, reduced motion)
npm run build   # build only -> dist/
```

## Folder structure

```
.
├── src/                    # Everything you edit for the page
│   ├── index.html          # Markup and copy (template with build placeholders)
│   ├── styles.css          # All styles: themes, layout, sections, animation states
│   ├── app.js              # All behaviour, fictional sample data and animations (CONFIG at the top)
│   └── brand.json          # Approved name, tagline and brand meaning
├── public/                 # Copied as-is into dist/
│   ├── media/              # Product film (mp4)
│   └── robots.txt
├── scripts/
│   ├── build.cjs           # src/ + public/ -> dist/index.html (inlines everything)
│   └── serve.cjs           # Local preview server for dist/
├── tests/
│   └── smoke.test.cjs      # jsdom smoke test of every interactive section
├── docs/
│   ├── HANDOVER.md         # Architecture, section map, conventions (start here)
│   ├── INTEGRATION.md      # How to connect it to the main product
│   └── CLAUDE-PROMPTS.md   # Optional prompts for AI-assisted work
├── archive/                # Old brand/logo explorations and research. Not part of the site
├── vercel.json             # Vercel deploy: npm run build -> serve dist/ + security headers
├── package.json
└── CLAUDE.md / AGENTS.md   # Brand and content rules (also read by AI coding agents)
```

`dist/` and `node_modules/` are generated and not committed.

## Documentation

- **[docs/HANDOVER.md](docs/HANDOVER.md)**: how the page is built, what each section is, where to change things, rules to keep.
- **[docs/INTEGRATION.md](docs/INTEGRATION.md)**: integration points (sign-in URL, demo request form, film, analytics) and options for hosting it with the main product.

## Deploying

Vercel builds the page itself (`vercel.json`: `npm ci` → `npm run build` → serves `dist/`). Keep the Vercel **Root Directory** set to the repository root. Any other static host works too: run `npm run build` and upload the contents of `dist/`.

## Tech

- Plain HTML, CSS and JavaScript. No framework.
- [GSAP 3](https://gsap.com) with ScrollTrigger for animation, and [Lenis](https://lenis.darkroom.engineering) for smooth scrolling.
- [Lucide](https://lucide.dev) icons.
- Plus Jakarta Sans font.
- Formatting: [Prettier](https://prettier.io). Run `npx prettier --write src scripts tests`.

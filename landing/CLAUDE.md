# Working on Kindlecare

Read [AGENTS.md](AGENTS.md), [README.md](README.md), [docs/HANDOVER.md](docs/HANDOVER.md) and [src/brand.json](src/brand.json) first. Work from the repository root. Use [task prompts](docs/CLAUDE-PROMPTS.md) individually when requested.

## Product and audience

Kindlecare serves Indian child development and rehabilitation centres. The core story is access followed by continuity. Imagine a family in Latur reaching a specialist in Bengaluru for the first time. Show how the next therapist can pick up the plan and how the family knows what happens next. The locations illustrate a journey and imply no clinical partnership.

The decision makers are centre leaders, clinicians and administrators. Families should also understand the benefit. Keep the language plain, respectful and specific. Use fictional examples only. Keep hospital names, real doctors, patient information, passwords and internal reviews out of public materials.

## Walkthrough

1. Hero and #film introduce the promise and the first connection. #film plays the ~2-minute intro film (also shown faintly behind the hero).
2. #gap, #remote, #early, #care and #ai explain the care gap, remote access, early-intervention screening, multidisciplinary therapy and a clinician reviewing a prepared draft. "300+ clinically approved parameters" is confirmed by the product team. Screening supports expert review and does not diagnose. Avoid other diagnostic, accuracy, achievement or outcome claims without evidence.
3. #platform demonstrates daily operations. #workflow follows a visit through check-in, assessment, documentation, payment and follow-up. #teams shows receptionist, doctor, therapist, accountant, center admin and super admin workflows. Preserve the animated cursor and the ability to select steps directly.
4. FAQ, interactive sample visit, enquiry and existing-team sign-in serve different needs. A prospective centre should be able to try the story and request contact without a clinical account.

## Implementation conventions

- Keep the approved name, tagline and separate brand meaning exact. Preserve the navy and teal portal palette, shaded backgrounds, Plus Jakarta Sans, dark mode and responsive layout. The approved logo is the K mark with an orange spark (`#mark` in src/index.html, redrawn as vector from docs/brand/kindlecare-logo-light.png); its stem uses `--logo-ink` so it reads in light and dark mode.
- Edit src/index.html, src/styles.css and src/app.js. Keep the %% placeholders and @[icon-name] convention. Build with `npm run build`. Never hand-edit dist/.
- Preserve lightweight scroll animation with GSAP, ScrollTrigger and Lenis. Check reduced motion, manual controls, footer pause, keyboard access and phone layouts. Avoid adding an always-loaded film or a new framework for routine changes.
- Run `npm test` (builds, then runs the smoke tests). Report what was tested and any browser checks still pending. Review git diff before committing.
- No approved demo API contract is in this repository. Confirm the endpoint, consent requirements, fields and success response before wiring submission. Keep secrets server-side. Never send patient data to a marketing form.
- Treat historical research and rejected logo boards as background only. The current source and approved identity take precedence.

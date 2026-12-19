# Claude workspace prompts

Paste prompt 1 once after opening the cloned repository in Claude Code. Use the other prompts individually when the corresponding work is needed.

## 1. Understand and verify the handoff

> Read CLAUDE.md, AGENTS.md, README.md, docs/HANDOVER.md and src/brand.json. Inspect src/index.html, src/styles.css, src/app.js, scripts/build.cjs and tests/smoke.test.cjs. Check git status first and preserve my edits. Run npm ci and npm test. Explain in Hinglish who Kindlecare serves, the section order, the six role journeys, what is simulated, what connects externally and what still needs approval. Report any changes from the build. Stop after the audit without redesigning or deploying.

## 2. Review the experience

> Review the built page on desktop and mobile in a real browser. Walk through the journey from remote access to follow-up. Test all six cursor simulations, scroll transitions, keyboard navigation, theme, reduced motion, pause and dialogs. List reproducible issues with viewport, user impact and source location. Separate observed bugs from suggestions. Do not submit enquiries or sign into the live portal.

## 3. Implement a specific change

> Implement only this change — [describe the change]. Preserve the approved brand, current palette, lightweight animations and manual mobile controls. Edit source files in src/, run npm test and verify the affected interaction in a browser. Summarize changed files and any unverified behavior.

## 4. Plan the demo request integration

> Trace the current enquiry and sign-in flows. Propose one demo-request API contract with minimal professional contact fields, consent, validation, duplicate prevention, loading, success, retry and failure states. Keep prospective centres separate from existing-team login. List decisions needed from the backend team. Do not invent a URL, expose secrets or send live requests.

## 5. Prepare the product film

> Create a timed 2–3 minute storyboard and voiceover for Kindlecare. Start with the difficulty of reaching a specialist, follow a fictional family through remote care and coordinated therapy, and end with a clear demo invitation. Match scenes to existing UI and cursor animations. Separate the approved tagline from the brand meaning. Flag any achievement needing evidence. Include a plan for on-demand playback, captions and a mobile fallback using #film.

## 6. Continue brand exploration

> Read the approved identity and product story. Treat the archived logo directions as rejected. Write one context-only Google Flow prompt for ten distinct Kindlecare logo candidates. Explain the Indian child development setting, family access, coordinated care and lasting progress. Leave visual execution open. Do not replace the site identity until a choice is approved.

## 7. Prepare a release

> Check git status, review the diff for credentials and personal data, rebuild and run the tests. Identify placeholder features and confirm the sign-in destination with me before public deployment. Give me a release checklist and a proposed commit message. Do not publish automatically.

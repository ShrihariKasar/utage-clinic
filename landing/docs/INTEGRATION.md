# Integration guide

How the landing page connects to the main Kindlecare product, and what to change when integrating.

## Integration points

| #   | What                         | Where                                                                                  | Today                                                                                                                    | To do                                                     |
| --- | ---------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| 1   | **Sign in** (existing teams) | `CONFIG.portalUrl` at the top of `src/app.js`                                          | Opens the current portal URL in a new tab                                                                                | Set the production portal/login URL                       |
| 2   | **Request a demo**           | `#lead` submit handler in `src/app.js` (marked `INTEGRATION POINT`)                    | Builds a copyable text draft. **Nothing is sent.**                                                                       | Agree on an endpoint, then POST to it (contract below)    |
| 3   | **Product film**             | `<video id="pilot" data-src="media/...">` in `src/index.html`; file in `public/media/` | ~2 min intro film (`kindlecare-intro.mp4`, ~28 MB), loaded only when on screen; also used faintly as the hero background | Keep new versions MP4 H.264, 1080p, under ~30 MB          |
| 4   | **Brand values**             | `src/brand.json`                                                                       | Approved name, tagline, meaning                                                                                          | Change only with management approval                      |
| 5   | **SEO / social tags**        | `<head>` of `src/index.html`                                                           | Title, description, Open Graph, Twitter                                                                                  | Add canonical URL and `og:image` once the domain is final |
| 6   | **Analytics**                | n/a                                                                                    | None                                                                                                                     | If added, add a consent banner first                      |

## Suggested demo-request contract

This is a proposal only. Nothing in the repo calls it yet.

```http
POST /api/public/demo-requests
Content-Type: application/json

{
  "centreType": "Child development center",
  "interest": "Remote therapy",
  "name": "…", "email": "…", "phone": "…", "centreName": "…", "city": "…",
  "consent": true
}
→ 201 { "id": "…" }   | 400 { "errors": { field: message } }   | 429 rate-limited
```

Rules:

- Ask for **business contact details only**. Never collect patient or child data on the marketing site.
- Keep any keys or secrets on the server. The page is fully public.
- Add server-side validation, rate limiting and spam protection (honeypot or captcha).
- The current form only has the two selects. Add the contact fields when the endpoint exists.
- In the UI, show loading, success and retry/failure states.

## Hosting options with the main product

**A. Separate site (recommended, current setup).**

- Deploy this repo on its own, on Vercel or any static host.
- Serve it at the main domain or `www`, with the portal on its own subdomain (e.g. `app.`).
- The only link between the two is `CONFIG.portalUrl`.

**B. Served by the main app.**

- Run `npm run build` and copy `dist/index.html` and `dist/media/` into the main app's static files. For a Django backend, that means a template or static route for `/`.
- The page has inline `<script>` and `<style>` tags. If the main app sends a strict Content-Security-Policy, either allow these with hashes or nonces, or keep option A.

**C. Inside a React/Vite frontend.**

- Not recommended as a copy-paste. The page manages global scroll (Lenis), GSAP contexts and the `<html>` theme class.
- If needed, port it section by section into components, using `src/app.js` section banners as the map.

## Security headers

`vercel.json` already sets these headers:

- nosniff
- Referrer-Policy
- X-Frame-Options SAMEORIGIN
- Permissions-Policy (camera, microphone and geolocation off)
- HSTS

Reproduce them on any other host.

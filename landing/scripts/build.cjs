/**
 * Kindlecare build.
 *
 * Turns the sources in src/ into ONE self-contained page: dist/index.html.
 * Fonts, icons, CSS, JS and animation libraries are all inlined, so the page
 * needs no other requests except media files (dist/media) and the portal link.
 *
 *   src/index.html   page markup with placeholders (see below)
 *   src/styles.css   all styles (FONTFILE is replaced by the embedded font)
 *   src/app.js       all behaviour and sample data
 *   src/brand.json   approved name, tagline and brand meaning
 *   public/          copied as-is into dist/ (media, robots.txt)
 *
 * Placeholders in src/index.html and src/app.js:
 *   %%brand%% %%tagline%% %%meaning%% %%hero%%   brand values from brand.json
 *   %%css%% %%code%% %%libraries%%               inlined styles / app code / GSAP + ScrollTrigger + Lenis
 *   %%sprite%% %%licenses%%                      Lucide icon sprite and third-party notices
 *   @[icon-name]                                 any Lucide icon, e.g. @[video] -> inline <svg><use>
 *
 * Run with `npm run build`.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const src = (p) => path.join(root, "src", p);
const dist = path.join(root, "..", "public", "landing");
const read = (p) => fs.readFileSync(p, "utf8");
const pkg = (p) => path.join(root, "node_modules", p);
const readPkg = (p) => read(pkg(p));

const FONT = "@fontsource-variable/plus-jakarta-sans";
const { name, tagline, meaning, siteUrl, email } = require(src("brand.json"));
const site = siteUrl.replace(/\/$/, "");

// 1. Replace @[icon-name] with an inline <svg><use>, remembering which icons are used.
//    The markup has no quotes, so it is safe inside any JS string in app.js ('…', "…" or `…`).
const icons = new Set();
function embedIcons(text) {
  return text.replace(/@\[([a-z0-9-]+)\]/g, (_, id) => {
    icons.add(id);
    return "<svg class=ico aria-hidden=true><use href=#i-" + id + " /></svg>";
  });
}

// 2. Brand values.
const hero = tagline.replace(/^(Ignite the) (.*)$/, '<span>$1</span> <span class="gradient">$2</span>');
let page = embedIcons(
  read(src("index.html"))
    .replaceAll("%%brand%%", name)
    .replaceAll("%%tagline%%", tagline)
    .replaceAll("%%meaning%%", meaning)
    .replaceAll("%%hero%%", hero)
);
const code = embedIcons(read(src("app.js")).replaceAll("%%brand%%", name));

// 3. Icon sprite with only the icons the page uses.
const sprite = [...icons]
  .map((id) => {
    const svg = readPkg("lucide-static/icons/" + id + ".svg");
    return (
      '<symbol viewBox="0 0 24 24" id="i-' + id + '">' + svg.split(/<svg[^>]*>/)[1].split("</svg>")[0] + "</symbol>"
    );
  })
  .join("");

// 4. Libraries, styles (with embedded font) and license notices.
const libraries = ["gsap/dist/gsap.min.js", "gsap/dist/ScrollTrigger.min.js", "lenis/dist/lenis.min.js"]
  .map((p) => readPkg(p).replace(/\/\/# sourceMappingURL=[^\n]*/g, ""))
  .join("\n;\n");
const fontBase64 = fs.readFileSync(pkg(FONT + "/files/plus-jakarta-sans-latin-wght-normal.woff2")).toString("base64");
const css = readPkg("lenis/dist/lenis.css") + read(src("styles.css")).replace("FONTFILE", fontBase64);
const licenses = ["lucide-static", FONT, "lenis"]
  .map((p) => p + "\n" + readPkg(p + "/LICENSE"))
  .join("\n")
  .replaceAll("--", "–");

for (const [key, value] of Object.entries({ css, code, libraries, sprite, licenses })) {
  page = page.replace("%%" + key + "%%", () => value);
}

// 5. Two pages from one template. Blocks wrapped in <!-- @home --> … <!-- @end --> appear only on the
//    home page (families); <!-- @teams --> … <!-- @end --> only on /centres (centre teams). Everything else is shared.
// YouTube video ids for each page's film (the part after youtu.be/). When set, the film streams from YouTube
// (adapts to slow connections) instead of the mp4 in public/media. Leave "" to use the mp4.
const YOUTUBE = { home: "mDX1SRQHs2M", teams: "lK8wtKRXOnI" };
const PAGES = { home: "index.html", teams: "centres.html" };
function forPage(html, name) {
  return html.replace(/<!--\s*@(home|teams)\s*-->([\s\S]*?)<!--\s*@end\s*-->/g, (_, only, body) =>
    only === name ? body : ""
  );
}

// 5b. SEO: per-page canonical URL, social title/description (taken from the page's own <title> and
//     description) and JSON-LD (Organization, WebSite, and an FAQPage built from the page's visible FAQ).
const text = (t) =>
  t
    .replace(/<[^>]+>/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
function seo(html, pathname) {
  const url = site + pathname,
    title = text(html.match(/<title>([\s\S]*?)<\/title>/)[1]),
    desc = text(html.match(/<meta\s+name="description"\s+content="([^"]*)"/)[1]);
  const faq = [...html.matchAll(/<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(
    ([, q, a]) => ({ "@type": "Question", name: text(q), acceptedAnswer: { "@type": "Answer", text: text(a) } })
  );
  const graph = [
    {
      "@type": "Organization",
      "@id": site + "/#org",
      name,
      url: site + "/",
      logo: site + "/apple-touch-icon.png",
      slogan: tagline,
      email,
    },
    { "@type": "WebSite", "@id": site + "/#site", name, url: site + "/", publisher: { "@id": site + "/#org" } },
    { "@type": "WebPage", "@id": url, url, name: title, description: desc, isPartOf: { "@id": site + "/#site" } },
  ];
  if (faq.length) graph.push({ "@type": "FAQPage", "@id": url + "#faq", mainEntity: faq });
  const ld = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return html
    .replaceAll("%%url%%", url)
    .replaceAll("%%site%%", site)
    .replaceAll("%%pagetitle%%", title)
    .replaceAll("%%pagedesc%%", desc)
    .replace("%%jsonld%%", ld);
}

// 6. Write dist/: both pages plus everything in public/.
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(path.join(root, "public"), dist, { recursive: true });
for (const [name, file] of Object.entries(PAGES)) {
  // Each page has its own film: the families film on home, the 2-min intro on /centres.
  const film =
    name === "home"
      ? { src: "media/kindlecare-parents.mp4", label: "film for families · 1 min", yt: YOUTUBE.home }
      : { src: "media/kindlecare-intro.mp4", label: "intro film · 2 min", yt: YOUTUBE.teams };
  let html = forPage(page, name)
    .replaceAll("%%film%%", film.src)
    .replaceAll("%%filmlabel%%", film.label)
    .replaceAll("%%yt%%", film.yt || "");
  html = seo(html, name === "home" ? "/" : "/centres");
  fs.writeFileSync(path.join(dist, file), html);
  console.log("dist/" + file + ": " + Buffer.byteLength(html) + " bytes.");
}
// sitemap.xml and robots.txt point search engines at both pages.
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ["/", "/centres"]
      .map((p) => "  <url><loc>" + site + p + "</loc><lastmod>" + today + "</lastmod></url>")
      .join("\n") +
    "\n</urlset>\n"
);
fs.writeFileSync(path.join(dist, "robots.txt"), "User-agent: *\nAllow: /\n\nSitemap: " + site + "/sitemap.xml\n");
console.log(icons.size + " icons.");

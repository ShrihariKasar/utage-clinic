/**
 * Smoke test for dist/index.html (families) and dist/centres.html (centres). Run `npm test`, which builds first.
 * Loads the page in jsdom at desktop, phone and small-phone-with-reduced-motion
 * sizes and clicks through every interactive section. Browser APIs (media,
 * observers, SVG geometry) are stubbed, so check real scrolling and animation
 * timing in a browser as well.
 */
const { JSDOM, VirtualConsole } = require("jsdom"),
  fs = require("fs"),
  assert = require("assert"),
  path = require("path");
const DIST = path.join(__dirname, "..", "dist");
const errors = [],
  vc = new VirtualConsole();
vc.on("jsdomError", (e) => {
  errors.push(e);
  console.log(e.message.slice(0, 160), e.detail?.stack?.slice(0, 400));
});
for (const [page, width, height, reduced] of [
  ["teams", 1366, 820, false],
  ["teams", 390, 844, false],
  ["teams", 360, 640, true],
  ["home", 1366, 820, false],
  ["home", 390, 844, false],
  ["home", 360, 640, true],
]) {
  const teams = page === "teams";
  const dom = new JSDOM(fs.readFileSync(path.join(DIST, teams ? "centres.html" : "index.html"), "utf8"), {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.innerWidth = width;
      w.innerHeight = height;
      w.scrollTo = () => {};
      w.document.fonts = { ready: Promise.resolve() };
      w.matchMedia = (q) => ({
        matches: q.includes("reduced")
          ? reduced
          : q.includes("pointer")
            ? width > 950
            : q.includes("951")
              ? width > 950
              : height > 765 && width < 950,
        media: q,
        addListener() {},
        addEventListener() {},
        removeListener() {},
        removeEventListener() {},
      });
      w.IntersectionObserver = class {
        constructor(cb) {
          this.cb = cb;
        }
        observe() {}
        disconnect() {}
      };
      w.ResizeObserver = class {
        observe() {}
        disconnect() {}
      };
      w.SVGElement.prototype.getTotalLength = () => 230;
      w.SVGElement.prototype.getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });
      w.SVGElement.prototype.getPointAtLength = () => ({ x: 10, y: 10 });
      w.HTMLMediaElement.prototype.play = function () {
        return Promise.resolve();
      };
      w.HTMLMediaElement.prototype.pause = function () {};
      w.HTMLMediaElement.prototype.load = function () {};
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
        this.dispatchEvent(new w.Event("close"));
      };
    },
  });
  const w = dom.window,
    d = w.document,
    one = (s) => d.querySelector(s),
    all = (s) => [...d.querySelectorAll(s)],
    click = (s) => {
      assert(one(s), s);
      one(s).click();
    };
  console.log(page, width);
  if (teams) {
    // /centres: roles, visit story, AI scribe, languages, care plan, access, sample-visit demo.
    assert.equal(all("#cast button").length, 6);
    assert.equal(all(".step").length, 6);
    for (let i = 0; i < 6; i++) {
      click('[data-cast="' + i + '"]');
      const titles = new Set();
      for (let k = 0; k < 4; k++) {
        click('#castPlayer [data-frame="' + k + '"]');
        titles.add(one("#castPlayer .simtitle").textContent);
      }
      assert.equal(titles.size, 4);
      assert(one("#castCopy .persona"), "persona");
      click("#castPlayer .simtarget");
      click("#castPlayer .repeat");
      click("#castPlayer .toggle");
      if (reduced) click('[data-step="' + i + '"]');
      else w.eval("storyTrigger.vars.onUpdate({progress:" + (i + 0.5) / 6 + "})");
      assert(one("#counter").textContent.includes("0" + (i + 1) + " / 06"));
    }
    click("#review");
    click("#review");
    for (let i = 0; i < 5; i++) {
      if (w.eval("!!scribeTrigger")) w.eval("scribeTrigger.vars.onUpdate({progress:" + (i + 0.5) / 5 + "})");
      else click('[data-scribe="' + i + '"]');
      assert(one('[data-scribe="' + i + '"]').getAttribute("aria-pressed") === "true");
    }
    for (const s of ['[data-note="2"]', '[data-lang="2"]', '[data-chan="2"]']) click(s);
    assert(one('[data-note="2"]').getAttribute("aria-pressed") === "true" && one("#msgOut").textContent.length > 20);
    click('[data-care="2"]');
    assert.equal(all(".planrows .in").length, 3);
    click('[data-access="4"]');
    assert(one(".scope").textContent.includes("Accountant"));
    assert.equal(all(".accessgrid .cell").length, 8);
    click('[data-demo="0"]');
    for (let i = 0; i < 4; i++) click("#continue");
    assert(one("#again"));
    click("#close");
    assert(!one("#journey") && !one("#benefits"), "family-only sections stay off /centres");
  } else {
    // Home (families): roadmap, merged gap + remote, early signs, connected system, benefits, parent FAQ.
    assert.equal(all("[data-stop]").length, 4);
    all("[data-stop]")[2].click();
    assert.match(one(".stopcard h3").textContent, /Global expertise/);
    assert(
      one(".family span").textContent.includes("village") && one(".callcard b").textContent.includes("Teleconsultation")
    );
    click('[data-gap="1"]');
    assert(one('[data-gap="1"]').getAttribute("aria-pressed") === "true" && all(".gapcard").length === 4);
    for (let i = 0; i < 4; i++) click('[data-early="' + i + '"]');
    assert(one(".pipeview h3").textContent === "Plan early");
    assert.equal(all("[data-perk]").length, 4);
    all("[data-perk]")[3].click();
    assert.ok(all(".perkview")[3].classList.contains("on"), "milestone album preview shows");
    assert(one("#faq summary").textContent.includes("clinically proven"));
    assert(
      one('.audience a[href="/centres"]') && one(".audience [aria-current]").textContent.includes("families"),
      "For centres link"
    );
    assert(!one("#cast") && !one("#ai") && !one("#workflow"), "team sections stay off home");
    assert(!d.body.textContent.includes("No sign-up"), "hero checks removed");
    click("#watch");
    assert(d.documentElement.classList.contains("theater") && !one("#pilot").muted, "See how it works plays the film");
    click(".cinema");
  }
  // Demo request: header button scrolls to the footer form; the form builds a mailto for the visitor's email app.
  click("#book");
  assert(one("#contactForm") && !one("#access").open, "footer form, no popup");
  one("#contactForm [name=name]").value = "Test Parent";
  one("#contactForm [name=email]").value = "parent@example.com";
  const mail = w.eval("demoMailto(document.querySelector('#contactForm'))");
  assert(mail.startsWith("mailto:care@kindlecare.in?subject=") && mail.includes("Test%20Parent"), mail);
  click("#sign");
  assert(one("#access a").href.startsWith("https:"));
  click("#dismiss");
  click("#unmute");
  click(".cinema");
  click("#theme");
  click("#motion");
  click("#motion");
  console.log("Passed", page, width);
  if (errors.length) process.exit(1);
}
process.exit(0);

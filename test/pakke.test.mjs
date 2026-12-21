// Skrevet av work/claude1104/nettside-pakke.py. Endres der, ikke her.
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import vm from "node:vm";

const read = file => readFileSync(file, "utf8");
const pages = readdirSync(".").filter(file => file.endsWith(".html")).sort();
const pixelPages = pages.filter(file => /tiktok\.com|\bttq\b/.test(read(file)));

// Runs the page's own pixel, click and consent scripts against a tiny page.
// Returns what was asked of the network, what was stored, and buttons to press.
function visit(file, stored) {
  const html = read(file);
  const code = ["TikTok Pixel Code Start", "OFH event tracking", "OFH cookie consent"].map(mark => {
    const found = html.match(new RegExp("<!-- " + mark + " -->\\s*<script>([\\s\\S]*?)</script>"));
    assert.ok(found, file + ": " + mark);
    return found[1];
  });
  const requested = [], made = [], clicks = [], store = { value: stored };
  const node = tag => ({ tag, style: {}, children: [], appendChild(child) { this.children.push(child); }, remove() { this.gone = true; } });
  const body = node("body");
  const context = {
    location: { pathname: "/" + file },
    localStorage: { getItem: () => store.value ?? null, setItem: (key, value) => { assert.equal(key, "ofh-consent"); store.value = value; } },
    document: {
      readyState: "complete", body,
      createElement(tag) { const made_ = node(tag); made.push(made_); return made_; },
      getElementById: id => made.find(item => item.id === id && !item.gone) || null,
      getElementsByTagName: () => [{ parentNode: { insertBefore(script) { requested.push(script.src); } } }],
      addEventListener(type, handler) { if (type === "click") clicks.push(handler); },
    },
  };
  context.window = context;
  vm.createContext(context);
  for (const part of code) vm.runInContext(part, context);
  const press = label => {
    const button = made.filter(item => item.tag === "button" && !item.gone && item.innerHTML.includes(label)).at(-1);
    assert.ok(button, file + ": " + label);
    button.onclick();
  };
  const storeLink = () => clicks.forEach(handler => handler({ target: { closest: () => ({ textContent: "App Store" }) } }));
  const calls = () => Array.from(context.ttq).map(call => call[0]);
  return { requested, store, press, storeLink, calls, banner: () => !!context.document.getElementById("ofh-cookie-banner") };
}

test("the TikTok pixel is on the pages we expect, and only inside the consent-gated code", () => {
  assert.ok(pixelPages.length > 0);
  for (const file of pages) {
    const html = read(file);
    if (!pixelPages.includes(file)) { assert.doesNotMatch(html, /tiktok/i, file); continue; }
    assert.equal(html.split("tiktok.com").length - 1, 1, file);
    assert.equal(html.split("ttq.load(").length - 1, 1, file);
    assert.match(html, /w\.ofhPixel=function\(\)\{\s*if\(w\.ofhPixelOn\)return;\s*w\.ofhPixelOn=true;\s*ttq\.load\('[A-Z0-9]+'\);\s*ttq\.page\(\);\s*\};/, file);
    assert.doesNotMatch(html, /<(?:link|img|iframe|script)\b[^>]*tiktok/i, file);
  }
});

for (const file of pixelPages) {
  const nb = file.endsWith(".no.html");
  const [yes, no, again] = nb ? ["Godta", "Avvis", "Informasjonskapsler"] : ["Accept", "Decline", "Cookies"];
  test(file + " asks TikTok for nothing before a yes, and nothing after a no", () => {
    const first = visit(file);
    assert.ok(first.banner());
    first.storeLink();
    assert.deepEqual(first.requested, []);
    first.press(no);
    first.storeLink();
    assert.equal(first.store.value, "denied");
    assert.deepEqual(first.requested, []);
    assert.deepEqual(first.calls(), ["holdConsent"]);

    const later = visit(file, "denied");
    assert.ok(!later.banner());
    later.storeLink();
    assert.deepEqual(later.requested, []);
    assert.deepEqual(later.calls(), ["holdConsent"]);
  });

  test(file + " loads the pixel once after a yes, and again on a later visit", () => {
    const first = visit(file);
    first.press(yes);
    assert.equal(first.store.value, "granted");
    assert.equal(first.requested.length, 1);
    assert.match(first.requested[0], /^https:\/\/analytics\.tiktok\.com\/i18n\/pixel\/events\.js\?sdkid=[A-Z0-9]+&lib=ttq$/);
    assert.deepEqual(first.calls(), ["holdConsent", "page", "grantConsent"]);
    first.press(again);
    first.press(yes);
    assert.equal(first.requested.length, 1);

    const later = visit(file, "granted");
    assert.ok(!later.banner());
    assert.equal(later.requested.length, 1);
    assert.deepEqual(later.calls(), ["holdConsent", "page", "grantConsent"]);
    later.storeLink();
    assert.equal(later.calls().at(-1), "track");
  });

  test(file + " stops when a yes is changed to a no", () => {
    const visitor = visit(file, "granted");
    visitor.press(again);
    visitor.press(no);
    assert.equal(visitor.store.value, "denied");
    assert.equal(visitor.calls().at(-1), "revokeConsent");
    assert.deepEqual(visit(file, visitor.store.value).requested, []);
  });
}

test("the help pages give the menu paths the app has", () => {
  const paths = {
    "support.no.html": ["Innstillinger → Koble barnets telefon<", "Innstillinger → Familietavle → Koble en familietavle<", "Innstillinger → Personer og enheter → Inviter en forelder<",
      "Innstillinger → Familietavle → PIN-kode for innstillingene<", "Innstillinger → Familietavle → PIN-kode for innstillingene.", "Fjern PIN-kode", "Jeg har fått en kode", "Tavla trenger ingen Apple-ID."],
    "support.html": ["Settings → Link child’s phone<", "Settings → Family board → Connect a family board<", "Settings → People and devices → Invite a parent<",
      "Settings → Family board → PIN for settings<", "Settings → Family board → PIN for settings.", "Remove PIN", "I have a code", "The board doesn’t need an Apple ID."],
  };
  for (const [file, wanted] of Object.entries(paths)) {
    const html = read(file);
    assert.doesNotMatch(html, /samme Apple-ID|same Apple ID|Enhet & app|Device & app|Personer & enheter|People & devices|foreldremodus|parent mode|Logg inn med Apple|Sign in with Apple/i, file);
    for (const text of wanted) assert.ok(html.includes(text), file + ": " + text);
    assert.ok(html.includes("mailto:post@ourfamilyhub.no"), file);
  }
  assert.doesNotMatch(read("support.html"), /\beller\b/);
});

test("the new pages have an icon, a canonical address, a language pair and a sharing card", () => {
  const site = "https://lommestjerner.no/";
  // The Norwegian front page is served at the root, so its address is the bare domain.
  const url = file => site + (file === "index.html" ? "" : file);
  for (const [nb, en] of [["index.html", "index.en.html"], ["guide.no.html", "guide.html"], ["min-plan.html", "my-plan.html"]]) {
    for (const file of [nb, en]) {
      const html = read(file), head = html.slice(0, html.indexOf("</head>"));
      const one = pattern => { const found = [...head.matchAll(pattern)]; assert.equal(found.length, 1, file + ": " + pattern); return found[0][1]; };
      assert.ok(existsSync(nb) && existsSync(en) && existsSync("icon.png"));
      assert.ok(head.includes('<link rel="icon" href="icon.png">'), file);
      assert.equal(one(/<link rel="canonical" href="([^"]+)">/g), url(file));
      assert.equal(one(/<link rel="alternate" hreflang="nb" href="([^"]+)">/g), url(nb));
      assert.equal(one(/<link rel="alternate" hreflang="en" href="([^"]+)">/g), url(en));
      const title = one(/<title>([^<]+)<\/title>/g), text = one(/<meta name="description" content="([^"]+)">/g);
      assert.equal(one(/<meta property="og:title" content="([^"]+)">/g), title);
      assert.equal(one(/<meta name="twitter:title" content="([^"]+)">/g), title);
      assert.equal(one(/<meta property="og:description" content="([^"]+)">/g), text);
      assert.equal(one(/<meta name="twitter:description" content="([^"]+)">/g), text);
      assert.equal(one(/<meta property="og:url" content="([^"]+)">/g), url(file));
      assert.equal(one(/<meta property="og:image" content="([^"]+)">/g), site + "icon.png");
      assert.equal(one(/<meta name="twitter:image" content="([^"]+)">/g), site + "icon.png");
      assert.equal(one(/<meta property="og:site_name" content="([^"]+)">/g), file === nb ? "Lommestjerner" : "MyStellation");
      assert.equal(one(/<meta property="og:type" content="([^"]+)">/g), "website");
      assert.equal(one(/<meta name="twitter:card" content="([^"]+)">/g), "summary");
    }
  }
});

// Hosts that must never be contacted before consent (or at all): CDNs, font services, badges, other trackers.
const FOREIGN = /unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|applemediaservices\.com|jsdelivr|cdnjs|googletagmanager|google-analytics|facebook\.net|connect\.facebook/i;
const SITE = "lommestjerner.no";

test("no page loads anything from another host before consent", () => {
  const scripts = readdirSync(".").filter(file => /\.(js|css)$/.test(file));
  for (const file of [...pages, ...scripts, "design/tokens/fonts.css"]) assert.doesNotMatch(read(file), FOREIGN, file);
  for (const file of pages) {
    const html = read(file);
    // Every tag that makes the browser fetch something must point to this site.
    for (const [tag] of html.matchAll(/<(?:script|link|img|iframe|video|audio|source|embed|object|input)\b[^>]*>/gi)) {
      if (/rel="(?:canonical|alternate)"/.test(tag)) continue;
      for (const [, url] of tag.matchAll(/\s(?:src|href|poster|data|srcset)="([^"]+)"/gi)) {
        const host = /^(?:https?:)?\/\/([^/]+)/i.exec(url)?.[1];
        assert.ok(!host || host === SITE, file + ": " + tag.slice(0, 120));
      }
    }
    for (const [, url] of html.matchAll(/url\(\s*['"]?(https?:\/\/[^'")]+)/gi)) assert.ok(url.includes("//" + SITE + "/"), file + ": " + url);
    assert.doesNotMatch(html, /@import\s+(?:url\()?['"]?https?:/i, file);
    // The only script that ever adds a script tag from elsewhere is the consent-gated TikTok pixel.
    const outside = html.replace(/<!-- TikTok Pixel Code Start -->\s*<script>[\s\S]*?<\/script>/, "");
    assert.doesNotMatch(outside, /analytics\.tiktok\.com/, file);
  }
});

test("the old pages use the site's own fonts, and support.js its own React", () => {
  for (const file of pages) {
    const html = read(file);
    if (!/'Fredoka'|'Plus Jakarta Sans'/.test(html) || html.includes('href="design/styles.css"')) continue;
    assert.ok(html.includes('<link rel="stylesheet" href="design/tokens/fonts.css">'), file);
  }
  const fonts = read("design/tokens/fonts.css");
  for (const [, url] of fonts.matchAll(/url\('([^']+)'\)/g)) assert.ok(existsSync("design/tokens/" + url), url);
  const runtime = read("support.js");
  assert.doesNotMatch(runtime, /https?:\/\//);
  for (const [name, file] of [["REACT", "export/vendor/react.js"], ["REACT_DOM", "export/vendor/react-dom.js"]]) {
    assert.ok(runtime.includes('var ' + name + '_URL = "' + file + '";'), name);
    const sri = new RegExp('var ' + name + '_SRI = "([^"]+)"').exec(runtime)[1];
    assert.equal("sha384-" + createHash("sha384").update(readFileSync(file)).digest("base64"), sri, file);
  }
  assert.ok(runtime.includes('var BABEL_URL = "export/vendor/babel.min.js";') && existsSync("export/vendor/babel.min.js"));
  for (const file of ["updates.html", "updates.no.html"]) assert.ok(/<span [^>]*>(?:Download on the App Store|Last ned i App Store)<\/span><\/a>/.test(read(file)), file);
});

test("every page has a language and a title", () => {
  for (const file of pages) {
    const html = read(file), head = html.slice(0, html.indexOf("</head>"));
    const lang = file.endsWith(".no.html") || ["min-plan.html", "index.html", "404.html"].includes(file) ? "nb" : "en";
    assert.match(html, new RegExp('^<!DOCTYPE html>\\s*<html lang="' + lang + '"[ >]', "i"), file);
    const titles = [...head.matchAll(/<title>([^<]*)<\/title>/g)];
    assert.equal(titles.length, 1, file);
    assert.ok(titles[0][1].trim().length > 10, file);
    assert.ok(titles[0][1].includes(lang === "nb" ? "Lommestjerner" : "MyStellation"), file + ": " + titles[0][1]);
  }
});

test("the help pages say to sign out a parent phone before linking it as the child's", () => {
  const wanted = {
    "support.no.html": ["Er barnets telefon logget inn som forelder, må du logge ut først", "Innstillinger → Konto → Logg ut<", "Tilbake til rollevalg"],
    "support.html": ["If your child’s phone is signed in as a parent, sign out first", "Settings → Account → Sign out<", "Back to role selection"],
  };
  for (const [file, texts] of Object.entries(wanted)) {
    const html = read(file);
    for (const text of texts) assert.equal(html.split(text).length - 1, 2, file + ": " + text);
  }
});

// The packaging script lives next to this folder on the build machine; elsewhere this test is skipped.
const SCRIPT = "../claude1104/nettside-pakke.py";
// Deleting or copying folders stops the script instead, so a broken guard can never wipe this folder.
const GUARDED = "import runpy, shutil, sys\n" +
  "def stop(*a, **k): sys.exit('touched')\n" +
  "shutil.rmtree = shutil.copytree = stop\n" +
  "sys.argv = sys.argv[1:]\n" +
  "runpy.run_path(sys.argv[0], run_name='__main__')\n";
const pack = (...args) => spawnSync("python3", ["-I", "-c", GUARDED, SCRIPT, ...args], { encoding: "utf8" });

test.skipIf(!existsSync(SCRIPT))("the packaging script refuses one date, and asks for both", () => {
  for (const args of [[], ["/nonexistent-clone", "22. desember 2026"], ["/nonexistent-clone", "a", "b", "c"], ["--rett", "x"]]) {
    const run = pack(...args);
    assert.notEqual(run.status, 0, args.join(" "));
    assert.match(run.stderr, /begge datoene \(norsk og engelsk\)/, args.join(" "));
    assert.doesNotMatch(run.stderr, /touched/, args.join(" "));
  }
  for (const args of [["/usr"], ["/usr", "22. desember 2026", "December 22, 2026"]]) {
    const run = pack(...args);
    assert.match(run.stderr, /touched/, args.join(" "));
  }
  // A mistyped clone path must stop before the package folder is deleted.
  const typo = pack("/nonexistent-clone", "22. desember 2026", "December 22, 2026");
  assert.notEqual(typo.status, 0);
  assert.match(typo.stderr, /Finner ikke mappen/);
  assert.doesNotMatch(typo.stderr, /touched/);
});

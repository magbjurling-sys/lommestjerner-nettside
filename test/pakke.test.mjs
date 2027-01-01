// Opprinnelig skrevet av work/claude1104/nettside-pakke.py. Endret her 22.12.2026, da TikTok-pikselen ble fjernet:
// skriptet har fortsatt den gamle teksten og må ikke kjøres på nytt uten å rettes.
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const read = file => readFileSync(file, "utf8");
const pages = readdirSync(".").filter(file => file.endsWith(".html")).sort();

test("the help pages give the menu paths the app has", () => {
  const paths = {
    "support.no.html": ["Innstillinger → Koble barnets enhet<", "Innstillinger → Familietavle → Koble en familietavle<", "Innstillinger → Personer og enheter → Inviter en voksen til<",
      "Innstillinger → Familietavle → PIN-kode for innstillingene<", "Innstillinger → Familietavle → PIN-kode for innstillingene.", "Fjern PIN-kode", "Jeg har fått en kode", "Tavla trenger ingen Apple-ID."],
    "support.html": ["Settings → Link a child’s device<", "Settings → Family board → Connect a family board<", "Settings → People and devices → Invite another grown-up<",
      "Settings → Family board → PIN for settings<", "Settings → Family board → PIN for settings.", "Remove PIN", "I have a code", "The board doesn’t need an Apple ID."],
  };
  for (const [file, wanted] of Object.entries(paths)) {
    const html = read(file);
    assert.doesNotMatch(html, /samme Apple-ID|same Apple ID|Enhet & app|Device & app|Personer & enheter|People & devices|foreldremodus|parent mode|Logg inn med Apple|Sign in with Apple/i, file);
    for (const text of wanted) assert.ok(html.includes(text), file + ": " + text);
    assert.ok(html.includes("mailto:post@lommestjerner.no"), file);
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
      assert.equal(one(/<meta property="og:image" content="([^"]+)">/g), site + (file === nb ? "deling-nb.jpg" : "deling-en.jpg"));
      assert.equal(one(/<meta name="twitter:image" content="([^"]+)">/g), site + (file === nb ? "deling-nb.jpg" : "deling-en.jpg"));
      assert.equal(one(/<meta property="og:site_name" content="([^"]+)">/g), file === nb ? "Lommestjerner" : "MyStellation");
      assert.equal(one(/<meta property="og:type" content="([^"]+)">/g), "website");
      assert.equal(one(/<meta name="twitter:card" content="([^"]+)">/g), "summary_large_image");
    }
  }
});

// Nothing on this site may be fetched from anyone else. An exception needs its own line and reason here.
const SITE = "lommestjerner.no";
// Addresses our scripts may contain without fetching them: App Store links and the SVG namespace.
const ONLY_NAMED = ["apps.apple.com", "www.w3.org"];
const TIKTOK = /tiktok\.com|tiktokcdn|\bttq\b|TiktokAnalyticsObject|pixel\/events\.js|ofhPixel|ofh-cookie-/i;
const hostOf = url => /^\s*(?:(?:https?|wss?):)?\/\/([^/?#\s]+)/i.exec(url)?.[1].toLowerCase();
const foreign = url => { const host = hostOf(url); return !!host && host !== SITE; };

const cssLoads = text => [
  ...[...text.matchAll(/url\(\s*(?:&quot;|['"])?([^'")\s&]+)/gi)].map(match => match[1]),
  ...[...text.matchAll(/@import\s+['"]([^'"]+)/gi)].map(match => match[1]),
].filter(foreign);

const scriptLoads = text => [...text.matchAll(/(?:https?:|wss?:)?\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi)]
  .filter(({ 0: url, index }) => /^[hw]/i.test(url) || /['"`]/.test(text[index - 1] ?? ""))
  .map(match => match[0]).filter(url => foreign(url) && !ONLY_NAMED.includes(hostOf(url)));

function htmlLoads(html) {
  const found = cssLoads(html);
  for (const [, attributes, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))
    if (!/application\/ld\+json/i.test(attributes)) found.push(...scriptLoads(code));
  for (const [tag, name] of html.matchAll(/<([a-z][\w-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)) {
    // Links the visitor presses, and addresses search engines read, fetch nothing by themselves.
    if (/^(?:a|area)$/i.test(name) || (/^link$/i.test(name) && /\brel="(?:canonical|alternate)"/i.test(tag))) continue;
    for (const [, attribute, a, b, c] of tag.matchAll(/\s(src|href|xlink:href|poster|data|srcset|imagesrcset|background|action|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
      const value = a ?? b ?? c;
      found.push(...(/srcset/i.test(attribute) ? value.split(",") : [value]).filter(foreign));
    }
  }
  return found;
}

test("no page loads anything from another domain, or mentions a TikTok script", () => {
  const inFolder = (folder, pattern) => readdirSync(folder, { recursive: true }).map(String).filter(file => pattern.test(file)).map(file => folder + "/" + file);
  const styles = [...readdirSync(".").filter(file => file.endsWith(".css")), ...inFolder("design", /\.css$/)];
  const scripts = readdirSync(".").filter(file => /\.jsx?$/.test(file));
  const html = pages;
  assert.ok(pages.length > 20 && styles.length >= 4 && scripts.length >= 4);
  for (const [files, loads] of [[html, htmlLoads], [styles, cssLoads], [scripts, scriptLoads]]) {
    for (const file of files) {
      assert.deepEqual(loads(read(file)), [], file);
      assert.doesNotMatch(read(file), TIKTOK, file);
    }
  }
});

test("the check above notices every common way to load from another domain", () => {
  for (const bad of ['<script src="https://x.example/a.js"></script>', "<script async src='//x.example/a.js'></script>", "<img src=https://x.example/a.png>",
    '<link rel="stylesheet" href="https://x.example/a.css">', '<link rel="preconnect" href="https://x.example">', '<iframe src="https://x.example"></iframe>',
    '<img srcset="a.png 1x, https://x.example/a.png 2x">', '<div style="background:url(https://x.example/a.png)"></div>', "<style>@import 'https://x.example/a.css';</style>",
    '<style>@font-face{src:url("//x.example/a.woff2")}</style>', '<script>fetch("https://x.example/")</script>', "<script>s.src='//x.example/a.js'</script>",
    '<script src="https://lommestjerner.no.x.example/a.js"></script>', '<form action="https://x.example/"></form>'])
    assert.equal(htmlLoads(bad).length, 1, bad);
  for (const good of ['<a href="https://apps.apple.com/app/x">App Store</a>', '<link rel="canonical" href="https://lommestjerner.no/">', '<img src="icon.png">',
    '<script type="application/ld+json">{"@context":"https://schema.org"}</script>', "<script>// see http or a // comment.here\n</script>"])
    assert.deepEqual(htmlLoads(good), [], good);
});

test("the old pages use the site's own fonts, and the news pages have the store button", () => {
  for (const file of pages) {
    const html = read(file);
    if (!/'Fredoka'|'Plus Jakarta Sans'/.test(html) || html.includes('href="design/styles.css"')) continue;
    assert.ok(html.includes('<link rel="stylesheet" href="design/tokens/fonts.css">'), file);
  }
  const fonts = read("design/tokens/fonts.css");
  for (const [, url] of fonts.matchAll(/url\('([^']+)'\)/g)) assert.ok(existsSync("design/tokens/" + url), url);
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
    "support.no.html": ["Er barnets telefon logget inn som forelder, må du logge ut først", "Innstillinger → Konto → Logg ut<", "pilen øverst til venstre"],
    "support.html": ["If your child’s phone is signed in as a parent, sign out first", "Settings → Account → Sign out<", "the arrow at the top left"],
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

// Cleaned up 23.12.2026: the old videos, screenshots and promises showed an app that no longer exists.
test("nothing on the site shows or promises the old app", () => {
  for (const gone of ["videos", "export", "support.js"]) assert.ok(!existsSync(gone), gone);
  const used = new Set();
  for (const file of pages) {
    const html = read(file);
    assert.doesNotMatch(html, /<video|\.mp4|href="[^"]*howto\.html|#videoer/i, file);
    assert.doesNotMatch(html, /StarTap|Apple TV|spilleautomat|slot machine|14 dager med alt|14 days with|Dagens spørsmål|Question of the Day/i, file);
    for (const [, image] of html.matchAll(/src="(nettside-bilder\/[^"]+)"/g)) { used.add(image); assert.ok(existsSync(image), file + ": " + image); }
    // Each language shows screenshots in its own language.
    const nb = /<html lang="nb"/.test(html);
    for (const [, lang] of html.matchAll(/nettside-bilder\/3\.14\.3\/(nb|en)-/g)) assert.equal(lang, nb ? "nb" : "en", file);
  }
  const shipped = readdirSync("nettside-bilder/3.14.3").map(name => "nettside-bilder/3.14.3/" + name).sort();
  assert.deepEqual([...used].sort(), shipped, "no unused screenshots");
});

// Audit 23.12.2026: pictures are real, sized (no jump while loading) and described; nothing stands in for a screenshot.
test("every picture has a size, a description and a file", () => {
  for (const file of pages) {
    const html = read(file);
    assert.doesNotMatch(html, /ofh-example|data-photo/, file);
    assert.match(html, /<link rel="icon" href="\/?icon\.png">|http-equiv="refresh"/, file);
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
      assert.match(tag, /\swidth="\d+"/, file + ": " + tag);
      assert.match(tag, /\sheight="\d+"/, file + ": " + tag);
      assert.match(tag, /\salt="/, file + ": " + tag);
      if (tag.includes("nettside-bilder/")) assert.match(tag, /alt="[^"]{8,}"/, file + ": " + tag);
    }
  }
});

// The story is read aloud to children. The box after it speaks to the grown-up and never says "download".
test("the story ends with Blink, then one line and a store button for the grown-up", () => {
  for (const [file, words] of [
    ["the-first-pocket-star.no.html", "⭐ Blink er en venn, ikke en stjerne du tjener. Til deg som leste høyt: Blink bor i appen Lommestjerner. Gratis for opptil to barn. For iPhone og iPad. Finnes i App Store"],
    ["the-first-pocket-star.html", "⭐ Blink is a friend, not a star you earn. To the grown-up who read this aloud: Blink lives in the MyStellation app. Free for up to two children. For iPhone and iPad. Available on the App Store"]])
    assert.equal(read(file).split("</article>")[1].split("<footer")[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), words, file);
});

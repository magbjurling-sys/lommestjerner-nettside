// Domain move: lommestjerner.no is the site's own address. ourfamilyhub.no only keeps the e-mail
// address and will redirect page by page to the same path here, so no path may disappear.
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const read = file => readFileSync(file, "utf8");
const pages = readdirSync(".").filter(file => file.endsWith(".html")).sort();
const SITE = "https://lommestjerner.no/";
const OLD = /https?:\/\/(?:www\.)?ourfamilyhub\.no/i;

test("the site is served on lommestjerner.no", () => {
  assert.equal(read("CNAME").trim(), "lommestjerner.no");
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/lommestjerner\.no\/sitemap\.xml$/m);
});

test("no page names the old domain as its address", () => {
  for (const file of pages) {
    const html = read(file), head = html.slice(0, html.indexOf("</head>"));
    for (const [tag] of head.matchAll(/<link rel="(?:canonical|alternate)"[^>]*>|<meta (?:property|name)="(?:og:url|og:image|twitter:image)"[^>]*>/g))
      assert.doesNotMatch(tag, OLD, file + ": " + tag);
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))
      assert.doesNotMatch(json, OLD, file + ": JSON-LD");
    // The old domain may only appear in the contact address.
    assert.doesNotMatch(html.replaceAll("post@ourfamilyhub.no", ""), /ourfamilyhub\.no/i, file);
  }
  for (const file of ["plan.js", "landing.js", "sitemap.xml", "robots.txt"])
    assert.doesNotMatch(read(file), OLD, file);
});

test("every canonical and og:url points to the page itself on the new domain", () => {
  for (const file of pages) {
    const head = read(file).slice(0, read(file).indexOf("</head>"));
    for (const url of Array.from(head.matchAll(/<link rel="canonical" href="([^"]+)">|<meta property="og:url" content="([^"]+)">/g), m => m[1] ?? m[2]))
      assert.equal(url, SITE + (file === "index.html" || file === "index.no.html" ? "" : file), file);
  }
});

test("the sitemap lists only pages that exist, on the new domain", () => {
  const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.ok(locs.length >= 26);
  for (const loc of locs) {
    assert.ok(loc.startsWith(SITE), loc);
    assert.ok(existsSync(loc.slice(SITE.length) || "index.html"), loc);
  }
});

test("every path the app, the App Store listing and old links use still exists", () => {
  // From the app (UpgradeSheet privacy link), App Store Connect (support, marketing) and release notes.
  for (const path of ["index.html", "privacy.html", "support.html", "terms.html", "updates.html", "updates.no.html",
    "privacy.no.html", "support.no.html", "index.no.html", "index.en.html", "guide.html", "guide.no.html", "blog.html", "blog.no.html",
    "howto.html", "min-plan.html", "my-plan.html"])
    assert.ok(existsSync(path), path);
});

test("the contact address stays post@ourfamilyhub.no", () => {
  for (const file of pages)
    for (const [, mail] of read(file).matchAll(/mailto:([^"?]+)/g)) assert.equal(mail, "post@ourfamilyhub.no", file);
});

test("photos load on lommestjerner.no", () => {
  for (const hostname of ["lommestjerner.no", "www.lommestjerner.no"]) {
    const loaded = [];
    const element = () => ({ addEventListener() {}, setAttribute() {}, getAttribute() { return "false"; }, contains() { return false; }, focus() {}, classList: { add() {} }, style: {} });
    const example = { dataset: { photo: "nettside-bilder/x.png", alt: "x" }, replaceWith() {} };
    const byId = { "ofh-burger": element(), "ofh-nav": element(), "ofh-prog": element() };
    const document = {
      querySelector: () => element(),
      querySelectorAll: () => [example],
      getElementById: id => byId[id],
      documentElement: { scrollHeight: 2, clientHeight: 1, scrollTop: 0 },
      addEventListener() {}
    };
    const window = { matchMedia: () => ({ addEventListener() {} }), addEventListener() {} };
    class Image { addEventListener() {} set src(value) { loaded.push(value); } }
    vm.runInNewContext(read("landing.js"), { document, window, Image, location: { hostname } });
    assert.deepEqual(loaded, ["nettside-bilder/x.png"], hostname);
  }
});

// Norwegian at the root: lommestjerner.no/ is the Norwegian front page, the English one is index.en.html.
const urlOf = file => SITE + (file === "index.html" ? "" : file);
const fileOf = url => url === SITE ? "index.html" : url.slice(SITE.length);
const headOf = file => { const html = read(file); return html.slice(0, html.indexOf("</head>")); };

test("the root is the Norwegian front page and index.en.html the English one", () => {
  const nb = read("index.html"), en = read("index.en.html");
  assert.match(nb, /^<!DOCTYPE html>\s*<html lang="nb">/);
  assert.match(en, /^<!DOCTYPE html>\s*<html lang="en">/);
  assert.match(nb, /<title>Lommestjerner[^<]*<\/title>/);
  assert.match(en, /<title>MyStellation[^<]*<\/title>/);
  for (const html of [nb, en]) {
    assert.ok(html.includes('<a href="index.en.html" lang="en" hreflang="en"'));
    assert.ok(html.includes('<a href="./" lang="nb" hreflang="nb"'));
    assert.ok(html.includes('<link rel="alternate" hreflang="x-default" href="https://lommestjerner.no/index.en.html">'));
  }
  assert.ok(nb.includes('<link rel="canonical" href="https://lommestjerner.no/">'));
  assert.ok(nb.includes('<meta property="og:url" content="https://lommestjerner.no/">'));
  assert.ok(en.includes('<link rel="canonical" href="https://lommestjerner.no/index.en.html">'));
});

test("index.no.html only sends the visitor to the root", () => {
  const stub = read("index.no.html");
  assert.match(stub, /^<!DOCTYPE html>\s*<html lang="nb">/);
  assert.ok(stub.includes('<link rel="canonical" href="https://lommestjerner.no/">'));
  assert.ok(stub.includes('<meta http-equiv="refresh" content="0; url=./">'));
  assert.ok(stub.includes('<a href="./">'));
  assert.ok(stub.length < 1000, "no copy of the front page");
  assert.doesNotMatch(stub, /hreflang|og:|<h1|ld\+json/);
  let went = null;
  vm.runInNewContext(stub.match(/<script>([\s\S]*?)<\/script>/)[1], { location: { search: "?a=1", hash: "#videoer", replace(url) { went = url; } } });
  assert.equal(went, "./?a=1#videoer");
});

test("no page links to the old Norwegian front page or the old English address", () => {
  for (const file of pages) {
    if (file === "index.no.html") continue;
    assert.doesNotMatch(read(file), /href="(?:\.\/)?index\.no\.html|href="index\.html|lommestjerner\.no\/index\.(?:no\.)?html/, file);
  }
  for (const file of ["plan.js", "sitemap.xml"]) assert.doesNotMatch(read(file), /index\.no\.html|lommestjerner\.no\/index\.html/, file);
});

test("hreflang pairs are complete and point at each other", () => {
  let pairs = 0;
  for (const file of pages) {
    const links = [...headOf(file).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
    if (!links.length) continue;
    const map = Object.fromEntries(links.map(([, lang, url]) => [lang, url]));
    assert.deepEqual(Object.keys(map).sort(), ["en", "nb", "x-default"], file);
    assert.equal(map["x-default"], map.en, file + ": x-default is the English page");
    assert.equal(links.length, Object.keys(map).length, file + ": duplicate hreflang");
    assert.ok(map.nb === urlOf(file) || map.en === urlOf(file), file + " is not in its own pair");
    for (const [lang, url] of Object.entries(map)) {
      assert.ok(url.startsWith(SITE), file + ": " + url);
      const other = fileOf(url);
      assert.ok(existsSync(other), file + " -> " + other);
      const back = Object.fromEntries([...headOf(other).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(([, l, u]) => [l, u]));
      assert.deepEqual(back, map, file + " <-> " + other + " (" + lang + ")");
    }
    pairs++;
  }
  assert.ok(pairs >= 26, "pairs: " + pairs);
});

test("the legal and service pages have a canonical and a reciprocal language pair with x-default in English", () => {
  const pairs = [["privacy.no.html", "privacy.html"], ["support.no.html", "support.html"], ["updates.no.html", "updates.html"],
    ["delete-account.no.html", "delete-account.html"]];
  for (const [nb, en] of pairs) {
    for (const file of [nb, en]) {
      const head = headOf(file);
      const one = pattern => { const found = [...head.matchAll(pattern)]; assert.equal(found.length, 1, file + ": " + pattern); return found[0][1]; };
      assert.equal(one(/<link rel="canonical" href="([^"]+)">/g), SITE + file);
      assert.equal(one(/<link rel="alternate" hreflang="nb" href="([^"]+)">/g), SITE + nb);
      assert.equal(one(/<link rel="alternate" hreflang="en" href="([^"]+)">/g), SITE + en);
      assert.equal(one(/<link rel="alternate" hreflang="x-default" href="([^"]+)">/g), SITE + en);
    }
  }
  // terms.html is only in English, so it has no language pair.
  assert.ok(!existsSync("terms.no.html"));
  assert.doesNotMatch(headOf("terms.html"), /hreflang/);
});

test("the sitemap lists exactly the indexable pages, with the root for the Norwegian front page", () => {
  const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(new Set(locs).size, locs.length);
  const expected = pages.filter(file => !["index.no.html", "howto.html", "404.html"].includes(file)).map(urlOf).sort();
  assert.deepEqual(locs.slice().sort(), expected);
  assert.ok(locs.includes("https://lommestjerner.no/") && locs.includes("https://lommestjerner.no/index.en.html"));
});

test("404.html is friendly, Norwegian first, not indexed and without tracking", () => {
  const html = read("404.html");
  assert.match(html, /^<!DOCTYPE html>\s*<html lang="nb">/);
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.doesNotMatch(html, /tiktok|ttq|analytics|<script|<link rel="canonical"/i);
  const nb = html.indexOf("Vi fant ikke siden"), en = html.indexOf('lang="en"');
  assert.ok(nb > 0 && en > nb, "Norwegian before English");
  // GitHub Pages shows 404.html at any depth, so every local link is from the root.
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (url.startsWith("mailto:")) { assert.equal(url, "mailto:post@ourfamilyhub.no"); continue; }
    assert.ok(url.startsWith("/") && !url.startsWith("//"), url);
    assert.ok(existsSync(url.slice(1) || "index.html"), url);
  }
  for (const link of ['href="/"', 'href="/index.en.html"', 'href="/support.no.html"', 'href="/support.html"', 'href="/privacy.no.html"', 'href="/privacy.html"'])
    assert.ok(html.includes(link), link);
});

test("howto.html sends old video links to the setup guide in the right language", () => {
  const stub = read("howto.html");
  assert.ok(stub.includes('<meta name="robots" content="noindex">'));
  assert.ok(stub.includes('<a href="guide.html">') && stub.includes('<a href="guide.no.html">'));
  for (const [search, target] of [["", "guide.html"], ["?tema=loop&sprak=en", "guide.html"], ["?tema=loop&sprak=no", "guide.no.html"], ["?sprak=no", "guide.no.html"]]) {
    let went = null;
    vm.runInNewContext(stub.match(/<script>([\s\S]*?)<\/script>/)[1], { document: { addEventListener(event, run) { assert.equal(event, "DOMContentLoaded"); run(); } }, location: { search, replace(url) { went = url; } } });
    assert.equal(went, target, search);
  }
});

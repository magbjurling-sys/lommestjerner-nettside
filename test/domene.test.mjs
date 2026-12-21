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
      assert.equal(url, SITE + file, file);
  }
});

test("the sitemap lists only pages that exist, on the new domain", () => {
  const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.ok(locs.length >= 26);
  for (const loc of locs) {
    assert.ok(loc.startsWith(SITE), loc);
    assert.ok(existsSync(loc.slice(SITE.length)), loc);
  }
});

test("every path the app, the App Store listing and old links use still exists", () => {
  // From the app (UpgradeSheet privacy link), App Store Connect (support, marketing) and release notes.
  for (const path of ["index.html", "privacy.html", "support.html", "terms.html", "updates.html", "updates.no.html",
    "privacy.no.html", "support.no.html", "index.no.html", "guide.html", "guide.no.html", "blog.html", "blog.no.html",
    "howto.html", "min-plan.html", "my-plan.html"])
    assert.ok(existsSync(path), path);
});

test("the contact address stays post@ourfamilyhub.no", () => {
  for (const file of pages)
    for (const [, mail] of read(file).matchAll(/mailto:([^"?]+)/g)) assert.equal(mail, "post@ourfamilyhub.no", file);
});

test("photos and video load on lommestjerner.no", () => {
  for (const hostname of ["lommestjerner.no", "www.lommestjerner.no"]) {
    const loaded = [];
    let videoShown = false;
    const element = () => ({ addEventListener() {}, setAttribute() {}, getAttribute() { return "false"; }, contains() { return false; }, focus() {}, classList: { add() {} }, style: {} });
    const example = { dataset: { photo: "nettside-bilder/x.png", alt: "x" }, replaceWith() {} };
    const video = { addEventListener() {}, remove() {} };
    const template = { content: { querySelector: () => video }, replaceWith(node) { videoShown = node === video; } };
    const byId = { "ofh-burger": element(), "ofh-nav": element(), "ofh-prog": element(), "ofh-video": template };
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
    assert.equal(videoShown, true, hostname);
  }
});

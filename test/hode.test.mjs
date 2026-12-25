// nettside-ci-13: privacy, support, updates and terms tell search engines what they are,
// which address is theirs and which page is the other language, like the front pages do.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const SITE = "https://lommestjerner.no/";
const headOf = file => { const html = readFileSync(file, "utf8"); return html.slice(0, html.indexOf("</head>")); };
const all = (head, pattern) => [...head.matchAll(pattern)].map(match => match[1]);

const PAIRS = [["privacy.no.html", "privacy.html"], ["support.no.html", "support.html"], ["updates.no.html", "updates.html"]];

test("each language pair has one description, its own canonical address and both languages", () => {
  for (const [nb, en] of PAIRS) {
    for (const file of [nb, en]) {
      const head = headOf(file);
      const [description] = all(head, /<meta name="description" content="([^"]+)">/g);
      assert.equal(all(head, /<meta name="description" content="([^"]+)">/g).length, 1, file);
      assert.ok(description.length >= 60 && description.length <= 160, file + ": " + description.length);
      assert.equal(/Lommestjerner/.test(description), file === nb, file + ": the name in its own language");
      assert.deepEqual(all(head, /<link rel="canonical" href="([^"]+)">/g), [SITE + file], file);
      assert.deepEqual(all(head, /<link rel="alternate" hreflang="nb" href="([^"]+)">/g), [SITE + nb], file);
      assert.deepEqual(all(head, /<link rel="alternate" hreflang="en" href="([^"]+)">/g), [SITE + en], file);
      assert.deepEqual(all(head, /<link rel="alternate" hreflang="x-default" href="([^"]+)">/g), [SITE + en], file);
    }
  }
});

test("the English-only terms page has a description and its own canonical address", () => {
  const head = headOf("terms.html");
  assert.deepEqual(all(head, /<meta name="description" content="([^"]+)">/g), ["The terms of service for the MyStellation app."]);
  assert.deepEqual(all(head, /<link rel="canonical" href="([^"]+)">/g), [SITE + "terms.html"]);
  assert.doesNotMatch(head, /hreflang/, "there is no Norwegian version to point to");
});

// Safari shows its App Store banner on the whole page. The trial opens on the child's screen, which never links to a
// store, so the trial has no banner. 404, howto and index.no are not content pages.
test("every content page except the trial asks Safari for the App Store banner", () => {
  const banner = '<meta name="apple-itunes-app" content="app-id=6775283053">';
  const without = ["404.html", "howto.html", "index.no.html", "min-plan.html", "my-plan.html"];
  for (const file of readdirSync(".").filter(name => name.endsWith(".html")))
    assert.equal(headOf(file).split(banner).length - 1, without.includes(file) ? 0 : 1, file);
});

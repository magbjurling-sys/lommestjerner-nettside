// Redirect packages for the old domain ourfamilyhub.no and for mystellation.com, built by
// verktoy/lag-ourfamilyhub-redirect.mjs. Every redirect must land on https://lommestjerner.no only.
import { test } from "vitest";
import assert from "node:assert/strict";
import vm from "node:vm";
import { sitePages, buildOld, buildMystellation, oldTarget, englishTarget, NEW } from "../verktoy/lag-ourfamilyhub-redirect.mjs";

const pages = sitePages(".");
const old = buildOld(pages);
const my = buildMystellation(pages);
const HOST = "lommestjerner.no";

// Runs the page's script with a fake location and browser language, and returns where it goes.
function follow(html, pathname, { search = "", hash = "", languages = ["en-US"] } = {}) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  let went = null;
  const location = { pathname, search, hash, replace(url) { went = url; } };
  vm.runInNewContext(script, { location, navigator: { languages, language: languages[0] } });
  assert.ok(went, "no redirect for " + pathname);
  return went;
}

function staticUrls(html) {
  return [...html.matchAll(/(?:href|content)="(?:0; url=)?((?:https?|mailto):[^"]+)"/g)].map(match => match[1].replace(/&amp;/g, "&"));
}

test("the old domain has one redirect page for every page on the site", () => {
  for (const name of pages) assert.ok(old[name], name);
  assert.deepEqual(Object.keys(old).sort(), pages.slice().sort());
});

test("the old front pages go to the front page in their own language", () => {
  assert.equal(oldTarget("index.no.html"), "https://lommestjerner.no/");
  assert.equal(oldTarget("index.html"), "https://lommestjerner.no/index.en.html");
  assert.equal(follow(old["index.no.html"], "/index.no.html"), "https://lommestjerner.no/");
  assert.equal(follow(old["index.html"], "/index.html", { languages: ["nb-NO"] }), "https://lommestjerner.no/index.en.html");
  for (const language of ["nb-NO", "nb", "nn-NO", "no"])
    assert.equal(follow(old["index.html"], "/", { languages: [language, "en"] }), "https://lommestjerner.no/", language);
  for (const language of ["en-US", "sv-SE", "de", ""])
    assert.equal(follow(old["index.html"], "/", { languages: [language, "nb"] }), "https://lommestjerner.no/index.en.html", language);
  // Without scripting: Norwegian front page, with visible links to both languages.
  assert.match(old["index.html"], /<meta http-equiv="refresh" content="0; url=https:\/\/lommestjerner\.no\/">/);
  assert.ok(old["index.html"].includes('href="https://lommestjerner.no/" id="nb"'));
  assert.ok(old["index.html"].includes('href="https://lommestjerner.no/index.en.html" id="en"'));
});

test("the paths the app and the App Store use land on the full page", () => {
  for (const path of ["privacy.html", "privacy.no.html", "support.html", "support.no.html", "terms.html", "updates.html"]) {
    assert.equal(follow(old[path], "/" + path), NEW + "/" + path, path);
    assert.match(old[path], new RegExp('<meta http-equiv="refresh" content="0; url=https://lommestjerner\\.no/' + path.replace(/\./g, "\\.") + '">'));
  }
  assert.equal(follow(old["privacy.html"], "/privacy.html", { search: "?sprak=no", hash: "#data" }), "https://lommestjerner.no/privacy.html?sprak=no#data");
});

test("unknown paths on the old domain keep their path on the new domain, and nothing else", () => {
  assert.equal(follow(old["404.html"], "/finnes-ikke"), "https://lommestjerner.no/finnes-ikke");
  assert.equal(follow(old["404.html"], "/privacy", { hash: "#x" }), "https://lommestjerner.no/privacy#x");
  assert.equal(follow(old["404.html"], "//evil.example/x"), "https://lommestjerner.no/");
  assert.equal(follow(old["404.html"], "/%2F%2Fevil.example"), "https://lommestjerner.no/");
  assert.match(old["404.html"], /<meta name="robots" content="noindex">/);
});

test("mystellation.com sends every path to an English page", () => {
  assert.equal(follow(my["index.html"], "/"), "https://lommestjerner.no/index.en.html");
  assert.equal(follow(my["index.html"], "/index.html", { search: "?a=1" }), "https://lommestjerner.no/index.en.html?a=1");
  assert.equal(follow(my["404.html"], "/privacy.html"), "https://lommestjerner.no/privacy.html");
  assert.equal(follow(my["404.html"], "/privacy"), "https://lommestjerner.no/privacy.html");
  assert.equal(follow(my["404.html"], "/support.no.html"), "https://lommestjerner.no/support.html");
  assert.equal(follow(my["404.html"], "/min-plan.html"), "https://lommestjerner.no/my-plan.html");
  assert.equal(follow(my["404.html"], "/index.no.html"), "https://lommestjerner.no/index.en.html");
  assert.equal(follow(my["404.html"], "/finnes-ikke"), "https://lommestjerner.no/index.en.html");
  assert.equal(follow(my["404.html"], "//evil.example/privacy.html"), "https://lommestjerner.no/index.en.html");
  for (const name of pages) {
    if (name === "404.html") continue;
    const target = englishTarget(name, pages);
    assert.ok(pages.includes(target === "https://lommestjerner.no/index.en.html" ? "index.en.html" : target.slice(NEW.length + 1)), name);
    assert.ok(!/\.no\.html$|min-plan/.test(target), name + " -> " + target);
  }
});

test("no redirect can be steered to another host, by path, query or hash", () => {
  const tricks = [
    { search: "?url=https://evil.example", hash: "#//evil.example" },
    { search: "?@evil.example", hash: "#@evil.example" },
    { search: "", hash: "#\\\\evil.example" }
  ];
  for (const [label, files] of [["old", old], ["mystellation", my]]) {
    for (const [name, html] of Object.entries(files)) {
      assert.deepEqual([...html.matchAll(/href="(mailto:[^"]+)"/gi)].map(m => m[1]), ["mailto:post@lommestjerner.no"], label + "/" + name);
      for (const url of staticUrls(html)) assert.ok(url === "mailto:post@lommestjerner.no" || new URL(url).host === HOST, label + "/" + name + ": " + url);
      // Query and hash are only ever appended at the very end, behind a fixed target.
      const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
      assert.equal(script.split("location.search").length, 2, name);
      assert.equal(script.split("location.hash").length, 2, name);
      assert.ok(script.includes("+location.search+location.hash)"), name);
      assert.doesNotMatch(script, /location\.href|decodeURI|URLSearchParams/, name);
      for (const path of ["/" + name, "/", "//evil.example", "/x"])
        for (const trick of tricks) {
          const went = new URL(follow(html, path, trick));
          assert.equal(went.protocol + "//" + went.host, "https://" + HOST, label + "/" + name + " " + path + " " + JSON.stringify(trick));
        }
    }
  }
});

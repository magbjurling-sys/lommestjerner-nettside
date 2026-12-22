// nettside-ci-12: the narrow-screen menu is a real button, works with the keyboard and is labelled
// in the page's own language. Without JavaScript every link stays in the header.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";

const read = file => readFileSync(file, "utf8");
const pages = readdirSync(".").filter(file => file.endsWith(".html")).sort();
const withMenu = pages.filter(file => read(file).includes('id="ofh-burger"'));
const isNb = html => /^<!DOCTYPE html>\s*<html lang="nb"/i.test(html);
// Parsing every page is slow on a busy machine: parse each one once, without scripts.
const parsed = new Map();
const parse = file => parsed.get(file) ?? parsed.set(file, new JSDOM(read(file)).window.document).get(file);
const SLOW = { timeout: 60000 };

test("every menu button is a button with its state and a label in the page's language", SLOW, () => {
  assert.equal(withMenu.length, 27, String(withMenu.length));
  for (const file of withMenu) {
    const html = read(file);
    const doc = parse(file);
    const button = doc.getElementById("ofh-burger");
    assert.equal(button.localName, "button", file);
    assert.equal(button.getAttribute("type"), "button", file);
    assert.equal(button.getAttribute("aria-controls"), "ofh-nav", file);
    assert.equal(button.getAttribute("aria-expanded"), "false", file);
    assert.equal(button.getAttribute("aria-label"), isNb(html) ? "Meny" : "Menu", file);
    assert.ok(doc.getElementById("ofh-nav"), file);
    assert.doesNotMatch(html, /ofh-mnav|role="button"/, file);
    // Each page loads exactly one of the two menu scripts.
    const scripts = ["landing.js", "meny.js"].filter(src => html.includes('<script defer src="' + src + '"></script>'));
    assert.equal(scripts.length, 1, file + ": " + scripts);
  }
});

test("the pages with meny.js hide the links only once the script has made the menu work", () => {
  for (const file of withMenu.filter(name => read(name).includes('src="meny.js"'))) {
    const html = read(file);
    const style = html.slice(html.indexOf("@media(max-width:820px){"), html.indexOf("</style>"));
    assert.match(style, /\n {2}#ofh-nav\{flex-wrap:wrap\}/, file);
    assert.match(style, /\n {2}\.ofh-ready #ofh-burger\{display:inline-flex/, file);
    assert.match(style, /\n {2}\.ofh-ready #ofh-nav\{display:none/, file);
    assert.match(style, /\.ofh-ready #ofh-burger\[aria-expanded="true"\] \+ #ofh-nav\{display:flex/, file);
    assert.doesNotMatch(style, /\n {2}#ofh-nav\{display:none|\n {2}#ofh-burger\{display:inline-flex/, file);
  }
});

function open(file) {
  const dom = new JSDOM(read(file), { runScripts: "outside-only" });
  const { window } = dom;
  let media = null;
  window.matchMedia = query => ({ addEventListener(event, run) { assert.equal(query, "(max-width: 820px)"); media = run; } });
  window.eval(read("meny.js"));
  const doc = window.document;
  return { window, doc, button: doc.getElementById("ofh-burger"), nav: doc.getElementById("ofh-nav"), media: () => media() };
}

for (const file of ["privacy.html", "support.no.html", "updates.html", "blog.no.html", "delete-account.html"]) {
  test(file + ": the menu opens and closes with the keyboard and closes when focus or a click leaves it", SLOW, () => {
    const { window, doc, button, nav, media } = open(file);
    assert.ok(doc.querySelector("header").classList.contains("ofh-ready"));
    const expanded = () => button.getAttribute("aria-expanded");
    // Enter and Space on a button fire a click.
    button.click();
    assert.equal(expanded(), "true");
    nav.querySelector("a").focus();
    assert.equal(expanded(), "true", "focus inside the menu keeps it open");
    doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    assert.equal(expanded(), "false");
    assert.equal(doc.activeElement, button, "focus goes back to the button");
    button.click();
    button.click();
    assert.equal(expanded(), "false", "a second press closes");
    button.click();
    doc.querySelector("footer a").focus();
    assert.equal(expanded(), "false", "focus outside closes");
    button.click();
    doc.body.click();
    assert.equal(expanded(), "false", "a click outside closes");
    button.click();
    media();
    assert.equal(expanded(), "false", "leaving the narrow layout closes");
  });
}

test("without JavaScript the header never hides the links", SLOW, () => {
  for (const file of withMenu.filter(name => read(name).includes('src="meny.js"'))) {
    const doc = parse(file);
    assert.ok(!doc.querySelector("header").classList.contains("ofh-ready"), file);
    assert.ok(doc.querySelectorAll("#ofh-nav a").length >= (file === "terms.html" ? 7 : 8), file); // terms.html has one language
  }
});

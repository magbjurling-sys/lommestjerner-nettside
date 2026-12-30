// nettside-ci-02: privacy, support and updates are plain HTML. They show their whole text with
// JavaScript turned off, when a script fails to load, and to readers and crawlers without scripting.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const read = file => readFileSync(file, "utf8");
// JSDOM runs no scripts unless asked to, so this is the page as a browser shows it with JavaScript off.
const parsed = new Map();
const withoutScripts = file => parsed.get(file) ?? parsed.set(file, new JSDOM(read(file)).window.document).get(file);
// Parsing the long pages is slow on a busy machine.
const SLOW = { timeout: 60000 };
const text = node => node.textContent.replace(/\s+/g, " ");
const PAGES = ["privacy.html", "privacy.no.html", "support.html", "support.no.html", "updates.html", "updates.no.html"];

test("the pages carry their text in the HTML, not in a template script", () => {
  for (const file of PAGES) {
    const html = read(file);
    assert.doesNotMatch(html, /<x-dc|<\/x-dc>|<sc-|\{\{|data-html=|text\/x-dc|support\.js|renderVals|<helmet/i, file);
    // Nothing hides the page until a script has run.
    assert.doesNotMatch(html, /x-dc\{display:none|max-height:0/, file);
  }
});

test("the privacy policy shows all twelve sections without JavaScript", SLOW, () => {
  const headings = {
    "privacy.html": ["1. Who controls your data", "3. What we collect and why", "7. The website", "9. Data retention and deletion", "12. Contact"],
    "privacy.no.html": ["1. Hvem som kontrollerer dataene dine", "3. Hva vi samler inn og hvorfor", "7. Nettsiden", "9. Lagring og sletting av data", "12. Kontakt"],
  };
  for (const [file, wanted] of Object.entries(headings)) {
    const doc = withoutScripts(file);
    const h2 = [...doc.querySelectorAll("h2")].map(text);
    assert.equal(h2.length, 12, file);
    h2.forEach((heading, i) => assert.ok(heading.startsWith(i + 1 + ". "), file + ": " + heading));
    for (const heading of wanted) assert.ok(h2.includes(heading), file + ": " + heading);
    const body = text(doc.body);
    for (const piece of file.endsWith(".no.html")
      ? ["Noema Holdings AS", "TelemetryDeck", "post@lommestjerner.no", "Sist oppdatert: 31. desember 2026", "logger du inn med Apple", "logger du inn med Google", "Forsøk med koblingskoder", "Lagring i nettleseren", "telling av feil koblingskoder"]
      : ["Noema Holdings AS", "TelemetryDeck", "post@lommestjerner.no", "Last updated: December 31, 2026", "you sign in with Apple", "you sign in with Google", "Attempts with link codes", "Storage in the browser", "counting wrong link codes"])
      assert.ok(body.includes(piece), file + ": " + piece);
    assert.ok(doc.querySelectorAll('a[href="mailto:post@lommestjerner.no"]').length >= 2, file);
  }
});

test("every support question opens without JavaScript and with the keyboard", SLOW, () => {
  for (const file of ["support.html", "support.no.html"]) {
    const doc = withoutScripts(file);
    const questions = [...doc.querySelectorAll("details")];
    assert.equal(questions.length, 18, file);
    for (const question of questions) {
      const summary = question.querySelector(":scope > summary");
      assert.ok(summary && text(summary).trim().length > 5, file);
      const answer = summary.nextElementSibling;
      assert.ok(answer && text(answer).trim().length > 20, file + ": " + text(summary));
    }
    // The only button is the header's menu button; the questions need no script.
    assert.deepEqual([...doc.querySelectorAll("button")].map(button => button.id), ["ofh-burger"], file);
    assert.ok(text(doc.body).includes(file === "support.html" ? "Quick tips for new families" : "Raske tips"), file);
  }
});

test("the release notes and the wish list show without JavaScript", SLOW, () => {
  for (const file of ["updates.html", "updates.no.html"]) {
    const doc = withoutScripts(file);
    const versions = [...doc.querySelectorAll("#releases span")].map(text).filter(t => /^v\d/.test(t));
    assert.ok(versions.length >= 3, file);
    assert.equal(versions[0], "v3.14.2", file);
    assert.ok(doc.querySelectorAll("#releases li").length >= 20, file);
    assert.equal(doc.querySelectorAll("#requests h3").length >= 1, true, file);
  }
});

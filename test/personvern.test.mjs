// The privacy policy says the same thing at the top as in its sections, in both languages.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = file => readFileSync(file, "utf8");
const POLICY = { en: "privacy.html", nb: "privacy.no.html" };

// nettside-ci-01: the top must not promise more than the sections do. The pixel and its banner are gone.
test("the privacy policy says the app does not track, and the page itself has no pixel or banner", () => {
  for (const [file, sentence] of [[POLICY.en, "The app does not track you."], [POLICY.nb, "Appen sporer deg ikke."]]) {
    const html = read(file);
    assert.equal(html.split(sentence).length - 1, 1, file + ": " + sentence);
    assert.doesNotMatch(html, /advertising or tracking|annonsering eller sporing/, file);
    assert.doesNotMatch(html, /\bttq\b|ofh-consent|ofh-cookie|localStorage|document\.cookie/, file);
    // The only scripts are the menu and the cleanup after the old pixel.
    const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map(match => match[0]).sort();
    assert.deepEqual(scripts, ['<script defer src="meny.js">', '<script defer src="rydd-piksel.js">'], file);
  }
});

// nettside-ci-14: 3.11 was never released. Tips and reminders came with 3.12, and the release notes say so.
test("tips and reminders are dated to 3.12, the version that brought them", () => {
  for (const file of [POLICY.en, POLICY.nb, "updates.html", "updates.no.html"]) assert.doesNotMatch(read(file), /3\.11/, file);
  assert.ok(read(POLICY.en).includes("Tips and reminders</strong> — from app version 3.12, a new family may get a few tips"));
  assert.ok(read(POLICY.nb).includes("Tips og påminnelser</strong> — fra appversjon 3.12 kan en ny familie få noen få tips"));
  for (const [file, line] of [["updates.html", "Tips and reminders</b> — A new family may get a few tips in the first days. Tips can be turned off on each device under Settings → Reminders."],
    ["updates.no.html", "Tips og påminnelser</b> — En ny familie kan få noen få tips de første dagene. Tipsene kan slås av på hver enhet under Innstillinger → Påminnelser."]]) {
    const html = read(file);
    const v312 = html.indexOf(">v3.12<"), v310 = html.indexOf(">v3.10<");
    const at = html.indexOf(line);
    assert.ok(v312 > 0 && at > v312 && at < v310, file + ": the line belongs to the 3.12 entry");
    assert.equal(html.split(line).length - 1, 1, file);
  }
});

const plain = file => read(file).slice(read(file).indexOf("<body")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const section = (file, number) => {
  const body = plain(file), at = body.indexOf(" " + number + ". ");
  return body.slice(at, body.indexOf(" " + (number + 1) + ". ", at));
};

// P14 part 1: the public pages must not promise more than we can keep.
test("no page mentions TikTok, and the policy says the website has no tracking", () => {
  for (const file of readdirSync(".").filter(name => name.endsWith(".html"))) assert.doesNotMatch(read(file), /tiktok/i, file);
  assert.ok(section(POLICY.en, 7).includes("The website lommestjerner.no has no tracking."));
  assert.ok(section(POLICY.nb, 7).includes("Nettsiden lommestjerner.no har ingen sporing."));
  for (const file of [POLICY.en, POLICY.nb]) assert.doesNotMatch(plain(file), /website analytics|nettstedsanalyse/i, file);
});

test("the policy names every company that receives data, and when Venmo and PayPal do", () => {
  for (const file of [POLICY.en, POLICY.nb]) {
    const sharing = section(file, 8);
    for (const name of ["Google", "Apple", "TelemetryDeck", "Venmo", "PayPal", "Domeneshop", "GitHub"]) assert.ok(sharing.includes(name), file + ": " + name);
    assert.doesNotMatch(sharing, /only share data|deler kun/, file);
  }
  assert.ok(section(POLICY.en, 8).includes("Venmo and PayPal receive the recipient and the amount when a parent taps"));
  assert.doesNotMatch(section(POLICY.en, 8), /the note/, "Since 3.14 the app never sends the note to Venmo.");
  assert.ok(section(POLICY.nb, 8).includes("Venmo og PayPal får mottakeren og beløpet når en forelder trykker"));
  assert.doesNotMatch(section(POLICY.nb, 8), /notatet/, "Siden 3.14 sender appen aldri notatet til Venmo.");
});

test("promises we cannot keep are gone from every page", () => {
  const gone = /within 30 days|innen 30 dager|7 to 10 years|7 til 10 år|pass on your request|forespørselen din videre|your devices and the codes|enhetene dine og kodene|age and gender|alder og kjønn|pseudonym|optionally Google Calendar/i;
  for (const file of readdirSync(".").filter(name => name.endsWith(".html"))) assert.doesNotMatch(read(file), gone, file);
  assert.ok(section(POLICY.en, 5).includes("Sign-in (Firebase Authentication) is processed in the United States."));
  assert.ok(section(POLICY.nb, 5).includes("Innlogging (Firebase Authentication) behandles i USA."));
});

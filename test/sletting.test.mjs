// Account deletion pages. Google Play needs a web address for deleting an account, and App Store
// users get the same pages. Every factual sentence comes from the app code or the privacy policy.
import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { sitePages, buildOld, buildMystellation, englishTarget } from "../verktoy/lag-ourfamilyhub-redirect.mjs";

const read = file => readFileSync(file, "utf8");
const SITE = "https://lommestjerner.no/";
const PAGES = { en: "delete-account.html", nb: "delete-account.no.html" };
const headOf = file => { const html = read(file); return html.slice(0, html.indexOf("</head>")); };
const text = file => read(file).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("the deletion pages exist in both languages, with canonical and a language pair on the new domain", () => {
  for (const [lang, file] of Object.entries(PAGES)) {
    assert.ok(existsSync(file), file);
    const html = read(file), head = headOf(file);
    assert.match(html, new RegExp('^<!DOCTYPE html>\\s*<html lang="' + lang + '">'), file);
    assert.ok(head.includes('<link rel="canonical" href="' + SITE + file + '">'), file);
    assert.ok(head.includes('<link rel="alternate" hreflang="nb" href="' + SITE + PAGES.nb + '">'), file);
    assert.ok(head.includes('<link rel="alternate" hreflang="en" href="' + SITE + PAGES.en + '">'), file);
    assert.ok(head.includes('<link rel="alternate" hreflang="x-default" href="' + SITE + PAGES.en + '">'), file);
    assert.doesNotMatch(html, /ourfamilyhub\.no\/|noindex/i, file);
    // The only script is the site's own menu script (nettside-ci-12); without it every link stays in the header.
    assert.equal(html.split('<script defer src="meny.js"></script>').length - 1, 1, file);
    assert.doesNotMatch(html.replace('<script defer src="meny.js"></script>', ""), /tiktok|ttq|telemetrydeck\.com|<script/i, file);
    assert.ok(html.includes('href="mailto:post@ourfamilyhub.no"'), file);
    assert.ok(html.includes("Noema Holdings AS") && html.includes("938 008 345"), file);
    assert.ok(html.includes("Lommestjerner") && html.includes("MyStellation"), file);
    // The page works without JavaScript: the steps are in the HTML itself.
    assert.ok(html.includes("<ol>"), file);
  }
});

test("the deletion pages use the app's own labels and the privacy policy's own words", () => {
  const wanted = {
    "delete-account.html": ["Settings", "Account", "Delete account", "Delete account?", "Continue with Apple", "Deleting…",
      "Delete account permanently", "Manage subscriptions", "The kids", "Edit",
      "only your account, your devices and the codes you created are removed",
      "Deleting your account does not stop a subscription with Apple",
      "Deleted photos can stay in Google's recovery storage for up to 7 days",
      "each backup is kept for 7 days", "An anonymous sign-in record with no personal details may remain for a linked phone",
      "TelemetryDeck", "We handle requests within 30 days unless retention is required by law", "Delete my account", "This can't be undone.",
      "Enter your PIN code if you have set one", "Send it from the email address you use with Apple, and tell us your family's name"],
    "delete-account.no.html": ["Innstillinger", "Konto", "Slett konto", "Slette kontoen?", "Fortsett med Apple", "Sletter…",
      "Slett kontoen permanent", "Administrer abonnementer", "Barna", "Rediger",
      "fjernes bare kontoen din, enhetene dine og kodene du har laget",
      "Sletter du kontoen, stopper ikke et abonnement hos Apple",
      "Slettede bilder kan ligge i Googles gjenopprettingslager i opptil 7 dager",
      "hver kopi beholdes i 7 dager", "En anonym innloggingspost uten personopplysninger kan ligge igjen for en koblet telefon",
      "TelemetryDeck", "Vi behandler forespørsler innen 30 dager, med mindre lagring er lovpålagt", "Slett kontoen min", "Det kan ikke angres.",
      "Skriv inn PIN-koden hvis dere har satt en", "Send den fra e-postadressen du bruker hos Apple, og skriv hva familien heter"],
  };
  for (const [file, texts] of Object.entries(wanted)) {
    const body = text(file);
    for (const piece of texts) assert.ok(body.includes(piece), file + ": " + piece);
  }
  // The policy sentences the pages repeat must still be in the policy.
  for (const [policy, page] of [["privacy.html", "delete-account.html"], ["privacy.no.html", "delete-account.no.html"]]) {
    const nb = policy.endsWith(".no.html");
    for (const piece of nb
      ? ["fjernes bare kontoen din, enhetene dine og kodene du har laget", "Slettede bilder kan ligge i Googles gjenopprettingslager i opptil 7 dager", "Vi behandler forespørsler innen 30 dager, med mindre lagring er lovpålagt", "Noema Holdings AS"]
      : ["only your account, your devices and the codes you created are removed", "Deleted photos can stay in Google's recovery storage for up to 7 days", "We handle requests within 30 days unless retention is required by law", "Noema Holdings AS"])
      assert.ok(read(policy).includes(piece), policy + ": " + piece + " (" + page + ")");
  }
});

test("the way to ask for deletion by email is at the top of the page, not only for people who can't open the app", () => {
  const top = {
    "delete-account.html": 'Delete your account in the app, or email <a href="mailto:post@ourfamilyhub.no">post@ourfamilyhub.no</a> with the subject "Delete my account".',
    "delete-account.no.html": 'Slett kontoen i appen, eller send e-post til <a href="mailto:post@ourfamilyhub.no">post@ourfamilyhub.no</a> med emnet «Slett kontoen min».',
  };
  for (const [file, sentence] of Object.entries(top)) {
    const html = read(file), at = html.indexOf(sentence);
    assert.ok(at > 0, file);
    assert.ok(at < html.indexOf("<h2"), file + ": before the first section");
    assert.doesNotMatch(html, /<h2[^>]*>(?:If you can't open the app|Hvis du ikke får åpnet appen)</, file);
  }
});

test("support and privacy link to the deletion page in their own language", () => {
  for (const [file, target] of [["support.html", PAGES.en], ["privacy.html", PAGES.en], ["support.no.html", PAGES.nb], ["privacy.no.html", PAGES.nb]]) {
    assert.equal(read(file).split('href="' + target + '"').length - 1, 1, file);
  }
  for (const [file, other] of [[PAGES.en, PAGES.nb], [PAGES.nb, PAGES.en]]) assert.ok(read(file).includes('<a href="' + other + '"'), file);
});

test("the deletion pages are in the sitemap", () => {
  const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  for (const file of Object.values(PAGES)) assert.ok(locs.includes(SITE + file), file);
});

test("the redirect packages know the deletion pages", () => {
  const pages = sitePages(".");
  const old = buildOld(pages), my = buildMystellation(pages);
  for (const file of Object.values(PAGES)) assert.ok(old[file] && old[file].includes('url=' + SITE + file + '"'), file);
  assert.equal(englishTarget(PAGES.nb, pages), SITE + PAGES.en);
  assert.ok(my["404.html"].includes('"/delete-account.html":"/delete-account.html"'));
  assert.ok(my["404.html"].includes('"/delete-account.no.html":"/delete-account.html"'));
});

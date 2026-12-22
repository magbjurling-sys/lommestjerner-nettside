// The privacy policy says the same thing at the top as in its sections, in both languages.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = file => readFileSync(file, "utf8");
const POLICY = { en: "privacy.html", nb: "privacy.no.html" };

// nettside-ci-01: the top must not promise "no tracking" while section 7 describes the TikTok pixel.
test("the top of the privacy policy says the app does not track and the website pixel needs a yes", () => {
  const wanted = {
    en: ["The app does not track you. The website uses the TikTok pixel only if you say yes.",
      "The app shows no ads and does not track you. The website uses the TikTok pixel only if you say yes (see section 7)."],
    nb: ["Appen sporer deg ikke. Nettsiden bruker TikTok-pikselen bare hvis du sier ja.",
      "Appen viser ingen annonser og sporer deg ikke. Nettsiden bruker TikTok-pikselen bare hvis du sier ja (se punkt 7)."],
  };
  for (const [lang, file] of Object.entries(POLICY)) {
    const html = read(file);
    for (const sentence of wanted[lang]) assert.equal(html.split(sentence).length - 1, 1, file + ": " + sentence);
    assert.doesNotMatch(html, /advertising or tracking|annonsering eller sporing/, file);
    // Section 7 still describes the pixel and the consent banner.
    assert.match(html, lang === "en" ? /uses the <strong[^>]*>TikTok Pixel<\/strong>/ : /bruker <strong[^>]*>TikTok Pixel<\/strong>/, file);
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

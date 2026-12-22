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

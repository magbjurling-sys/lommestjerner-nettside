import { test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

// Official design export, 2026-12-16, plus logo A (2026-12-19) and locally served fonts.
const hashes =
{
  "design/styles.css": "8d493f8acb11cb70752a2ab41d36177b1db5e2dfeda2702869a098f3563a1b59",
  "icon.png": "cdcb481635dbf4873d37e50b1177074cbdb5ded5bfbab7b889e88efb6058db76",
  "design/tokens/font-files/Fredoka.ttf": "2ba02e68b152868aef9ba28e24b3648c7d457fe6f25c761f2c2c53fb61a73fc8",
  "design/tokens/font-files/PlusJakartaSans.ttf": "89b3fb38aa0d275d7a731d0d817a4f1622b316b4d7fbdedcf02ee9099ff68bc8",
  "design/tokens/colors.css": "22d4d90c7be9a482caab4b5c93da250b04b7181c68718092bbfcddacd31e1232",
  "design/tokens/typography.css": "dfa147b5e71366351285fe189953167338b0fc7de174002746faf39b378a6edb",
  "design/tokens/spacing.css": "12cd0e24d636fbc1bb7d56b00e72ba3c7b0699fbeff8d271456ef7d70e62a7a4",
  "design/tokens/effects.css": "1a97eaff3ebb0bcdbcc3067f6dd57083fc72e397f96327052e71e4fbecc9405a"
};
const read = path => readFileSync(path,"utf8");

test("design source", () => {
  for (const [path, digest] of Object.entries(hashes))
    assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"), digest, path);
  const css = read("design/styles.css").replace(/@import url\("([^"]+)"\);/g, (_,p) => read("design/"+p));
  const plan = read("design/plan.css");
  for (const [,token] of plan.matchAll(/var\((--[\w-]+)\)/g))
    assert.ok(css.includes(token+":"), token);
  for (const token of ["glow","glass-fill","glass-border","grad-warm","grad-star","grad-progress","font-display","font-body","shadow-glow"])
    assert.ok(plan.includes("var(--ofh-"+token+")"), token);
  assert.ok(plan.includes("prefers-reduced-motion"));
  assert.ok(!css.includes("@import url("));
  assert.ok(!/url\(.*https?:/.test(css));
});

test("bilingual pages use the same design system", () => {
  for (const page of ["index","index.en","guide","guide.no","min-plan","my-plan"]) {
    const html = read(page+".html");
    assert.ok(html.includes('href="design/styles.css"'),page);
    assert.ok(html.includes('src="icon.png"'),page);
    // The look has to load last, or the exported colours win.
    assert.equal([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].at(-1)[1],"design/drakt.css",page);
    assert.ok(![...html.matchAll(/style="([^"]*)"/g)].some(([,s]) => s.includes("grad-warm") && s.includes("#21122e")),page);
    if (page.endsWith("-plan")) {
      assert.ok(html.includes('href="design/plan.css"'),page);
      assert.ok(html.includes('src="plan.js"'),page);
      assert.ok(html.includes("script-src 'self'") && html.includes("connect-src 'none'"),page);
      assert.ok(!/<svg|mascot|OurFamily<b>|fonts\.googleapis\.com/i.test(html),page);
      assert.ok(html.includes('class="sky"'),page);
      const other = page === "min-plan" ? ["my-plan","en","English"] : ["min-plan","nb","Norsk"];
      assert.ok(html.includes(`<a href="${other[0]}.html" lang="${other[1]}" hreflang="${other[1]}">${other[2]}</a>`),page);
    } else {
      assert.ok(html.includes("var(--ofh-grad-warm)"),page);
      assert.ok(html.includes("var(--ofh-font-display)"),page);
      assert.ok(html.includes("var(--ofh-glow)"),page);
    }
  }
});

// Blink is delivered artwork. Copies must stay byte for byte, never recoloured, mirrored or cropped.
const blink = {
  "vaaken": "fb2306e1228e0123d62114239ee6459dfe3956cc29cdbc52b2adcaaed8cc1c0c", "hviler": "cbc5694a9c584d312dae6739b733aea346b4ec3eff94a91566ea9b2e35a40597", "feirer": "a8c01898da5d169bf14b1d7c7a07322857138a4261c64f7315351a2e0f5dedf7", "merke": "fa244023b03078e05d927726bb74c19887f72fab4d65aa57973d532630e73d27", "lomma": "fc97a93d8d0dbe305388d19fc92c5735358e735db8f887e48aa5f521f824f66b"
};
test("Blink pictures are the unchanged originals, decorative and never styled out of shape", () => {
  assert.deepEqual(readdirSync("blink").filter(file => !file.startsWith(".")).sort(), Object.keys(blink).map(name => "blink-"+name+".webp").sort());
  for (const [name, digest] of Object.entries(blink))
    assert.equal(createHash("sha256").update(readFileSync("blink/blink-"+name+".webp")).digest("hex"), digest, name);
  for (const page of ["index.html","index.en.html","plan.js"])
    for (const [tag] of read(page).matchAll(/<img[^>]*blink[^>]*>/g)) assert.ok(tag.includes('alt=""'), tag);
  assert.doesNotMatch(read("design/plan.css")+read("landing.css"), /scaleX\(-|hue-rotate|object-fit:\s*cover/);
});

test("each language uses its own name, and the old name only where it is still true", () => {
  const store = {nb:"Lommestjerner het tidligere OurFamilyHub.", en:"MyStellation was previously called OurFamilyHub."};
  for (const page of ["index","guide.no","min-plan","index.en","guide","my-plan"]) {
    const html = read(page+".html"), nb = html.includes('lang="nb">\n<head>');
    assert.equal(nb, ["index","guide.no","min-plan"].includes(page), page);
    const [own, other] = nb ? ["Lommestjerner","MyStellation"] : ["MyStellation","Lommestjerner"];
    assert.match(html, new RegExp("<title>[^<]*"+own+"[^<]*</title>"), page);
    assert.ok(!html.includes(other), page);
    assert.equal(html.split("OurFamilyHub").length-1, page.endsWith("-plan") ? 0 : 1, page);
    if (!page.endsWith("-plan")) assert.ok(html.includes(store[nb ? "nb" : "en"]), page);
  }
  const script = read("plan.js");
  assert.equal(script.split("OurFamilyHub").length-1, 2);
  for (const line of Object.values(store)) assert.ok(script.includes(line));
});

test("addresses, store links and the contact address are the existing ones", () => {
  const all = ["index.html","index.en.html","guide.html","guide.no.html","min-plan.html","my-plan.html","plan.js"].map(read).join("\n");
  for (const [url] of all.matchAll(/https?:\/\/[^"'\s<]+/g))
    assert.match(url, /^https:\/\/(?:lommestjerner\.no\/|app\.(?:lommestjerner\.no|mystellation\.com)\/$|apps\.apple\.com\/(?:app\/id6775283053|no\/app\/lommestjerner\/id6775283053\?l=nb)$)/);
  const mails = [...all.matchAll(/mailto:([^"]+)/g)].map(match => match[1]);
  assert.ok(mails.length >= 4 && mails.every(mail => mail === "post@lommestjerner.no"));
});

// Outside iPhone the plain address opens the American store. The Norwegian one needs ?l=nb, or the page turns English.
test("Norwegian pages link to the Norwegian store page, English pages to the plain address", () => {
  const store = {nb:"https://apps.apple.com/no/app/lommestjerner/id6775283053?l=nb", en:"https://apps.apple.com/app/id6775283053"};
  const links = text => [...text.matchAll(/https?:\/\/apps\.apple\.com[^"'\s<]*/g)].map(match => match[0]);
  for (const page of readdirSync(".").filter(file => file.endsWith(".html")))
    for (const url of links(read(page))) assert.equal(url, store[read(page).includes('<html lang="nb"') ? "nb" : "en"], page);
  assert.deepEqual(links(read("plan.js")), [store.nb, store.en]);
});

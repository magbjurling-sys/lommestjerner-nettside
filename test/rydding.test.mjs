// rydd-piksel.js deletes what the removed TikTok pixel left in visitors' browsers.
// Delete this file together with rydd-piksel.js after 2027-03-31.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { JSDOM, CookieJar } from "jsdom";

const read = file => readFileSync(file, "utf8");
const code = read("rydd-piksel.js");
const TAG = '<script defer src="rydd-piksel.js"></script>';
const HAD_PIXEL = ["howto.html", "terms.html", ...["blog", "privacy", "support", "updates",
  "chore-charts-are-broken-heres-what-works-better", "how-to-make-school-mornings-easier-without-yelling",
  "how-to-teach-kids-about-money-with-stars-and-allowance", "reward-systems-for-kids-how-to-keep-them-positive",
  "turn-an-old-ipad-into-a-family-routine-board"].flatMap(name => [name + ".html", name + ".no.html"])].sort();

test("the cleanup is on exactly the 20 pages that had the pixel, and has a removal date", () => {
  assert.equal(HAD_PIXEL.length, 20);
  assert.deepEqual(readdirSync(".").filter(file => file.endsWith(".html") && read(file).includes("rydd-piksel.js")).sort(), HAD_PIXEL);
  for (const file of HAD_PIXEL) {
    const html = read(file);
    assert.equal(html.split(TAG).length - 1, 1, file);
    assert.ok(html.indexOf(TAG) < html.indexOf("</head>"), file);
  }
  assert.match(code, /REMOVE AFTER 2027-03-31/);
});

for (const host of ["lommestjerner.no", "www.lommestjerner.no"]) {
  test("an earlier yes is forgotten and the pixel's cookies are deleted on " + host, () => {
    const url = "https://" + host + "/privacy.html", jar = new CookieJar();
    const old = ["_ttp=a", "_tt_enable_cookie=1", "ttclid=b", "ttcsid=c", "ttcsid_D91CHVRC77U49J863US0=d"];
    for (const cookie of old) {
      jar.setCookieSync(cookie + "; path=/; domain=lommestjerner.no; max-age=9999", url);
      jar.setCookieSync(cookie + "; path=/; max-age=9999", url);
    }
    for (const cookie of ["other=1", "my_ttp=2", "ttclid2=3"]) jar.setCookieSync(cookie + "; path=/", url);
    const { window } = new JSDOM("", { url, cookieJar: jar, runScripts: "outside-only" });
    window.localStorage.setItem("ofh-consent", "granted");
    window.localStorage.setItem("keep", "1");
    window.eval(code);
    assert.equal(window.localStorage.getItem("ofh-consent"), null);
    assert.equal(window.localStorage.getItem("keep"), "1");
    assert.deepEqual(window.document.cookie.split("; ").sort(), ["my_ttp=2", "other=1", "ttclid2=3"]);
    window.close();
  });
}

test("blocked storage or blocked cookies stop neither the page nor the other half of the cleanup", () => {
  const blocked = () => { throw new Error("SecurityError"); };
  const location = { hostname: "lommestjerner.no" };
  const written = [], removed = [];
  const cookies = { get cookie() { return "_ttp=a"; }, set cookie(value) { written.push(value); } };
  vm.runInNewContext(code, Object.defineProperty({ location, document: cookies }, "localStorage", { get: blocked }));
  assert.ok(written.length > 0);
  vm.runInNewContext(code, { location, localStorage: { removeItem: key => removed.push(key) }, document: Object.defineProperty({}, "cookie", { get: blocked, set: blocked }) });
  assert.deepEqual(removed, ["ofh-consent"]);
});

test("a visitor without old cookies gets none written, and the cleanup has no way to load anything", () => {
  const written = [];
  vm.runInNewContext(code, { location: { hostname: "lommestjerner.no" }, localStorage: { removeItem() {} },
    document: { get cookie() { return ""; }, set cookie(value) { written.push(value); } } });
  assert.deepEqual(written, []);
  assert.doesNotMatch(code, /https?:|fetch|XMLHttp|sendBeacon|createElement|import|Image|setItem/);
});

#!/usr/bin/env node
// Lager to små statiske nettsider som bare sender videre til https://lommestjerner.no:
//
//   1. ourfamilyhub.no (det gamle domenet): én side per side på den ekte nettsiden, med samme sti.
//      Forsidene følger språket: /index.no.html -> lommestjerner.no/ (norsk),
//      /index.html -> lommestjerner.no/index.en.html (engelsk), og bare / velger etter
//      nettleserens språk. Alle andre stier tas av 404.html og går til samme sti på nytt domene.
//      Uten JavaScript: GitHub Pages serverer samme index.html for / og /index.html, så begge
//      går da til den norske forsiden (meta refresh), og siden viser lenker til begge forsidene.
//      Av samme grunn har index.html alltid canonical https://lommestjerner.no/.
//      404.html sender uten JavaScript alle ukjente stier til den norske forsiden, med begge lenkene.
//   2. mystellation.com (engelsk navn): index.html og 404.html. Alt går til engelske sider.
//
// Bruk:  node lag-ourfamilyhub-redirect.mjs <mappe-med-nettsiden> [ut-ourfamilyhub] [ut-mystellation]
// Standard (når fila ligger i domenebytte/): nettsiden = ../site,
//          ut = ./ourfamilyhub-redirect og ./mystellation-redirect
//
// Skriptet leser bare filnavn i nettsidemappa (ikke innholdet), og kopierer icon.png.
//
// Sikkerhet: hvert mål er https://lommestjerner.no pluss en fast sti som skriptet har skrevet inn.
// Søk (?...) og anker (#...) legges bare til bak en fast sti, så de kan aldri bytte vertsnavn.
import { readdirSync, mkdirSync, writeFileSync, rmSync, copyFileSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const NEW = "https://lommestjerner.no";
export const NB_FRONT = NEW + "/";
export const EN_FRONT = NEW + "/index.en.html";

// Stier appen, App Store-oppføringen og gamle lenker bruker. Skriptet stopper hvis en mangler.
export const MUST = ["index.html", "index.en.html", "index.no.html", "privacy.html", "privacy.no.html",
  "support.html", "support.no.html", "terms.html", "updates.html", "updates.no.html"];

export function sitePages(site) {
  const pages = readdirSync(site).filter(name => name.endsWith(".html") && statSync(join(site, name)).isFile()).sort();
  for (const path of MUST) if (!pages.includes(path)) throw new Error("Mangler i nettsiden: " + path);
  return pages;
}

// Hvor en side på ourfamilyhub.no skal. Bare forsidene får et annet navn.
export function oldTarget(name) {
  if (name === "index.html") return EN_FRONT;
  if (name === "index.no.html") return NB_FRONT;
  return NEW + "/" + name;
}

// Hvor en side på mystellation.com skal: alltid en engelsk side.
export function englishTarget(name, pages) {
  if (["index.html", "index.no.html", "index.en.html"].includes(name)) return EN_FRONT;
  if (name === "min-plan.html") return NEW + "/my-plan.html";
  if (name.endsWith(".no.html")) {
    const english = name.slice(0, -".no.html".length) + ".html";
    return pages.includes(english) ? NEW + "/" + english : EN_FRONT;
  }
  return NEW + "/" + name;
}

const esc = text => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const show = url => esc(url.replace("https://", ""));
const js = value => JSON.stringify(value).replace(/</g, "\\u003c");

// Skriptet kjører før meta refresh, så det vinner når skript er på.
const fixed = target => "location.replace(" + js(target) + "+location.search+location.hash)";

function page({ lang, title, script, refresh, canonical, nb, en, noindex }) {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${noindex ? '<meta name="robots" content="noindex">\n' : ""}${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n` : ""}<script>${script}</script>
<meta http-equiv="refresh" content="0; url=${esc(refresh)}">
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5;color:#1d2440}a{color:#2456c7}</style>
</head>
<body>
<p lang="nb">Lommestjerner har flyttet til <a href="${esc(nb)}" id="nb">${show(nb)}</a>. Trykk på lenken hvis du ikke blir sendt videre.</p>
<p lang="en">MyStellation has moved to <a href="${esc(en)}" id="en">${show(en)}</a>. Tap the link if you are not taken there.</p>
<p>E-post / e-mail: <a href="mailto:post@lommestjerner.no">post@lommestjerner.no</a></p>
</body>
</html>
`;
}

const TITLE = "Lommestjerner / MyStellation";

// ourfamilyhub.no. Returnerer { filnavn: innhold } for HTML-filene.
export function buildOld(pages) {
  const files = {};
  for (const name of pages) {
    if (name === "404.html") continue;
    if (name === "index.html") continue;
    const target = oldTarget(name);
    const lang = name.endsWith(".no.html") || name === "min-plan.html" ? "nb" : "en";
    files[name] = page({ lang, title: TITLE, script: fixed(target), refresh: target, canonical: target, nb: target, en: target });
  }
  // index.html svarer både på / og /index.html. Bare / velger etter nettleserens språk.
  const choose = "(function(){var t=" + js(EN_FRONT) + ";if(location.pathname===\"/\"){" +
    "var l=String((navigator.languages&&navigator.languages[0])||navigator.language||\"\").toLowerCase().split(\"-\")[0];" +
    "if(l===\"nb\"||l===\"nn\"||l===\"no\")t=" + js(NB_FRONT) + ";}" +
    "location.replace(t+location.search+location.hash)})()";
  files["index.html"] = page({ lang: "nb", title: TITLE, script: choose, refresh: NB_FRONT, canonical: NB_FRONT, nb: NB_FRONT, en: EN_FRONT });
  // Alle andre stier: samme sti på nytt domene. Bare enkle stier slippes gjennom, ellers forsiden.
  const same = "(function(){var p=location.pathname;" +
    "if(!/^\\/[A-Za-z0-9._~-][A-Za-z0-9._~\\/-]*$/.test(p))p=\"/\";" +
    "location.replace(" + js(NEW) + "+p+location.search+location.hash)})()";
  files["404.html"] = page({ lang: "nb", title: TITLE, script: same, refresh: NB_FRONT, nb: NB_FRONT, en: EN_FRONT, noindex: true });
  return files;
}

// mystellation.com. Kjente stier går til sin engelske side, alt annet til den engelske forsiden.
export function buildMystellation(pages) {
  const map = {};
  for (const name of pages) if (name !== "404.html") map["/" + name] = englishTarget(name, pages).slice(NEW.length);
  const lookup = "(function(){var m=" + js(map) + ",p=location.pathname;" +
    "if(!/\\.html$/.test(p))p=p.replace(/\\/+$/,\"\")+\".html\";" +
    "var t=Object.prototype.hasOwnProperty.call(m,p)?m[p]:\"/index.en.html\";" +
    "location.replace(" + js(NEW) + "+t+location.search+location.hash)})()";
  return {
    "index.html": page({ lang: "en", title: TITLE, script: fixed(EN_FRONT), refresh: EN_FRONT, canonical: EN_FRONT, nb: NB_FRONT, en: EN_FRONT }),
    "404.html": page({ lang: "en", title: TITLE, script: lookup, refresh: EN_FRONT, nb: NB_FRONT, en: EN_FRONT, noindex: true })
  };
}

function writeOut(out, files, cname, site) {
  if (resolve(out) === resolve(site) || existsSync(join(out, "package.json"))) throw new Error("Utmappa ser ut som en nettside: " + out);
  mkdirSync(out, { recursive: true });
  // Tøm utmappa, men behold README.md.
  for (const name of readdirSync(out)) if (name !== "README.md") rmSync(join(out, name), { recursive: true, force: true });
  for (const [name, html] of Object.entries(files)) writeFileSync(join(out, name), html);
  writeFileSync(join(out, "CNAME"), cname);
  writeFileSync(join(out, ".nojekyll"), "");
  // Søkemotorer skal få lese videresendingene, så ingenting stenges. Ingen sitemap: en ren
  // videresendingsside har ingen egne sider å vise fram, og sitemap kan ikke liste et annet domene.
  writeFileSync(join(out, "robots.txt"), "User-agent: *\nAllow: /\n");
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const site = process.argv[2] ?? join(here, "..", "site");
  const outOld = process.argv[3] ?? join(here, "ourfamilyhub-redirect");
  const outMy = process.argv[4] ?? join(here, "mystellation-redirect");
  const pages = sitePages(site);
  const old = buildOld(pages);
  writeOut(outOld, old, "ourfamilyhub.no", site);
  // Gamle delingskort med bilde viser fortsatt ikonet.
  if (existsSync(join(site, "icon.png"))) copyFileSync(join(site, "icon.png"), join(outOld, "icon.png"));
  // Maskinleste filer appen trenger på gammelt domene (finnes ikke i dag, men kopieres hvis de kommer).
  for (const file of [".well-known/apple-app-site-association", ".well-known/assetlinks.json"]) {
    if (!existsSync(join(site, file))) continue;
    mkdirSync(join(outOld, ".well-known"), { recursive: true });
    copyFileSync(join(site, file), join(outOld, file));
  }
  const my = buildMystellation(pages);
  writeOut(outMy, my, "mystellation.com", site);
  console.log("Laget " + Object.keys(old).length + " HTML-filer i " + outOld + " og " + Object.keys(my).length + " i " + outMy);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();

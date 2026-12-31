import { test } from "vitest";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";

const read = file => readFileSync(file, "utf8");
const styles = read("landing.css");
const script = read("landing.js");

for (const nb of [true, false]) {
  const lang = nb ? "nb" : "en";
  const webRoot = nb ? "https://app.lommestjerner.no/" : "https://app.mystellation.com/";
  const demo = nb ? "min-plan.html" : "my-plan.html";
  const guide = nb ? "guide.no.html" : "guide.html";
  const homepage = nb ? "index.html" : "index.en.html";

  test(homepage + " introduces a child's offer and the parent's promise before the start buttons", () => {
    const page = new DOMParser().parseFromString(read(homepage), "text/html");
    const hero = page.querySelector(".ofh-hero");
    assert.match(hero.querySelector(".ofh-eyebrow").textContent, nb ? /mase/ : /repeating yourself/);
    const turns = hero.querySelector(".ofh-turns");
    assert.match(turns.textContent, nb ? /Ada.*begge syklene.*to siste stjernene/ : /Ada.*both bikes.*last two stars/);
    assert.match(turns.textContent, nb ? /holder løftet.*billettene/ : /keep your promise.*tickets/);
    assert.ok(turns.nextElementSibling.matches(".ofh-actions"));
    assert.doesNotMatch(hero.textContent, /Plus|\d+ kr/);
  });

  test(homepage + " separates free individual goals from optional sibling goals and localizes Plus pricing", () => {
    const page = new DOMParser().parseFromString(read(homepage), "text/html");
    const link = page.querySelector('#ofh-nav a[href="#priser"]');
    const plans = page.querySelector(link.hash);
    assert.equal(plans.getAttribute("tabindex"), "-1");
    assert.match(page.getElementById(plans.getAttribute("aria-labelledby")).textContent, nb ? /Gratis/ : /Free/);
    assert.match(plans.textContent, nb ? /8–16 år.*En voksen kan velge Plus/ : /aged 8–16.*A parent can choose Plus/);
    const [free, plus] = plans.querySelectorAll(".ofh-two > div");
    assert.match(free.textContent, nb ? /sitt eget mål/ : /their own goal/);
    assert.match(plus.textContent, nb ? /tredje barnet.*Søsken/ : /third child.*Siblings/);
    assert.equal(plans.querySelector("button, form, a"), null);
    const price = plus.querySelector(".ofh-plan-price").textContent;
    if (nb) assert.match(price, /I Norge.*49 kr per måned eller 399 kr per år/);
    else {
      assert.match(price, /app shows your local price before you subscribe/);
      assert.doesNotMatch(plans.textContent, /NOK|\d+ kr/);
    }
  });

  for (const file of [nb ? "index.html" : "index.en.html", guide]) {
    const html = read(file);
    test(file + " shows one child-first plan and a separate grown-up path without a template engine", () => {
      assert.ok(html.includes('<html lang="' + lang + '">'));
      assert.equal(html.match(/<h1\b/g)?.length, 1);
      assert.doesNotMatch(html, /\{\{|<sc-|<x-(?:dc|import)|data-html=|support\.js|autoplay|<script[^>]+https?:/i);
      const hero = html.match(/<section class="ofh-hero [^>]*>([\s\S]*?)<\/section>/)?.[1];
      assert.ok(hero);
      if (file === guide) assert.doesNotMatch(hero, /apple\.com/);
      else {
        // Both start options precede the trial and the parents' guide.
        const store = nb ? "https://apps.apple.com/no/app/lommestjerner/id6775283053?l=nb" : "https://apps.apple.com/app/id6775283053";
        const order = ['<a class="ofh-plan" href="' + store + '">' + (nb ? "Finnes i App Store" : "Available on the App Store") + "</a>",
          nb ? '>Åpne i nettleseren</a>' : '>Open in browser</a>',
          nb ? ">Gratis for opptil to barn. Bruk appen på iPhone og iPad eller i nettleseren.<" : ">Free for up to two children. Use the app on iPhone and iPad or in a browser.<",
          '<a class="ofh-setup" href="' + demo + '"', '<a class="ofh-help" href="' + guide + '#parent"'].map(text => hero.indexOf(text));
        assert.ok(order[0] > 0 && order.every((at, i) => i === 0 || at > order[i - 1]), file + ": " + order);
        assert.equal(hero.split("apple.com").length, 2);
        const section = html.match(/<section id="nettapp"[^>]*>([\s\S]*?)<\/section>/)?.[1];
        assert.ok(html.includes('id="nettapp" class="ofh-board" tabindex="-1" aria-labelledby="board-title"'));
        assert.ok(section?.includes('<details class="ofh-faq">') && section.includes('<summary>'));
        const doc = new DOMParser().parseFromString(html, "text/html");
        const link = doc.querySelector('.ofh-hero a[href="#nettapp"]');
        assert.match(link.textContent, nb ? /familie fra før/ : /Already have a family/);
        const board = doc.querySelector(link.hash);
        const guides = board.querySelectorAll("details");
        assert.equal(guides.length, 2);
        const intro = board.querySelectorAll(":scope > p");
        for (const label of nb ? ["«Forelder»", "samme Google-konto", "«I dag»", "«Logg ut»"]
                               : ["“Parent”", "same Google account", "“Today”", "“Sign out”"]) {
          assert.ok((intro[0].textContent + intro[1].textContent).includes(label));
        }
        assert.ok(intro[2].textContent.includes(nb ? "«Lag en ny familie» bare hvis" : "“Start a new family” only if"));
        const paths = nb ? [
          ["«Prøv igjen»", "«Logg ut»", "«Inviter en voksen til»", "«Lag invitasjonskode»", "«Personer og enheter»", "«Inviter en voksen til»", "«Jeg har en invitasjonskode»", "«Bli med»"],
          ["«Koble en familietavle»", "«Lag kode»", "Logg ut av både nettappen og Google", "«Tilbake»", "«Familietavle»", "«Koble til»"]
        ] : [
          ["“Try again”", "“Sign out”", "“Invite another grown-up”", "“Create invitation code”", "“People and devices”", "“Invite another grown-up”", "“I have an invitation code”", "“Join”"],
          ["“Connect a family board”", "“Create code”", "sign out of both the web app and Google", "“Back”", "“Family board”", "“Connect”"]
        ];
        for (const [index, steps] of paths.entries()) {
          const guideText = guides[index].textContent;
          let pos = -1;
          for (const step of steps) {
            pos = guideText.indexOf(step, pos + 1);
            assert.ok(pos >= 0, file + ": missing or out of order: " + step);
          }
          assert.ok(!guideText.includes(paths[1 - index][1]), "Keep board and parent codes separate");
        }
        assert.equal(board.querySelectorAll("input, form").length, 0);
        const webLinks = part => [...part.matchAll(/<a [^>]*href="(https:\/\/app\.[^"]+)"[^>]*>/g)].map(([tag, href]) => {
          assert.ok(tag.includes('rel="noreferrer"'));
          return href;
        });
        assert.deepEqual(webLinks(hero), [webRoot]);
        assert.deepEqual(webLinks(section), [webRoot]);
        assert.deepEqual(webLinks(html), [webRoot, webRoot]);
      }
      assert.match(hero, /class="ofh-child"[\s\S]+class="ofh-grown"[\s\S]+class="ofh-plan"/);
      assert.match(hero, nb ? /godkjenner når jobben er gjort\. Da får barnet stjernene/ : /approves when it’s done\. Then the child gets the stars/);
      assert.match(hero, nb ? />Se hvordan <[\s\S]*>For foreldre</ : />See how it works <[\s\S]*>For parents</);
      if (file !== guide) {
        assert.match(html, nb ? /<h1[^>]*>Jeg velger målet\. <span[^>]*>Vi lager en avtale\.</ : /<h1[^>]*>I pick the goal\. <span[^>]*>We make a deal\.</);
        assert.ok(hero.includes(nb ? "6 av 8 stjerner" : "6 of 8 stars"));
      }
      assert.ok(html.includes(nb ? "Kan jeg vaske begge syklene?" : "Can I wash both bikes?"));
      assert.equal(html.split('href="' + demo + '"').length, 2);
      assert.ok(hero.includes('href="' + (file === guide ? "" : guide) + '#parent"'));
      assert.ok(html.includes('aria-controls="ofh-nav" aria-expanded="false"'));
      assert.ok(html.includes('aria-label="' + (nb ? "Meny" : "Menu") + '"'));
      assert.deepEqual([...html.matchAll(/<h3 class="ofh-(child|grown)"/g)].map(match => match[1]), ["child", "grown", "child", "grown"]);
      if (file === guide) {
        assert.equal(html.match(/class="ofh-setup-step"/g)?.length, 6);
        assert.ok(html.match(/<details class="ofh-faq">\s*<summary>/g)?.length >= 12);
      }
    });

    test(file + " resolves every local path and anchor from disk, with no third-party embeds", () => {
      // The inert template holds optional media for the hosted site only.
      const visible = html.replace(/<template\b[^>]*>[\s\S]*?<\/template>/g, "");
      assert.doesNotMatch(visible, /\b(?:src|poster)="(?:https?:|\/\/)/i);
      const ids = [...visible.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
      assert.equal(ids.length, new Set(ids).size);
      for (const [, url] of visible.matchAll(/\b(?:href|src|poster)="([^"]+)"/g)) {
        if (/^(?:https:\/\/(?:lommestjerner\.no|apps\.apple\.com)\/|mailto:)/.test(url)) continue;
        if (file !== guide && url === webRoot) continue;
        const [path, fragment] = url.split("#");
        // "./" is the Norwegian front page, which is served at the root.
        const target = path === "./" ? "index.html" : path || file;
        assert.ok(!path.startsWith("/") && existsSync(target), url);
        if (fragment) assert.ok(read(target).includes('id="' + fragment + '"'), url);
      }
    });
  }
}

test("mobile menu can open, close on Escape with focus restored, and dismiss on navigation or blur", () => {
  const handlers = {};
  let open = "false", focused = false, enhanced = false;
  const button = {
    getAttribute() { return open; },
    setAttribute(key, value) { assert.equal(key, "aria-expanded"); open = value; },
    addEventListener(event, run) { handlers["button-" + event] = run; },
    contains(node) { return node === button; },
    focus() { focused = true; }
  };
  const link = {};
  const menu = { contains(node) { return node === link; } };
  const header = { classList: { add(name) { enhanced = name === "ofh-ready"; } } };
  const progress = { style: {} };
  const document = {
    querySelector(selector) { assert.equal(selector, "header"); return header; },
    getElementById(id) { return { "ofh-burger": button, "ofh-nav": menu, "ofh-prog": progress }[id]; },
    documentElement: { scrollHeight: 1250, clientHeight: 250, scrollTop: 500 },
    addEventListener(event, run) { handlers[event] = run; }
  };
  const window = {
    matchMedia() { return { addEventListener(event, run) { handlers[event] = run; } }; },
    addEventListener(event, run) { handlers[event] = run; }
  };
  vm.runInNewContext(script, { document, window, location: { hostname: "localhost" } });
  assert.equal(enhanced, true);
  assert.equal(progress.style.width, "50%");
  const toggle = () => {
    handlers["button-click"]();
    handlers.click({ target: button });
  };
  toggle();
  handlers.focusin({ target: link });
  assert.equal(open, "true");
  handlers.keydown({ key: "Escape" });
  assert.equal(open, "false");
  assert.equal(focused, true);
  for (const [event, target] of [["click", link], ["click", {}], ["focusin", {}], ["change", null]]) {
    toggle();
    assert.equal(open, "true");
    handlers[event]({ target });
    assert.equal(open, "false", event);
  }
});

test("shared landing styles use shipped tokens and support narrow screens, focus and reduced motion", () => {
  const source = read("design/styles.css").replace(/@import url\("([^"]+)"\);/g, (_, path) => read("design/" + path));
  for (const [, token] of styles.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(source.includes(token + ":"), token);
  assert.match(styles, /\.ofh-child\s*\{\s*color:\s*var\(--ofh-gold\)/);
  assert.match(styles, /\.ofh-grown\s*\{\s*color:\s*var\(--ofh-sky\)/);
  assert.match(styles, /@media \(max-width: 44rem\)[\s\S]*?\.ofh-showcase[^{]*\{\s*grid-template-columns: 1fr/);
  assert.match(styles, /summary:focus-visible/);
  assert.match(styles, /prefers-reduced-motion: reduce[\s\S]*scroll-behavior: auto[\s\S]*animation: none/);
});

for (const nb of [true, false]) {
  const file = nb ? "guide.no.html" : "guide.html";
  const html = read(file).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  test(file + " keeps parent sign-in separate from the child's code and approval", () => {
    const steps = nb
      ? ["Bare den voksne logger inn", "Barn eller ungdom", "Ønsk deg noe", "Send til en voksen", "Den voksne er her og vil svare på denne enheten", "Vi er enige", "Godkjenn ukeplanen", "Koble til", "Jeg har fått en kode", "Innstillinger → Koble barnets enhet", "sveiper barnet mot venstre", "fliser", "Venter på deg → Godkjenninger", "tilbake til I dag og velger «Godkjenn alle» nederst", "Er appen usikker på om en jobb alt har gitt stjerner"]
      : ["Only the grown-up signs in", "Kid or teen", "Wish for something", "Send to a grown-up", "The grown-up is here and wants to answer on this device", "We agree", "Approve weekly plan", "Connect", "I have a code", "Settings → Link a child’s device", "child swipes left", "large tiles", "Waiting for you → Approvals", "go back to Today and tap “Approve all” at the bottom", "If the app isn’t sure whether a job has already earned stars"];
    let cursor = 0;
    for (const phrase of steps) {
      const at = html.indexOf(phrase, cursor);
      assert.ok(at >= cursor, phrase);
      cursor = at + phrase.length;
    }
  });
  test(file + " keeps new and changed jobs out of the grown-up’s current approval", () => {
    const steps = read(file).match(/<div id="review-jobs"[^>]*>([\s\S]*?)<\/div>/)?.[1];
    assert.ok(steps);
    assert.match(steps, /class="ofh-child"[\s\S]*class="ofh-grown"/);
    assert.ok(steps.includes(nb ? "først når en voksen godkjenner" : "once a grown-up approves"));
    assert.ok(steps.includes(nb ? "hopper over innsendinger som kommer inn eller endres" : "skips submissions added or changed"));
    assert.ok(steps.includes(nb ? "etter at du åpner bekreftelsen" : "after you open the confirmation"));
  });
  test(file + " explains when the child can send from a linked phone", () => {
    const steps = nb
      ? ["Mitt mål", "Ønsk deg noe", "Send til de voksne", "Foreslå en jobb", "La barn foreslå oppgaver og ønsker", "fem ønsker og planer"]
      : ["My goal", "Wish for something", "Send to grown-ups", "Suggest a job", "Let kids suggest jobs and wishes", "five wishes and plans"];
    for (const phrase of steps) assert.ok(html.includes(phrase), phrase);
    assert.ok(html.includes(nb ? "den oppdaterte appen" : "the updated app"));
  });
  test(file + " matches the family setup, approval, payout and savings rules", () => {
    const landing = read(nb ? "index.html" : "index.en.html").replace(/<[^>]+>/g, " ");
    for (const source of [html, landing]) {
      assert.ok(source.includes(nb ? "ett åpent sparemål" : "one open savings goal"));
      assert.ok(source.includes(nb ? "mottaker" : "recipient"));
      assert.doesNotMatch(source, /Approve everything with one tap|Godkjenn alt med ett trykk|Veiledet tilgang/);
    }
    assert.ok(html.includes(nb ? "på samme telefon" : "on the same phone"));
    assert.doesNotMatch(html, /routines are off for new families|rutiner er slått av når dere lager en ny familie/);
  });
  test(file + " explains which savings goals receive new stars", () => {
    assert.ok(html.includes(nb
      ? "Barnet kan velge ett av sine egne sparemål. Da teller nye stjerner mot det målet. Ellers teller de mot alle barnets åpne sparemål. Stjernene teller også mot felles mål som barnet er med på."
      : "Your child can choose one of their own savings goals. New stars then count towards that goal. Otherwise they count towards all their open savings goals. Stars also count towards any shared goals your child is part of."));
    assert.doesNotMatch(html, /Andre stjerner dere tjener fra nå av|Other stars earned from now on/);
  });
  test(file + " links the shared iPad by code in both setup and troubleshooting", () => {
    const path = nb ? "Innstillinger → Familietavle → Koble en familietavle" : "Settings → Family board → Connect a family board";
    assert.equal(html.split(path).length - 1, 2);
    assert.doesNotMatch(html, /samme Apple-ID|same Apple ID|Enhet & app|Device & app/i);
    assert.ok(html.includes(nb ? "Familietavle → PIN-kode for innstillingene" : "Family board → PIN for settings"));
  });
}

for (const nb of [true, false]) {
  const files = nb ? ["index.html", "guide.no.html", "support.no.html"] : ["index.en.html", "guide.html", "support.html"];
  const link = nb ? "./#nettapp" : "index.en.html#nettapp";
  test(files[0] + " explains browser pairing on shared screens and keeps all three roles apart", () => {
    const pages = files.map(file => new DOMParser().parseFromString(read(file), "text/html"));
    for (const page of pages) {
      const text = page.body.textContent;
      assert.ok(text.includes(nb ? "PC, nettbrett eller TV med kompatibel nettleser" : "computer, tablet or TV with a compatible browser"));
      assert.ok(text.includes(nb ? "seks tegn" : "six character") || (!nb && text.includes("six-character")));
      assert.ok(text.includes(nb ? "én time" : "hour"));
      assert.ok(text.includes(nb ? "barnets personlige kode" : "child’s personal code"));
      assert.ok(text.includes("Android"));
      assert.doesNotMatch(text, /Apple TV|seks sifre|six-digit/i);
    }
    for (const page of pages.slice(1)) {
      assert.ok([...page.links].some(a => a.getAttribute("href") === link));
      assert.ok(page.body.textContent.includes(nb ? "Koble barnets enhet" : "Link a child’s device"));
    }
    assert.ok(pages[1].body.textContent.includes("familyhub"));
    assert.ok(pages[2].body.textContent.includes(nb ? "Innstillinger → Hjelp → Utforsk funksjoner" : "Settings → Help → Explore features"));
    const area = pages[0].querySelector("#nettapp");
    assert.match(area.textContent, nb ? /«Familietavler» → «Koble fra»/ : /“Family boards”.*“Disconnect”/);
    const [parent, board] = area.querySelectorAll("details");
    assert.match(parent.textContent, nb ? /sju dager/ : /seven days/);
    assert.ok(board.textContent.includes(nb ? "app.lommestjerner.no" : "app.mystellation.com"));
    assert.match(area.textContent, nb ? /Nettavla viser ikke penger/ : /web board hides money/);
    assert.match(area.textContent, nb ? /«Jeg har fått en kode»/ : /“I have a code”/);
  });
}

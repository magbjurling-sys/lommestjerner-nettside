import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the shipped script offline against a tiny page. Only controls on the current screen can be pressed.
const script = readFileSync("plan.js", "utf8");
function open(file) {
  const page = readFileSync(file, "utf8");
  assert.match(page, /id="turn" role="status" aria-live="polite" aria-atomic="true"/);
  const events = {}, focused = [];
  let nodes = {}, controls = new Set(), clock = 1000;
  const plain = id => ({ id, innerHTML:"", textContent:"", className:"", focus(){ focused.push(id); }, setAttribute(key,value){ this[key]=value; } });
  const fixed = Object.fromEntries(["main","nav","screen","next","switch","reset"].map(id => [id,plain(id)]));
  Object.assign(fixed.reset, { open:false, showModal(){ this.open=true; }, close(){ this.open=false; } });
  const unescape = text => text.replace(/&(amp|lt|gt|quot|#39);/g, (_,code) => ({amp:"&",lt:"<",gt:">",quot:'"',"#39":"'"}[code]));
  Object.defineProperty(fixed.main, "innerHTML", {
    get(){ return this.source || ""; },
    set(markup){
      this.source = markup; nodes = {};
      controls = new Set([...(fixed.nav.innerHTML+markup).matchAll(/data-do="([^"]+)"/g)].map(match => match[1]));
      for (const [tag,id] of markup.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)) {
        nodes[id] = plain(id);
        const value = tag.startsWith("<textarea") ? markup.split(tag)[1].split("<")[0] : tag.match(/\bvalue="([^"]*)"/)?.[1] || "";
        nodes[id].value = unescape(value);
        Object.defineProperty(nodes[id], "valueAsNumber", { get(){ return this.value === "" ? NaN : Number(this.value); } });
      }
    }
  });
  const listen = (name,handler) => { events[name] = handler; };
  const get = id => fixed[id] || nodes[id];
  // No storage, fetch, XMLHttpRequest, navigator or timers exist here. Touching one fails the test.
  vm.runInNewContext(script, { document:{ documentElement:{lang:page.match(/<html lang="(\w+)"/)[1]}, getElementById:get, addEventListener:listen }, window:{ addEventListener:listen, scrollTo(){} }, Date:{ now:() => clock } }, { timeout:1000 });
  // Presses come a second apart unless a test asks for a quicker one.
  const press = (action,detail=1,after=1000) => {
    let stopped = false; clock += after;
    events.click({ detail, preventDefault(){ stopped = true; }, target:{ closest:() => action && { dataset:{ do:action } } } });
    return stopped;
  };
  const app = {
    get, focused, press, controls:() => controls,
    html:() => fixed.main.innerHTML,
    text:() => fixed.main.innerHTML.replace(/<[^>]+>/g," ").replace(/\s+/g," "),
    tap(...actions){ for (const action of actions) { assert.ok(action === "switch" || controls.has(action), "Missing "+action+" in "+[...controls]); press(action); } },
    fill(id,value){ get(id).value = String(value); events.input({ target:get(id) }); },
    send(id){ assert.ok(get(id)); events.submit({ target:{id}, preventDefault(){} }); },
    blink(value){ events.change({ target:{ name:"blink", value } }); },
    picture:() => get("figure")?.innerHTML.match(/blink-(\w+)\.webp/)?.[1] ?? fixed.main.innerHTML.match(/id="figure">.*?blink-(\w+)\.webp/)?.[1],
    leave:() => events.pagehide(), restore:() => events.pageshow({ persisted:true })
  };
  return app;
}

for (const file of ["min-plan.html","my-plan.html"]) {
  const nb = file === "min-plan.html";
  const say = (no,en) => nb ? no : en;
  const bikes = say("Vaske begge syklene","Wash both bikes");
  function trial() {
    const app = open(file);
    return Object.assign(app, {
      on(who,next){
        assert.equal(app.get("screen").textContent, who === "ada" ? say("Adas skjerm","Ada’s screen") : say("Pappas skjerm","Dad’s screen"));
        assert.equal(app.get("screen").className, who === "ada" ? "child" : "adult");
        assert.equal(app.get("main").className, "container role-"+(who === "ada" ? "child" : "adult"));
        assert.equal(app.get("next").textContent, { ada:say("Adas tur nå","Ada’s turn now"), dad:say("Pappas tur nå","Dad’s turn now"), none:say("Prøven er ferdig","You’ve finished the trial") }[next]);
        assert.match(app.html(), /<h1 tabindex="-1" id="title" aria-describedby="turn">/);
        assert.equal(app.html().includes("apps.apple.com"), who === "dad" && !app.get("answer"));
        const webGuides = [...app.html().matchAll(/href="([^"]*#nettapp)"/g)].map(m => m[1]);
        assert.deepEqual(webGuides, who === "dad" && next === "none"
          ? [say("./#nettapp","index.en.html#nettapp")] : [], "web setup only after the adult has kept the promise");
        const button = cls => app.html().includes('<a class="'+cls+'" href="https://apps.apple.com/');
        assert.equal(button("cta"), who === "dad" && next === "none", "filled store button only when the grown-up has finished");
        assert.equal(button("plain"), who === "dad" && next !== "none" && !app.get("answer"), "outline store button on the other grown-up screens");
        if (who === "ada") for (const action of ["agree","approve","fix","change","no","keep","not-yet"]) assert.ok(!app.controls().has(action), action);
        else for (const action of ["send","finish","accept","other"]) assert.ok(!app.controls().has(action), action);
      },
      balance(n){
        assert.ok(app.text().includes(n+say(" av 8 stjerner"," of 8 stars")), app.text());
        assert.match(app.html(), new RegExp('<progress [^>]*value="'+n+'" max="8"'));
      },
      both(n){ app.balance(n); app.tap("switch"); app.balance(n); app.tap("switch"); },
      has(...texts){ for (const text of texts) assert.ok(app.text().includes(text), text+" missing in "+app.text()); }
    });
  }
  const asked = () => { const app = trial(); app.tap("pick-0","send","switch"); return app; };
  const agreed = () => { const app = asked(); app.tap("agree","switch"); return app; };
  const done = () => { const app = agreed(); app.tap("finish","switch"); return app; };

  test(file+" • the whole deal takes Ada from 6 to 8 once, with the promise as its own step", () => {
    const app = trial();
    app.on("ada","ada"); app.balance(6); app.has(say("Kino med venner","Movies with friends"),bikes);
    assert.equal(app.focused.length,0);
    app.tap("pick-0"); app.on("ada","ada"); app.has(say("«Jeg vil på kino på fredag. Kan jeg vaske begge syklene?»","“I want to go to the movies on Friday. Can I wash both bikes?”"),say("Før fredag","Before Friday"));
    assert.equal(app.focused.at(-1),"title");
    app.tap("send"); app.on("ada","dad"); app.has(say("Venter på en voksen","Waiting for a grown-up"));
    app.tap("switch"); app.on("dad","dad"); app.has(say("Ada foreslår","Ada suggests"),bikes,say("Avtal 2 stjerner","Agree on 2 stars"),say("Stjernene gis etterpå.","The stars come afterwards."));
    app.tap("agree"); app.on("dad","ada"); app.both(6);
    app.tap("switch"); app.on("ada","ada"); app.has(say("2 stjerner for jobben","2 stars for the job"),say("Pappas løfte","Dad’s promise"),say("Meld ferdig","Mark as done"));
    app.tap("finish"); app.on("ada","dad"); app.both(6);
    app.has(say("Venter på en voksen","Waiting for a grown-up"),say("Du har fortsatt 6 stjerner.","You still have 6 stars."),say("2 stjerner venter","2 stars waiting"));
    app.tap("switch"); app.on("dad","dad"); app.has(say("Ada er ferdig","Ada is done"),bikes,say("Godkjenn og gi 2 stjerner","Approve and give 2 stars"));
    app.tap("approve"); app.on("dad","dad"); app.both(8);
    app.has(say("Løftet ditt","Your promise"),say("Ikke ennå","Not yet"));
    app.tap("not-yet"); app.on("dad","dad"); assert.ok(!app.controls().has("not-yet"));
    app.tap("switch"); app.on("ada","dad"); app.has(say("Du klarte det!","You did it!"),say("Pappa har ikke krysset av for løftet ennå.","Dad hasn’t checked off his promise yet."));
    app.tap("switch","keep"); app.on("dad","none"); app.both(8); app.has(say("Holdt","Kept"));
    app.has(say("Finnes i App Store For voksne: gratis for opptil to barn, for iPhone og iPad.","Available on the App Store For iPhone and iPad. Free for up to two children."));
    app.tap("switch"); app.on("ada","none"); app.has(say("Prøven bestiller ingenting og sender ingen penger.","This trial orders nothing and sends no money."));
    app.tap("new"); app.on("ada","ada"); app.balance(6);
  });

  test(file+" • a double tap or a late tap never gives stars twice", () => {
    const app = done();
    app.press("approve",1); app.press("approve",2); app.balance(8);
    for (let i=0;i<5;i++) app.press("approve"); app.balance(8);
    app.tap("switch"); app.press("finish"); app.press("approve"); app.balance(8);
    app.tap("switch"); app.press("agree"); app.press("fix"); app.on("dad","dad"); app.both(8);
    const quick = trial(); quick.tap("pick-0"); quick.press("send",2); quick.on("ada","ada");
  });

  test("half-written words survive a look at the other screen: "+file, () => {
    const app = asked(); app.tap("change"); app.fill("text","Vaske bilen"); app.fill("note","Husk felgene"); app.fill("value",5);
    app.tap("switch"); app.on("ada","dad"); app.tap("switch");
    assert.deepEqual(["text","note","value"].map(id => app.get(id).value),["Vaske bilen","Husk felgene","5"]);
    app.tap("cancel","change"); assert.notEqual(app.get("text").value,"Vaske bilen","cancel throws the draft away");
    app.tap("cancel","switch","switch"); assert.ok(app.controls().has("agree"),"a closed form stays closed");
    const child = trial(); child.fill("own","Lufte hunden"); child.tap("switch","switch"); assert.equal(child.get("own").value,"Lufte hunden");
    child.tap("pick-0","send","switch","no","switch","switch"); child.send("answer"); child.tap("switch","other");
    assert.equal(child.get("own").value,"","an old draft does not return in a new round");
  });
  test(file+" • a second tap that counts as a new tap does nothing on the next screen", () => {
    const app = trial(); app.tap("pick-0","send"); app.press("switch",1,120); app.on("ada","dad");
    app.tap("switch"); app.press("agree",1,120); app.on("dad","dad"); app.tap("agree","switch","finish");
    assert.ok(app.press("",1,120), "a quick tap on a Blink choice or link is stopped"); assert.ok(!app.press("",1,1000));
    app.tap("switch","fix"); assert.ok(app.press("",1,120), "a quick tap on the send button is stopped"); app.tap("cancel");
    app.tap("approve"); app.press("not-yet",1,120); assert.ok(app.controls().has("not-yet"));
    app.tap("not-yet"); app.press("keep",1,120); app.on("dad","dad"); app.both(8);
    app.tap("reset"); app.press("clear",1,120); assert.ok(app.get("reset").open); app.press("stay"); app.press("keep",1,120); app.on("dad","dad");
    app.press("keep",0,0); app.on("dad","none");
  });

  test(file+" • the same job comes back with a note, the same value and no lost stars", () => {
    const app = done(), note = say("Kan du skylle bakhjulet også?","Can you rinse the back wheel too?");
    app.tap("fix"); assert.equal(app.get("text").value,note); app.tap("cancel","fix");
    app.fill("text","   "); app.send("answer"); assert.ok(app.get("problem").textContent); assert.equal(app.focused.at(-1),"text");
    app.fill("text",note); app.send("answer"); app.on("dad","ada"); app.both(6);
    app.tap("switch"); app.on("ada","ada"); app.has(note,bikes,say("Jobben gir fortsatt 2 stjerner.","The job is still worth 2 stars."));
    assert.equal(app.picture(),"vaaken");
    app.tap("finish","switch","fix"); app.send("answer"); app.tap("switch","finish"); app.balance(6);
    app.tap("switch","approve"); app.both(8); app.press("approve"); app.balance(8);
  });

  test(file+" • changed terms count only after Ada has seen and accepted them", () => {
    const app = asked(), job = say("Vaske syklene og pumpe dekkene","Wash the bikes and pump the tires");
    app.tap("change"); assert.equal(app.get("text").value,bikes); assert.equal(app.get("value").value,"2");
    for (const bad of [0,11,1.5,""]) { app.fill("value",bad); app.send("answer"); assert.ok(app.get("answer"),String(bad)); assert.ok(app.get("problem").textContent); }
    app.fill("note",""); assert.ok(app.get("problem").textContent); app.tap("value-more"); assert.equal(app.get("problem").textContent,""); assert.equal(app.get("value")["aria-invalid"],"false");
    app.fill("value",10); app.tap("value-more"); assert.equal(app.get("value").value,"10");
    app.fill("value",1); app.tap("value-less"); assert.equal(app.get("value").value,"1");
    app.press("value-more",1); app.press("value-more",2); assert.equal(app.get("value").value,"3");
    app.fill("text",job); app.fill("note","<b>&"); app.send("answer");
    app.on("dad","ada"); app.press("agree"); app.press("approve"); app.on("dad","ada"); app.both(6);
    app.tap("switch"); app.on("ada","ada");
    app.has(bikes,job,say("3 stjerner for jobben","3 stars for the job"),"&lt;b&gt;&amp;",say("Ingenting er avtalt før du sier ja.","Nothing is agreed until you say yes."));
    app.press("finish"); app.on("ada","ada"); assert.ok(app.controls().has("accept"));
    app.tap("accept"); app.has(job,say("3 stjerner for jobben","3 stars for the job")); app.balance(6);
    app.tap("finish","switch","approve"); app.both(8);
    app.tap("switch"); app.has(say("Du har samlet 9 stjerner.","You’ve earned 9 stars."));
  });

  test(file+" • Ada can turn down a change and suggest something else", () => {
    const app = asked(); app.tap("change"); app.send("answer"); app.tap("switch","other"); app.on("ada","ada"); app.balance(6);
    assert.ok(app.controls().has("pick-0")); app.tap("pick-1"); assert.ok(!app.text().includes(bikes));
  });

  test(file+" • a no comes with a reason, costs nothing and lets Ada try another job", () => {
    const app = asked();
    app.tap("no"); app.fill("text",""); app.send("answer"); assert.ok(app.get("answer"));
    const why = say("Vi har ikke tid i dag.","We don’t have time today.");
    app.fill("text",why); app.send("answer"); app.on("dad","ada"); app.both(6);
    app.tap("switch"); app.on("ada","ada"); app.has(why,say("Du har fortsatt 6 stjerner.","You still have 6 stars."));
    assert.equal(app.picture(),"vaaken");
    app.tap("other"); assert.ok(!app.controls().has("pick-0"));
    app.fill("own","  "+bikes.toUpperCase()+"! "); app.send("custom"); assert.ok(app.get("problem").textContent);
    app.fill("own",say("Rydde boden","Tidy the shed")); app.send("custom"); app.tap("send","switch","agree","switch","finish","switch","approve"); app.both(8);
  });

  test(file+" • a smaller deal leaves the rest of the goal for another job", () => {
    const app = asked(); app.tap("change"); app.fill("value",1); app.send("answer"); app.tap("switch","accept","finish","switch","approve");
    app.on("dad","ada"); app.both(7); assert.ok(!app.controls().has("keep")); app.press("keep"); app.on("dad","ada");
    app.tap("switch"); app.has(say("1 stjerne igjen","1 star to go")); assert.equal(app.picture(),"vaaken");
    app.tap("other"); assert.ok(!app.controls().has("pick-0")); app.tap("pick-2","send","switch"); app.has(say("Avtal 1 stjerne","Agree on 1 star"));
    app.tap("agree","switch","finish","switch","approve"); app.both(8);
  });

  test(file+" • Blink is awake, rests while waiting, cheers once and can be plain or hidden", () => {
    const app = trial(); assert.equal(app.picture(),"vaaken");
    app.tap("pick-0"); assert.equal(app.picture(),"vaaken"); app.tap("send"); assert.equal(app.picture(),"hviler");
    app.tap("switch"); assert.ok(!app.html().includes("blink-")); app.tap("agree","switch"); assert.equal(app.picture(),"vaaken");
    app.tap("finish"); assert.equal(app.picture(),"hviler"); app.tap("switch","approve","switch"); assert.equal(app.picture(),"feirer");
    app.tap("switch","switch"); assert.equal(app.picture(),"vaaken");
    app.blink("mark"); assert.equal(app.picture(),"merke"); app.blink("hide"); assert.equal(app.get("figure").innerHTML,"");
    app.tap("switch","keep","switch","new"); assert.ok(!app.html().includes("blink-")); app.balance(6);
    app.tap("pick-0","send","switch","agree"); app.both(6);
    assert.ok([...app.html().matchAll(/<img[^>]*>/g)].every(([tag]) => tag.includes('alt=""')));
  });

  test(file+" • starting over asks first, and leaving the page forgets everything", () => {
    const app = trial(); assert.ok(!app.controls().has("reset"));
    const own = say("Rake løv","Rake leaves"); app.fill("own",own); app.send("custom"); app.has(own);
    app.tap("reset"); assert.ok(app.get("reset").open); app.press("send"); app.press("stay"); assert.ok(!app.get("reset").open); app.has(own);
    app.tap("send","switch","reset"); app.press("clear"); app.on("ada","ada"); app.balance(6); assert.ok(!app.text().includes(own));
    app.tap("pick-0","send","switch","no"); app.leave(); app.on("ada","ada"); assert.ok(app.controls().has("pick-0"));
    app.tap("pick-1","reset"); app.restore(); app.on("ada","ada"); assert.ok(!app.get("reset").open);
  });
}

test("the trial keeps nothing, calls nothing and makes no claim about money or tickets", () => {
  assert.doesNotMatch(script, /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\/(?!lommestjerner\.no\/privacy|apps\.apple\.com\/)/);
  assert.doesNotMatch(script, /billettene er (?:kjøpt|bestilt)|tickets (?:are|were|have been) (?:bought|ordered)|pengene er sendt|money (?:was|has been) sent/i);
  for (const phrase of ["Min plan","Foreslå <em>en jobb","Meld ferdig","Du klarte <em>det!","My plan","Suggest <em>a job","Mark as done","You <em>did it!"]) assert.ok(script.includes(phrase), phrase);
});

test("the trial’s styles cover touch targets, narrow screens and reduced motion", () => {
  const css = readFileSync("design/plan.css","utf8");
  assert.match(css, /button\{[^}]*min-height:var\(--ofh-tap\)/);
  assert.match(css, /\.faces label\{[^}]*min-height:var\(--ofh-tap\)/);
  assert.match(css, /\.info a\{[^}]*min-height:var\(--ofh-tap\)/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.cheer\{animation:none/);
  assert.match(css, /\.cheer\{animation:cheer [^}]* 1\}/);
});

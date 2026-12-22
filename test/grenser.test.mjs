// nettside-ci-10: the free plan limits children, not parents. The app and the server set no limit on parents.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = file => readFileSync(file, "utf8");

test("no page promises a limit on the number of parents", () => {
  for (const file of [...readdirSync(".").filter(name => name.endsWith(".html")), "plan.js"])
    assert.doesNotMatch(read(file), /\b2 parents\b|\b2 foreldre\b|two parents|to foreldre/i, file);
});

test("the free plan on the front pages and in the guide still says two children", () => {
  for (const [file, line] of [["index.html", "Opptil 2 barn</li>"], ["guide.no.html", "Opptil 2 barn</li>"],
    ["index.en.html", "Up to 2 children</li>"], ["guide.html", "Up to 2 children</li>"]])
    assert.equal(read(file).split(line).length - 1, 1, file);
});

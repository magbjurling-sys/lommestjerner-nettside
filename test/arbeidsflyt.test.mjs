// nettside-ci-18 (website part): the test workflow gets read access to the repository and nothing more.
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the test workflow only reads the repository", () => {
  const workflow = readFileSync(".github/workflows/test.yml", "utf8");
  const top = workflow.slice(0, workflow.indexOf("\njobs:"));
  assert.match(top, /\npermissions:\n {2}contents: read\n/);
  // No other permission at the top, and no job asks for its own.
  assert.equal(workflow.split("permissions:").length - 1, 1);
  assert.doesNotMatch(workflow, /:\s*write\b|write-all|secrets\./);
});

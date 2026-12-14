import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { forModel } from "../src/engine.mjs";
const { dataKeys, leaksKey } = createRequire(import.meta.url)("../src/llm.js");

test("the reply evidence leaves out page owners when Teamwork Graph names no one", () => {
  const facts = forModel("reply", { request: { key: "RFI-1" } }, { pages: [], graph: { people: [] } });
  assert.equal("pageOwners" in facts.evidence, false);
  assert.equal("sourceAuthors" in facts.evidence, false);
});

test("the reply evidence names the page owners when Teamwork Graph has them", () => {
  const facts = forModel("reply", { request: { key: "RFI-1" } }, { graph: { people: [{ name: "Awoeze Emmanuel", pages: ["Design basis"], owns: ["Design basis"] }] } });
  assert.deepEqual(facts.evidence.pageOwners.map((owner) => owner.name), ["Awoeze Emmanuel"]);
});

test("a draft that names a data key is caught, and plain words are not", () => {
  const keys = dataKeys({ evidence: { pageOwners: [], linkedWork: [{ key: "INFRA-9" }] } });
  assert.ok(keys.has("pageOwners") && keys.has("linkedWork"));
  assert.equal(leaksKey({ text: "Since pageOwners is empty, we will confirm." }, keys), true);
  assert.equal(leaksKey({ text: "Since sourceAuthors is empty, we will confirm." }, keys), true);
  assert.equal(leaksKey({ text: "Awoeze Emmanuel owns the design basis page and will confirm." }, keys), false);
});

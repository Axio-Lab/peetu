const test = require("node:test");
const assert = require("node:assert");
const { isPerson } = require("../src/jira");

test("isPerson drops service accounts and apps", () => {
  const user = (displayName, accountType = "atlassian") => ({ displayName, accountType, active: true });
  for (const name of ["config-fy26-bot", "provision-fy26-5-bot", "field-demo-bot", "OneAtlassian Bitbucket", "OneAtlassian Bitbucket0"]) assert.strictEqual(isPerson(user(name)), false, name);
  assert.strictEqual(isPerson(user("Peetu Monitor", "app")), false);
  for (const name of ["Awoeze Emmanuel", "Bruce Banner", "Abbot Lee", "Ada Isadora"]) assert.strictEqual(isPerson(user(name)), true, name);
});

test("draftText keeps only the reply the client would read", () => {
  const { draftText } = require("../src/service");
  assert.strictEqual(draftText("Draft reply. Not sent to the client.\n\nThe efficiency is 0.70.\n\nSources:\n- Confluence: Basis"), "The efficiency is 0.70.");
  assert.strictEqual(draftText("Some other internal note"), "");
});

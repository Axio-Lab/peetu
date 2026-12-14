const test = require("node:test");
const assert = require("node:assert");
const { readContext, recordText, recordObject, contextQuery } = require("../src/graph");

test("graph context keeps people, linked work and goals, and drops the item itself", () => {
  const pages = [{ id: "1", title: "Design basis" }];
  const body = {
    data: {
      linked: { edges: [{ node: { key: "INFRA-6", summary: "self" } }, { node: { key: "RFI-5", summary: "Pumps?", status: { name: "Open" }, issueType: { name: "Request" }, webUrl: "u" } }] },
      goals: { edges: [{ node: { key: "G-1", name: "Rail resilience", url: "g" } }] },
      p0o: { edges: [{ node: { accountId: "a", name: "Ada" } }] },
      p0c: { edges: [{ node: { accountId: "a", name: "Ada" } }, { node: { accountId: "b", name: "Ben" } }, { node: null }] },
    },
    errors: [{ message: "null", extensions: { classification: "NullValueInNonNullableField" } }],
  };
  const context = readContext(body, pages, "INFRA-6");
  assert.deepStrictEqual(context.linked.map((entry) => entry.key), ["RFI-5"]);
  assert.strictEqual(context.goals[0].name, "Rail resilience");
  assert.deepStrictEqual(context.people.map((person) => [person.name, person.owns.length]), [["Ada", 1], ["Ben", 0]]);
  assert.deepStrictEqual(context.errors, []);
});

test("the context query names one variable per page and an operation name the graph accepts", () => {
  const text = contextQuery([{ id: "1" }, { id: "2" }]);
  assert.match(text, /query peetu_packageContext\(\$item: ID!, \$p0: ID!, \$p1: ID!\)/);
  assert.match(text, /confluencePageOwners\(id: \$p1/);
});

test("a record names the status, the approving engineer, and is visible only to the project's people", () => {
  const item = { key: "INFRA-6", kind: "package", client: "Pennine Rail", scope: "Calder pumping", status: "approved", engineer: { id: "e1", name: "Ada" }, submittedBy: "s1", decidedBy: "e1", inputs: { efficiency: 0.7 }, systems: ["Calder cutting pumping station"], drafts: { calculation: {} }, draft: { text: "Result: 74 kW" }, linked: [{ key: "RFI-5" }] };
  assert.match(recordText(item), /Approved by Ada\./);
  assert.match(recordText(item), /Result: 74 kW/);
  const object = recordObject(item, { site: "https://x.atlassian.net", viewers: ["v1", "v2"] });
  assert.strictEqual(object.id, "peetu-record-INFRA-6");
  assert.deepStrictEqual(object.associations.set[0].values, ["INFRA-6", "RFI-5"]);
  assert.deepStrictEqual(object.permissions[0].accessControls[0].principals.map((p) => p.id), ["v1", "v2"]);
  assert.strictEqual(object.owners[0].accountId, "e1");
  assert.strictEqual(object.url, "https://x.atlassian.net/browse/INFRA-6?peetu=record");
});

test("readContext keeps a passing graph outage off the page", () => {
  const { readContext } = require("../src/graph");
  const result = readContext({ data: {}, errors: [{ message: "Permission checks are temporarily unavailable. Please retry after a short delay." }, { message: "Scope missing" }] }, [], "INFRA-8");
  assert.deepStrictEqual(result.errors, ["Scope missing"]);
});

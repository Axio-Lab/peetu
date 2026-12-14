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

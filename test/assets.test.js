const test = require("node:test");
const assert = require("node:assert/strict");
const { quoted, toObject } = require("../src/assets");

test("a name with quotes cannot break the Assets query", () => {
  assert.equal(quoted('15" pump'), '"15\\" pump"');
});

test("an Assets object keeps its details but not system fields", () => {
  const names = new Map([["1", "Name"], ["2", "Key"], ["7", "Client"], ["8", "Duty"]]);
  const object = {
    id: 42,
    objectKey: "CLA-3",
    label: "Calder cutting pumping station",
    objectType: { name: "Asset" },
    attributes: [
      { objectTypeAttributeId: "1", objectAttributeValues: [{ displayValue: "Calder cutting pumping station" }] },
      { objectTypeAttributeId: 2, objectAttributeValues: [{ displayValue: "CLA-3" }] },
      { objectTypeAttributeId: "7", objectAttributeValues: [{ displayValue: "Pennine Rail Partnership" }] },
      { objectTypeAttributeId: "8", objectAttributeValues: [] },
    ],
  };
  assert.deepEqual(toObject(object, names), {
    id: "42",
    key: "CLA-3",
    name: "Calder cutting pumping station",
    type: "Asset",
    details: [{ name: "Client", value: "Pennine Rail Partnership" }],
    url: "/jira/assets/object/42",
  });
});

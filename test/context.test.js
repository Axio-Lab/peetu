import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { briefComment, changesFromJira, clientFor, draftDiagram, pageReaction, requestNotice, requestTarget, forModel, gather, inputConflicts, issuePackage, linkedRequests, parseWorkItem, pursuitFromIdea, run, screen, DEFAULT_CRITERIA } from "../src/engine.mjs";

const require = createRequire(import.meta.url);
const { plain, tableRows } = require("../src/confluence.js");
const { parseJson } = require("../src/llm.js");

const packageText = [
  "Client: Harbour Airport Authority",
  "Scope: Pier C electrical",
  "Method: electrical-demand",
  "Connected load kW: 3150",
  "Diversity: 0.7",
  "Voltage: 400",
  "Power factor: 0.95",
  "Systems: Airport BIM platform | SCADA gateway",
  "Open: Generator sizing",
  "Open: Riser route",
].join("\n");

const pkg = () => parseWorkItem({ key: "INF-1", summary: "Pier C", labels: ["peetu", "kind-package"], description: packageText, linked: [{ key: "INF-9", summary: "Fire strategy", status: "To Do", done: false }] });

test("an input that differs from a Confluence table is reported", () => {
  const storage = "<h1>Basis of design</h1><table><tbody><tr><th><p>Diversity</p></th><td><p>0.65</p></td></tr><tr><th><p>Voltage</p></th><td><p>400 V</p></td></tr><tr><th><p>Connected load kW</p></th><td><p>3,150</p></td></tr></tbody></table>";
  const text = plain(tableRows(storage));
  assert.match(text, /^Diversity 0\.65$/m);
  assert.deepEqual(inputConflicts(pkg(), [{ title: "Basis of design", text }]), [{ input: "Diversity", used: 0.7, written: 0.65, page: "Basis of design" }]);
});

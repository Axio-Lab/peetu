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

test("a calculation draft names the conflict and its sources", () => {
  const evidence = { pages: [{ title: "Basis", url: "https://x.atlassian.net/wiki/1", text: "Diversity: 0.65" }], requests: [], ideas: [], systems: [], unavailable: [{ product: "Assets", reason: "Assets is not on this site." }] };
  const result = run("calculation", { item: pkg(), evidence, narrative: { text: "Checked." } }, "me");
  assert.match(result.comment, /Diversity is 0\.7 on the work item and 0\.65 in "Basis"/);
  assert.match(result.comment, /Confluence: Basis https:/);
  assert.match(result.comment, /Not read: Assets\. Assets is not on this site\./);
});

test("the brief includes client requests and unfinished linked work", () => {
  const item = pkg();
  const account = { name: item.client, status: "In design", items: [{ summary: "Generator sizing", open: true }], raise: [], pages: [] };
  const { brief } = gather("brief", { account, item, evidence: { requests: [{ key: "RFI-1", summary: "Confirm duty", status: "Open" }], pages: [{ title: "Spec" }], systems: [{ key: "CLA-2", name: "SCADA gateway", details: [] }] } });
  assert.deepEqual(brief.openItems, ["Generator sizing", "RFI-1 Confirm duty (client request, Open)"]);
  assert.deepEqual(brief.pages, ["Spec"]);
  assert.deepEqual(brief.systems, ["SCADA gateway"]);
});

test("a linked open client request holds the package", () => {
  const approved = { ...pkg(), status: "approved" };
  assert.throws(() => issuePackage(approved, "me", { requests: [{ key: "RFI-1", linked: true }] }), /RFI-1/);
  assert.equal(issuePackage(approved, "me", { requests: [{ key: "RFI-2", linked: false }] }).status, "issued");
});

test("requirements on the work item decide the bid", () => {
  const description = "Client: Northern Grid\nSector: energy\nRegion: UK\nValue: £24.5m\nCurrency: GBP\nDeadline: 2099-02-01\nRequirement: ISO 19650 | met | Certificate 2025\nRequirement: Local partner | not met | None named\nRequirement: Insurance";
  const tender = parseWorkItem({ key: "INF-2", summary: "Substation", labels: ["peetu"], description });
  assert.equal(tender.value, 24500000);
  const { bid } = gather("bid", { tender, criteria: DEFAULT_CRITERIA });
  assert.equal(bid.decision, "no-go");
  assert.deepEqual(bid.checks.filter((check) => !check.met).map((check) => check.item), ["Local partner", "Insurance"]);
});

test("an idea becomes a pursuit that still passes the screen", () => {
  const idea = parseWorkItem({ key: "OPP-1", summary: "Airport east", labels: [], description: "Client: East Airport\nSector: Airport\nRegion: Middle East\nValue: 31,000,000\nDeadline: 2099-01-01" });
  const target = pursuitFromIdea(idea);
  assert.deepEqual(target.labels, ["peetu", "kind-pursuit", "sector-airport", "region-middle-east", "value-31000000", "deadline-2099-01-01"]);
  const [row] = screen([parseWorkItem({ key: "INF-3", ...target })], DEFAULT_CRITERIA);
  assert.equal(row.listed, true);
});

test("a request goes to its linked work item, then the client's package", () => {
  const items = [{ key: "INF-2", kind: "pursuit", client: "Harbour" }, { key: "INF-1", kind: "package", client: "Harbour" }];
  assert.equal(clientFor({ summary: "harbour query" }, items).key, "INF-1");
  assert.equal(clientFor({ summary: "harbour query", linkedKeys: ["INF-2"] }, items).key, "INF-2");
  assert.equal(clientFor({ summary: "printer" }, items), null);
});

test("Jira history becomes account changes", () => {
  const issue = { key: "INF-2", summary: "Substation", created: "2026-12-01T09:00:00.000+0000", changelog: [{ created: "2026-12-10T09:00:00.000+0000", items: [{ field: "labels", fromString: "deadline-2027-01-01 peetu", toString: "deadline-2027-02-01 peetu" }, { field: "status", fromString: "To Do", toString: "Done" }] }] };
  const events = changesFromJira(issue, { client: "Northern Grid", kind: "pursuit" });
  assert.deepEqual(events.map((event) => event.kind), ["tender", "deadline", "status"]);
  const { changes } = gather("monitor", { events, since: "2026-12-05" });
  assert.equal(changes.length, 2);
});

test("the model sees page text but never page links", () => {
  const facts = forModel("reply", { request: { key: "RFI-1" } }, { pages: [{ title: "Spec", url: "https://secret", text: "Duty is N+1." }] });
  assert.equal(facts.evidence.pages[0].text, "Duty is N+1.");
  assert.equal(JSON.stringify(facts).includes("https://secret"), false);
});

test("a long component name wraps inside its box", () => {
  const { svg } = draftDiagram({ components: ["2 x 2000 kVA transformers"] });
  assert.match(svg, />2 x 2000 kVA</);
  assert.match(svg, />transformers</);
});

test("a calculation made from old inputs cannot be reviewed, approved, or issued", () => {
  const { item } = run("calculation", { item: pkg(), narrative: { text: "Checked." } }, "me");
  const engineer = { id: "ada", name: "Ada" };
  const waiting = run("submit", { item, engineer }, "me").item;
  const changed = { inputs: { ...item.inputs, diversity: 0.65 } };
  assert.throws(() => run("submit", { item: { ...item, ...changed }, engineer }, "me"), /inputs changed/);
  assert.throws(() => run("decide", { item: { ...waiting, ...changed }, decision: "approve" }, "ada"), /inputs changed/);
  assert.equal(run("decide", { item: { ...waiting, ...changed }, decision: "return" }, "ada").item.status, "returned");
  assert.throws(() => issuePackage({ ...waiting, ...changed, status: "approved" }, "me"), /inputs changed/);
});

test("a draft with real line breaks or a code fence is still read", () => {
  assert.equal(parseJson('{"text":"Inputs:\n- Load \\"3150\\" kW\n\nResult"}').text, 'Inputs:\n- Load "3150" kW\n\nResult');
  assert.equal(parseJson('```json\n{"text":"a\\nb"}\n```').text, "a\nb");
  assert.equal(parseJson('{"text":"cut off'), undefined);
});

test("the issue check reads links, skips closed requests, and ignores other projects", () => {
  const item = { linked: [{ key: "RFI-1", done: true }, { key: "RFI-2", done: false }, { key: "OPS-4", done: false }] };
  assert.deepEqual(linkedRequests(item, "RFI").map((request) => request.key), ["RFI-2"]);
  assert.deepEqual(linkedRequests(item, ""), []);
});

test("a linked client request is listed once in the brief", () => {
  const account = { client: "Harbourline", items: [{ summary: "RFI-1 Which diversity? (Open)", open: true }], pages: [], agenda: [] };
  const { brief } = gather("brief", { account, evidence: { requests: [{ key: "RFI-1", summary: "Which diversity?", status: "Open" }], pages: [], ideas: [], systems: [] } });
  assert.equal(JSON.stringify(brief.openItems).match(/RFI-1/g).length, 1);
});

test("a package with several drafts lists its sources once", () => {
  const evidence = { pages: [{ title: "Basis", url: "https://x/1", text: "" }], requests: [], ideas: [], systems: [], unavailable: [] };
  let item = { ...pkg(), components: ["Intake", "Main LV board"] };
  for (const action of ["diagram", "calculation"]) item = run(action, { item, evidence, narrative: { text: `${action} text` } }, "me").item;
  assert.equal(item.draft.text.match(/Sources:/g).length, 1);
  assert.match(item.draft.text, /diagram text/);
  assert.match(item.draft.text, /calculation text/);
});

test("a new request goes to the client's open package, not to issued work", () => {
  const items = [
    { key: "INFRA-5", kind: "package", client: "Harbourline Airport Group", status: "issued" },
    { key: "INFRA-1", kind: "pursuit", client: "Harbourline Airport Group", status: "draft" },
    { key: "INFRA-9", kind: "package", client: "Harbourline Airport Group", status: "draft" },
  ];
  assert.equal(requestTarget({ summary: "Harbourline Airport Group: baggage hall loads", description: "" }, items).key, "INFRA-9");
  assert.equal(requestTarget({ summary: "Unrelated question", description: "" }, items), null);
  assert.match(requestNotice({ key: "RFI-4", summary: "Loads" }, items[2]), /cannot be issued/);
});

test("a changed page flags new conflicts and sends approved work back", () => {
  const item = { key: "INFRA-5", kind: "package", client: "Harbourline", status: "approved", inputs: { diversity: 0.65 }, description: "" };
  const page = { title: "Pier C basis", text: "Client: Harbourline\nDiversity: 0.7", url: "https://x/p" };
  const reaction = pageReaction(item, page);
  assert.equal(reaction.sendBack, true);
  assert.match(reaction.comment, /0.65 here and 0.7/);
  assert.equal(pageReaction({ ...item, status: "draft" }, page).sendBack, false);
  assert.equal(pageReaction(item, { ...page, text: "Client: Harbourline\nDiversity: 0.65" }).signature, "");
  assert.equal(pageReaction(item, { title: "Other", text: "Diversity: 0.7" }), null);
  assert.equal(pageReaction({ ...item, status: "issued" }, page), null);
});

test("the brief does not list pages and assets that its sources already link", () => {
  const evidence = { pages: [{ title: "Basis", url: "https://x/1" }], requests: [], ideas: [], systems: [{ key: "CLA-1", name: "Pump station", details: [], url: "https://x/a/1" }], unavailable: [] };
  const text = briefComment({ account: "Client", status: "Live", openItems: [], raise: [], pages: ["Basis", "Notes"], systems: ["Pump station"] }, evidence);
  assert.doesNotMatch(text, /- Basis/);
  assert.match(text, /- Notes/);
  assert.doesNotMatch(text, /Assets:/);
});

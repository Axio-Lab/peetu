import test from "node:test";
import assert from "node:assert/strict";
import {
  assessBid,
  bidComment,
  decideReview,
  draftDiagram,
  issuePackage,
  monitorAccounts,
  accountFromText,
  eventsFromText,
  parseWorkItem,
  prepareBrief,
  run,
  runCalculation,
  screen,
  screenComment,
  submitForReview,
} from "../src/engine.mjs";
import { firm } from "./fixtures/firm.mjs";

const day = "2026-12-14";

test("screener shortlists the firm's sectors and names the client, scope, deadline, and why", () => {
  const rows = screen(firm.opportunities, firm.criteria, day);
  const listed = rows.filter((row) => row.listed).map((row) => row.key);
  assert.deepEqual(listed, ["TEN-14", "TEN-15"]);
  const harbor = rows.find((row) => row.key === "TEN-14");
  const comment = screenComment(harbor);
  assert.match(comment, /City of Harbor/);
  assert.match(comment, /Terminal systems package/);
  assert.match(comment, /2027-02-12/);
  assert.match(comment, /airport/);
  const fitout = rows.find((row) => row.key === "TEN-16");
  assert.equal(fitout.listed, false);
  assert.match(fitout.why, /commercial/);
  assert.match(fitout.why, /value/);
  const classified = rows.find((row) => row.key === "TEN-18");
  assert.match(classified.why, /classified/);
});

test("a wider value range can shortlist the substation", () => {
  const wider = { ...firm.criteria, maxValue: 100000000 };
  const rows = screen(firm.opportunities, wider, day);
  assert.equal(rows.find((row) => row.key === "TEN-17").listed, true);
});

test("bid is a go only when every check passes", () => {
  const harbor = firm.opportunities.find((item) => item.key === "TEN-14");
  const go = assessBid(harbor, firm.criteria, day);
  assert.equal(go.decision, "go");
  assert.match(bidComment(go), /Decision: go/);
  const gulf = firm.opportunities.find((item) => item.key === "TEN-17");
  const nogo = assessBid(gulf, firm.criteria, day);
  assert.equal(nogo.decision, "no-go");
  assert.equal(nogo.checks.find((check) => check.item === "Registered local partner").met, false);
});

test("prep names status, open items, and what to raise", () => {
  const brief = prepareBrief(firm.accounts[0]);
  assert.match(brief.status, /18 March/);
  assert.deepEqual(brief.openItems, ["Baggage power diversity is still the client's figure"]);
  assert.match(brief.raise[0], /diversity/);
  assert.deepEqual(brief.pages, ["Harbor terminal systems specification", "Review comments, 2 December"]);
});

test("monitor returns tenders, decisions, and deadlines after the last check", () => {
  const changes = monitorAccounts(firm.events, firm.watchedSince);
  assert.deepEqual(changes.map((change) => change.kind), ["decision", "tender", "deadline"]);
  assert.equal(monitorAccounts(firm.events, "2026-12-12").length, 0);
});

test("diagram lists the components it used", () => {
  const diagram = draftDiagram(firm.packages[0]);
  assert.equal(diagram.kind, "single-line");
  assert.deepEqual(diagram.inputs, firm.packages[0].components);
  assert.match(diagram.svg, /Utility intake/);
  assert.match(diagram.svg, /Tenant risers/);
  assert.doesNotMatch(diagram.svg, /<script/i);
});

test("electrical demand shows the inputs, the steps, and the current", () => {
  const calculation = runCalculation({
    method: "electrical-demand",
    inputs: { connectedLoadKw: 1000, diversity: 0.8, voltage: 400, powerFactor: 0.9 },
  });
  assert.equal(calculation.steps[0], "Demand = 1000 kW × 0.8 = 800 kW.");
  const expected = Math.round(((800 * 1000) / (Math.sqrt(3) * 400 * 0.9) + Number.EPSILON) * 100) / 100;
  assert.equal(calculation.result, expected);
  assert.equal(calculation.unit, "A");
});

test("pump power uses flow, head, and efficiency", () => {
  const calculation = runCalculation({ method: "pump-power", inputs: { flowM3s: 0.05, headM: 25, efficiency: 0.75 } });
  const hydraulic = Math.round((0.05 * 25 * 9.81 + Number.EPSILON) * 100) / 100;
  assert.equal(calculation.steps[0].includes(String(hydraulic)), true);
  assert.equal(calculation.unit, "kW");
});

test("a package cannot be issued until the assigned engineer approves it", () => {
  const pkg = { ...firm.packages[0], draft: { kind: "calculation", text: "Result: 1 A" } };
  assert.throws(() => issuePackage(pkg, "noah"), /only after an engineer approves/);
  assert.throws(() => submitForReview(pkg, { id: "ada", name: "Ada Okonkwo" }, "peetu"), /does not approve its own work/);
  const waiting = submitForReview(pkg, { id: "ada", name: "Ada Okonkwo" }, "noah");
  assert.equal(waiting.status, "in-review");
  assert.throws(() => decideReview(waiting, "approve", "noah"), /Only the assigned engineer/);
  assert.throws(() => decideReview(waiting, "approve", "peetu"), /does not approve its own work/);
  const returned = decideReview(waiting, "return", "ada");
  assert.equal(returned.status, "returned");
  assert.throws(() => issuePackage(returned, "noah"), /only after an engineer approves/);
  const approved = decideReview(waiting, "approve", "ada");
  assert.throws(() => issuePackage(approved, "peetu"), /does not send the package/);
  const issued = issuePackage(approved, "noah");
  assert.equal(issued.status, "issued");
  assert.equal(issued.issuedBy, "noah");
});

test("a package keeps the agent's diagram and calculation in one draft", () => {
  const drawn = run("diagram", { item: firm.packages[0], narrative: { text: "Single-line from the utility intake to the tenant risers." } }, "noah");
  const calculated = run("calculation", { item: drawn.item, narrative: { text: "The demand current uses the checked result." } }, "noah");
  assert.match(calculated.item.draft.text, /Single-line/);
  assert.match(calculated.item.draft.text, /Result:/);
  const waiting = run("submit", { item: calculated.item, engineer: { id: "ada", name: "Ada Okonkwo" } }, "noah");
  assert.equal(waiting.item.status, "in-review");
  assert.equal(waiting.item.engineer.name, "Ada Okonkwo");
});

test("a draft is not filed until the agent has written it", () => {
  assert.throws(() => run("diagram", { item: firm.packages[0] }, "noah"), /has not written/);
});

test("the agent's wording cannot turn a no-go into a go", () => {
  const gulf = firm.opportunities.find((item) => item.key === "TEN-17");
  const result = run("bid", { tender: gulf, criteria: firm.criteria, narrative: { text: "This is a strong go. We should bid." } }, "noah");
  assert.equal(result.bid.decision, "no-go");
  assert.match(result.comment, /Decision: no-go/);
  assert.match(result.item.draft.text, /strong go/);
});

test("a Jira work item becomes a pursuit from its labels and description", () => {
  const item = parseWorkItem({
    key: "INFRA-4",
    summary: "Pier systems",
    labels: ["peetu", "kind-pursuit", "sector-airport", "region-eu", "value-12000000", "deadline-2027-06-01"],
    description: "Client: Harbor\nScope: Pier systems\n",
  });
  assert.equal(item.kind, "pursuit");
  assert.equal(item.sector, "airport");
  assert.equal(item.region, "EU");
  assert.equal(item.value, 12000000);
  assert.equal(item.client, "Harbor");
  const rows = screen([item], firm.criteria, day);
  assert.equal(rows[0].listed, true);
});

test("a package description carries the account and the account events", () => {
  const description = [
    "Client: City of Harbor",
    "Scope: Terminal systems",
    "Status: Terminal systems is in design.",
    "Open: Baggage power diversity is still the client's figure",
    "Raise: Confirm the diversity before the single-line is issued.",
    "Page: Harbor terminal systems specification",
    "Event: deadline | 2026-12-09 | Issue date moved to 18 March.",
  ].join("\n");
  const item = parseWorkItem({ key: "AIR-1", summary: "Terminal", labels: ["peetu", "kind-package"], description });
  const account = accountFromText(description, item);
  assert.equal(account.status, "Terminal systems is in design.");
  assert.equal(account.items[0].summary, "Baggage power diversity is still the client's figure");
  const events = eventsFromText(description, item.client);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, "deadline");
  assert.equal(events[0].at, "2026-12-09");
  const changes = monitorAccounts(events, "2026-12-01");
  assert.equal(changes.length, 1);
});

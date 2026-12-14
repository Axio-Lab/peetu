const crypto = require("crypto");
const forgeApi = require("@forge/api");
const { kvs } = require("@forge/kvs");
const { graph: twg, types } = require("@forge/teamwork-graph");
const { client, runAsApp } = require("./actor");
const jira = require("./jira");
const store = require("./store");

const route = forgeApi.route;
const CONNECTION = "peetu-graph:connection";
const STATUS = "peetu-graph:status";
const DOCUMENT = "atlassian:document";
const BATCH = 100;
const AUDIENCE_TTL = 60 * 60 * 1000;
const STATUS_TEXT = { draft: "Draft, not reviewed", "in-review": "Waiting for engineer review", approved: "Approved by the engineer", returned: "Sent back by the engineer", issued: "Issued to the client" };

// ---------- reading the graph ----------

async function query(text, variables) {
  const api = client();
  // Teamwork Graph answers only for a signed-in person, not for the app on its own
  // (as in a request event), so say that plainly instead of passing on a code error.
  if (typeof api.requestTeamworkGraph !== "function") throw new Error("It answers only for a signed-in person, so Peetu reads it when an engineer drafts the reply in Peetu.");
  const response = await api.requestTeamworkGraph(text, variables);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.errors?.[0]?.message || `Teamwork Graph returned ${response.status}.`);
  if (!body.data && body.errors?.length) throw new Error(body.errors[0].message);
  return body;
}

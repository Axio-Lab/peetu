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

const nodes = (connection) => (connection?.edges || []).map((edge) => edge?.node).filter(Boolean);

function workItemAri(cloudId, issueId) {
  return `ari:cloud:jira:${cloudId}:issue/${issueId}`;
}

function pageAri(cloudId, pageId) {
  return `ari:cloud:confluence:${cloudId}:page/${pageId}`;
}

// Curated queries, run as the person so every row is one they can already see.
function contextQuery(pages) {
  const people = pages
    .map(
      (_, index) => `
    p${index}c: confluencePageContributors(id: $p${index}, first: 10) { edges { node { ... on AtlassianUser { accountId name } } } }
    p${index}o: confluencePageOwners(id: $p${index}, first: 5) { edges { node { ... on AtlassianUser { accountId name } } } }`,
    )
    .join("");
  const args = pages.map((_, index) => `, $p${index}: ID!`).join("");
  return `query peetu_packageContext($item: ID!${args}) {
    linked: jiraWorkItemHierarchy(id: $item, first: 25) {
      edges { node { ... on JiraWorkItem { key summary webUrl status { name } issueType { name } } } }
    }
    goals: jiraWorkItemGoals(id: $item, first: 10) {
      edges { node { ... on AtlassianGoal { key name url } } }
    }${people}
  }`;
}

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

function readContext(body, pages, ownKey) {
  const data = body.data || {};
  const linked = nodes(data.linked)
    .filter((node) => node.key && node.key !== ownKey)
    .map((node) => ({ key: node.key, summary: node.summary || "", status: node.status?.name || "", type: node.issueType?.name || "", url: node.webUrl || "" }));
  const goals = nodes(data.goals).map((goal) => ({ key: goal.key || "", name: goal.name || goal.key || "Goal", url: goal.url || "" }));
  const people = new Map();
  pages.forEach((page, index) => {
    const add = (user, role) => {
      if (!user?.accountId) return;
      const person = people.get(user.accountId) || { accountId: user.accountId, name: user.name || "Someone", pages: [], owns: [] };
      if (!person.pages.includes(page.title)) person.pages.push(page.title);
      if (role === "owner" && !person.owns.includes(page.title)) person.owns.push(page.title);
      people.set(user.accountId, person);
    };
    for (const user of nodes(data[`p${index}o`])) add(user, "owner");
    for (const user of nodes(data[`p${index}c`])) add(user, "contributor");
  });
  // A missing node and a passing outage say nothing the reader can act on, so they go to the log, not the page.
  const passing = (error) => error.extensions?.classification === "NullValueInNonNullableField" || /temporarily unavailable|retry after/i.test(error.message || "");
  for (const error of (body.errors || []).filter(passing)) console.warn(`Teamwork Graph: ${error.message}`);
  const errors = (body.errors || []).filter((error) => !passing(error)).map((error) => error.message);
  return { linked, goals, people: [...people.values()].sort((a, b) => b.owns.length - a.owns.length || b.pages.length - a.pages.length).slice(0, 6), errors: [...new Set(errors)].slice(0, 2) };
}

async function packageContext({ cloudId, issueId, key, pages = [] }) {
  if (!cloudId || !issueId) throw new Error("Peetu does not know this site's id yet.");
  const sources = pages.filter((page) => page.id).slice(0, 5);
  const variables = { item: workItemAri(cloudId, issueId) };
  sources.forEach((page, index) => {
    variables[`p${index}`] = pageAri(cloudId, page.id);
  });
  return readContext(await query(contextQuery(sources), variables), sources, key);
}

async function ping() {
  const body = await query(`query peetu_ping { echo(myString: "peetu") }`);
  return body.data?.echo === "peetu";
}

// ---------- writing to the graph ----------

const connection = () => kvs.get(CONNECTION);

async function siteUrl() {
  const info = await jira.call(undefined, route`/rest/api/3/serverInfo`);
  return String(info.baseUrl || "").replace(/\/$/, "");
}

// The graph honours a USER principal only after the account is mapped, so each viewer is mapped first.
async function mapViewers(connectionId, ids) {
  const now = Date.now();
  for (let index = 0; index < ids.length; index += BATCH) {
    const directMappings = ids.slice(index, index + BATCH).map((accountId) => ({ externalId: accountId, accountId, updateSequenceNumber: now, updatedAt: now }));
    const response = await twg.mapUsers({ connectionId, directMappings });
    if (!response.success) throw new Error(response.error || "Teamwork Graph did not map the project's people.");
  }
}

// A record is visible only to people who can browse its project in Jira.
async function audience(projectKey, connectionId) {
  const cacheKey = `peetu-graph:audience:${projectKey}`;
  const cached = await kvs.get(cacheKey);
  if (cached && cached.connectionId === connectionId && Date.now() - cached.at < AUDIENCE_TTL) return cached.ids;
  const ids = [];
  for (let startAt = 0; startAt < 2000; startAt += 1000) {
    const users = await jira.call(undefined, route`/rest/api/3/user/permission/search?projectKey=${projectKey}&permissions=BROWSE_PROJECTS&maxResults=1000&startAt=${startAt}`);
    const page = Array.isArray(users) ? users : [];
    for (const user of page) if (user.accountType === "atlassian" && user.active !== false) ids.push(user.accountId);
    if (page.length < 1000) break;
  }
  await mapViewers(connectionId, ids);
  await kvs.set(cacheKey, { ids, connectionId, at: Date.now() });
  return ids;
}

const clip = (text, max) => {
  const value = String(text || "").replace(/\s+\n/g, "\n").trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
};

// Plain text a person or Rovo can read without opening Peetu.
function recordText(item) {
  const parts = item.drafts || {};
  const lines = [
    `Peetu engineering record for ${item.key}: ${item.scope || item.summary}`,
    `Client: ${item.client}`,
    `Status: ${STATUS_TEXT[item.status] || item.status}.`,
    item.engineer?.name ? `Reviewing engineer: ${item.engineer.name}.` : "",
    item.status === "approved" || item.status === "issued" ? `Approved by ${item.engineer?.name || "the reviewing engineer"}.` : "",
    item.transmittal?.url ? `Transmittal: ${item.transmittal.url}` : "",
    item.method ? `Method: ${item.method}` : "",
    Object.keys(item.inputs || {}).length ? `Inputs on the work item: ${Object.entries(item.inputs).map(([name, value]) => `${name} ${value}`).join(", ")}.` : "",
    item.systems?.length ? `Client assets: ${item.systems.join(", ")}.` : "",
    `Drafted parts: ${Object.keys(parts).join(", ") || "none"}.`,
    "",
    item.draft?.text || "",
  ];
  return lines.filter((line, index) => line || lines[index - 1]).join("\n");
}

function recordObject(item, { site, viewers }) {
  const at = new Date().toISOString();
  const kinds = Object.keys(item.drafts || {});
  const status = STATUS_TEXT[item.status] || item.status;
  const keys = [...new Set([item.key, ...(item.linked || []).map((entry) => entry.key)])].filter(Boolean).slice(0, 50);
  const object = {
    schemaVersion: "1.0",
    id: `peetu-record-${item.key}`,
    updateSequenceNumber: Date.now(),
    displayName: clip(`${item.key} ${item.scope || item.summary}: ${status}`, 250),
    description: clip(`${item.client}. ${kinds.join(", ") || "No drafts"}. ${status}${item.engineer?.name ? `, ${item.engineer.name}` : ""}.`, 500),
    url: `${site}/browse/${item.key}?peetu=record`,
    createdAt: at,
    lastUpdatedAt: at,
    permissions: [{ accessControls: [{ principals: viewers.map((accountId) => ({ type: "USER", id: accountId })) }] }],
    associations: { lastUpdatedAt: at, set: [{ associationType: "issueIdOrKeys", values: keys }] },
    [DOCUMENT]: {
      type: { category: "DOCUMENT", mimeType: "text/plain", fileExtension: "txt" },
      content: { mimeType: "text/plain", text: clip(recordText(item), 30000) },
      labels: ["peetu", item.kind, item.status, ...kinds].filter(Boolean),
    },
  };
  if (item.engineer?.id) {
    object.owners = [{ accountId: item.engineer.id, externalId: item.engineer.id }];
  }
  if (item.submittedBy) object.createdBy = { accountId: item.submittedBy, externalId: item.submittedBy };
  const updater = item.issuedBy || item.decidedBy;
  if (updater) object.lastUpdatedBy = { accountId: updater, externalId: updater };
  return object;
}

async function recordStatus(patch) {
  const status = (await kvs.get(STATUS)) || { accepted: 0, rejected: 0, errors: [] };
  const next = {
    ...status,
    ...patch,
    accepted: (status.accepted || 0) + (patch.accepted || 0),
    rejected: (status.rejected || 0) + (patch.rejected || 0),
    errors: [...(patch.errors || []), ...(status.errors || [])].slice(0, 5),
    at: new Date().toISOString(),
  };
  await kvs.set(STATUS, next);
  return next;
}

async function pushObjects(connectionId, objects) {
  let accepted = 0;
  let rejected = 0;
  const errors = [];
  for (let index = 0; index < objects.length; index += BATCH) {
    const batch = objects.slice(index, index + BATCH);
    const response = await twg.setObjects({ connectionId, objects: batch });
    const refused = response.results?.rejected || [];
    accepted += response.results?.accepted?.length ?? (response.success ? batch.length - refused.length : 0);
    rejected += refused.length;
    if (!response.success) errors.push(response.error || "Teamwork Graph refused the batch.");
    for (const entry of refused.slice(0, 3)) errors.push(`${JSON.stringify(entry.key?.entityId || {})}: ${(entry.errors || []).map((error) => error.message).join("; ")}`);
    if (!response.success || refused.length) console.error("graph setObjects problem", { accepted, rejected: refused.length, error: response.error });
  }
  return { accepted, rejected, errors };
}

// Only work Peetu has drafted is published. A work item with no draft has nothing Peetu wrote.
async function syncProject(projectKey, onlyKeys) {
  const current = await connection();
  if (!current?.connectionId) return { projectKey, skipped: "not connected" };
  const lib = await import("./engine.mjs");
  const issues = await jira.searchPeetuIssues(projectKey);
  const chosen = onlyKeys ? issues.filter((issue) => onlyKeys.includes(issue.key)) : issues;
  const reviews = await store.readReviews(chosen.map((issue) => issue.key));
  const items = chosen.map((issue) => store.withReview(lib.parseWorkItem(issue), reviews[issue.key])).filter((item) => item.draft?.text);
  if (!items.length) return { projectKey, sent: 0, accepted: 0, rejected: 0 };
  const viewers = await audience(projectKey, current.connectionId);
  if (!viewers.length) {
    await recordStatus({ errors: [`${projectKey}: no one can browse this project, so nothing was published.`] });
    return { projectKey, skipped: "no audience" };
  }
  const site = await siteUrl();
  const objects = items.map((item) => recordObject(item, { site, viewers }));
  const pushed = await pushObjects(current.connectionId, objects);
  await recordStatus({ ...pushed, errors: pushed.errors.map((error) => `${projectKey}: ${error}`), ...(pushed.accepted ? { lastObjectId: objects[objects.length - 1].id } : {}) });
  return { projectKey, sent: objects.length, ...pushed };
}

async function workspaceProjects() {
  const { WhereConditions } = require("@forge/kvs");
  const keys = [];
  let cursor;
  do {
    let rows = kvs.query().where("key", WhereConditions.beginsWith("peetu-workspace:")).limit(100);
    if (cursor) rows = rows.cursor(cursor);
    const page = await rows.getMany();
    keys.push(...page.results.map((row) => row.key.slice("peetu-workspace:".length)));
    cursor = page.nextCursor;
  } while (cursor);
  return keys;
}

async function syncAll() {
  return runAsApp(async () => {
    const results = [];
    for (const projectKey of await workspaceProjects()) {
      try {
        results.push(await syncProject(projectKey));
      } catch (error) {
        console.error("graph sync failed", projectKey, error.message);
        await recordStatus({ errors: [`${projectKey}: ${error.message}`] });
      }
    }
    await recordStatus({ lastFullSyncAt: new Date().toISOString(), projects: results.length });
    return results;
  });
}

// Called after a draft or a review decision. Publishing never blocks the engineer's work.
async function publish(issueKey) {
  try {
    if (!(await connection())?.connectionId) return null;
    return await runAsApp(() => syncProject(String(issueKey).split("-")[0], [issueKey]));
  } catch (error) {
    console.warn("graph publish skipped", issueKey, error.message);
    await recordStatus({ errors: [`${issueKey}: ${error.message}`] }).catch(() => {});
    return null;
  }
}

// ---------- connection lifecycle ----------

async function onConnectionChange(request) {
  const body = request?.body || request || {};
  const connectionId = body.connectionId || "";
  if (body.action === "DELETED") {
    await kvs.delete(CONNECTION);
    await kvs.delete(STATUS);
    return { success: true };
  }
  if (!connectionId) return { success: false, message: "Teamwork Graph did not send a connection id." };
  const existing = await connection();
  const rootTaskId = existing?.connectionId === connectionId && existing.rootTaskId ? existing.rootTaskId : crypto.randomUUID();
  await kvs.set(CONNECTION, { connectionId, name: body.name || "Peetu", rootTaskId, connectedAt: new Date().toISOString() });
  await kvs.set(`peetu-graph:task:${rootTaskId}`, { connectionId, createdAt: new Date().toISOString() });
  const scheduled = await twg.scheduleOrUpdateTask({
    connectionId,
    task: { taskId: rootTaskId, taskType: types.FORGE_TASK_TYPES.ENTITY_INGESTION_FULL },
    scheduleInterval: { value: 1, timeUnit: "days" },
  });
  if (scheduled?.error) console.error("graph refresh not scheduled", scheduled.error);
  try {
    await syncAll();
  } catch (error) {
    console.error("first graph sync failed", error.message);
  }
  return { success: true };
}

async function runTask(request) {
  const { taskId, scanId, taskExecutionId, connectionId } = request || {};
  const report = (status, failureReason) => twg.updateTaskStatus({ scanId, taskExecutionId, connectionId, status, ...(failureReason ? { failureReason } : {}), task: { taskId } });
  const info = taskId ? await kvs.get(`peetu-graph:task:${taskId}`) : null;
  if (!info) {
    await report("failure", "ENTITY_NOT_FOUND");
    return { success: false, message: "Task not found." };
  }
  if (info.lastScanId === scanId) {
    await report("success");
    return { success: true, message: "Already ran for this scan." };
  }
  try {
    const results = await syncAll();
    await kvs.set(`peetu-graph:task:${taskId}`, { ...info, lastScanId: scanId, lastRunAt: new Date().toISOString() });
    await report("success");
    return { success: true, message: `Published ${results.reduce((sum, row) => sum + (row.accepted || 0), 0)} records.` };
  } catch (error) {
    console.error("graph task failed", error.message);
    await report("failure", "RETRYABLE_ERROR");
    return { success: false, message: error.message };
  }
}

async function status() {
  const [current, last] = await Promise.all([connection(), kvs.get(STATUS)]);
  let index = null;
  if (current?.connectionId && last?.lastObjectId) {
    try {
      index = await twg.getObjectIndexStatusByExternalId({ objectType: DOCUMENT, externalId: last.lastObjectId, connectionId: current.connectionId });
    } catch (error) {
      index = { success: false, error: error.message };
    }
  }
  return { connected: Boolean(current?.connectionId), connectedAt: current?.connectedAt || "", ...(last || {}), index };
}

module.exports = { packageContext, contextQuery, readContext, ping, publish, syncAll, onConnectionChange, runTask, status, recordText, recordObject };

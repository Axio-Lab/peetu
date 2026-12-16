const Resolver = require("@forge/resolver").default;
const ai = require("./ai");
const assets = require("./assets");
const confluence = require("./confluence");
const discovery = require("./discovery");
const graph = require("./graph");
const { collect } = require("./evidence");
const jira = require("./jira");
const llm = require("./llm");
const service = require("./service");
const store = require("./store");

const DRAFTS = new Set(["bid", "brief", "diagram", "calculation"]);
const REVIEWS = new Set(["submit", "decide", "issue"]);

const engine = () => import("./engine.mjs");
const projectOf = (issueKey) => String(issueKey || "").split("-")[0];
const message = (error, fallback) => (error instanceof Error ? error.message : fallback);

async function workspaceFor(projectKey) {
  const lib = await engine();
  const saved = await store.readWorkspace(jira.projectKeyOf(projectKey));
  return { serviceProject: "", discoveryProject: "", spaceId: "", spaceKey: "", ...saved, criteria: saved.criteria || lib.DEFAULT_CRITERIA };
}

async function session() {
  const [me, projects, settings, isAdmin] = await Promise.all([jira.myself(), jira.listProjects(), ai.publicSettings(), jira.allowed("ADMINISTER")]);
  return {
    accountId: me.accountId,
    name: me.displayName,
    email: me.emailAddress || "",
    avatarUrl: me.avatarUrls?.["48x48"] || "",
    projects,
    ai: settings,
    isAdmin,
  };
}

async function loadProject({ projectKey }) {
  const lib = await engine();
  const [workspace, issues, people, canConfigure] = await Promise.all([
    workspaceFor(projectKey),
    jira.searchPeetuIssues(projectKey),
    jira.assignable(projectKey),
    jira.allowed("ADMINISTER_PROJECTS", projectKey),
  ]);
  const reviews = await store.readReviews(issues.map((issue) => issue.key));
  const items = issues.map((issue) => store.withReview(lib.parseWorkItem(issue), reviews[issue.key]));
  const unavailable = [];
  const safely = async (product, work) => {
    try {
      return await work();
    } catch (error) {
      unavailable.push({ product, reason: message(error, "No answer.") });
      return [];
    }
  };
  const [ideas, requests] = await Promise.all([
    workspace.discoveryProject ? safely("Jira Product Discovery", () => discovery.ideas(workspace.discoveryProject)) : [],
    workspace.serviceProject ? safely("Jira Service Management", () => service.openRequests(workspace.serviceProject)) : [],
  ]);
  const named = ideas.filter((idea) => /^Client:/im.test(idea.description));
  return {
    workspace,
    canConfigure,
    people,
    pursuits: items.filter((item) => item.kind !== "package"),
    packages: items.filter((item) => item.kind === "package"),
    ideas: lib.screen(named.map(lib.parseWorkItem), workspace.criteria).map((idea) => ({ ...idea, pursuit: idea.linked.find((entry) => entry.key.startsWith(`${projectKey}-`))?.key || "" })),
    requests: await Promise.all(requests
      .map((request) => ({ request, item: lib.clientFor(request, items) }))
      .filter((row) => row.item)
      .map(async ({ request, item }) => ({
        key: request.key, summary: request.summary, description: request.description, status: request.status, priority: request.priority, created: request.created,
        itemKey: item.key, client: item.client, linked: request.linkedKeys.includes(item.key),
        reply: await service.latestDraft(request.key).catch(() => ""),
      }))),
    unavailable,
  };
}

async function saveWorkspace({ projectKey, changes }) {
  if (!(await jira.allowed("ADMINISTER_PROJECTS", jira.projectKeyOf(projectKey)))) throw new Error("Only a project administrator can change this.");
  const next = await workspaceFor(projectKey);
  if (changes?.criteria) {
    const { sectors, regions, minValue, maxValue } = changes.criteria;
    const min = Number(minValue);
    const max = Number(maxValue);
    if (!Array.isArray(sectors) || !sectors.length || !Array.isArray(regions) || !regions.length) throw new Error("Choose at least one sector and one region.");
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) throw new Error("The maximum value must be above the minimum.");
    next.criteria = { sectors: sectors.map(String), regions: regions.map(String), minValue: min, maxValue: max };
  }
  for (const field of ["serviceProject", "discoveryProject"]) {
    if (changes?.[field] !== undefined) next[field] = changes[field] ? jira.projectKeyOf(changes[field]) : "";
  }
  if (changes?.spaceKey !== undefined) {
    const space = changes.spaceKey ? (await confluence.spaces()).find((entry) => entry.key === changes.spaceKey) : null;
    if (changes.spaceKey && !space) throw new Error("Peetu cannot see that Confluence space.");
    next.spaceKey = space?.key || "";
    next.spaceId = space?.id || "";
  }
  return store.writeWorkspace(projectKey, next);
}

async function connections(_, context) {
  const check = async (id, work) => {
    try {
      return { id, ok: true, ...(await work()) };
    } catch (error) {
      return { id, ok: false, detail: message(error, "No answer."), options: [] };
    }
  };
  return Promise.all([
    check("jira", async () => ({ detail: `${(await jira.listProjects()).length} projects` })),
    check("confluence", async () => {
      const options = await confluence.spaces();
      return { detail: `${options.length} spaces`, options };
    }),
    check("service", async () => {
      const options = await service.desks();
      return { detail: `${options.length} service projects`, options };
    }),
    check("discovery", async () => {
      const options = (await jira.listProjects()).filter((project) => project.type === "product_discovery");
      if (!options.length) throw new Error("No discovery projects on this site.");
      return { detail: `${options.length} discovery projects`, options };
    }),
    check("graph", async () => {
      await graph.ping();
      const state = await graph.status();
      if (!state.connected) return { detail: "Reads linked work, goals, and page owners. Publishing is off until an admin connects Peetu in Atlassian Administration." };
      const index = state.index?.success && state.index.status ? ` Rovo Search: ${String(state.index.status).toLowerCase()}.` : "";
      const problem = state.rejected ? ` ${state.rejected} refused: ${(state.errors || [])[0] || "see the logs"}.` : "";
      return { detail: `Reads linked work, goals, and page owners. ${state.accepted || 0} records published${state.at ? `, last ${new Date(state.at).toISOString().slice(0, 16).replace("T", " ")} UTC` : ""}.${index}${problem}` };
    }),
    check("assets", async () => {
      const total = await assets.count();
      return { detail: total >= 1000 ? "1,000 or more objects" : `${total} objects` };
    }),
  ]);
}

// The work item and its review always come from Jira and storage, never from the caller.
async function readItem(issueKey) {
  const lib = await engine();
  const issue = await jira.getIssue(issueKey);
  if (!issue.labels.includes("peetu")) throw new Error(`${issueKey} is not labelled peetu.`);
  return { lib, issue, item: store.withReview(lib.parseWorkItem(issue), await store.readReview(issueKey)) };
}

async function evidence({ issueKey }, context) {
  const { lib, issue, item } = await readItem(issueKey);
  const titles = lib.accountFromText(issue.description, item).pages.map((page) => page.title);
  const found = await collect(item, await workspaceFor(projectOf(issueKey)), context.cloudId, titles);
  return { ...found, pages: found.pages.map(({ text, ...page }) => page), conflicts: lib.inputConflicts(item, found.pages) };
}

async function draft({ action, issueKey }, context) {
  const { lib, issue, item } = await readItem(issueKey);
  if (item.status === "issued") throw new Error("This package has been issued.");
  if (item.status === "in-review") throw new Error(`${issueKey} is waiting for ${item.engineer?.name || "an engineer"}. Send it back before changing the draft.`);
  if (action === "bid" && item.kind === "package") throw new Error("A go or no-go is written for a pursuit, not a package.");
  const workspace = await workspaceFor(projectOf(issueKey));
  const account = lib.accountFromText(issue.description, item);
  const found = await collect(item, workspace, context.cloudId, account.pages.map((page) => page.title));
  const ready = { action, item, tender: item, account, criteria: workspace.criteria, evidence: found };
  ready.narrative = await llm.writeDraft(action, lib.forModel(action, lib.gather(action, ready), found));
  const result = lib.run(action, ready, context.accountId);
  if (action === "diagram") {
    try {
      await jira.attachSvg(undefined, issueKey, `${issueKey}-diagram.svg`, result.diagram.svg);
    } catch (error) {
      result.comment = `${result.comment}\n\nThe diagram was not attached: ${message(error, "Jira did not accept the file.")}`;
    }
  }
  await jira.addComment(undefined, issueKey, result.comment);
  await store.writeReview(issueKey, result.item);
  await graph.publish(issueKey);
  return result;
}

const named = (pattern) => (status) => pattern.test(status?.name || "");
const category = (key) => (status) => status?.statusCategory?.key === key;

async function review({ action, issueKey, engineerId, decision }, context) {
  const { lib, item } = await readItem(issueKey);
  const ready = { item, decision };
  if (action === "submit") {
    ready.engineer = engineerId ? await jira.assignableTo(issueKey, String(engineerId)) : null;
    if (!ready.engineer) throw new Error("Choose an engineer who can be assigned work in this project.");
  }
  const workspace = await workspaceFor(projectOf(issueKey));
  if (action === "issue") {
    ready.evidence = { requests: lib.linkedRequests(item, workspace.serviceProject) };
  }
  const result = lib.run(action, ready, context.accountId);
  if (action === "submit") await jira.assignIssue(undefined, issueKey, ready.engineer.id);
  if (action === "issue" && workspace.spaceId) {
    const me = await jira.myself();
    const day = new Date().toISOString().slice(0, 10);
    const page = await confluence.createTransmittal(workspace.spaceId, {
      title: `Transmittal ${issueKey} ${item.scope} ${day}`,
      rows: [
        ["Work item", issueKey],
        ["Client", item.client],
        ["Package", item.scope],
        ["Approved by", item.engineer.name],
        ["Issue recorded by", me.displayName],
        ["Date", day],
      ],
      draft: item.draft?.text,
    });
    result.item.transmittal = page;
    result.comment = `${result.comment}\n\nTransmittal: ${page.url}`;
  }
  await store.writeReview(issueKey, result.item);
  const targets = { submit: [named(/review/i), category("indeterminate")], issue: [category("done")] };
  const target = targets[action] || (result.item.status === "returned" ? [named(/^in progress$/i), category("indeterminate")] : null);
  if (target) {
    try {
      await jira.moveTo(issueKey, target);
    } catch (error) {
      result.comment = `${result.comment}\n\nThe status did not change: ${message(error, "Jira refused the transition.")}`;
    }
  }
  await jira.addComment(undefined, issueKey, result.comment);
  await graph.publish(issueKey);
  return result;
}

async function screen({ projectKey }) {
  const lib = await engine();
  const [workspace, issues] = await Promise.all([workspaceFor(projectKey), jira.searchPeetuIssues(projectKey)]);
  const reviews = await store.readReviews(issues.map((issue) => issue.key));
  const opportunities = issues.map((issue) => store.withReview(lib.parseWorkItem(issue), reviews[issue.key])).filter((item) => item.kind !== "package");
  if (!opportunities.length) throw new Error("No pursuits in this project.");
  const ready = { action: "screen", opportunities, criteria: workspace.criteria };
  ready.narrative = await llm.writeDraft("screen", lib.forModel("screen", lib.gather("screen", ready)));
  const result = lib.run("screen", ready);
  const posted = await Promise.allSettled(result.rows.map((row) => jira.addComment(undefined, row.key, lib.screenComment(row))));
  const failed = result.rows.filter((_, index) => posted[index].status === "rejected").map((row) => row.key);
  await Promise.all(result.rows.map((row) => store.writeReview(row.key, row)));
  return { ...result, failed };
}

async function monitor({ projectKey, since }) {
  const lib = await engine();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(since || "")) ? since : new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const workspace = await workspaceFor(projectKey);
  const issues = await jira.searchPeetuIssues(projectKey, { changelog: true });
  const items = issues.map(lib.parseWorkItem);
  const events = issues.flatMap((issue, index) => [...lib.changesFromJira(issue, items[index]), ...lib.eventsFromText(issue.description, items[index].client).map((event) => ({ ...event, key: issue.key }))]);
  const unavailable = [];
  if (workspace.serviceProject) {
    try {
      for (const request of await service.openRequests(workspace.serviceProject)) {
        const item = lib.clientFor(request, items);
        if (item) events.push({ id: request.key, key: request.key, account: item.client, kind: "request", at: new Date(request.created).toISOString(), text: `${request.key} ${request.summary}` });
      }
    } catch (error) {
      unavailable.push({ product: "Jira Service Management", reason: message(error, "No answer.") });
    }
  }
  if (workspace.spaceKey) {
    try {
      const clients = [...new Set(items.map((item) => item.client))];
      for (const page of await confluence.changedSince(workspace.spaceKey, from)) {
        const client = clients.find((name) => page.title.toLowerCase().includes(name.toLowerCase()));
        if (client) events.push({ id: page.id, key: "", account: client, kind: "page", at: new Date(page.updated).toISOString(), text: `"${page.title}" was updated.` });
      }
    } catch (error) {
      unavailable.push({ product: "Confluence", reason: message(error, "No answer.") });
    }
  }
  const ready = { action: "monitor", events, since: from };
  const gathered = lib.gather("monitor", ready);
  ready.narrative = await llm.writeDraft("monitor", lib.forModel("monitor", { changes: gathered.changes.slice(0, 60) }));
  return { ...lib.run("monitor", ready), narrative: ready.narrative.text, since: from, unavailable };
}

// Rovo often passes the request's own project, so the package project is found from the service project when it has to be.
async function requestWork(requestKey, projectKey) {
  const lib = await engine();
  const serviceProject = projectOf(requestKey);
  const named = await workspaceFor(projectKey);
  const candidates = named.serviceProject === serviceProject
    ? [{ ...named, projectKey: jira.projectKeyOf(projectKey) }]
    : (await require("./events").workspaces()).filter((entry) => entry.serviceProject === serviceProject);
  if (!candidates.length) {
    if (!named.serviceProject) throw new Error("Choose the service project in Settings.");
    throw new Error(`${requestKey} is not in the service project ${named.serviceProject}.`);
  }
  const request = await service.getRequest(requestKey);
  let first = null;
  for (const candidate of candidates) {
    const workspace = await workspaceFor(candidate.projectKey);
    const items = (await jira.searchPeetuIssues(candidate.projectKey)).map(lib.parseWorkItem);
    const found = { lib, workspace, request, item: lib.clientFor(request, items), projectKey: candidate.projectKey };
    if (found.item) return found;
    first = first || found;
  }
  return first;
}

async function reply({ requestKey, projectKey }, context) {
  const { lib, workspace, request, item } = await requestWork(requestKey, projectKey);
  if (!item) throw new Error(`${requestKey} does not name a client Peetu has work for.`);
  const titles = lib.accountFromText(item.description, item).pages.map((page) => page.title);
  const found = await collect(item, workspace, context.cloudId, titles);
  found.requests = found.requests.filter((entry) => entry.key !== requestKey);
  const ready = {
    action: "reply",
    request: { key: request.key, summary: request.summary, description: request.description, status: request.status, priority: request.priority },
    item: { key: item.key, client: item.client, scope: item.scope, deadline: item.deadline, description: item.description },
    evidence: found,
  };
  ready.narrative = await llm.writeDraft("reply", lib.forModel("reply", lib.gather("reply", ready), found));
  const result = lib.run("reply", ready);
  await service.addInternalNote(requestKey, result.comment);
  return { ...result, requestKey, itemKey: item.key };
}

// The engineer sends the reply they checked, and the request is resolved. Peetu never sends on its own.
async function respond({ requestKey, projectKey, text }) {
  const { request, item } = await requestWork(requestKey, projectKey);
  const reply = String(text || "").trim();
  if (reply.length < 20) throw new Error("Write the reply the client will read.");
  if (/^Draft reply\. Not sent/i.test(reply) || /^Sources:/m.test(reply)) throw new Error("Remove the draft notice and the sources before sending. The client reads every word.");
  await service.addPublicReply(requestKey, reply);
  let status = "";
  try {
    status = await jira.moveTo(requestKey, [named(/^resolved$/i), named(/resolve/i), category("done")]);
  } catch (error) {
    return { requestKey, itemKey: item?.key || "", sent: true, status: "", comment: `The reply was sent. The request was not resolved: ${message(error, "Jira refused the transition.")}` };
  }
  if (item) await graph.publish(item.key);
  return { requestKey, itemKey: item?.key || "", sent: true, status, comment: status ? `The reply was sent and ${requestKey} is ${status}.` : `The reply was sent. ${request.key} has no resolve step, so it is still open.` };
}

async function linkRequest({ requestKey, issueKey }) {
  const { request, workspace } = await requestWork(requestKey, projectOf(issueKey));
  const { item } = await readItem(issueKey);
  if (request.linkedKeys.includes(issueKey)) return { requestKey, issueKey };
  if (!workspace.serviceProject || !item) throw new Error("Choose a package.");
  await jira.linkIssues(issueKey, requestKey, ["Relates"]);
  return { requestKey, issueKey };
}

async function promote({ ideaKey, projectKey }) {
  const lib = await engine();
  const workspace = await workspaceFor(projectKey);
  if (!workspace.discoveryProject) throw new Error("Choose the discovery project in Settings.");
  if (projectOf(ideaKey) !== workspace.discoveryProject) throw new Error(`${ideaKey} is not in the discovery project ${workspace.discoveryProject}.`);
  const idea = await jira.getIssue(ideaKey);
  const [row] = lib.screen([lib.parseWorkItem(idea)], workspace.criteria);
  if (!row.listed) throw new Error(`${ideaKey} does not match the firm: ${row.why}.`);
  const created = await discovery.promote(idea, lib.pursuitFromIdea(row), projectKey);
  return { ...created, ideaKey, comment: `${ideaKey} is now the pursuit ${created.key}.${created.linkError ? ` It was not linked: ${created.linkError}` : ""}` };
}

async function act(payload, context) {
  const { action } = payload;
  if (DRAFTS.has(action)) return draft(payload, context);
  if (REVIEWS.has(action)) return review(payload, context);
  if (action === "screen") return screen(payload);
  if (action === "monitor") return monitor(payload);
  if (action === "reply") return reply(payload, context);
  if (action === "link") return linkRequest(payload);
  if (action === "respond") return respond(payload);
  if (action === "promote") return promote(payload);
  throw new Error("Peetu does not know that action.");
}

const asAdmin = (work) => async (payload) => {
  if (!(await jira.allowed("ADMINISTER"))) throw new Error("Only a Jira administrator can do this.");
  return work(payload);
};

const resolver = new Resolver();

function define(name, work) {
  resolver.define(name, async ({ payload, context }) => {
    try {
      return { ok: true, result: await work(payload || {}, context) };
    } catch (error) {
      console.error(`${name} failed: ${message(error, "unknown")}`);
      return { ok: false, error: message(error, "Peetu could not finish that.") };
    }
  });
}

define("session", session);
define("loadProject", loadProject);
define("saveWorkspace", saveWorkspace);
define("connections", connections);
define("evidence", evidence);
define("commit", act);
define("publishGraph", asAdmin(async () => {
  const results = await graph.syncAll();
  return { published: results.reduce((sum, row) => sum + (row.accepted || 0), 0), status: await graph.status() };
}));
define("aiSettings", () => ai.publicSettings());
define("saveProvider", asAdmin(({ provider }) => ai.saveProvider(provider)));
define("setProviderKey", asAdmin((payload) => ai.setProviderKey(payload)));
define("removeProviderKey", asAdmin(({ provider }) => ai.removeProviderKey(provider)));

exports.handler = resolver.getDefinitions();

const ROVO = {
  "screen-opportunities": "screen",
  "assess-bid": "bid",
  "prepare-brief": "brief",
  "monitor-accounts": "monitor",
  "draft-diagram": "diagram",
  "run-calculation": "calculation",
  "draft-reply": "reply",
  "promote-idea": "promote",
  "submit-review": "submit",
  "decide-review": "decide",
  "issue-package": "issue",
};

exports.rovoAction = async (payload, context) => {
  const moduleKey = payload?.context?.moduleKey || "";
  const action = Object.entries(ROVO).find(([key]) => moduleKey === key || moduleKey.endsWith(`-${key}`) || moduleKey.endsWith(`__${key}`))?.[1];
  if (!action) return { ok: false, error: `Peetu does not know the action ${moduleKey}.` };
  const { context: _, ...input } = payload;
  const actor = { accountId: context?.accountId || context?.principal?.accountId, cloudId: payload?.context?.cloudId || context?.cloudId || context?.workspaceId };
  try {
    const result = await act({ ...input, action }, actor);
    return { ok: true, action, report: result.comment, status: result.item?.status, failed: result.failed, unavailable: result.unavailable };
  } catch (error) {
    console.error(`${action} failed: ${message(error, "unknown")}`);
    return { ok: false, error: message(error, "Peetu could not finish that.") };
  }
};

const events = require("./events");

exports.onRequestCreated = events.handle("request event", (event, context) => events.onRequest(event, context, reply));
exports.onPageChanged = events.handle("page event", (event) => events.onPage(event));

exports.onConnectionChange = (request) => graph.onConnectionChange(request);
exports.graphTask = (request) => graph.runTask(request);

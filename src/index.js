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

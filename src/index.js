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

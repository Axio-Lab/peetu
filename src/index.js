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


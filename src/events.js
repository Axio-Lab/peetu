const { kvs, WhereConditions } = require("@forge/kvs");
const { runAsApp } = require("./actor");
const confluence = require("./confluence");
const jira = require("./jira");
const service = require("./service");
const store = require("./store");

const engine = () => import("./engine.mjs");
const message = (error) => (error instanceof Error ? error.message : "unknown");

async function workspaces() {
  const found = [];
  let cursor;
  do {
    let query = kvs.query().where("key", WhereConditions.beginsWith("peetu-workspace:")).limit(100);
    if (cursor) query = query.cursor(cursor);
    const page = await query.getMany();
    found.push(...page.results.map((row) => ({ projectKey: row.key.slice("peetu-workspace:".length), ...row.value })));
    cursor = page.nextCursor;
  } while (cursor);
  return found;
}

async function workFor(projectKey) {
  const lib = await engine();
  const issues = await jira.searchPeetuIssues(projectKey);
  const reviews = await store.readReviews(issues.map((issue) => issue.key));
  return issues.map((issue) => store.withReview(lib.parseWorkItem(issue), reviews[issue.key]));
}

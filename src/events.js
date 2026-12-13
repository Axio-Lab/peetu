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

// Each event is handled once, even when Forge delivers it again.
async function once(key, work) {
  if (await kvs.get(key)) return;
  await kvs.set(key, new Date().toISOString());
  try {
    await work();
  } catch (error) {
    await kvs.delete(key);
    throw error;
  }
}

function cloudIdOf(context) {
  return String(context?.installContext || "").split("/").pop() || context?.cloudId || "";
}

// A new request in a service project: find the client's work, link it, and draft the reply.
async function onRequest(event, context, replyTo) {
  const requestKey = event?.issue?.key;
  const serviceProject = event?.issue?.fields?.project?.key;
  if (!requestKey || !serviceProject) return;
  const lib = await engine();
  for (const workspace of (await workspaces()).filter((entry) => entry.serviceProject === serviceProject)) {
    await once(`peetu-event:request:${requestKey}:${workspace.projectKey}`, async () => {
      const request = await service.getRequest(requestKey);
      const item = lib.requestTarget(request, await workFor(workspace.projectKey));
      if (!item) return;
      if (!request.linkedKeys.includes(item.key)) await jira.linkIssues(item.key, requestKey, ["Relates"]);
      let note = lib.requestNotice(request, item);
      try {
        await replyTo({ requestKey, projectKey: workspace.projectKey }, { cloudId: cloudIdOf(context) });
      } catch (error) {
        note = `${note.replace(" and drafted a reply as an internal note on the request", "")}\n\nThe reply was not drafted: ${message(error)}`;
      }
      await jira.addComment(undefined, item.key, note);
    });
  }
}

// A changed page in a connected space: check every package that relies on it.
async function onPage(event) {
  const content = event?.content;
  if (!content || content.type !== "page" || event.selfGenerated || /^Transmittal /.test(content.title || "")) return;
  const lib = await engine();
  const matching = (await workspaces()).filter((entry) => entry.spaceKey && entry.spaceKey === content.space?.key);
  if (!matching.length) return;
  const page = await confluence.getPage(content.id);
  for (const workspace of matching) {
    for (const item of await workFor(workspace.projectKey)) {
      const reaction = lib.pageReaction(item, page);
      if (!reaction) continue;
      const key = `peetu-page-check:${item.key}:${page.id}`;
      const before = (await kvs.get(key)) || "";
      if (reaction.signature === before) continue;
      await kvs.set(key, reaction.signature);
      if (reaction.sendBack) {
        await store.writeReview(item.key, { ...item, status: "returned" });
        try {
          await jira.moveTo(item.key, [(status) => /^in progress$/i.test(status?.name || ""), (status) => status?.statusCategory?.key === "indeterminate"]);
        } catch (error) {
          reaction.comment = `${reaction.comment}\n\nThe status did not change: ${message(error)}`;
        }
      }
      await jira.addComment(undefined, item.key, reaction.comment);
    }
  }
}

function handle(name, work) {
  return async (event, context) => {
    try {
      await runAsApp(() => work(event, context));
    } catch (error) {
      console.error(`${name} failed: ${message(error)}`);
    }
  };
}

module.exports = { handle, onRequest, onPage, workspaces };

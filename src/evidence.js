const confluence = require("./confluence");
const discovery = require("./discovery");
const service = require("./service");
const assets = require("./assets");
const graph = require("./graph");

async function part(list, product, unavailable, work) {
  try {
    return await work();
  } catch (error) {
    unavailable.push({ product, reason: error instanceof Error ? error.message : "No answer." });
    return list;
  }
}

// Reads what each connected product holds on one work item. A product that fails is named, never hidden.
async function collect(item, workspace, cloudId, titles = []) {
  const unavailable = [];
  const linked = new Set((item.linked || []).map((entry) => entry.key));
  const [pages, requests, ideas, systems] = await Promise.all([
    workspace.spaceKey ? part([], "Confluence", unavailable, () => confluence.pagesFor({ client: item.client, titles, spaceKey: workspace.spaceKey })) : [],
    workspace.serviceProject
      ? part([], "Jira Service Management", unavailable, async () => {
          const open = await service.openRequests(workspace.serviceProject);
          const closed = new Set((item.linked || []).filter((entry) => entry.done).map((entry) => entry.key));
          const client = item.client.toLowerCase();
          return open
            .map((request) => ({ ...request, linked: linked.has(request.key) || request.linkedKeys.includes(item.key) }))
            .filter((request) => !closed.has(request.key))
            .filter((request) => request.linked || `${request.summary} ${request.description}`.toLowerCase().includes(client))
            .sort((a, b) => Number(b.linked) - Number(a.linked))
            .slice(0, 10);
        })
      : [],
    workspace.discoveryProject ? part([], "Jira Product Discovery", unavailable, async () => (await discovery.ideas(workspace.discoveryProject, item.client)).slice(0, 5)) : [],
    item.systems?.length ? part([], "Assets", unavailable, () => assets.systemsFor(item.systems)) : [],
  ]);
  // Teamwork Graph adds what Jira and Confluence do not say on the page: linked work, goals, and who wrote the sources.
  const connected = item.issueId ? await part(null, "Teamwork Graph", unavailable, () => graph.packageContext({ cloudId, issueId: item.issueId, key: item.key, pages })) : null;
  return { pages, requests, ideas, systems, graph: connected, unavailable };
}

module.exports = { collect };

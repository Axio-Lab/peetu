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

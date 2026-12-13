const { route } = require("@forge/api");
const jira = require("./jira");

async function desks() {
  const body = await jira.call(undefined, route`/rest/servicedeskapi/servicedesk?limit=100`);
  return (body.values || []).map((desk) => ({ id: desk.id, key: desk.projectKey, name: desk.projectName }));
}

async function openRequests(projectKey, client) {
  const about = client ? ` AND text ~ ${jira.quoted(client)}` : "";
  const issues = await jira.search(`project = ${jira.projectKeyOf(projectKey)} AND statusCategory != Done${about} ORDER BY created DESC`, { max: 50 });
  return issues.map(toRequest);
}

function toRequest(issue) {
  return { ...issue, linkedKeys: issue.linked.map((entry) => entry.key) };
}

async function getRequest(issueKey) {
  return toRequest(await jira.getIssue(issueKey));
}

// Internal only. A failure here must never fall back to a comment the client can see.
async function addInternalNote(issueKey, text) {
  return jira.call(undefined, route`/rest/servicedeskapi/request/${issueKey}/comment`, { method: "POST", body: { body: text, public: false } });
}

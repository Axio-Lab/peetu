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

// Public: the client sees this. Only an engineer's own words reach here, never a draft Peetu posts on its own.
async function addPublicReply(issueKey, text) {
  return jira.call(undefined, route`/rest/servicedeskapi/request/${issueKey}/comment`, { method: "POST", body: { body: text, public: true } });
}

const DRAFT_NOTICE = "Draft reply. Not sent to the client.";

// The reply text of the newest draft Peetu saved on a request, wherever it was drafted: in Peetu, in Rovo, or by the request event.
function draftText(body) {
  const text = String(body || "");
  if (!text.startsWith(DRAFT_NOTICE)) return "";
  return text.slice(DRAFT_NOTICE.length).split(/\n\s*Sources:\s*\n/)[0].trim();
}

async function latestDraft(issueKey) {
  const body = await jira.call(undefined, route`/rest/servicedeskapi/request/${issueKey}/comment?public=false&internal=true&limit=100`);
  const drafts = (body.values || []).map((comment) => draftText(comment.body)).filter(Boolean);
  return drafts[drafts.length - 1] || "";
}

module.exports = { desks, openRequests, getRequest, addInternalNote, addPublicReply, latestDraft, draftText };

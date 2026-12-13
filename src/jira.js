const forgeApi = require("@forge/api");
const api = forgeApi.default || forgeApi;
const route = forgeApi.route;
const { client } = require("./actor");

class JiraError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}


async function call(actor, path, options = {}) {
  const init = { ...options, headers: { Accept: "application/json", ...(options.headers || {}) } };
  if (options.body !== undefined && typeof options.body !== "string" && !(typeof FormData !== "undefined" && options.body instanceof FormData)) {
    init.body = JSON.stringify(options.body);
    init.headers["Content-Type"] = "application/json";
  }
  const response = await client(actor).requestJira(path, init);
  const text = await response.text();
  let body = {};
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { message: text.slice(0, 300) };
    }
  }
  if (!response.ok) {
    const fieldErrors = body.errors ? Object.values(body.errors).join(" ") : "";
    const message = [body.errorMessages?.join(" "), fieldErrors, body.errorMessage, body.message].filter(Boolean).join(" ") || `Jira returned ${response.status}`;
    throw new JiraError(message, response.status);
  }
  return body;
}

function plainText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (node.type === "text") return node.text || "";
  if (node.type === "hardBreak") return "\n";
  const inner = plainText(node.content);
  if (["paragraph", "heading", "listItem", "tableRow"].includes(node.type)) return inner.endsWith("\n") ? inner : `${inner}\n`;
  return inner;
}

async function myself(actor) {
  return call(actor, route`/rest/api/3/myself`);
}

async function listProjects(actor) {
  const body = await call(actor, route`/rest/api/3/project/search?maxResults=100&orderBy=name`);
  return (body.values || []).map((project) => ({ key: project.key, name: project.name, type: project.projectTypeKey }));
}

const FIELDS = ["summary", "labels", "description", "assignee", "status", "priority", "created", "updated", "issuelinks", "subtasks"];
const PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/;
const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

function projectKeyOf(value) {
  if (!PROJECT_KEY.test(String(value || ""))) throw new Error("Choose a Jira project.");
  return String(value);
}

function quoted(value) {
  return `"\\"${String(value).replace(/["\\]/g, " ").trim()}\\""`;
}

function readIssue(issue) {
  const fields = issue.fields || {};
  const near = [
    ...(fields.issuelinks || []).map((link) => link.outwardIssue || link.inwardIssue).filter(Boolean),
    ...(fields.subtasks || []),
  ];
  return {
    key: issue.key,
    issueId: String(issue.id || ""),
    summary: fields.summary || "",
    labels: fields.labels || [],
    description: plainText(fields.description).trim(),
    assignee: fields.assignee ? { id: fields.assignee.accountId, name: fields.assignee.displayName } : null,
    status: fields.status?.name || "",
    done: fields.status?.statusCategory?.key === "done",
    priority: fields.priority?.name || "",
    created: fields.created || "",
    updated: fields.updated || "",
    linked: near.map((entry) => ({
      key: entry.key,
      summary: entry.fields?.summary || "",
      status: entry.fields?.status?.name || "",
      done: entry.fields?.status?.statusCategory?.key === "done",
    })),
    changelog: issue.changelog?.histories || [],
  };
}

async function search(jql, { max = 50, changelog = false } = {}) {
  const issues = [];
  let nextPageToken;
  do {
    const body = await call(undefined, route`/rest/api/3/search/jql`, {
      method: "POST",
      body: { jql, maxResults: Math.min(100, max - issues.length), fields: FIELDS, ...(changelog ? { expand: "changelog" } : {}), ...(nextPageToken ? { nextPageToken } : {}) },
    });
    issues.push(...(body.issues || []));
    nextPageToken = body.isLast ? undefined : body.nextPageToken;
  } while (nextPageToken && issues.length < max);
  return issues.map(readIssue);
}

async function searchPeetuIssues(projectKey, options) {
  return search(`project = ${projectKeyOf(projectKey)} AND labels = peetu ORDER BY updated DESC`, { max: 200, ...options });
}

async function getIssue(issueKey) {
  if (!ISSUE_KEY.test(String(issueKey || ""))) throw new Error("Enter a work item key.");
  return readIssue(await call(undefined, route`/rest/api/3/issue/${issueKey}?fields=${FIELDS.join(",")}`));
}

async function allowed(permission, projectKey) {
  const body = projectKey
    ? await call(undefined, route`/rest/api/3/mypermissions?permissions=${permission}&projectKey=${projectKey}`)
    : await call(undefined, route`/rest/api/3/mypermissions?permissions=${permission}`);
  return Boolean(body.permissions?.[permission]?.havePermission);
}

// Service accounts are licensed users too, so they are told apart by name.
const SERVICE_ACCOUNT = /(^|[-_\s])bot([-_\s\d]|$)|bitbucket|automation|integration|service account|system/i;

function isPerson(user) {
  return user.accountType === "atlassian" && user.active !== false && !SERVICE_ACCOUNT.test(user.displayName || "");
}

async function assignable(projectKey) {
  const body = await call(undefined, route`/rest/api/3/user/assignable/search?project=${projectKeyOf(projectKey)}&maxResults=100`);
  return (Array.isArray(body) ? body : []).filter(isPerson).map((user) => ({ id: user.accountId, name: user.displayName }));
}

async function assignableTo(issueKey, accountId) {
  const body = await call(undefined, route`/rest/api/3/user/assignable/search?issueKey=${issueKey}&accountId=${accountId}`);
  const user = (Array.isArray(body) ? body : []).find((entry) => entry.accountId === accountId && isPerson(entry));
  return user ? { id: user.accountId, name: user.displayName } : null;
}

async function createIssue(projectKey, { summary, labels, description }) {
  const project = await call(undefined, route`/rest/api/3/project/${projectKeyOf(projectKey)}`);
  const type = (project.issueTypes || []).find((entry) => entry.name === "Task") || (project.issueTypes || []).find((entry) => !entry.subtask && entry.hierarchyLevel === 0);
  if (!type) throw new Error("This project has no work type Peetu can create.");
  return call(undefined, route`/rest/api/3/issue`, {
    method: "POST",
    body: { fields: { project: { key: projectKey }, issuetype: { id: type.id }, summary, labels, description: adf(description) } },
  });
}

async function linkIssues(inwardKey, outwardKey, names) {
  const body = await call(undefined, route`/rest/api/3/issueLinkType`);
  const types = body.issueLinkTypes || [];
  const type = names.map((name) => types.find((entry) => entry.name === name)).find(Boolean);
  if (!type) throw new Error("This site has no link type Peetu can use.");
  await call(undefined, route`/rest/api/3/issueLink`, {
    method: "POST",
    body: { type: { name: type.name }, inwardIssue: { key: inwardKey }, outwardIssue: { key: outwardKey } },
  });
}

// A move to a done status also sets a resolution, so Jira and its reports count the work as resolved.
function resolutionFor(transition) {
  const allowed = transition.fields?.resolution?.allowedValues || [];
  if (!allowed.length) return null;
  const pick = ["Resolved", "Done"].map((name) => allowed.find((value) => value.name === name)).find(Boolean) || allowed[0];
  return { id: pick.id };
}

async function moveTo(issueKey, wanted) {
  const body = await call(undefined, route`/rest/api/3/issue/${issueKey}/transitions?expand=transitions.fields`);
  const options = body.transitions || [];
  const target = wanted.map((test) => options.find((entry) => test(entry.to))).find(Boolean);
  if (!target) return "";
  const resolution = resolutionFor(target);
  await call(undefined, route`/rest/api/3/issue/${issueKey}/transitions`, { method: "POST", body: { transition: { id: target.id }, ...(resolution ? { fields: { resolution } } : {}) } });
  return target.to.name;
}

function textNodes(line) {
  return line
    .split(/(https:\/\/[^\s)]+)/)
    .filter(Boolean)
    .map((part) => (part.startsWith("https://") ? { type: "text", text: part, marks: [{ type: "link", attrs: { href: part } }] } : { type: "text", text: part }));
}

function adf(text) {
  const paragraphs = String(text || "")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  return {
    type: "doc",
    version: 1,
    content: (paragraphs.length ? paragraphs : [" "]).map((block) => ({
      type: "paragraph",
      content: block.split("\n").flatMap((line, index) => {
        const nodes = [];
        if (index > 0) nodes.push({ type: "hardBreak" });
        nodes.push(...textNodes(line || " "));
        return nodes;
      }),
    })),
  };
}

async function addComment(actor, issueKey, text) {
  return call(actor, route`/rest/api/3/issue/${issueKey}/comment`, {
    method: "POST",
    body: { body: adf(text) },
  });
}

async function assignIssue(actor, issueKey, accountId) {
  await call(actor, route`/rest/api/3/issue/${issueKey}/assignee`, {
    method: "PUT",
    body: { accountId },
  });
}

async function attachSvg(actor, issueKey, filename, svg) {
  const form = new FormData();
  form.append("file", new Blob([svg], { type: "image/svg+xml" }), filename);
  return call(actor, route`/rest/api/3/issue/${issueKey}/attachments`, {
    method: "POST",
    headers: { "X-Atlassian-Token": "no-check", Accept: "application/json" },
    body: form,
  });
}

module.exports = {
  isPerson,
  call,
  quoted,
  projectKeyOf,
  myself,
  listProjects,
  search,
  searchPeetuIssues,
  getIssue,
  allowed,
  assignable,
  assignableTo,
  createIssue,
  linkIssues,
  moveTo,
  addComment,
  assignIssue,
  attachSvg,
  adf,
  JiraError,
};

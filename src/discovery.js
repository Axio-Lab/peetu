const jira = require("./jira");

async function ideas(projectKey, client) {
  const about = client ? ` AND text ~ ${jira.quoted(client)}` : "";
  return jira.search(`project = ${jira.projectKeyOf(projectKey)} AND statusCategory != Done${about} ORDER BY created DESC`, { max: 50 });
}

async function promote(idea, target, deliveryProject) {
  const prefix = `${deliveryProject}-`;
  const existing = idea.linked.find((entry) => entry.key.startsWith(prefix));
  if (existing) throw new Error(`${idea.key} is already the pursuit ${existing.key}.`);
  const created = await jira.createIssue(deliveryProject, target);
  let linkError = "";
  try {
    await jira.linkIssues(created.key, idea.key, ["Polaris work item link", "Relates"]);
  } catch (error) {
    linkError = error.message;
  }
  return { key: created.key, linkError };
}

module.exports = { ideas, promote };

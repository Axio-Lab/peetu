const { kvs } = require("@forge/kvs");

const LEGACY_REVIEWS = "peetu-reviews";

async function readReview(issueKey) {
  const saved = await kvs.get(`peetu-review:${issueKey}`);
  if (saved) return saved;
  const legacy = await kvs.get(LEGACY_REVIEWS);
  return legacy?.[issueKey] || null;
}

async function readReviews(issueKeys) {
  const legacy = (await kvs.get(LEGACY_REVIEWS)) || {};
  const saved = await Promise.all(issueKeys.map((key) => kvs.get(`peetu-review:${key}`)));
  return Object.fromEntries(issueKeys.map((key, index) => [key, saved[index] || legacy[key] || null]));
}

const REVIEW_FIELDS = ["status", "draft", "drafts", "engineer", "submittedBy", "decidedBy", "issuedBy", "transmittal", "listed", "why", "agent"];

// Only the review is stored. Client, inputs, and links always come from Jira.
async function writeReview(issueKey, item) {
  const record = Object.fromEntries(REVIEW_FIELDS.filter((field) => item[field] !== undefined).map((field) => [field, item[field]]));
  await kvs.set(`peetu-review:${issueKey}`, record);
}

function withReview(item, review) {
  if (!review) return item;
  const kept = Object.fromEntries(REVIEW_FIELDS.filter((field) => review[field] !== undefined).map((field) => [field, review[field]]));
  return { ...item, ...kept };
}

async function readWorkspace(projectKey) {
  return (await kvs.get(`peetu-workspace:${projectKey}`)) || {};
}

async function writeWorkspace(projectKey, workspace) {
  await kvs.set(`peetu-workspace:${projectKey}`, workspace);
  return workspace;
}

module.exports = { readReview, readReviews, writeReview, withReview, readWorkspace, writeWorkspace };

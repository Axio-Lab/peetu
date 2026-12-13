const forgeApi = require("@forge/api");
const { route } = forgeApi;
const { client } = require("./actor");

const MISSING = "Assets is not on this site, or you do not have access to it.";
const HIDDEN = new Set(["key", "name", "created", "updated"]);

// The workspace id is looked up on every call. It differs per site, so it is never kept between runs.
async function workspaceId() {
  const response = await client().requestJira(route`/rest/servicedeskapi/assets/workspace`);
  if (!response.ok) throw new Error(response.status === 404 ? MISSING : `Assets returned ${response.status}.`);
  const id = (await response.json()).values?.[0]?.workspaceId;
  if (!id) throw new Error(MISSING);
  return id;
}

const quoted = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

async function search(qlQuery, maxResults = 25) {
  const workspace = await workspaceId();
  const response = await client().requestJira(route`/jsm/assets/workspace/${workspace}/v1/object/aql?maxResults=${maxResults}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ qlQuery }),
  });
  if (response.status === 401 || response.status === 403) throw new Error(MISSING);
  if (!response.ok) throw new Error(`Assets returned ${response.status}.`);
  return response.json();
}

function origin(link) {
  try {
    return new URL(link).origin;
  } catch {
    return "";
  }
}

function toObject(object, names) {
  const details = (object.attributes || [])
    .map((attribute) => {
      const name = names.get(String(attribute.objectTypeAttributeId)) || attribute.objectTypeAttribute?.name || "";
      const value = (attribute.objectAttributeValues || []).map((entry) => entry.displayValue ?? entry.value).filter((entry) => entry !== undefined && entry !== null && entry !== "").join(", ");
      return { name, value: String(value) };
    })
    .filter((entry) => entry.name && entry.value && !HIDDEN.has(entry.name.toLowerCase()));
  return {
    id: String(object.id),
    key: object.objectKey || "",
    name: object.label || object.name || "",
    type: object.objectType?.name || "",
    details,
    url: `${origin(object._links?.self)}/jira/assets/object/${object.id}`,
  };
}

// Only exact names from the Systems line count, so a loose match never stands in for the asset meant.
async function systemsFor(names) {
  const wanted = [...new Set(names.map((name) => String(name).trim()).filter(Boolean))].slice(0, 10);
  if (!wanted.length) return [];
  const result = await search(`Name IN (${wanted.map(quoted).join(", ")})`);
  const attributeNames = new Map((result.objectTypeAttributes || []).map((attribute) => [String(attribute.id), attribute.name || ""]));
  const found = (result.values || []).map((object) => toObject(object, attributeNames));
  return wanted.flatMap((name) => found.filter((object) => object.name.toLowerCase() === name.toLowerCase()).slice(0, 1));
}

async function count() {
  const result = await search("Name IS NOT EMPTY", 1);
  return Number(result.total ?? (result.values || []).length);
}

module.exports = { systemsFor, count, quoted, toObject };

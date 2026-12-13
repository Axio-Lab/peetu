const forgeApi = require("@forge/api");
const api = forgeApi.default || forgeApi;
const { route } = forgeApi;
const { client } = require("./actor");

async function call(path, options = {}) {
  const init = { ...options, headers: { Accept: "application/json" } };
  if (options.body) {
    init.body = JSON.stringify(options.body);
    init.headers["Content-Type"] = "application/json";
  }
  const response = await client().requestConfluence(path, init);
  const text = await response.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = {};
  }
  if (!response.ok) {
    const error = new Error(body.errors?.[0]?.title || body.message || `Confluence returned ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return body;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", times: "×", sup2: "²", sup3: "³", deg: "°" };

function plain(storage) {
  return String(storage || "")
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<\/(p|li|tr|h[1-6]|div)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z0-9]+);/gi, (whole, name) => ENTITIES[name] ?? whole)
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function tableRows(storage) {
  // A paragraph inside a table cell must not split the row across lines.
  return String(storage || "").replace(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, tag, inner) => `<${tag}>${inner.replace(/<\/?p\b[^>]*>/gi, " ")}</${tag}>`);
}

function phrase(value) {
  return `"\\"${String(value).replace(/["\\]/g, " ").trim()}\\""`;
}

async function spaces() {
  const body = await call(route`/wiki/api/v2/spaces?limit=100&status=current`);
  return (body.results || []).filter((space) => space.type !== "personal").map((space) => ({ id: space.id, key: space.key, name: space.name })).sort((a, b) => a.name.localeCompare(b.name));
}

async function search(cql, limit = 5) {
  const body = await call(route`/wiki/rest/api/search?cql=${cql}&limit=${limit}`);
  const base = body._links?.base || "";
  return (body.results || [])
    .filter((row) => row.content?.id)
    .map((row) => ({ id: row.content.id, title: row.content.title, url: base && row.url ? `${base}${row.url}` : "", updated: row.lastModified || "" }));
}

async function readPage(id) {
  return (await getPage(id)).text;
}

async function getPage(id) {
  const body = await call(route`/wiki/api/v2/pages/${id}?body-format=storage`);
  const base = body._links?.base || "";
  return { id: String(body.id), title: body.title || "", url: base && body._links?.webui ? `${base}${body._links.webui}` : "", text: plain(tableRows(body.body?.storage?.value)).slice(0, 12000) };
}

// The pages a person named on the work item come first, then pages that name the client.
async function pagesFor({ client, titles = [], spaceKey }) {
  const scope = `type = page${spaceKey ? ` AND space = "${String(spaceKey).replace(/["\\]/g, "")}"` : ""}`;
  const queries = titles.slice(0, 4).map((title) => search(`${scope} AND title ~ ${phrase(title)}`, 1));
  if (client) queries.push(search(`${scope} AND text ~ ${phrase(client)} AND title !~ "Transmittal" ORDER BY lastmodified DESC`, 5));
  const found = (await Promise.all(queries)).flat();
  const unique = [...new Map(found.map((page) => [page.id, page])).values()].slice(0, 5);
  return Promise.all(unique.map(async (page) => ({ ...page, text: (await readPage(page.id)).slice(0, 12000) })));
}

async function changedSince(spaceKey, since) {
  return search(`type = page AND space = "${String(spaceKey).replace(/["\\]/g, "")}" AND lastmodified >= "${since}" ORDER BY lastmodified DESC`, 25);
}

const escape = (value) => String(value ?? "").replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);

async function createTransmittal(spaceId, { title, rows, draft }) {
  const value = [
    "<table><tbody>",
    ...rows.map(([name, text]) => `<tr><th><p>${escape(name)}</p></th><td><p>${escape(text)}</p></td></tr>`),
    "</tbody></table>",
    "<h2>Issued package, as approved by the engineer</h2>",
    ...String(draft || "").split(/\n{2,}/).map((block) => `<p>${block.split("\n").map(escape).join("<br/>")}</p>`),
  ].join("");
  const body = await call(route`/wiki/api/v2/pages`, {
    method: "POST",
    body: { spaceId: String(spaceId), status: "current", title, body: { representation: "storage", value } },
  });
  return { id: body.id, title: body.title, url: `${body._links?.base || ""}${body._links?.webui || ""}` };
}

module.exports = { spaces, getPage, pagesFor, changedSince, createTransmittal, plain, tableRows };

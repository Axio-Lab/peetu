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


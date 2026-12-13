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

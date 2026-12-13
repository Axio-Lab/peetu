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

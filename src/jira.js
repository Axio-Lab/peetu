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

const { AsyncLocalStorage } = require("node:async_hooks");
const forgeApi = require("@forge/api");
const api = forgeApi.default || forgeApi;

// Product events have no signed-in person, so work started by an event runs as the app.
const appWork = new AsyncLocalStorage();

function runAsApp(work) {
  return appWork.run(true, work);
}

function client(actor) {
  if (appWork.getStore()) return api.asApp();
  return actor ? api.asUser(actor) : api.asUser();
}

module.exports = { runAsApp, client };

const { kvs } = require("@forge/kvs");
const { fetch } = require("@forge/api");

const SETTINGS_KEY = "peetu-ai";
const HINTS_KEY = "peetu-ai-hints";
const MODEL = "claude-sonnet-5-5";

const PROVIDERS = [
  { id: "atlassian", label: "Atlassian", hosted: true, secret: "", model: MODEL },
  { id: "gemini", label: "Gemini", secret: "ai:gemini-key", model: "gemini-2.5-flash" },
  { id: "openai", label: "OpenAI", secret: "ai:openai-key", model: "gpt-5.4" },
  { id: "anthropic", label: "Anthropic", secret: "ai:anthropic-key", model: "claude-sonnet-5-5" },
  { id: "grok", label: "Grok", secret: "ai:grok-key", model: "grok-4.7" },
  { id: "openrouter", label: "OpenRouter", secret: "ai:openrouter-key", model: "anthropic/claude-sonnet-5.5" },
];

function providerById(id) {
  return PROVIDERS.find((provider) => provider.id === id) || PROVIDERS[0];
}

async function read(key, fallback) {
  const value = await kvs.get(key);
  return value === undefined || value === null ? fallback : value;
}

async function getSecret(key) {
  const value = await kvs.getSecret(key);
  return value === undefined || value === null ? "" : String(value);
}

async function publicSettings() {
  const stored = await read(SETTINGS_KEY, {});
  const hints = await read(HINTS_KEY, {});
  const active = providerById(stored.provider);
  const providers = await Promise.all(
    PROVIDERS.map(async (provider) => {
      let configured = Boolean(provider.hosted);
      if (!provider.hosted) {
        try {
          configured = Boolean(await getSecret(provider.secret));
        } catch {
          configured = false;
        }
      }
      return {
        id: provider.id,
        label: provider.label,
        hosted: Boolean(provider.hosted),
        configured,
        keyHint: hints[provider.id]?.last4 || "",
      };
    }),
  );
  return { provider: active.id, providers };
}

async function saveProvider(providerId) {
  const chosen = providerById(providerId);
  await kvs.set(SETTINGS_KEY, { provider: chosen.id });
  return publicSettings();
}

async function setProviderKey({ provider, apiKey }) {
  const chosen = providerById(provider);
  if (chosen.hosted) throw new Error("Atlassian AI is included and needs no key.");
  const key = String(apiKey || "").trim();
  if (key.length < 20 || /\s/.test(key)) throw new Error(`Paste the full ${chosen.label} API key.`);
  await kvs.setSecret(chosen.secret, key);
  const hints = await read(HINTS_KEY, {});
  hints[chosen.id] = { last4: key.slice(-4) };
  await kvs.set(HINTS_KEY, hints);
  await kvs.set(SETTINGS_KEY, { provider: chosen.id });
  return publicSettings();
}

async function removeProviderKey(providerId) {
  const chosen = providerById(providerId);
  if (chosen.hosted) throw new Error("Atlassian AI is included and has no key to remove.");
  await kvs.deleteSecret(chosen.secret);
  const hints = await read(HINTS_KEY, {});
  delete hints[chosen.id];
  await kvs.set(HINTS_KEY, hints);
  return publicSettings();
}

function messageText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => (typeof part === "string" ? part : part?.text || "")).join("");
}

async function postJson(url, headers, body, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let response;
  try {
    response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: controller.signal });
  } catch (error) {
    if (error.name === "AbortError") throw new Error(`${label} did not answer within 20 seconds.`);
    throw new Error(`${label} could not be reached.`);
  } finally {
    clearTimeout(timer);
  }
  const text = await response.text();
  let parsed = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {};
  }
  if (!response.ok) {
    const message = parsed.error?.message || text.slice(0, 240) || `status ${response.status}`;
    if (response.status === 401 || response.status === 403) throw new Error(`The ${label} API key was rejected. Update it in Settings.`);
    throw new Error(`${label} error: ${message}`);
  }
  return parsed;
}

async function askHosted(system, prompt) {
  const { chat } = require("@forge/llm");
  let response;
  try {
    response = await chat({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      max_completion_tokens: 4096,
    });
  } catch (error) {
    throw new Error(`Atlassian AI error: ${error.context?.responseText || error.message}`);
  }
  return messageText(response.choices?.[0]?.message?.content);
}

async function askGemini(apiKey, model, system, prompt) {
  const body = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 1024 } },
    },
    "Gemini",
  );
  return (body.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("");
}

async function askAnthropic(apiKey, model, system, prompt) {
  const body = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    { model, max_tokens: 4096, system, messages: [{ role: "user", content: prompt }] },
    "Anthropic",
  );
  return messageText(body.content);
}

async function askChat(url, apiKey, model, system, prompt, label, extraHeaders, tokenField = "max_completion_tokens") {
  const request = {
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
  };
  request[tokenField] = 4096;
  const body = await postJson(url, { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}`, ...(extraHeaders || {}) }, request, label);
  return messageText(body.choices?.[0]?.message?.content);
}

async function ask(system, prompt) {
  const stored = await read(SETTINGS_KEY, {});
  const provider = providerById(stored.provider);
  if (provider.hosted) return askHosted(system, prompt);
  const apiKey = await getSecret(provider.secret);
  if (!apiKey) throw new Error(`Add a ${provider.label} API key in Settings.`);
  if (provider.id === "gemini") return askGemini(apiKey, provider.model, system, prompt);
  if (provider.id === "anthropic") return askAnthropic(apiKey, provider.model, system, prompt);
  if (provider.id === "grok") return askChat("https://api.x.ai/v1/chat/completions", apiKey, provider.model, system, prompt, "Grok", undefined, "max_tokens");
  if (provider.id === "openrouter") {
    return askChat("https://openrouter.ai/api/v1/chat/completions", apiKey, provider.model, system, prompt, "OpenRouter", { "X-Title": "Peetu" }, "max_tokens");
  }
  return askChat("https://api.openai.com/v1/chat/completions", apiKey, provider.model, system, prompt, "OpenAI");
}

module.exports = { publicSettings, saveProvider, setProviderKey, removeProviderKey, ask, PROVIDERS };

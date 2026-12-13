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


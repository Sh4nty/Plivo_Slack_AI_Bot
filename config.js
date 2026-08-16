import "dotenv/config";

const REQUIRED_ENV = [
  "SLACK_BOT_TOKEN",
  "SLACK_APP_TOKEN",
  "REPLICATE_API_TOKEN",
  "REPLICATE_MODEL",
  "REPLICATE_TRIGGER_WORD",
];

function positiveInteger(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return value;
}

function jsonObject(name, fallback = {}) {
  const raw = process.env[name];
  if (!raw) return fallback;
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(`${name} must contain valid JSON.`);
  }
  if (!value || Array.isArray(value) || typeof value !== "object") {
    throw new Error(`${name} must be a JSON object.`);
  }
  return value;
}

export function loadConfig() {
  const missing = REQUIRED_ENV.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in the values.",
    );
  }

  if (!process.env.SLACK_BOT_TOKEN.startsWith("xoxb-")) {
    throw new Error("SLACK_BOT_TOKEN must be a bot token beginning with xoxb-.");
  }
  if (!process.env.SLACK_APP_TOKEN.startsWith("xapp-")) {
    throw new Error("SLACK_APP_TOKEN must be an app token beginning with xapp-.");
  }

  return Object.freeze({
    slackBotToken: process.env.SLACK_BOT_TOKEN,
    slackAppToken: process.env.SLACK_APP_TOKEN,
    replicateApiToken: process.env.REPLICATE_API_TOKEN,
    replicateModel: process.env.REPLICATE_MODEL.trim(),
    triggerWord: process.env.REPLICATE_TRIGGER_WORD.trim(),
    inputOverrides: jsonObject("REPLICATE_INPUT_OVERRIDES"),
    maxPromptLength: positiveInteger("MAX_PROMPT_LENGTH", 600),
    imageDownloadTimeoutMs: positiveInteger("IMAGE_DOWNLOAD_TIMEOUT_MS", 120_000),
  });
}


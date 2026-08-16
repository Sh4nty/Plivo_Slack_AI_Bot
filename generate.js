const CHILDHOOD_PROMPT_PREFIX =
  "A wholesome, realistic childhood family photograph";

export function cleanMention(text = "") {
  return text.replace(/<@[A-Z0-9]+>/gi, " ").replace(/\s+/g, " ").trim();
}

export function buildPrompt(userPrompt, triggerWord, maxLength = 600) {
  const clean = userPrompt.replace(/\s+/g, " ").trim();
  if (!clean) {
    throw new Error("EMPTY_PROMPT");
  }
  if (clean.length > maxLength) {
    throw new Error("PROMPT_TOO_LONG");
  }

  return [
    CHILDHOOD_PROMPT_PREFIX,
    `of ${triggerWord}`,
    clean,
    "age-appropriate clothing",
    "natural candid pose",
    "realistic skin and facial features",
    "authentic family photo",
    "high detail",
  ].join(", ");
}

function firstOutput(output) {
  if (Array.isArray(output)) return output[0];
  return output;
}

async function outputToBuffer(output, timeoutMs) {
  const item = firstOutput(output);
  if (!item) throw new Error("Replicate returned no image.");

  if (Buffer.isBuffer(item)) return item;

  if (typeof item.blob === "function") {
    const blob = await item.blob();
    return Buffer.from(await blob.arrayBuffer());
  }

  let url;
  if (typeof item === "string") url = item;
  else if (typeof item.url === "function") url = item.url();
  else if (typeof item.url === "string") url = item.url;

  if (!url) {
    throw new Error("Replicate returned an unsupported image output.");
  }

  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`Could not download the generated image (${response.status}).`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function generateImage({
  replicate,
  model,
  triggerWord,
  userPrompt,
  inputOverrides,
  maxPromptLength,
  downloadTimeoutMs,
}) {
  const prompt = buildPrompt(userPrompt, triggerWord, maxPromptLength);
  const output = await replicate.run(model, {
    input: {
      ...inputOverrides,
      prompt,
    },
  });

  const image = await outputToBuffer(output, downloadTimeoutMs);
  return { image, prompt };
}


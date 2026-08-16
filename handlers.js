import { cleanMention, generateImage } from "./generate.js";

const inFlight = new Set();

function slackErrorCode(error) {
  return error?.data?.error ?? error?.code ?? "";
}

function friendlyError(error, maxPromptLength, stage) {
  if (error?.message === "EMPTY_PROMPT") {
    return "Please describe the memory you want, for example: `me as a 5-year-old building a sandcastle`.";
  }
  if (error?.message === "PROMPT_TOO_LONG") {
    return `Please keep the description under ${maxPromptLength} characters.`;
  }
  if (stage === "upload") {
    const code = slackErrorCode(error);
    if (code === "missing_scope") {
      return (
        "The image was generated, but I cannot upload it because the Slack bot " +
        "is missing the `files:write` scope. Add that Bot Token Scope, reinstall " +
        "the app, and restart the bot."
      );
    }
    if (code === "not_in_channel") {
      return "The image was generated, but the bot must be invited to this channel before it can upload it.";
    }
    return `The image was generated, but Slack rejected the upload${code ? ` (${code})` : ""}.`;
  }

  const detail = error?.response?.data?.detail ?? error?.message;
  return `Replicate could not generate the image${detail ? `: ${String(detail).slice(0, 300)}` : "."}`;
}

async function runGeneration({
  client,
  logger,
  channelId,
  threadTs,
  userPrompt,
  requestId,
  replicate,
  config,
}) {
  if (inFlight.has(requestId)) return;
  inFlight.add(requestId);

  let stage = "generation";
  try {
    const { image } = await generateImage({
      replicate,
      model: config.replicateModel,
      triggerWord: config.triggerWord,
      userPrompt,
      inputOverrides: config.inputOverrides,
      maxPromptLength: config.maxPromptLength,
      downloadTimeoutMs: config.imageDownloadTimeoutMs,
    });

    stage = "upload";
    await client.filesUploadV2({
      channel_id: channelId,
      thread_ts: threadTs,
      file: image,
      filename: `down-memory-lane-${Date.now()}.png`,
      title: "Down Memory Lane",
      alt_text: `AI-generated childhood memory: ${userPrompt}`,
      initial_comment: `✨ *Your generated memory*\n_${userPrompt}_`,
    });
  } catch (error) {
    logger.error(`Image request failed during ${stage}`, {
      message: error?.message,
      code: slackErrorCode(error),
      data: error?.data,
    });
    await client.chat.postMessage({
      channel: channelId,
      thread_ts: threadTs,
      text: friendlyError(error, config.maxPromptLength, stage),
    });
  } finally {
    inFlight.delete(requestId);
  }
}

export function registerHandlers(app, { replicate, config }) {
  // Messages sent directly to the bot arrive as `message.im`, not
  // `app_mention`. Slack exposes both through Bolt's message listener.
  app.message(async ({ message, client, logger }) => {
    if (message.channel_type !== "im" || message.bot_id || message.subtype) return;

    const userPrompt = cleanMention(message.text ?? "");
    const threadTs = message.thread_ts ?? message.ts;

    await client.chat.postMessage({
      channel: message.channel,
      thread_ts: threadTs,
      text: "✅ Bot is active. 🎨 Creating your memory… This can take a minute.",
    });

    await runGeneration({
      client,
      logger,
      channelId: message.channel,
      threadTs,
      userPrompt,
      requestId: `dm:${message.event_ts ?? message.ts}`,
      replicate,
      config,
    });
  });

  app.event("app_mention", async ({ event, client, logger }) => {
    if (event.bot_id || event.subtype) return;

    const userPrompt = cleanMention(event.text);
    const threadTs = event.thread_ts ?? event.ts;

    await client.chat.postMessage({
      channel: event.channel,
      thread_ts: threadTs,
      text: "✅ Bot is active. 🎨 Creating your memory… This can take a minute.",
    });

    await runGeneration({
      client,
      logger,
      channelId: event.channel,
      threadTs,
      userPrompt,
      requestId: `event:${event.event_ts ?? event.ts}`,
      replicate,
      config,
    });
  });

  app.command("/memory", async ({ command, ack, client, logger }) => {
    await ack();

    const progress = await client.chat.postMessage({
      channel: command.channel_id,
      text: `🎨 <@${command.user_id}> is creating a memory… This can take a minute.`,
    });

    await runGeneration({
      client,
      logger,
      channelId: command.channel_id,
      threadTs: progress.ts,
      userPrompt: command.text,
      requestId: `command:${command.trigger_id}`,
      replicate,
      config,
    });
  });
}

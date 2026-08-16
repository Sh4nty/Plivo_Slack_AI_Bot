import { App, LogLevel } from "@slack/bolt";
import Replicate from "replicate";
import { loadConfig } from "./config.js";
import { registerHandlers } from "./handlers.js";

const config = loadConfig();

const app = new App({
  token: config.slackBotToken,
  appToken: config.slackAppToken,
  socketMode: true,
  logLevel: process.env.LOG_LEVEL === "debug" ? LogLevel.DEBUG : LogLevel.INFO,
});

const replicate = new Replicate({ auth: config.replicateApiToken });
registerHandlers(app, { replicate, config });

async function shutdown(signal) {
  app.logger.info(`Received ${signal}; stopping Slack bot.`);
  await app.stop();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

await app.start();
const identity = await app.client.auth.test();
console.log("\n============================================================");
console.log("✅ BOT ACTIVATED AND CONNECTED TO SLACK");
console.log(`   Workspace: ${identity.team ?? identity.team_id}`);
console.log(`   Bot user:  @${identity.user ?? identity.user_id}`);
console.log("   Ready for DMs, @mentions, and /memory commands");
console.log("============================================================\n");

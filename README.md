# Down Memory Lane

Down Memory Lane is an AI-powered Slack bot that turns text descriptions into
personalized childhood photographs. It combines Slack Bolt, a Node.js service,
and a subject-specific FLUX LoRA hosted on Replicate.

```text
Me as a 10-year-old sitting in a classroom
```

The bot acknowledges the request, generates the personalized image, and uploads
the result into the originating Slack conversation or thread.

## Features

- Direct prompts through the Slack app's Messages tab
- Channel prompts through an `@mention`
- Optional `/memory` slash command
- Personalized generation using a trained FLUX LoRA
- Immediate activation and processing acknowledgements
- Image uploads into the originating Slack thread
- Separate, actionable Replicate and Slack errors
- Prompt validation and duplicate-event protection
- Environment-based secret management

## Architecture

```text
Slack user
    |
    v
Slack Events API / Socket Mode
    |
    v
Node.js + Slack Bolt
    |
    +--> Validate prompt and add the LoRA trigger word
    |
    v
Replicate FLUX LoRA
    |
    v
Download image and upload it to the originating Slack conversation
```

Socket Mode allows the prototype to run locally without a public webhook or
ngrok tunnel.

## Technology

- Node.js 20+
- [Slack Bolt for JavaScript](https://docs.slack.dev/tools/bolt-js/)
- [Replicate JavaScript client](https://github.com/replicate/replicate-javascript)
- [FLUX LoRA fine-tuning](https://replicate.com/docs/get-started/fine-tune-with-flux)
- Node's built-in test runner

## Project structure

```text
.
├── manifest.yaml           # Slack app configuration
├── package.json            # Dependencies and scripts
├── .env.example            # Environment-variable template
├── src/
│   ├── index.js            # Entry point and activation banner
│   ├── config.js           # Environment validation
│   ├── handlers.js         # DM, mention, command, and upload handlers
│   └── generate.js         # Prompt construction and Replicate integration
└── test/
    └── generate.test.js    # Prompt-processing tests
```

## Prerequisites

- Node.js 20 or newer and npm
- Permission to manage an app in a Slack workspace
- A Replicate account and API token
- A completed FLUX LoRA training
- Training images you own or have permission to process

Python, Docker, Hugging Face, ngrok, and a User OAuth token are not required for
this Socket Mode prototype.

## 1. Train a FLUX LoRA

1. Select 10–20 clear, varied, solo photographs of the subject.
2. Use different expressions, angles, clothing, and backgrounds.
3. Avoid group photos, heavy filters, sunglasses, and near-duplicates.
4. ZIP the images.
5. Open the [Fast FLUX Trainer](https://replicate.com/replicate/fast-flux-trainer/train).
6. Create a destination model and upload the ZIP.
7. Select `subject`, choose a unique trigger word, and keep autocaptioning on.
8. Begin with 1,000 training steps.
9. Test the completed model on Replicate before connecting Slack.

The current project configuration uses:

```dotenv
REPLICATE_MODEL=sh4nty/imagegenerator:1f196b78e6b93b130332d4ea70357f380b938cf5099c3251af423444424a323d
REPLICATE_TRIGGER_WORD=TOK
```

Change these values when using another trained subject.

## 2. Configure Slack

Open [Slack App Management](https://api.slack.com/apps). Create an app from
`manifest.yaml` or configure an existing app manually.

### Required bot scopes

- `app_mentions:read`
- `chat:write`
- `commands`
- `files:write`
- `im:history`

### Required bot events

- `app_mention`
- `message.im`

### Required settings

1. Enable Socket Mode and Event Subscriptions.
2. Enable the App Home Messages tab and allow messages.
3. Enable Interactivity.
4. Create `/memory` if the slash command will be used.
5. Generate an app-level token with `connections:write`.
6. Reinstall the app after adding or changing scopes.

Slack supplies:

- **OAuth & Permissions → Bot User OAuth Token**: `xoxb-...`
- **Basic Information → App-Level Tokens**: `xapp-...`

No `xoxp-` User OAuth token is needed.

## 3. Install and configure

```bash
npm install
cp .env.example .env
```

Edit `.env`:

```dotenv
SLACK_BOT_TOKEN=xoxb-replace-me
SLACK_APP_TOKEN=xapp-replace-me
REPLICATE_API_TOKEN=r8_replace_me
REPLICATE_MODEL=owner/model:version
REPLICATE_TRIGGER_WORD=YOUR_TRIGGER_WORD
REPLICATE_INPUT_OVERRIDES={"aspect_ratio":"1:1","output_format":"png","num_outputs":1}
LOG_LEVEL=info
```

Never commit `.env`, send it by email, show it in a recording, or paste it into
a support message.

## 4. Test and run

```bash
npm run check
npm test
npm start
```

A successful connection displays:

```text
============================================================
✅ BOT ACTIVATED AND CONNECTED TO SLACK
   Workspace: <workspace>
   Bot user:  @<bot-name>
   Ready for DMs, @mentions, and /memory commands
============================================================
```

Keep the process running. If the terminal closes or the computer sleeps, the
local prototype becomes unavailable. Set `LOG_LEVEL=debug` only when detailed
Slack connection logs are needed.

## Usage

### Direct message

Open **Slack → Tools → Apps → Down Memory Lane → Messages**, then send:

```text
Me as a 5-year-old building a sandcastle on a beach
```

The installed app may display as `Plivo` if its name has not been updated in
Slack's configuration.

### Channel mention

Add the bot through the channel's **Agents & apps** tab, then send:

```text
@Down Memory Lane me as a 2-year-old playing in my house's backyard
```

The image is uploaded as a threaded reply.

### Slash command

If `/memory` has been registered:

```text
/memory me as a 10-year-old sitting in a classroom
```

## Processing flow

For each request, the application:

1. Receives the Slack event.
2. Ignores bot-generated messages and duplicate deliveries.
3. Cleans Slack mention markup.
4. Validates the prompt.
5. Adds the LoRA trigger word and photographic guidance.
6. Calls the configured Replicate model version.
7. Converts the output into an in-memory image buffer.
8. Uploads the image with `filesUploadV2`.
9. Returns an actionable error if generation or upload fails.

## Reviewer access

### Same Slack workspace

Once installed, other members can open **Tools → Apps**, select the bot, open
its Messages tab, and send a prompt. For channel use, add the app to the channel
before mentioning it.

The Node.js process must stay online during testing. For reliable access, deploy
it to an always-on host rather than running it from a laptop.

The current model represents one trained identity. Prompts from every workspace
member will generate that subject. A multi-user product should map each
consenting user to a separate model.

### Different Slack workspace

This is a single-workspace prototype. Other workspaces require:

- Slack OAuth 2.0 installation
- Secure per-workspace token storage
- A public HTTPS service for OAuth callbacks
- Installation lookup for incoming events
- Slack app distribution or Marketplace approval

See Slack's [distribution documentation](https://docs.slack.dev/app-management/distribution/).

## Troubleshooting

### The bot receives messages but does not respond

- Confirm `message.im` and `app_mention` are subscribed.
- Confirm Socket Mode is enabled.
- Restart `npm start` after configuration changes.
- Confirm the activation banner appears.

### `/memory` is not a valid command

Create `/memory` under **Slash Commands** and reinstall the app. Direct messages
and mentions work without the command.

### `missing_scope`

Add the missing Bot Token Scope, reinstall the app, update `.env` if Slack
rotates the token, and restart. Image uploads require `files:write`.

### `not_in_channel`

Add the bot through the channel's **Agents & apps** tab.

### Replicate model not found or unauthorized

- Confirm `REPLICATE_MODEL` uses `owner/model:version`.
- Confirm the token's account can access the private model.
- Test the same version manually on Replicate.

### Replicate works manually but Slack shows an error

Read the exact response. Generation may have succeeded while Slack rejected the
upload. The application reports generation and upload errors separately.

### Weak resemblance

Improve the training dataset, preserve the trigger word, and retrain. Code
cannot compensate for a poorly learned subject.

## Security and privacy

- Never expose Slack or Replicate tokens.
- Rotate any accidentally shared token.
- Use only consented training photographs.
- Restrict private-model access.
- Avoid unnecessary logging of prompts or images.
- Add moderation and per-user limits before public deployment.
- Clearly communicate whose identity the model represents.

## Production roadmap

- Always-on deployment
- Replicate webhooks or a persistent job queue
- Retries with idempotency
- Persistent job and audit storage
- Per-user and per-workspace rate limits
- Content moderation and abuse prevention
- Usage and cost monitoring
- Per-user model selection and consent management
- Multi-workspace OAuth installation

## Scripts

```bash
npm start       # Start the bot
npm run dev     # Start with Node's file watcher
npm run check   # Validate JavaScript syntax
npm test        # Run automated tests
```

## License

This project was created as a technical-assignment prototype. Review Replicate,
FLUX, Slack, and training-image licensing before commercial use.

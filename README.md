# agentwrapped-cli

I turn local coding-agent logs into a year-in-review card. I count sessions, prompts, tokens, estimated hours, and patterns. No LLM calls, paid APIs, or comparisons to other people.

`agentwrapped` was already taken on npm, so I chose **agentwrapped-cli**. It is available on [npm](https://www.npmjs.com/package/agentwrapped-cli), with optional sharing at <https://agentwrapped.ilconcetto.org>.

![The locked landscape card, made from fake fixture data](docs/card.png)

## Try it

Node 20.9 or newer:

```sh
# From npm:
npx agentwrapped-cli --square

# From this checkout today:
npm ci
npm run build
node dist/cli.js --import test/fixtures/demo.json --square --no-publish

# Or install the supplied tarball in an empty directory:
npm exec --yes --package="./agentwrapped-cli-0.6.0.tgz" -- agentwrapped-cli --no-publish --show-projects --json
```

### Try it on fake data (no logs needed)

Save this as `sample-sessions.json` (everything in it is invented):

```json
[
  {"agent":"Claude Code","project":"demo-shop","start":"2026-01-10T10:00:00","end":"2026-01-10T11:30:00","inputTokens":180000,"outputTokens":40000,"promptCount":12,"models":{"claude-sonnet-4-5":220000},"topicHint":"add a new settings page","toolCalls":34,"agentRuns":0,"compactions":1,"cacheReadTokens":900000,"events":[{"timestamp":"2026-01-10T10:00:00","prompt":true},{"timestamp":"2026-01-10T10:06:00"},{"timestamp":"2026-01-10T10:12:00","prompt":true},{"timestamp":"2026-01-10T10:18:00"},{"timestamp":"2026-01-10T10:24:00","prompt":true},{"timestamp":"2026-01-10T10:30:00"},{"timestamp":"2026-01-10T10:36:00","prompt":true},{"timestamp":"2026-01-10T10:42:00"},{"timestamp":"2026-01-10T10:48:00","prompt":true},{"timestamp":"2026-01-10T10:54:00"},{"timestamp":"2026-01-10T11:00:00","prompt":true},{"timestamp":"2026-01-10T11:06:00"},{"timestamp":"2026-01-10T11:12:00","prompt":true},{"timestamp":"2026-01-10T11:18:00"},{"timestamp":"2026-01-10T11:24:00","prompt":true},{"timestamp":"2026-01-10T11:30:00"}]},
  {"agent":"Claude Code","project":"demo-shop","start":"2026-01-11T10:00:00","end":"2026-01-11T11:00:00","inputTokens":120000,"outputTokens":30000,"promptCount":9,"models":{"claude-sonnet-4-5":150000},"topicHint":"add dark mode toggle","toolCalls":21,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-01-11T10:00:00","prompt":true},{"timestamp":"2026-01-11T10:06:00"},{"timestamp":"2026-01-11T10:12:00","prompt":true},{"timestamp":"2026-01-11T10:18:00"},{"timestamp":"2026-01-11T10:24:00","prompt":true},{"timestamp":"2026-01-11T10:30:00"},{"timestamp":"2026-01-11T10:36:00","prompt":true},{"timestamp":"2026-01-11T10:42:00"},{"timestamp":"2026-01-11T10:48:00","prompt":true},{"timestamp":"2026-01-11T10:54:00"},{"timestamp":"2026-01-11T11:00:00","prompt":true}]},
  {"agent":"Claude Code","project":"demo-shop","start":"2026-01-12T14:00:00","end":"2026-01-12T15:10:00","inputTokens":90000,"outputTokens":25000,"promptCount":7,"models":{"claude-sonnet-4-5":115000},"topicHint":"fix broken checkout total","toolCalls":12,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-01-12T14:00:00","prompt":true},{"timestamp":"2026-01-12T14:07:00"},{"timestamp":"2026-01-12T14:14:00","prompt":true},{"timestamp":"2026-01-12T14:21:00"},{"timestamp":"2026-01-12T14:28:00","prompt":true},{"timestamp":"2026-01-12T14:35:00"},{"timestamp":"2026-01-12T14:42:00","prompt":true},{"timestamp":"2026-01-12T14:49:00"},{"timestamp":"2026-01-12T14:56:00","prompt":true},{"timestamp":"2026-01-12T15:03:00"},{"timestamp":"2026-01-12T15:10:00","prompt":true}]},
  {"agent":"Claude Code","project":"fake-blog","start":"2026-02-07T09:30:00","end":"2026-02-07T11:00:00","inputTokens":260000,"outputTokens":60000,"promptCount":15,"models":{"claude-opus-4-1":320000},"topicHint":"build an rss feed","toolCalls":40,"agentRuns":2,"compactions":0,"events":[{"timestamp":"2026-02-07T09:30:00","prompt":true},{"timestamp":"2026-02-07T09:36:00"},{"timestamp":"2026-02-07T09:42:00","prompt":true},{"timestamp":"2026-02-07T09:48:00"},{"timestamp":"2026-02-07T09:54:00","prompt":true},{"timestamp":"2026-02-07T10:00:00"},{"timestamp":"2026-02-07T10:06:00","prompt":true},{"timestamp":"2026-02-07T10:12:00"},{"timestamp":"2026-02-07T10:18:00","prompt":true},{"timestamp":"2026-02-07T10:24:00"},{"timestamp":"2026-02-07T10:30:00","prompt":true},{"timestamp":"2026-02-07T10:36:00"},{"timestamp":"2026-02-07T10:42:00","prompt":true},{"timestamp":"2026-02-07T10:48:00"},{"timestamp":"2026-02-07T10:54:00","prompt":true},{"timestamp":"2026-02-07T11:00:00"}]},
  {"agent":"Codex CLI","project":"fake-blog","start":"2026-02-08T16:00:00","end":"2026-02-08T17:10:00","inputTokens":175000,"outputTokens":45000,"promptCount":6,"models":{"gpt-5.1-codex":220000},"topicHint":"add tag pages","toolCalls":18,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-02-08T16:00:00","prompt":true},{"timestamp":"2026-02-08T16:07:00"},{"timestamp":"2026-02-08T16:14:00","prompt":true},{"timestamp":"2026-02-08T16:21:00"},{"timestamp":"2026-02-08T16:28:00","prompt":true},{"timestamp":"2026-02-08T16:35:00"},{"timestamp":"2026-02-08T16:42:00","prompt":true},{"timestamp":"2026-02-08T16:49:00"},{"timestamp":"2026-02-08T16:56:00","prompt":true},{"timestamp":"2026-02-08T17:03:00"},{"timestamp":"2026-02-08T17:10:00","prompt":true}]},
  {"agent":"Codex CLI","project":"sample-api","start":"2026-03-14T11:00:00","end":"2026-03-14T12:00:00","inputTokens":80000,"outputTokens":20000,"promptCount":5,"models":{"gpt-5.1-codex":100000},"topicHint":"test the auth flow","toolCalls":9,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-03-14T11:00:00","prompt":true},{"timestamp":"2026-03-14T11:06:00"},{"timestamp":"2026-03-14T11:12:00","prompt":true},{"timestamp":"2026-03-14T11:18:00"},{"timestamp":"2026-03-14T11:24:00","prompt":true},{"timestamp":"2026-03-14T11:30:00"},{"timestamp":"2026-03-14T11:36:00","prompt":true},{"timestamp":"2026-03-14T11:42:00"},{"timestamp":"2026-03-14T11:48:00","prompt":true},{"timestamp":"2026-03-14T11:54:00"},{"timestamp":"2026-03-14T12:00:00","prompt":true}]},
  {"agent":"Gemini CLI","project":"sample-api","start":"2026-04-18T13:00:00","end":"2026-04-18T14:30:00","inputTokens":200000,"outputTokens":50000,"promptCount":10,"models":{"gemini-3-pro":250000},"topicHint":"add rate limiting","toolCalls":0,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-04-18T13:00:00","prompt":true},{"timestamp":"2026-04-18T13:06:00"},{"timestamp":"2026-04-18T13:12:00","prompt":true},{"timestamp":"2026-04-18T13:18:00"},{"timestamp":"2026-04-18T13:24:00","prompt":true},{"timestamp":"2026-04-18T13:30:00"},{"timestamp":"2026-04-18T13:36:00","prompt":true},{"timestamp":"2026-04-18T13:42:00"},{"timestamp":"2026-04-18T13:48:00","prompt":true},{"timestamp":"2026-04-18T13:54:00"},{"timestamp":"2026-04-18T14:00:00","prompt":true},{"timestamp":"2026-04-18T14:06:00"},{"timestamp":"2026-04-18T14:12:00","prompt":true},{"timestamp":"2026-04-18T14:18:00"},{"timestamp":"2026-04-18T14:24:00","prompt":true},{"timestamp":"2026-04-18T14:30:00"}]},
  {"agent":"Claude Code","project":"sample-api","start":"2026-05-09T10:00:00","end":"2026-05-09T12:30:00","inputTokens":300000,"outputTokens":70000,"promptCount":18,"models":{"claude-sonnet-4-5":370000},"topicHint":"build a webhook endpoint","toolCalls":55,"agentRuns":1,"compactions":2,"cacheReadTokens":1200000,"events":[{"timestamp":"2026-05-09T10:00:00","prompt":true},{"timestamp":"2026-05-09T10:06:00"},{"timestamp":"2026-05-09T10:12:00","prompt":true},{"timestamp":"2026-05-09T10:18:00"},{"timestamp":"2026-05-09T10:24:00","prompt":true},{"timestamp":"2026-05-09T10:30:00"},{"timestamp":"2026-05-09T10:36:00","prompt":true},{"timestamp":"2026-05-09T10:42:00"},{"timestamp":"2026-05-09T10:48:00","prompt":true},{"timestamp":"2026-05-09T10:54:00"},{"timestamp":"2026-05-09T11:00:00","prompt":true},{"timestamp":"2026-05-09T11:06:00"},{"timestamp":"2026-05-09T11:12:00","prompt":true},{"timestamp":"2026-05-09T11:18:00"},{"timestamp":"2026-05-09T11:24:00","prompt":true},{"timestamp":"2026-05-09T11:30:00"},{"timestamp":"2026-05-09T11:36:00","prompt":true},{"timestamp":"2026-05-09T11:42:00"},{"timestamp":"2026-05-09T11:48:00","prompt":true},{"timestamp":"2026-05-09T11:54:00"},{"timestamp":"2026-05-09T12:00:00","prompt":true},{"timestamp":"2026-05-09T12:06:00"},{"timestamp":"2026-05-09T12:12:00","prompt":true},{"timestamp":"2026-05-09T12:18:00"},{"timestamp":"2026-05-09T12:24:00","prompt":true},{"timestamp":"2026-05-09T12:30:00"}]},
  {"agent":"Claude Code","project":"demo-shop","start":"2026-06-20T15:00:00","end":"2026-06-20T16:00:00","inputTokens":70000,"outputTokens":18000,"promptCount":4,"models":{"claude-sonnet-4-5":88000},"topicHint":"fix flaky search test","toolCalls":8,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-06-20T15:00:00","prompt":true},{"timestamp":"2026-06-20T15:06:00"},{"timestamp":"2026-06-20T15:12:00","prompt":true},{"timestamp":"2026-06-20T15:18:00"},{"timestamp":"2026-06-20T15:24:00","prompt":true},{"timestamp":"2026-06-20T15:30:00"},{"timestamp":"2026-06-20T15:36:00","prompt":true},{"timestamp":"2026-06-20T15:42:00"},{"timestamp":"2026-06-20T15:48:00","prompt":true},{"timestamp":"2026-06-20T15:54:00"},{"timestamp":"2026-06-20T16:00:00","prompt":true}]},
  {"agent":"Codex CLI","project":"pet-project","start":"2026-07-25T18:00:00","end":"2026-07-25T19:30:00","inputTokens":160000,"outputTokens":42000,"promptCount":11,"models":{"gpt-5.1-codex":202000},"topicHint":"add a save button","toolCalls":15,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-07-25T18:00:00","prompt":true},{"timestamp":"2026-07-25T18:06:00"},{"timestamp":"2026-07-25T18:12:00","prompt":true},{"timestamp":"2026-07-25T18:18:00"},{"timestamp":"2026-07-25T18:24:00","prompt":true},{"timestamp":"2026-07-25T18:30:00"},{"timestamp":"2026-07-25T18:36:00","prompt":true},{"timestamp":"2026-07-25T18:42:00"},{"timestamp":"2026-07-25T18:48:00","prompt":true},{"timestamp":"2026-07-25T18:54:00"},{"timestamp":"2026-07-25T19:00:00","prompt":true},{"timestamp":"2026-07-25T19:06:00"},{"timestamp":"2026-07-25T19:12:00","prompt":true},{"timestamp":"2026-07-25T19:18:00"},{"timestamp":"2026-07-25T19:24:00","prompt":true},{"timestamp":"2026-07-25T19:30:00"}]},
  {"agent":"Gemini CLI","project":"pet-project","start":"2026-08-02T10:00:00","end":"2026-08-02T11:00:00","inputTokens":95000,"outputTokens":24000,"promptCount":6,"models":{"gemini-3-pro":119000},"topicHint":"fix image upload error","toolCalls":0,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-08-02T10:00:00","prompt":true},{"timestamp":"2026-08-02T10:06:00"},{"timestamp":"2026-08-02T10:12:00","prompt":true},{"timestamp":"2026-08-02T10:18:00"},{"timestamp":"2026-08-02T10:24:00","prompt":true},{"timestamp":"2026-08-02T10:30:00"},{"timestamp":"2026-08-02T10:36:00","prompt":true},{"timestamp":"2026-08-02T10:42:00"},{"timestamp":"2026-08-02T10:48:00","prompt":true},{"timestamp":"2026-08-02T10:54:00"},{"timestamp":"2026-08-02T11:00:00","prompt":true}]},
  {"agent":"Claude Code","project":"pet-project","start":"2026-09-12T11:00:00","end":"2026-09-12T13:00:00","inputTokens":210000,"outputTokens":55000,"promptCount":13,"models":{"claude-sonnet-4-5":265000},"topicHint":"add export to csv","toolCalls":27,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-09-12T11:00:00","prompt":true},{"timestamp":"2026-09-12T11:06:00"},{"timestamp":"2026-09-12T11:12:00","prompt":true},{"timestamp":"2026-09-12T11:18:00"},{"timestamp":"2026-09-12T11:24:00","prompt":true},{"timestamp":"2026-09-12T11:30:00"},{"timestamp":"2026-09-12T11:36:00","prompt":true},{"timestamp":"2026-09-12T11:42:00"},{"timestamp":"2026-09-12T11:48:00","prompt":true},{"timestamp":"2026-09-12T11:54:00"},{"timestamp":"2026-09-12T12:00:00","prompt":true},{"timestamp":"2026-09-12T12:06:00"},{"timestamp":"2026-09-12T12:12:00","prompt":true},{"timestamp":"2026-09-12T12:18:00"},{"timestamp":"2026-09-12T12:24:00","prompt":true},{"timestamp":"2026-09-12T12:30:00"},{"timestamp":"2026-09-12T12:36:00","prompt":true},{"timestamp":"2026-09-12T12:42:00"},{"timestamp":"2026-09-12T12:48:00","prompt":true},{"timestamp":"2026-09-12T12:54:00"},{"timestamp":"2026-09-12T13:00:00","prompt":true}]},
  {"agent":"Claude Code","project":"fake-blog","start":"2026-10-05T09:00:00","end":"2026-10-05T10:30:00","inputTokens":130000,"outputTokens":32000,"promptCount":8,"models":{"claude-opus-4-1":162000},"topicHint":"build an archive page","toolCalls":19,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-10-05T09:00:00","prompt":true},{"timestamp":"2026-10-05T09:06:00"},{"timestamp":"2026-10-05T09:12:00","prompt":true},{"timestamp":"2026-10-05T09:18:00"},{"timestamp":"2026-10-05T09:24:00","prompt":true},{"timestamp":"2026-10-05T09:30:00"},{"timestamp":"2026-10-05T09:36:00","prompt":true},{"timestamp":"2026-10-05T09:42:00"},{"timestamp":"2026-10-05T09:48:00","prompt":true},{"timestamp":"2026-10-05T09:54:00"},{"timestamp":"2026-10-05T10:00:00","prompt":true},{"timestamp":"2026-10-05T10:06:00"},{"timestamp":"2026-10-05T10:12:00","prompt":true},{"timestamp":"2026-10-05T10:18:00"},{"timestamp":"2026-10-05T10:24:00","prompt":true},{"timestamp":"2026-10-05T10:30:00"}]},
  {"agent":"Codex CLI","project":"demo-shop","start":"2026-11-15T14:00:00","end":"2026-11-15T15:00:00","inputTokens":60000,"outputTokens":15000,"promptCount":4,"models":{"gpt-5.1-codex":75000},"topicHint":"fix cart rounding bug","toolCalls":7,"agentRuns":0,"compactions":0,"events":[{"timestamp":"2026-11-15T14:00:00","prompt":true},{"timestamp":"2026-11-15T14:06:00"},{"timestamp":"2026-11-15T14:12:00","prompt":true},{"timestamp":"2026-11-15T14:18:00"},{"timestamp":"2026-11-15T14:24:00","prompt":true},{"timestamp":"2026-11-15T14:30:00"},{"timestamp":"2026-11-15T14:36:00","prompt":true},{"timestamp":"2026-11-15T14:42:00"},{"timestamp":"2026-11-15T14:48:00","prompt":true},{"timestamp":"2026-11-15T14:54:00"},{"timestamp":"2026-11-15T15:00:00","prompt":true}]}
]
```

Then run:

```sh
npx agentwrapped-cli --import sample-sessions.json --no-publish
```

You get the full card set and the wrapped page from the fake data. Nothing is scanned, and nothing is uploaded without a yes at the publish prompt.

Every run writes `agentwrapped-2026.png` (1600×900 wide), `agentwrapped-2026-square.png` (1080×1080), `agentwrapped-2026-story.png` (1080×1920), `agentwrapped-2026.json`, and your wrapped page `agentwrapped-2026.html` into the current directory. In a terminal the page then opens in your browser by itself: it is a file on your machine that loads only the cards beside it, so nothing is uploaded. `--no-open` skips that; scripts and pipes never open a browser unless you pass `--open`. `--square` remains accepted for compatibility but is no longer necessary. The story card includes the install command under the IL Co mark. The npm name `agentwrapped` is taken, so the working install command and card CTA are `npx agentwrapped-cli`.

Run `agentwrapped-cli --help` for every flag. `--year 2025` changes the calendar year; 2026 is the default. `--json` puts stats on stdout and status messages on stderr. `--import file.json` uses only that file and does not scan your machine. `--no-publish` suppresses the publish question. Both executable names, `agentwrapped-cli` and `agentwrapped`, are included in the package.

## What I read

| Agent | Paths and counting rules |
| --- | --- |
| Claude Code | `~/.claude/projects/**/*.jsonl`, or `$CLAUDE_CONFIG_DIR/projects/**/*.jsonl` when configured. User messages count as prompts; assistant usage supplies tokens and model names. Message IDs are deduplicated; synthetic and sidechain rows are ignored. |
| Codex CLI | `~/.codex/sessions/**/*.jsonl` and optional `~/.codex/history.jsonl`, or the same paths under `$CODEX_HOME`. I read `session_meta`, `turn_context`, `event_msg/user_message`, and `event_msg/token_count`. Cumulative usage snapshots contribute only their deltas, not repeated totals. History supplies prompt counts only when rollout prompts are absent. |
| Gemini CLI | `~/.gemini/tmp/*/chats/session-*.json` and `.jsonl`. `GEMINI_CLI_HOME` replaces the home directory, so recordings live under `$GEMINI_CLI_HOME/.gemini/tmp`. JSONL snapshots, patches, checkpoints and rewinds are folded before counting; duplicate IDs and migrated JSON copies do not count twice. Nested/subagent recordings are excluded. Project names come from recorded directories or `.project_root`, never a guessed hash. |
| OpenCode | `~/.local/share/opencode`, or `$XDG_DATA_HOME/opencode`; Windows AppData locations are also checked when present. Reads legacy `storage/session`, `storage/message`, `storage/part` JSON and SQLite `opencode*.db` v1/v2 tables. `OPENCODE_DB` selects a database (relative names resolve under the data directory). Databases are opened read-only, including committed WAL data; no migrations or database creation. Parent-linked subagents and migrated copies are excluded. |
| Aider | `.aider.chat.history.md` in the current directory and its parents; also `~/code`, `~/projects`, `~/dev`, `~/src`, and `~/Documents`, up to four levels deep. Add roots with repeatable `--aider-root /path`. I skip `.git`, `node_modules`, caches, virtual environments, `dist`, and `vendor`, and never follow symlinks. Chat-start headers delimit sessions, `####` lines count prompts, and token reports support `k` suffixes and commas. |
| Copilot CLI | `~/.copilot/session-state/*/events.jsonl`, or the same path under `$COPILOT_HOME`. `user.message` rows count as prompts; sub-agent rows are ignored. Tokens and models come from the `session.shutdown` totals. Those totals are cumulative across resumes, so I keep the largest snapshot per model instead of adding them; a session that never shut down has no token count. Cache reads are split out of input. |
| Cline, Roo Code, Kilo Code | `tasks/*/ui_messages.json` in the extension's global storage (`saoudrizwan.claude-dev`, `rooveterinaryinc.roo-cline`, `kilocode.kilo-code`) under VS Code, VS Code Insiders, VSCodium, Cursor and Windsurf. The opening task and each `user_feedback` count as prompts; finished `api_req_started` rows supply tokens. Unfinished requests add nothing. Cline CLI is read from `~/.cline/data/tasks` and `~/.cline/data/sessions/<id>/<id>.messages.json` (or under `$CLINE_DIR`); tool results and sub-agent transcripts are not prompts. Current Kilo Code is read from `~/.local/share/kilo/kilo.db` (or `$KILO_DATA_DIR`), which uses OpenCode's tables. Model names are shown only when the log records them. |
| Cursor | `User/globalStorage/state.vscdb` in Cursor's application data, opened read-only. Each `composerData` chat is a session; its user bubbles are prompts. Cursor records token counts and model names for only some messages, so tokens appear only when a positive count was written. `--cursor` still adds self-reported dashboard totals on top, marked self-reported; skip it if the chats above already cover your usage. |
| Other | `--manual` asks for an agent name, sessions, optional rough hours, and optional tokens. `--import file.json` accepts an array of session-like objects. |

Tool calls, agent runs and context compactions are counted only where the log format is confirmed: Claude Code (`tool_use` blocks, `Agent`/`Task` launches, `compact_boundary` rows), Codex CLI (tool-call response items, `spawn_agent`, `compacted` rows), OpenCode and Kilo's OpenCode storage (`tool` and `compaction` parts, the `task` tool), and Gemini CLI tool calls only (`toolCalls`). Other readers leave these counts unknown rather than zero, and the page labels a total that some logs lack as partial. A sub-agent's own tool calls are not added, and a forked Codex session, whose log can repeat its parent's records, is left unknown. Only the counts are kept, never tool names, arguments or output.

Devin has no documented local conversation log reader here; use `--manual` or a deliberate `--import` export rather than guessing totals.

Windsurf Cascade and Antigravity keep their conversations in protobuf stores with no documented schema, so I do not read them; use `--manual` or `--import`. Cline, Roo Code and Kilo Code running inside Windsurf are read.

Gemini CLI and Antigravity have separate local stores. The Gemini CLI reader does not read Antigravity conversations; use `--manual` or a deliberate `--import` export for Antigravity. Its presence under `.gemini` is not evidence of Gemini CLI sessions or Gemini model usage.

JSONL and Markdown logs are read line by line; legacy JSON is loaded one file at a time and SQLite messages are iterated. Bad JSON lines and unreadable files are skipped and counted, without printing their contents or paths. The generic import is a bounded array of at most 100,000 objects, not a streaming format. OpenCode SQLite uses the native `better-sqlite3` dependency; npm may download a platform binary or require native build tools during installation. A failed SQLite binding does not block the other local readers; it is counted as an unreadable source.

An import can look like this; dates use your local timezone unless an offset is included:

```json
[{"agent":"My agent","start":"2026-10-01T22:00:00","end":"2026-10-01T22:10:00","activeMs":600000,"inputTokens":1000,"outputTokens":300,"models":{"claude-sonnet":1300},"promptCount":2}]
```

Optional `events` is an array of timestamp strings or `{ "timestamp": "..." }` objects. When present, I calculate active time from those events rather than trusting `activeMs`. Omit unknown measurements; I hide unavailable elements instead of inventing values. The sample above shows every field; all values are invented.

## What the numbers mean

### Tokenmaxxing and your model picks

Tokenmaxxing is your recorded input + output token total, not a leaderboard or a percentile. Cache-read tokens stay separate. The CLI and share page show the most- and least-used **named models by recorded non-cache tokens** (for example, `claude-sonnet-4-5`, not just the Claude family). All three cards include the same picks. The page also shows exact input, output and cache-read counts when available.

Only positive, measured usage earns a place in that comparison. A model observed without usage is not a zero-token loser; manual totals, unknown placeholders and unsafe identifiers are not ranked. Ties are explicit. One measured model means no least-used comparison; if all measured models tie, there is no least-used loser. Partial logs remain labeled. Model identifiers are normalized to lowercase and known provider prefixes are removed; paths and arbitrary text are not included. Open models such as DeepSeek and Qwen can rank too; the existing family percentages are unchanged.

Aider Architect-mode histories share unlabeled token reports between the architect and editor. Their session totals and prompted model observations still count, as does any measured code-mode usage before the switch. Ambiguous token allocations stay unknown rather than guessing; those tokens appear under Other and cannot earn a named-model ranking. Model-family logos identify Claude, OpenAI/GPT and Gemini, not which coding client ran them; unsupported families stay text-only.

Named-model rankings are additive stats; older saved shares still work without them. Self-hosters should deploy the updated Worker before running the new CLI, because older Workers reject unknown fields.

- Hours are **estimated**: consecutive event gaps of at most 15 minutes count; longer gaps contribute nothing. Aider history has no per-message timestamps, so Aider hours stay unknown.
- Claude input is `input_tokens + cache_creation_input_tokens`. Cache reads are reported separately and excluded from headline tokens. Codex and Gemini cached input is excluded too. Gemini output includes recorded thought tokens; overlapping `total`/tool subtotals are not added again. OpenCode adds fresh input plus cache writes, and output plus separately recorded reasoning; session-level cumulative totals are never added on top of message usage. Models are grouped into Claude, GPT, Gemini, and Other; shares use non-cache token counts.
- Dates, active-day streaks, months, and personas use local time. A session gets one persona vote, not one vote per verbose log line. The busiest day is the day with most sessions. Top month is by active time, then session count.
- The ring shows the top three model families at their actual percentages; any omitted remainder stays neutral. It is not renormalized into a decorative full circle. For example, 58.6% uses 58.6% of the circumference.
- I classify the first prompt into fixed keyword buckets in memory. Only the category survives. No raw prompt text is written to JSON, the card, or publish.
- Manual totals are self-reported. I do not invent dates, a streak, month, model, or persona for them. Mixed/partial log coverage is labeled; manual active days are not added to parsed days because they might overlap.
- Log formats change. Fixture tests do not prove every agent version works. Real Windows runs have verified Claude Code, Codex CLI, and OpenCode; Gemini CLI remains fixture-tested only.

## What I never do

No runtime network calls except a publish you confirm in a TTY by typing **yes**. Enter, `y`, and piped input do not publish. `--publish` still asks; `--no-publish` always wins. There are no update checks, telemetry, analytics, external fonts, background requests, or LLM calls. Installing npm dependencies is separate from running the CLI and may use the network.

Project names are left out of the card, stats JSON, and publish unless you pass `--show-projects`. Raw logs, prompts, paths, timestamps of individual events, and session IDs are never published. IL Co branding is always part of the card; there is no removal flag.

## Publishing and privacy

Confirmed publishes use the hosted service at <https://agentwrapped.ilconcetto.org>. No configuration is needed. Existing links and older CLI versions continue to work at <https://agentwrapped-cli.work-ilconcetto.workers.dev>; both hostnames serve the same Worker and stored shares. To self-host, deploy the included Worker and set `AGENTWRAPPED_URL=https://your-worker.workers.dev` to override the default. HTTPS is required except for localhost development. Rendering local cards never contacts the service.

Before the confirmation question I show the exact stats JSON. A publish sends only those stats and all three displayed PNGs, with this shape (PNGs shortened here):

```json
{
  "stats": {
    "year": 2026,
    "totalSessions": 30,
    "estimatedHours": 12,
    "modelSplit": [],
    "agentSplit": [{"name":"My agent (manual)","count":30,"percent":100}],
    "categories": {},
    "funLines": ["You spent 12 estimated hours with your coding agents this year"],
    "selfReported": true,
    "partialTokens": true,
    "partialHours": false
  },
  "cardPng": "BASE64_WIDE_PNG",
  "squarePng": "BASE64_SQUARE_PNG",
  "storyPng": "BASE64_STORY_PNG"
}
```

The fixed schema rejects unknown fields, long strings, invalid measurements, oversized bodies (600 KiB across all three cards), and cards without the expected PNG signature and per-format dimensions. Indexed PNG encoding keeps the full-resolution files within that budget; an oversized publish is refused locally without affecting the saved files. The Worker stores the payload for one year, a SHA-256 hash of the delete token, and a best-effort five-publishes-per-hour counter keyed by hashed IP. It never stores raw IPs itself. KV counters are not atomic abuse protection. Your hosting provider still receives normal HTTP connection metadata.

The CLI prints the page URL and a deletion command. Save it: I do not persist the delete token locally. It looks like:

```sh
curl -X DELETE 'https://your-worker.workers.dev/api/u/abcdefghij' \
  -H 'Authorization: Bearer YOUR_DELETE_TOKEN'
```

Published pages use the wide card first for Open Graph and Twitter, with square as an additional OG image for platforms that support it. The hero counts up over 1.2 seconds; stats reveal at 150 ms intervals. The story then moves through eras, an opt-in project tracklist, and up to two persona badges. The wildcard is the punchline; a final share row fades in afterward, with wide/square/story downloads, Copy link, and an opt-in Post on X intent containing the rounded hero stat and page URL. No X resources load until you click. The URL remains selectable if clipboard access or JavaScript is unavailable. Later sections reveal when they enter view. Reduced motion skips animation; JavaScript off or failing leaves every final stat readable. Fonts and scripts are inline, with no external requests. Deleting makes the page and all three PNG routes return 404, although platforms may retain cached link previews.

## The Wrapped layer, honestly counted

- Hero hours are rounded only for display. Terminal output and JSON keep the original one-decimal estimate.
- Task genres use only whole opening intent phrases from the first genuine user prompt, after removing system, command and pasted wrappers. Later bug words in a brief cannot override its opening. `other` never displays. A unique leader needs at least 40% of classified sessions and at least ten classified sessions in total. JSON and the terminal expose every bucket count, including `other`.
- Claude-Mem internal observer sessions are excluded only when their documented `.claude-mem/observer-sessions` cwd or unmistakable first-message observer bootstrap identifies them. An ordinary project named `observer-sessions`, or a prompt mentioning the plugin, is not enough. The terminal and JSON report the excluded count. Nested injected wrappers are skipped without swallowing the genuine user prompt that follows them.
- Genre names are Bug Hunt, The Great Cleanup, Greenfield Season, Trust Issues, The Paperwork Era, Pipeline Whisperer, and Pixel Pusher. No confident genre means no genre label.
- At most two badges, ordered by distinctiveness: Comeback Kid (30-day activity gap then seven consecutive days), Context Switcher (four projects in a day), Marathoner (one session over four estimated active hours), Loyalist (over 90% of observed model tokens), Sprinter (median under 20 minutes, at least five measured sessions), then the time-of-week persona. Manual aggregate totals never earn behavioral badges.
- One wildcard wins by its margin over the qualifying threshold: an uninterrupted run over four hours, four projects in a day, at least 20 hours with a loyal model, or at least 35% of session starts on one weekday with ten sessions. Model-hours count only measured sessions with exactly one observed family, never token-share multiplication. “Straight” requires an unbroken chain under the same 15-minute-gap rule; all hours remain estimates.
- Two or three deterministic headline variants per persona use a stable hash of non-private stats. They never invent commits or comparison rankings.
- `--show-projects` opts into top-five project basenames by session count. The card shows only the first anthem; the page has the numbered tracklist. Without the flag neither JSON nor publishing includes names.
- Project-count badges use private normalized directory digests, so different checkouts with the same basename remain distinct. Those digests and paths never enter stats JSON or publishing, including with `--show-projects`.
- Eras group consecutive session-start months with the same dominant genre, falling back to the leading token model. Gaps split runs. At least two distinct themes are needed; at most the three busiest runs appear, in calendar order. Monthly genre shares use classified sessions only; the ten-classified-session floor still applies across the year.
- “Models tried” counts distinct known model families observed in the selected year, even when token usage is unavailable; it is not a claim about lifetime first use. It hides below two. Unknown model names do not inflate the number. Token shares still use recorded usage only, and missing usage stays labeled partial.
- “Partial logs” means some session records lack usable timing or token usage, not that multiple agents were combined. Per-agent coverage counts in JSON and the partial terminal summary identify the missing records.

## Run the Worker locally

Workers KV is eventually consistent: a deletion can take about a minute or longer to reach every location. A successful DELETE is not an immediate global revocation guarantee; link-preview providers can retain cached images independently.

The CLI supports Node 20.9+. Worker development and deployment use the bundled current Wrangler and require **Node 22.12 or newer**; switch Node versions before running these commands.

```sh
npm run demo
npm run worker:dev
# In another terminal, while Wrangler is ready:
node scripts/check-worker.mjs
AGENTWRAPPED_URL=http://127.0.0.1:8787 node dist/cli.js --import test/fixtures/demo.json
```

The hosted Worker uses the `agentwrapped-shares` KV namespace. To deploy your own copy with a Cloudflare account and the free Workers/KV plans:

```sh
npx wrangler login
npx wrangler kv namespace create agentwrapped-shares --config worker/wrangler.toml
# Replace the checked-in production namespace id in worker/wrangler.toml with your own id.
# Remove the [[routes]] custom-domain block, or replace its pattern with a hostname you own.
# Keep workers_dev = true to use the default workers.dev address.
npx wrangler deploy --config worker/wrangler.toml
```

Check Cloudflare's current free-plan limits for your use. Namespace IDs are public identifiers, not credentials; no secrets are included. Worker observability is disabled in the supplied config.

## Add a parser

Add one file in `src/parsers/`, implementing `Parser` from `src/types.ts`: `name`, `detect(): Promise<boolean>`, and `parse({year}): AsyncIterable<Session>`. Register it with one line in `src/parsers/index.ts`. Use the shared streaming helpers, keep raw prompt text local to category counting, and add a small fake fixture plus parser test. The stats engine takes sessions and does not depend on agent file formats.

## Checks

```sh
npm test
npm run typecheck
npm run build
python scripts/check-consent.py
node scripts/check-worker.mjs    # needs local Wrangler above
npm pack --dry-run
```

The unit suite covers parsers, stats, schema, source-network restrictions, non-TTY consent, the rasterized 58.6% ring, inline-font integrity, animation counter bounds, and Worker publish/delete. The consent script exercises a real pseudo-terminal against a local capture server. `files` permits only `dist` and `assets`; npm also includes its standard package metadata, README, and license. Test fixtures, Worker source, and screenshots do not ship in the tarball.

The hosted Worker's landing page, publish, share page, three PNG routes, OG tags, and token-protected deletion have been verified live with synthetic stats. Actual Slack/iMessage unfurls remain unverified. The CLI has also run against real Claude Code, Codex CLI, and OpenCode logs on Windows. Do not confuse the fake screenshot above with real usage.

## License

MIT. Bundled Inter and Instrument Serif fonts use their included SIL Open Font Licenses.

Built by Vinith at [IL Co](https://ilco.ilconcetto.org).

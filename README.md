# agentwrapped-cli

I turn local coding-agent logs into a year-in-review card. I count sessions, prompts, tokens, estimated hours, and patterns. No LLM calls, paid APIs, or comparisons to other people.

`agentwrapped` was already taken on npm, so I chose **agentwrapped-cli**. This version is not published yet.

![The locked landscape card, made from fake fixture data](docs/card.png)

## Try it

Node 20 or newer:

```sh
# Once published:
npx agentwrapped-cli --square

# From this checkout today:
npm ci
npm run build
node dist/cli.js --import test/fixtures/demo.json --square --no-publish

# Or install the supplied tarball in an empty directory:
npm exec --package=/absolute/path/agentwrapped-cli-0.1.0.tgz -- agentwrapped-cli --manual
```

I write `agentwrapped-cli-2026.png`, `agentwrapped-cli-2026.json`, and, with `--square`, `agentwrapped-cli-2026-square.png` into the current directory. The landscape is 1600×900; the square is 1080×1080. I only open the image if you pass `--open`.

Run `agentwrapped-cli --help` for every flag. `--year 2025` changes the calendar year; 2026 is the default. `--json` puts stats on stdout and status messages on stderr. `--import file.json` uses only that file and does not scan your machine. `--no-publish` suppresses the publish question. Both executable names, `agentwrapped-cli` and `agentwrapped`, are included in the package.

## What I read

| Agent | Paths and counting rules |
| --- | --- |
| Claude Code | `~/.claude/projects/**/*.jsonl`, or `$CLAUDE_CONFIG_DIR/projects/**/*.jsonl` when configured. User messages count as prompts; assistant usage supplies tokens and model names. Message IDs are deduplicated; synthetic and sidechain rows are ignored. |
| Codex CLI | `~/.codex/sessions/**/*.jsonl` and optional `~/.codex/history.jsonl`, or the same paths under `$CODEX_HOME`. I read `session_meta`, `turn_context`, `event_msg/user_message`, and `event_msg/token_count`. Cumulative usage snapshots contribute only their deltas, not repeated totals. History supplies prompt counts only when rollout prompts are absent. |
| Aider | `.aider.chat.history.md` in the current directory and its parents; also `~/code`, `~/projects`, `~/dev`, `~/src`, and `~/Documents`, up to four levels deep. Add roots with repeatable `--aider-root /path`. I skip `.git`, `node_modules`, caches, virtual environments, `dist`, and `vendor`, and never follow symlinks. Chat-start headers delimit sessions, `####` lines count prompts, and token reports support `k` suffixes and commas. |
| Cursor | `--cursor` asks for dashboard sessions/requests, optional tokens, and active days. I do not read Cursor databases in v1. These totals are marked self-reported. |
| Other | `--manual` asks for an agent name, sessions, optional rough hours, and optional tokens. `--import file.json` accepts an array of session-like objects. |

JSONL and Markdown logs are read line by line. Bad JSON lines and unreadable files are skipped and counted, without printing their contents or paths. The generic import is a bounded array of at most 100,000 objects, not a streaming format.

An import can look like this; dates use your local timezone unless an offset is included:

```json
[{"agent":"My agent","start":"2026-10-01T22:00:00","end":"2026-10-01T22:10:00","activeMs":600000,"inputTokens":1000,"outputTokens":300,"models":{"claude-sonnet":1300},"promptCount":2}]
```

Optional `events` is an array of timestamp strings or `{ "timestamp": "..." }` objects. When present, I calculate active time from those events rather than trusting `activeMs`. Omit unknown measurements; I hide unavailable elements instead of inventing values. See the fake fixtures for more examples.

## What the numbers mean

- Hours are **estimated**: consecutive event gaps of at most 15 minutes count; longer gaps contribute nothing. Aider history has no per-message timestamps, so Aider hours stay unknown.
- Claude input is `input_tokens + cache_creation_input_tokens`. Cache reads are reported separately and excluded from headline tokens. Codex cached input is excluded too. Models are grouped into Claude, GPT, Gemini, and Other; shares use non-cache token counts.
- Dates, active-day streaks, months, and personas use local time. A session gets one persona vote, not one vote per verbose log line. The busiest day is the day with most sessions. Top month is by active time, then session count.
- The ring shows the top three model families at their actual percentages; any omitted remainder stays neutral. It is not renormalized into a decorative full circle. For example, 58.6% uses 58.6% of the circumference.
- I classify the first prompt into fixed keyword buckets in memory. Only the category survives. No raw prompt text is written to JSON, the card, or publish.
- Manual totals are self-reported. I do not invent dates, a streak, month, model, or persona for them. Mixed/partial log coverage is labeled; manual active days are not added to parsed days because they might overlap.
- Log formats change. Fixture tests do not prove every agent version works. This build machine had no real Claude or Codex logs, so real-user totals could not be checked here.

## What I never do

No runtime network calls except a publish you confirm in a TTY by typing **yes**. Enter, `y`, and piped input do not publish. `--publish` still asks; `--no-publish` always wins. There are no update checks, telemetry, analytics, external fonts, background requests, or LLM calls. Installing npm dependencies is separate from running the CLI and may use the network.

Project names are left out of the card, stats JSON, and publish unless you pass `--show-projects`. Raw logs, prompts, paths, timestamps of individual events, and session IDs are never published. IL Co branding is always part of the card; there is no removal flag.

## Publishing and privacy

No public service is configured. Set `AGENTWRAPPED_URL=https://your-worker.workers.dev` after deploying your own included Worker, or change `PUBLISH_URL` in `src/publish.ts`. HTTPS is required except for localhost development.

Before the confirmation question I show the exact stats JSON. A publish sends only those stats and the displayed PNG, with this shape (PNG shortened here):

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
  "cardPng": "BASE64_ENCODED_PNG"
}
```

The fixed schema rejects unknown fields, long strings, invalid measurements, oversized bodies (600 KiB), and cards without the expected PNG signature and dimensions. The Worker stores the payload for one year, a SHA-256 hash of the delete token, and a best-effort five-publishes-per-hour counter keyed by hashed IP. It never stores raw IPs itself. KV counters are not atomic abuse protection. Your hosting provider still receives normal HTTP connection metadata.

The CLI prints the page URL and a deletion command. Save it: I do not persist the delete token locally. It looks like:

```sh
curl -X DELETE 'https://your-worker.workers.dev/api/u/abcdefghij' \
  -H 'Authorization: Bearer YOUR_DELETE_TOKEN'
```

Published pages have absolute Open Graph images and Twitter large-image tags. The hero counts up over 1.2 seconds, stats reveal at 150 ms intervals, and the persona pill arrives last. Reduced motion skips animation; JavaScript off or failing leaves the final stats readable. Fonts and scripts are inline, with no external requests. Deleting makes both page and PNG return 404, although platforms may retain cached link previews.

## Run the Worker locally

Workers KV is eventually consistent: a deletion can take about a minute or longer to reach every location. A successful DELETE is not an immediate global revocation guarantee; link-preview providers can retain cached images independently.

The CLI supports Node 20+. Worker development and deployment use the bundled current Wrangler and require **Node 22.12 or newer**; switch Node versions before running these commands.

```sh
npm run demo
npm run worker:dev
# In another terminal, while Wrangler is ready:
node scripts/check-worker.mjs
AGENTWRAPPED_URL=http://127.0.0.1:8787 node dist/cli.js --import test/fixtures/demo.json
```

I have **not deployed** the Worker. To deploy it yourself with a Cloudflare account and the free Workers/KV plans:

```sh
npx wrangler login
npx wrangler kv namespace create WRAPPED --config worker/wrangler.toml
# Put the returned namespace id into worker/wrangler.toml, replacing the placeholder.
npx wrangler deploy --config worker/wrangler.toml
```

Check Cloudflare's current free-plan limits for your use. No secrets or real namespace IDs are included. Worker observability is disabled in the supplied config.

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

I have not verified live unfurls on Slack/iMessage, a deployed Worker, or a second operating system. Test with real logs on another machine before launch. Do not confuse the fake screenshot above with real usage.

## License

MIT. Bundled Inter and Instrument Serif fonts use their included SIL Open Font Licenses.

Built by Vinith at [IL Co](https://ilco.ilconcetto.org).

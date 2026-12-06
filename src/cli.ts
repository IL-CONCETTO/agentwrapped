#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { writeFile, readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout, stderr } from 'node:process';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP_NAME } from './brand.js';
import { registry, collect } from './parsers/index.js';
import { importSessions, manualSession } from './parsers/manual.js';
import { computeStats } from './stats.js';
import { renderCards } from './card.js';
import { localPage } from './pages.js';
import type { Stats } from './types.js';
import { GENRE_NAMES } from './categories.js';
import { modelExtremes } from './models.js';
import { estimatedTime, mannersScore, plural, runLength } from './design.js';

const HELP = `${APP_NAME} — your year with coding agents, counted locally

Usage: npx ${APP_NAME} [options]
  --year <year>        Calendar year (default: 2026)
  --import <file.json> Use only imported sessions; do not scan this machine
  --aider-root <dir>   Add an Aider search root (repeatable)
  --manual            Enter self-reported totals for another agent
  --cursor            Add self-reported Cursor dashboard totals (chats are read automatically)
  --square            Compatibility option; all three sizes are always written
  --show-projects     Include project basenames in card, JSON, and publish
  --no-publish        Never ask to publish
  --publish           Ask to publish; still requires typing yes in a TTY
  --json              Print stats JSON on stdout (messages on stderr)
  --no-open           Do not open the wrapped page in your browser
  --open              Open it even when not run in a terminal
  --help              Show help
  --version           Show version

No LLM, telemetry, or runtime network except a confirmed publish.
Publishing is optional; AGENTWRAPPED_URL overrides the hosted share service.
`;
export function summary(s: Stats): string {
  const out = [`${s.year} / ${s.totalSessions} sessions${s.selfReported ? ' (includes self-reported totals)' : ''}`];
  if (s.totalPrompts !== undefined) out.push(`${s.totalPrompts} prompts`);
  const time = s.estimatedHours === undefined ? undefined : estimatedTime(s.estimatedHours);
  if (time) out.push(`${time}${s.partialHours ? ' (partial logs)' : ''}`);
  if (s.totalTokens !== undefined) out.push(`Tokenmaxxing: ${s.totalTokens.toLocaleString('en-US')} tokens${s.partialTokens ? ' (partial logs)' : ''} — ${s.selfReported ? 'includes self-reported totals; cache inclusion not verified' : 'cache reads excluded'}`);
  for (const [key, label] of [['toolCalls', 'tool calls'], ['agentRuns', 'agent runs'], ['compactions', 'context compactions']] as const) if (s[key] !== undefined) out.push(`${s[key].toLocaleString('en-US')} ${s[key] === 1 ? label.slice(0, -1) : label}${s.partialActivity?.includes(key) ? ' (partial logs)' : ''}`);
  if (s.cacheReadTokens) out.push(`${s.cacheReadTokens.toLocaleString('en-US')} cache-read tokens (separate)`);
  if (s.apiCost) out.push(`API equivalent cost: $${s.apiCost.usd.toFixed(2)}${s.apiCost.partial ? ' (partial)' : ''} — list prices as of ${s.apiCost.pricedAt}, not what you paid`);
  if (s.cacheHit) out.push(`Cache hit rate: ${s.cacheHit.percent}%${s.cacheHit.partial ? ' (partial: only sessions that record cache reads)' : ''}`);
  const { most, least } = modelExtremes(s.modelUsage);
  if (most.length) out.push(`${most.length > 1 ? 'Joint most-used models' : 'Most-used model'}: ${most.map(m => m.name).join(', ')} / ${most[0]!.tokens.toLocaleString('en-US')} recorded tokens${most.length > 1 ? ' each' : ''}`);
  if (least.length) out.push(`${least.length > 1 ? 'Joint least-used models' : 'Least-used model'}: ${least.map(m => m.name).join(', ')} / ${least[0]!.tokens.toLocaleString('en-US')} recorded tokens${least.length > 1 ? ' each' : ''}`);
  if (most.length && !least.length) out.push(s.modelUsage!.length === 1 ? 'Only one named model has recorded token usage; no least-used comparison.' : 'All named models with recorded token usage are tied.');
  if (most.length) out.push('Model ranking uses recorded non-cache tokens only; missing usage is not zero.');
  if (s.agreement) out.push(`"You're absolutely right!": ${s.agreement.count} ${plural(s.agreement.count, 'time')} in ${s.agreement.replies.toLocaleString('en-US')} agent replies read${s.agreement.partial ? ' (partial: some agents record no reply text)' : ''}`);
  if (s.manners) { const score = mannersScore(s.manners); out.push(`Swear jar: ${s.manners.swears} ${plural(s.manners.swears, 'swear')} (${score.swears} per 100 prompts) / Politeness: ${score.polite} per 100 prompts (${s.manners.please} please, ${s.manners.thanks} thanks) in ${s.manners.prompts.toLocaleString('en-US')} prompts read${s.manners.partial ? ' (partial: some agents record no prompt text)' : ''}`); }
  if (s.activeDays !== undefined) out.push(`${s.activeDays} active days${s.selfReported ? ' (self-reported)' : ''}`);
  if (s.persona) out.push(s.persona);
  if (s.modelSplit[0]) out.push(`Your top artist: ${s.modelSplit[0].name} ${s.modelSplit[0].percent}%`);
  if (s.category) out.push(`Top genre: ${GENRE_NAMES[s.category] ?? s.category}`);
  out.push(`Genre distribution: ${Object.entries(s.categories).map(([name, count]) => `${name} ${count}`).join(' / ')}`);
  if (s.badges) out.push(`Badges: ${s.badges.join(' / ')}`);
  if (s.wildCard) out.push(s.wildCard);
  if (s.eraLine) out.push(s.eraLine);
  if (s.modelsTried) out.push(`You tried ${s.modelsTried} model families in ${s.year}.`);
  if (s.parallel) out.push(`Peak parallel agents: ${s.parallel.peak} / ${s.parallel.hours} hours with two or more running${s.parallel.partial ? ' (partial logs)' : ''}`);
  if (s.autonomousRun) out.push(`Longest autonomous run: ${runLength(s.autonomousRun.minutes)}${s.autonomousRun.partial ? ' (partial logs)' : ''}`);
  if (s.partialHours || s.partialTokens) for (const c of s.coverage ?? []) out.push(`${c.agent} coverage: ${c.timedRecords}/${c.records} timed session records; ${c.tokenRecords}/${c.records} with session token totals`);
  out.push(...s.funLines);
  if (s.topProjects) out.push(`Projects: ${s.topProjects.map(p => p.name).join(', ')}`);
  return out.join('\n');
}
async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    year: { type: 'string' }, import: { type: 'string' }, 'aider-root': { type: 'string', multiple: true },
    manual: { type: 'boolean' }, cursor: { type: 'boolean' }, square: { type: 'boolean' },
    'show-projects': { type: 'boolean' }, 'no-publish': { type: 'boolean' }, publish: { type: 'boolean' },
    json: { type: 'boolean' }, open: { type: 'boolean' }, 'no-open': { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
  } });
  if (values.help) { stdout.write(HELP); return; }
  if (values.version) { const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')); stdout.write(`${pkg.version}\n`); return; }
  const year = Number(values.year ?? 2026);
  if (!Number.isInteger(year) || year < 2000 || year > 9998) throw new Error('Year must be an integer from 2000 to 9998');
  const output = values.json ? stderr : stdout;
  const log = (s: string) => output.write(`${s}\n`);
  log('Everything runs on this machine. No network unless you choose to publish.');
  let interactive: ReturnType<typeof createInterface> | undefined;
  const tty = Boolean(stdin.isTTY && stdout.isTTY);
  const ask = async (q: string): Promise<string> => {
    if (!tty) throw new Error('Manual input requires a TTY; use --import for non-interactive input');
    interactive ??= createInterface({ input: stdin, output });
    return interactive.question(q);
  };
  try {
    const found = values.import ? { sessions: await importSessions(values.import), found: [], skippedLines: 0, unreadableFiles: 0, excludedBackgroundSessions: 0 } : await collect(registry(values['aider-root']), year);
    for (const p of found.found) log(`${p.name}: ${p.count} sessions found`);
    const sessions = found.sessions;
    if (values.manual) sessions.push(await manualSession(ask, year));
    if (values.cursor) sessions.push(await manualSession(ask, year, true));
    if (!sessions.length) {
      log('No sessions found for this year. Use --manual, --cursor, or --import file.json.');
      if (tty && !values.manual && !values.cursor) {
        const choice = (await ask('Enter totals? [m]anual / [c]ursor / [Enter] exit: ')).trim().toLowerCase();
        if (choice === 'm' || choice === 'c') sessions.push(await manualSession(ask, year, choice === 'c'));
      }
      if (!sessions.length) return;
    }
    const stats = computeStats(sessions, year, values['show-projects']);
    if (found.excludedBackgroundSessions) { stats.excludedBackgroundSessions = found.excludedBackgroundSessions; log(`Excluded ${found.excludedBackgroundSessions} background Claude-Mem observer sessions (not human coding sessions).`); }
    if (!stats.totalSessions) { log('No sessions in the selected year.'); return; }
    log(summary(stats));
    const stem = `agentwrapped-${year}`;
    const cards = await renderCards(stats);
    await writeFile(`${stem}.png`, cards.wide);
    await writeFile(`${stem}.json`, `${JSON.stringify(stats, null, 2)}\n`);
    await writeFile(`${stem}-square.png`, cards.square);
    await writeFile(`${stem}-story.png`, cards.story);
    await writeFile(`${stem}.html`, localPage(stats));
    log(`Page: ${path.resolve(`${stem}.html`)}`);
    log(`Card: ${path.resolve(`${stem}.png`)}`);
    log(`Square card: ${path.resolve(`${stem}-square.png`)}`);
    log(`Story card: ${path.resolve(`${stem}-story.png`)}`);
    log(`Stats: ${path.resolve(`${stem}.json`)}`);
    if (found.skippedLines) log(`Skipped ${found.skippedLines} unreadable lines`);
    if (found.unreadableFiles) log(`Skipped ${found.unreadableFiles} unreadable files`);
    if (values.json) stdout.write(`${JSON.stringify(stats, null, 2)}\n`);
    if (!values['no-open'] && (values.open || tty)) {
      log('Opening your wrapped page in the browser. It is a file on this machine; nothing was uploaded.');
      const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer.exe' : 'xdg-open';
      const page = path.resolve(`${stem}.html`);
      const child = spawn(cmd, [process.platform === 'win32' ? page : pathToFileURL(page).href], { detached: true, stdio: 'ignore', shell: false });
      child.on('error', () => log('Could not open your browser; open the page file yourself.')); child.unref();
    }
    if (!values['no-publish'] && tty) {
      log('\nExact stats JSON that would be sent (alongside all three PNGs shown above):');
      log(JSON.stringify(stats, null, 2));
      const consent = await ask('Publish a shareable page with link preview? Sends ONLY the stats and card shown above. [y/N] Type yes to confirm: ');
      if (consent.trim().toLowerCase() === 'yes') {
        const { publish, deleteCommand } = await import('./publish.js');
        const result = await publish(stats, cards);
        log(`Published: ${result.url}`); log(`Delete (save this token; it is not stored locally):\n${deleteCommand(result)}`);
      } else log('Not published.');
    } else if (values.publish && !values['no-publish']) log('Not published: non-interactive runs never publish.');
  } finally { interactive?.close(); }
}
main().catch(error => {
  // Parser and filesystem errors must never echo raw lines or private paths.
  const message = error instanceof Error && /^(Year must|Manual input|Could not read import|Import must|Invalid |Publishing |Publish |Worker |AGENTWRAPPED_URL)/.test(error.message) ? error.message : 'Could not finish. Check input permissions, arguments, and output directory.';
  stderr.write(`${APP_NAME}: ${message}\n`); process.exitCode = 1;
});

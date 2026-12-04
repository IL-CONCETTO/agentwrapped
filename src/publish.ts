import type { Stats } from './types.js';
import { MAX_BODY_BYTES, validPayload } from './schema.js';
import type { RenderedCards } from './card.js';

/** Hosted share service; AGENTWRAPPED_URL overrides this for self-hosting. */
export const PUBLISH_URL = 'https://agentwrapped-cli.work-ilconcetto.workers.dev';
export interface PublishResult { url: string; deleteToken: string }
export function endpoint(): string {
  const raw = process.env.AGENTWRAPPED_URL ?? PUBLISH_URL;
  if (!raw) throw new Error('Publishing is not configured. Set AGENTWRAPPED_URL to your Worker URL.');
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('AGENTWRAPPED_URL must be an HTTPS URL (or localhost HTTP for testing)'); }
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('AGENTWRAPPED_URL must be an HTTPS origin (or localhost HTTP for testing)');
  return url.origin;
}
/** Only the CLI calls this, after a TTY user types yes. No background calls. */
export async function publish(stats: Stats, cards: RenderedCards): Promise<PublishResult> {
  const origin = endpoint();
  const payload = { stats, cardPng: cards.wide.toString('base64'), squarePng: cards.square.toString('base64'), storyPng: cards.story.toString('base64') };
  if (!validPayload(payload)) throw new Error('Publish payload did not match the public stats schema');
  const body = JSON.stringify(payload);
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) throw new Error('Publish payload exceeds 600 KB; keep the card local');
  let response: Response;
  try {
    response = await fetch(`${origin}/api/publish`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, redirect: 'error', signal: AbortSignal.timeout(20000) });
  } catch { throw new Error('Publish request failed. Your local files are unchanged.'); }
  if (!response.ok) throw new Error(`Worker rejected publish (HTTP ${response.status})`);
  let result: PublishResult;
  try { result = await response.json() as PublishResult; } catch { throw new Error('Worker returned an invalid response'); }
  if (typeof result.url !== 'string' || typeof result.deleteToken !== 'string' || !/^[a-f0-9]{64}$/.test(result.deleteToken)) throw new Error('Worker returned an invalid response');
  const url = new URL(result.url);
  if (url.origin !== origin || !/^\/u\/[a-z0-9]{10}$/.test(url.pathname) || url.search || url.hash) throw new Error('Worker returned an invalid page URL');
  return result;
}
export function deleteCommand(result: PublishResult): string {
  const page = new URL(result.url);
  return `curl -X DELETE '${page.origin}/api${page.pathname}' -H 'Authorization: Bearer ${result.deleteToken}'`;
}

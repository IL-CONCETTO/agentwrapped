import { stripPromptWrappers } from './categories.js';
import type { Agreement, Manners } from './types.js';

/** Fixed lists, matched in memory. Only how often they matched is kept; never the words or the text. */
const AGREEMENT = /\byou(?:['’]re| are) absolutely right\b/gi;
const SWEARS = /\b(?:(?:mother)?fuck\w*|(?:bull|horse|dip)?shit\w*|god ?damn\w*|damn(?:ed|it)?|dammit|crap(?:py)?|bitch\w*|bastards?|(?:dumb|jack)?ass ?holes?|(?:dumb|jack)ass(?:es)?|piss(?:ed|ing)?|wtf|ffs|stfu|what the hell)\b/gi;
const PLEASE = /\b(?:please|pls|plz)\b/gi;
const THANKS = /\b(?:thanks|thank ?you|thx)\b/gi;
const matches = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;

/** One prompt a person typed; injected wrappers and pasted code blocks are not their words. Empty text was not read. */
export function promptTally(prompt: string): Manners | undefined {
  const text = stripPromptWrappers(prompt).replace(/```[\s\S]*?```/g, ' ');
  return text.trim() ? { prompts: 1, swears: matches(text, SWEARS), please: matches(text, PLEASE), thanks: matches(text, THANKS) } : undefined;
}
/** One agent reply with text; a reply that is only tool calls was not read. */
export function replyTally(reply: string): Agreement | undefined {
  return reply.trim() ? { replies: 1, count: matches(reply, AGREEMENT) } : undefined;
}
export function addTally<T extends Manners | Agreement>(total: T | undefined, next: T | undefined): T | undefined {
  if (!total || !next) return total ?? next;
  const sum = { ...total };
  for (const key of Object.keys(next) as (keyof T)[]) (sum[key] as number) += next[key] as number;
  return sum;
}

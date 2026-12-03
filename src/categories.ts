/** Ordered, start-anchored intent phrases. Whole words only; no scanning pasted briefs. */
export const BUCKETS = {
  'bug fix': /^(?:fix|bugs?|errors?|broken|failing|why is|debug)\b/i,
  refactor: /^(?:refactor|clean up|rename|split|reorganize)\b/i,
  tests: /^(?:tests?|testing|coverage|spec)\b/i,
  docs: /^(?:readme|docs|documentation|comment)\b/i,
  'config/devops': /^(?:deploy|ci|docker|env|config)\b/i,
  'UI/css': /^(?:css|style|layout|button|page look)\b/i,
  'new feature': /^(?:add|build|implement|create|make)\b/i,
};
export const GENRE_NAMES: Record<string, string> = {
  'bug fix': 'Bug Hunt', refactor: 'The Great Cleanup', 'new feature': 'Greenfield Season',
  tests: 'Trust Issues', docs: 'The Paperwork Era', 'config/devops': 'Pipeline Whisperer',
  'UI/css': 'Pixel Pusher',
};
/** Skip known injected blocks, including nested and truncated wrappers, without reading their intent. */
export function stripPromptWrappers(prompt: string): string {
  const wrapper = /^(?:system-reminder|command-message|command-name|command-args|local-command-stdout|local-command-caveat|ide_opened_file|ide_selection|user-prompt-submit-hook|pasted[^\s/>]*)$/i;
  const stack: string[] = [], parts: string[] = [];
  let cursor = 0;
  for (const tag of prompt.matchAll(/<(\/?)([\w-]+)(?:\s[^>]*?)?\s*\/?>/g)) {
    const name = tag[2]!.toLowerCase();
    if (!wrapper.test(name)) continue;
    if (!stack.length) parts.push(prompt.slice(cursor, tag.index));
    if (!tag[1] && !tag[0].endsWith('/>')) stack.push(name);
    else if (tag[1]) {
      const match = stack.lastIndexOf(name);
      if (match >= 0) stack.length = match;
    }
    cursor = tag.index! + tag[0].length;
  }
  if (!stack.length) parts.push(prompt.slice(cursor));
  return parts.join(' ');
}
/** Wrapper-only messages don't consume the session's first genuine user intent. */
export function categorize(prompt: string): string | undefined {
  const text = stripPromptWrappers(prompt)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[Pasted (?:text|code|image)[^\]]*\]/gi, ' ')
    .trim().replace(/^[#*\s-]+/, '');
  if (!text) return undefined;
  const opening = text.split(/\r?\n|[.!?](?:\s|$)/, 1)[0]!.slice(0, 240);
  return Object.entries(BUCKETS).find(([, pattern]) => pattern.test(opening))?.[0] ?? 'other';
}
/** Unknown intent is not a classified session. A tied leader is not a clear genre. */
export function dominantGenre(counts: Record<string, number>, minimum = 10): string | undefined {
  const ranked = Object.entries(counts).filter(([name]) => Object.hasOwn(GENRE_NAMES, name)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = ranked.reduce((sum, [, n]) => sum + n, 0), top = ranked[0];
  return top && total >= minimum && top[1] / total >= .4 && top[1] > (ranked[1]?.[1] ?? 0) ? top[0] : undefined;
}

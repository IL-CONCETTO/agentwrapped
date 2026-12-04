import type { ModelUsage } from './types.js';

/** Keep model identifiers, not arbitrary paths or imported free text. */
export function modelName(raw: string): string | undefined {
  const name = raw.toLowerCase().replace(/^(?:anthropic|openai|google|google-vertex|deepseek|qwen|moonshotai|z-ai|mistralai|x-ai|meta-llama)\//, '');
  return name.length <= 80 && /^[a-z0-9][a-z0-9._:-]*$/.test(name) && !/^(?:unknown|other|default|auto|none|null)$/.test(name) ? name : undefined;
}

export function modelExtremes(usage: ModelUsage[] = []): { most: ModelUsage[]; least: ModelUsage[] } {
  if (!usage.length) return { most: [], least: [] };
  const max = Math.max(...usage.map(m => m.tokens)), min = Math.min(...usage.map(m => m.tokens));
  return { most: usage.filter(m => m.tokens === max), least: min < max ? usage.filter(m => m.tokens === min) : [] };
}

export function modelLabel(models: ModelUsage[]): string {
  return models.length > 1 ? `${models[0]!.name} + ${models.length - 1} tied` : models[0]!.name;
}

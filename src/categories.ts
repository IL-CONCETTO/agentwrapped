export const BUCKETS = {
  'bug fix': /\b(bug|fix|broken|crash|error|debug|regression)\b/i,
  refactor: /\b(refactor|cleanup|restructure|simplify)\b/i,
  tests: /\b(test|tests|testing|spec|coverage)\b/i,
  docs: /\b(docs|documentation|readme|document)\b/i,
  'config/devops': /\b(config|deploy|docker|ci|pipeline|terraform|kubernetes)\b/i,
  'UI/css': /\b(css|ui|style|layout|design|button|responsive)\b/i,
  'data/sql': /\b(sql|database|query|dataset|migration|schema)\b/i,
  'new feature': /\b(add|build|create|implement|feature)\b/i,
};
export function categorize(prompt: string): string {
  return Object.entries(BUCKETS).find(([, re]) => re.test(prompt))?.[0] ?? 'other';
}

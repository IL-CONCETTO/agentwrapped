/** `prompt` marks a person's turn; only the flag is kept, never the text. */
export interface Event { timestamp: Date; prompt?: boolean }
/** Fixed-list match totals over the prompts whose text was read. */
export interface Manners { prompts: number; swears: number; please: number; thanks: number }
/** "You're absolutely right" matches over the agent replies whose text was read. */
export interface Agreement { replies: number; count: number }
/** One model's tokens by kind; `input` excludes cache reads and cache writes. */
export interface TokenUsage { input: number; output: number; cacheRead: number; cacheWrite: number }

export interface Session {
  agent: string;
  id: string;
  start: Date;
  end: Date;
  activeMs: number;
  inputTokens: number;
  outputTokens: number;
  /** Observed model names and non-cache usage; zero preserves a name without known usage. */
  models: Record<string, number>;
  /** Per-model tokens by kind, only where the log attributes them to a model. */
  usage?: Record<string, TokenUsage>;
  project?: string;
  /** Private directory digest for counting; never copied into public stats. */
  projectKey?: string;
  promptCount: number;
  /** A category key only. Parsers discard the raw first prompt immediately. */
  topicHint?: string;
  events?: Event[];
  cacheReadTokens?: number;
  tokensKnown?: boolean;
  timeKnown?: boolean;
  selfReported?: boolean;
  reportedSessions?: number;
  reportedActiveDays?: number;
  reportedTokens?: number;
  promptsKnown?: boolean;
  /** Totals only. Parsers discard prompt and reply text as soon as it is matched. */
  manners?: Manners;
  agreement?: Agreement;
  /** Counts of log records only. Undefined when the reader cannot confirm the agent records them; never zero by default. */
  toolCalls?: number;
  agentRuns?: number;
  compactions?: number;
}

export interface Diagnostics { skippedLines: number; unreadableFiles: number; excludedBackgroundSessions?: number }
export interface Parser {
  name: string;
  detect(): Promise<boolean>;
  parse(opts: { year: number }): AsyncIterable<Session>;
  diagnostics?: Diagnostics;
}

export interface Split { name: string; count: number; percent: number }
export interface ModelUsage { name: string; tokens: number }
export interface Era { startMonth: number; endMonth: number; theme: string; kind: 'genre' | 'model'; sessions: number }
export interface Stats {
  year: number;
  totalSessions: number;
  totalPrompts?: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  cacheReadTokens?: number;
  /** What the recorded tokens cost at API list prices of `pricedAt`; partial when some tokens have no price. */
  apiCost?: { usd: number; partial: boolean; pricedAt: string };
  /** Cache reads as a share of cache reads plus input, over sessions that record cache reads. */
  cacheHit?: { percent: number; partial: boolean };
  estimatedHours?: number;
  activeDays?: number;
  longestStreak?: number;
  busiestDay?: string;
  topMonth?: string;
  topProjects?: { name: string; sessions: number }[];
  modelSplit: Split[];
  /** Named models with positive, recorded non-cache usage; never inferred from settings. */
  modelUsage?: ModelUsage[];
  agentSplit: Split[];
  dayOfWeek?: number[];
  hourOfDay?: number[];
  persona?: string;
  badges?: string[];
  wildCard?: string;
  eras?: Era[];
  eraLine?: string;
  modelsTried?: number;
  /** Most sessions with an event in one 5-minute window, and the hours of windows holding two or more. */
  parallel?: { peak: number; hours: number; partial: boolean };
  /** Longest stretch of agent events after one prompt, with no gap over 15 minutes. */
  autonomousRun?: { minutes: number; partial: boolean };
  excludedBackgroundSessions?: number;
  coverage?: { agent: string; records: number; timedRecords: number; tokenRecords: number }[];
  /** `partial`: an agent in this year recorded no text to match, so its share is unknown, not zero. */
  manners?: Manners & { partial: boolean };
  agreement?: Agreement & { partial: boolean };
  category?: string;
  categories: Record<string, number>;
  funLines: string[];
  selfReported: boolean;
  partialTokens: boolean;
  partialHours: boolean;
  /** Tool-call, sub-agent launch and context-compaction records; each is absent when no reader recorded it. */
  toolCalls?: number;
  agentRuns?: number;
  compactions?: number;
  /** The counts above that some sessions' logs did not record. */
  partialActivity?: ('toolCalls' | 'agentRuns' | 'compactions')[];
}

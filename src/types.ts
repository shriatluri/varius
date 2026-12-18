export type Model = 'sonnet' | 'haiku' | 'opus';
export type Trigger = 'schedule' | 'slack';

export interface AgentSchedule {
  /** Path to the scheduled prompt, relative to the agent dir (e.g. "prompts/daily.md"). */
  prompt: string;
  /** systemd OnCalendar syntax — materialized into a timer drop-in by scripts/sync-units.sh. */
  onCalendar: string;
}

export interface AgentManifest {
  id: string;
  name: string;
  /** Slack channel ID (C…), not #name. One channel = one agent. */
  channel: string;
  model: Model;
  /** Does it respond to Slack messages? */
  interactive: boolean;
  /** Includes MCP entries (mcp__<server> or full tool names) — unlisted tools are silently denied in -p mode. */
  allowedTools: string[];
  /**
   * Built-in tools to load, passed as `--tools`. Omit for the full default set.
   * Unlike allowedTools (permission only), this keeps unused tool definitions
   * out of the context window. MCP tools are scoped by .mcp.json, not this.
   */
  tools?: string[];
  /**
   * File (relative to the agent dir) that replaces Claude Code's coding-oriented
   * default system prompt via `--system-prompt-file`. CLAUDE.md, the date, and
   * cwd are still injected. Omit for coding agents to keep the default.
   */
  systemPrompt?: string;
  maxTurns: number;
  /**
   * Hard ceiling on API spend per run, passed to `claude -p --max-budget-usd`.
   * This is the real cap: CLI 2.1.197 has no `--max-turns` flag, so turn count
   * is unbounded — budget is the only lever that actually stops a runaway run.
   * Optional; falls back to DEFAULT_BUDGET_USD in the runner.
   */
  maxBudgetUsd?: number;
  timeoutSec: number;
  /** Attach Merge/Deny buttons when a reply contains a GitHub PR URL (coding agents). */
  prReview?: boolean;
  schedule?: AgentSchedule;
}

export interface Agent {
  manifest: AgentManifest;
  /** Absolute path to the agent folder; becomes cwd for claude -p. */
  dir: string;
}

/** Shape of `claude -p --output-format json` stdout. */
export interface ClaudeResult {
  result: string;
  session_id: string;
  total_cost_usd: number;
  duration_ms: number;
  num_turns: number;
  is_error?: boolean;
}

/** One line of runs.jsonl. */
export interface RunRecord {
  ts: string;
  agent: string;
  trigger: Trigger;
  status: 'ok' | 'error' | 'skipped';
  cost_usd?: number;
  turns?: number;
  ms?: number;
  error?: string;
}

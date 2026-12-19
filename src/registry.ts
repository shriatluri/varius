import * as fs from 'node:fs';
import * as path from 'node:path';
import { AGENTS_DIR, BRAIN_INDEX, BRAIN_INDEX_MAX_LINES, MEMORY_FILE, MEMORY_MAX_LINES } from './paths';
import { Agent, AgentManifest } from './types';
const ID_RE = /^[a-z][a-z0-9-]*$/;

function validate(manifest: AgentManifest, dir: string): string | null {
  const id = path.basename(dir);
  if (manifest.id !== id) return `id "${manifest.id}" != folder name "${id}"`;
  if (!ID_RE.test(manifest.id)) return `id must be lowercase-hyphen`;
  if (!manifest.channel?.startsWith('C')) return `channel must be a Slack channel ID (C…)`;
  if (!['sonnet', 'haiku', 'opus'].includes(manifest.model)) return `bad model "${manifest.model}"`;
  if (!Array.isArray(manifest.allowedTools)) return `allowedTools must be an array`;
  if (manifest.tools !== undefined) {
    if (!Array.isArray(manifest.tools) || !manifest.tools.every((t) => typeof t === 'string'))
      return `tools must be an array of strings`;
    // A built-in allowlisted but not loaded is silently unavailable in -p mode.
    const unloaded = manifest.allowedTools
      .filter((r) => !r.startsWith('mcp__'))
      .map((r) => r.split('(')[0])
      .filter((name) => !manifest.tools!.includes(name));
    if (unloaded.length) return `allowedTools names built-ins missing from tools: ${[...new Set(unloaded)].join(', ')}`;
  }
  if (manifest.systemPrompt !== undefined && !fs.existsSync(path.join(dir, manifest.systemPrompt)))
    return `systemPrompt "${manifest.systemPrompt}" not found`;
  if (!Number.isInteger(manifest.maxTurns) || manifest.maxTurns < 1) return `maxTurns required`;
  if (manifest.maxBudgetUsd !== undefined && !(manifest.maxBudgetUsd > 0)) return `maxBudgetUsd must be > 0`;
  if (!Number.isInteger(manifest.timeoutSec) || manifest.timeoutSec < 1) return `timeoutSec required`;
  if (manifest.schedule && !fs.existsSync(path.join(dir, manifest.schedule.prompt)))
    return `schedule.prompt "${manifest.schedule.prompt}" not found`;
  if (!fs.existsSync(path.join(dir, 'CLAUDE.md'))) return `CLAUDE.md missing`;
  return null;
}

function lineCount(file: string): number {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trimEnd().split('\n').length : 0;
}

// Memory and the brain index load into every run, so growth is a per-run tax.
// Warn rather than reject: an oversized file still works, it just costs more.
function warnOversized(agent: Agent): void {
  const lines = lineCount(path.join(agent.dir, MEMORY_FILE));
  if (lines > MEMORY_MAX_LINES)
    console.error(`registry: warning: ${agent.manifest.id}/${MEMORY_FILE} is ${lines} lines (> ${MEMORY_MAX_LINES}); prune it`);
}

export class Registry {
  private byIdMap = new Map<string, Agent>();
  private byChannelMap = new Map<string, Agent>();

  constructor(private root = AGENTS_DIR) {
    this.reload();
  }

  reload(): void {
    this.byIdMap.clear();
    this.byChannelMap.clear();
    if (!fs.existsSync(this.root)) return;
    for (const entry of fs.readdirSync(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
      const dir = path.join(this.root, entry.name);
      const manifestPath = path.join(dir, 'agent.json');
      if (!fs.existsSync(manifestPath)) continue;
      let manifest: AgentManifest;
      try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      } catch (e) {
        console.error(`registry: skipping ${entry.name}: unparseable agent.json (${e})`);
        continue;
      }
      const problem = validate(manifest, dir);
      if (problem) {
        console.error(`registry: skipping ${entry.name}: ${problem}`);
        continue;
      }
      const agent: Agent = { manifest, dir };
      warnOversized(agent);
      this.byIdMap.set(manifest.id, agent);
      this.byChannelMap.set(manifest.channel, agent);
    }
    const brainLines = lineCount(BRAIN_INDEX);
    if (brainLines > BRAIN_INDEX_MAX_LINES)
      console.error(`registry: warning: BRAIN.md is ${brainLines} lines (> ${BRAIN_INDEX_MAX_LINES}); prune or split it`);
    console.error(`registry: ${this.byIdMap.size} agent(s) loaded`);
  }

  byId(id: string): Agent | undefined {
    return this.byIdMap.get(id);
  }

  byChannel(channel: string): Agent | undefined {
    return this.byChannelMap.get(channel);
  }

  all(): Agent[] {
    return [...this.byIdMap.values()];
  }
}

export function loadRegistry(root?: string): Registry {
  return new Registry(root);
}

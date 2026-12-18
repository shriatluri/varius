import * as path from 'node:path';

/**
 * Root that holds `agents/` and `brain/`. Defaults to the repo, so a fresh
 * clone works unchanged; point it at a separate (private) checkout to keep
 * your agents and personal facts out of this repo (architecture.md §4).
 */
export const VARIUS_HOME = path.resolve(process.env.VARIUS_HOME || path.resolve(__dirname, '..'));
export const AGENTS_DIR = path.join(VARIUS_HOME, 'agents');
export const BRAIN_DIR = path.join(VARIUS_HOME, 'brain');
export const BRAIN_INDEX = path.join(BRAIN_DIR, 'BRAIN.md');

/** Per-agent durable memory, rewritten in place by the agent (§7). */
export const MEMORY_FILE = 'MEMORY.md';

/** Past these, the always-loaded tier is too big: prune by hand. */
export const MEMORY_MAX_LINES = 150;
export const BRAIN_INDEX_MAX_LINES = 60;

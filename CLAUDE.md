# CLAUDE.md

Read `architecture.md` before changing anything — it is the root reference for
this repo. An agent is a folder, not code; if a change special-cases an agent
by name in `src/`, the design is wrong.

## Done means `npm run check` passes

Typecheck, the `test/` suite and `bash -n` on scripts. Tests run the runner
against `test/fake-claude.sh` (via `VARIUS_CLAUDE_BIN`), never the real CLI.
A change to how `claude` is spawned or parsed gets a fake-CLI mode and a test.

## Operational gotchas

- `flock(1)` is Linux-only. The runner skips locking on macOS — fine for local
  dev, but concurrency guarantees only hold on the VPS.
- `claude` CLI flags drift between versions. Verified on 2.1.197: `--resume`,
  `--allowedTools`, `--output-format`, `--max-budget-usd`. Re-check after CLI
  updates.
- There is no `--max-turns` flag; the CLI silently ignores it. Runs are capped
  by `--max-budget-usd` (manifest `maxBudgetUsd`, default $1.50) and
  `timeoutSec`. The runner reads `stream-json` (which needs `--verbose` under
  `-p`) and kills the process group on the `result` event, since the CLI can
  outlive a finished run by over an hour.
- Never `--continue`. Scheduled runs are always fresh; interactive runs resume
  via `threads.json` (`thread_ts → session_id`). See architecture.md §6.
- MCP tools must appear in `allowedTools` (`mcp__<server>` or full names) —
  in `-p` mode unlisted tools are silently denied, not errored.
- Never post raw stderr to Slack. One-line summary in-channel, detail in
  `journalctl`.
- Permission rules: `Write(path)` rules are accepted but never consulted —
  `Edit(path)` governs all file-editing tools. Compound Bash commands are
  checked per segment.
- Relative path rules anchor to the session's *current* cwd — a persisted
  `cd` (via `Bash(cd *)`) silently re-anchors them and every file rule stops
  matching. The runner absolutizes file rules against the agent dir at spawn
  time; keep manifest rules relative so folders stay portable across boxes.
- The CLI blocks `cd X && git …` (hook-safety guard) even when both segments
  are allowlisted. Agents must use `git -C <dir>` instead.
- Bare `Write` in `allowedTools` only covers *creating* files. Appending or
  overwriting an existing file goes through the **Edit** tool — a note-writing
  agent without `Edit` works on day one, then gets denied once its NOTES.md
  exists.
- SIGHUP does not hot-reload the bridge: it kills the `npx` wrapper and
  `Restart=always` brings it back in ~5s with a fresh registry. "Reload" is a
  brief restart in practice; fine at this scale.
- Nothing root runs may live in `/srv/fleet`: it is fleet-writable (agents,
  `git push`), so that is a fleet → root escalation. The watchdog runs a
  root-owned copy at `/usr/local/sbin/fleet-watchdog` and reads `.env` as
  data, never `source`. Re-install it by hand after editing the script.
- Deploying to the VPS is `git push vps main` (`/srv/fleet` has
  `receive.denyCurrentBranch=updateInstead`). Agent folders and `.env` are
  gitignored and travel by hand — see docs/SETUP.md §3.

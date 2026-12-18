#!/usr/bin/env bash
# Scaffold a new agent folder from the committed example.
set -euo pipefail

id="${1:?usage: new-agent.sh <id>   (lowercase, hyphens, no underscores)}"
[[ "$id" =~ ^[a-z][a-z0-9-]*$ ]] || { echo "id must be lowercase-hyphen: $id" >&2; exit 1; }

root="$(cd "$(dirname "$0")/.." && pwd)"
# Agents live under VARIUS_HOME (default: this repo); read it from .env if unset.
if [[ -z "${VARIUS_HOME:-}" && -f "$root/.env" ]]; then
  VARIUS_HOME="$(sed -n 's/^VARIUS_HOME=//p' "$root/.env" | tail -n1)"
fi
home="${VARIUS_HOME:-$root}"
src="$root/examples/news"
dest="$home/agents/$id"
[[ -e "$dest" ]] && { echo "$dest already exists" >&2; exit 1; }

mkdir -p "$home/agents"
cp -R "$src" "$dest"
cp "$root/defaults/SYSTEM.md" "$dest/SYSTEM.md"
# Stamp the id and the default frame; load only the allowlisted built-ins.
node -e '
  const fs = require("fs"), [file, id] = process.argv.slice(1);
  const m = JSON.parse(fs.readFileSync(file, "utf8"));
  m.id = id;
  m.systemPrompt = "SYSTEM.md";
  m.tools ??= [...new Set(m.allowedTools.filter((r) => !r.startsWith("mcp__")).map((r) => r.split("(")[0]))];
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + "\n");
' "$dest/agent.json" "$id"

cat <<EOF
Scaffolded $dest. Now:
  1. Edit agent.json: name, channel ID (create #$id, invite the bot), model, allowedTools + tools, schedule
  2. Rewrite CLAUDE.md for its role (SYSTEM.md is the shared frame; edit only to override it)
  3. If scheduled: edit prompts/daily.md, then run scripts/sync-units.sh on the VPS
Convention: folder = id = #$id = fleet-agent@$id (architecture.md §5).
EOF

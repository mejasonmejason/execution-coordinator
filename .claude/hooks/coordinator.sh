#!/usr/bin/env bash
# Runs one execution-coordinator hook (session-start, stop or the merge gate) from wherever the skill is installed.
# Usage, from .claude/settings.json or .codex/hooks.json: coordinator.sh <session-start|stop|gate>
# The hook reads the harness JSON on stdin; this script passes stdin through untouched.
# Search order: $COORD_SKILL_DIR, this repo if it is the skill itself, ~/.claude/skills,
# claude.ai synced skills and plugins (cloud sessions), ~/.agents/skills (Codex). The first copy that ships the
# requested hook wins. A replaced plugin can stay on disk beside its successor, whose folder ends in ~g2, ~g3 and
# so on, so the highest number wins. With no copy installed, session-start and stop exit 0, so a session never breaks, and
# gate exits 2 on a merge, because nothing can check it. A command that names no merge passes.
# session-start and stop print nothing unless <repo>/.coordinator/status.json shows a coordination in progress.
set -u
case "${1:-}" in
  session-start) file=session-start.sh ;;
  stop) file=claude-stop-hook.sh ;;
  gate) file=claude-merge-gate.sh ;;
  *) input=$(cat)
     echo "[coordinator.sh] unknown argument '${1:-}': use session-start, stop or gate." >&2
     # A mistyped `gate` must not let a merge through. On other events exit 2 could trap the session, so exit 1 there.
     grep -Eq '"hook_event_name"[[:space:]]*:[[:space:]]*"PreToolUse"' <<<"$input" && exit 2
     exit 1 ;;
esac
root=$(git rev-parse --show-toplevel 2>/dev/null || true)
plugin='' newest=0
for dir in "${HOME:-}"/.claude/plugins/synced/*/*/skills/execution-coordinator; do
  n=${dir%/skills/*}; n=${n##*~g}
  case $n in ''|*[!0-9]*) n=1 ;; esac
  [ -f "$dir/hooks/$file" ] && [ "$n" -gt "$newest" ] && newest=$n plugin=$dir
done
for dir in "${COORD_SKILL_DIR:-}" "$root" "${HOME:-}/.claude/skills/execution-coordinator" \
           "${HOME:-}"/.claude/skills/synced/*/execution-coordinator "$plugin" "${HOME:-}/.agents/skills/execution-coordinator"; do
  [ -n "$dir" ] && [ -f "$dir/hooks/$file" ] && grep -qs '^name: execution-coordinator$' "$dir/SKILL.md" \
    && exec bash "$dir/hooks/$file"
done
input=$(cat)
[ "$1" = gate ] || exit 0
# No gate to run, so nothing can check a merge: block a command that names one, `gh .. pr [flags] merge` or a REST
# pulls/N/merge path. This reads text only, so a read of that path, --disable-auto and quoted merge text block too.
verdict=$(jq -r '(.tool_input.command // "") | if type == "array" then join(" ") else tostring end
  | gsub("\n"; " ") | gsub("[\\\\\"\u0027]"; "")
  | if (test("\\bgh\\b|[$`]") and test("(^|[^\\w.-])pr\\s+(merge|[-0-9<>&].*\\smerge)(?![\\w-])"))
      or test("pulls/.*/merge(-async)?(?![\\w-])") then "merge" else "none" end' <<<"$input" 2>/dev/null) || verdict=unreadable
# No jq, or input that is not JSON: any "merge" from the command field on blocks.
[ "$verdict" = unreadable ] && [[ "${input#*\"command\"}" == *merge* ]] && verdict=merge
[ "$verdict" = merge ] || exit 0
echo "[merge gate] Merge blocked: no copy of the execution-coordinator skill was found, so READY cannot be checked. Install the skill or set COORD_SKILL_DIR to its folder, then retry. Do not merge by another path." >&2
exit 2

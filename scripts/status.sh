#!/usr/bin/env bash
# Keep-alive status and dispatch records for execution-coordinator.
#   status.sh set <active|waiting|human-gate|done> "<next action>" [--recheck MINUTES] [--busy MINUTES]
#                                           done is refused (exit 1) while a workstream is open (scripts/workstream.sh)
#   status.sh get
#   status.sh dispatch                      list dispatch records
#   status.sh dispatch <key> [--state running|awaiting-acceptance|accepted|rejected|abandoned]
#       [--worktree DIR] [--paths "a/**,b/*.ts"] [--branch B] [--base-sha S] [--run-id R] [--pr URL] [--note T]
# Writes <git root>/.coordinator/status.json (git-ignored). Refuses $HOME and non-git directories.
# --busy N sets busy_until N minutes ahead (0 clears): the Stop hook and the sweeper stand down until then.
# owner_session is the session id of the nearest claude or codex ancestor process ($CLAUDE_CODE_SESSION_ID or
# $CODEX_THREAD_ID), because a child inherits its parent's variable. $COORD_SESSION_ID overrides it. The Stop hook
# only blocks that session.
# A new dispatch records base_sha (HEAD of its worktree) and branch. The move into `--state accepted` is refused
# (exit 4) unless `ready.sh --key <key>` recorded a clean READY verdict for this key: ok, no blockers, not
# --allow-pending, on the dispatch's current pr, paths and run_id, and on the PR's current head and base. The
# dispatch needs a --paths scope. status.sh reads the PR with REST (`gh api repos/O/R/pulls/N`), refuses a PR closed
# without merging, and reads the reviews, review dismissals, check runs and statuses of that head (four more REST
# reads, paginated): one that can turn a pass and is at or after the verdict time refuses (see below).
# A pr, paths or run_id change clears the verdict. PR forms (URL, owner/repo#N) and path order are normalized
# first. --branch, --worktree, --base-sha and --note never clear it. On an accepted dispatch the gate does not
# run again, and pr, paths and run_id changes are refused unless --state moves it out of accepted.
# Writes hold a lock file (.coordinator/.lock). A dispatch update that finds the record changed since it
# read it exits 5 ("dispatch changed; retry"). COORD_LOCK_TRIES sets the lock wait in 0.1s tries (default 100;
# 0 means one try). A lock still held after that is reported as held (exit 1); removing it is safe only when no writer is running.
set -euo pipefail

root=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "status.sh: not inside a git repository" >&2; exit 2; }
home_real=$(cd "$HOME" 2>/dev/null && pwd -P || echo "$HOME")
{ [ "$root" = "$HOME" ] || [ "$root" = "$home_real" ]; } && { echo "status.sh: refusing to write in \$HOME" >&2; exit 2; }
dir="$root/.coordinator"
file="$dir/status.json"
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)

# Session id of the agent that runs this script. The nearest claude or codex ancestor decides which variable is
# its own; the other one can be inherited from a parent agent. With no such ancestor, Claude's id comes first.
session_id() {
  [ -n "${COORD_SESSION_ID:-}" ] && { echo "$COORD_SESSION_ID"; return; }
  local pid=$PPID comm i
  for i in $(seq 1 30); do
    comm=$(ps -o comm= -p "$pid" 2>/dev/null) || break
    comm=${comm##*/}  # macOS prints the full path, Linux the bare name
    case "$comm" in
      codex*) [ -n "${CODEX_THREAD_ID:-}" ] && { echo "$CODEX_THREAD_ID"; return; }; break;;
      claude*) [ -n "${CLAUDE_CODE_SESSION_ID:-}" ] && { echo "$CLAUDE_CODE_SESSION_ID"; return; }; break;;
    esac
    pid=$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')
    [ "${pid:-0}" -gt 1 ] || break
  done
  echo "${CLAUDE_CODE_SESSION_ID:-${CODEX_THREAD_ID:-}}"
}
current() { if [ -f "$file" ]; then cat "$file"; else echo '{}'; fi; }
# Lock: a file the shell creates with noclobber, which opens it with O_EXCL, so one process wins (no flock on macOS).
# Not mkdir: the Rust coreutils in Ubuntu 25.10 and later let two mkdir calls both succeed (#121). A write
# holds it for milliseconds, so a lock that outlasts
# COORD_LOCK_TRIES tries of 0.1s (default 100; 0 means one try) is held by a slow writer or left by a stopped process.
# Keep these lines the same in status.sh and ready.sh.
locked="" tmp=""
lock() {
  local i=0; [ -w "$dir" ] || { echo "${0##*/}: cannot lock: $dir is not writable" >&2; return 1; }
  until (set -C; : > "$dir/.lock") 2>/dev/null; do
    i=$((i + 1)); [ "$i" -lt "${COORD_LOCK_TRIES:-100}" ] || { echo "${0##*/}: .coordinator/.lock is still held (a stopped process may have left it); if no status.sh or ready.sh is running, remove it (rm -r .coordinator/.lock) and retry" >&2; return 1; }
    sleep 0.1
  done; locked=1
}
unlock() { [ -z "$locked" ] || rm -f "$dir/.lock"; locked=""; }
trap '[ -z "$tmp" ] || rm -f "$tmp" "$tmp.err"; unlock' EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
# Atomic write under the lock: jq program and args, applied to the current file. Returns 1 when the lock is not
# taken, 5 when the program halts with code 10 (the record changed), 2 for any other jq error.
write() {
  mkdir -p "$dir"
  [ -f "$dir/.gitignore" ] || printf '*\n' > "$dir/.gitignore"
  lock || return 1
  tmp=$(mktemp "$dir/.status.XXXXXX") || { tmp=""; unlock; return 1; }
  local rc=0; current | jq "$@" > "$tmp" 2> "$tmp.err" || rc=$?
  if [ "$rc" -eq 0 ] && [ ! -s "$tmp" ]; then damaged; rc=2   # jq reads an empty file as no input: no output, exit 0
  elif [ "$rc" -eq 0 ]; then mv "$tmp" "$file" || { echo "status.sh: could not replace $file" >&2; rc=2; }; else sed 's/^jq: error (at [^)]*): /status.sh: /' "$tmp.err" >&2; fi
  rm -f "$tmp" "$tmp.err"; tmp=""; unlock
  case "$rc" in 0) return 0;; 10) return 5;; *) return 2;; esac
}
damaged() { echo "status.sh: $file is empty or damaged, so nothing was written. Look at it, restore it from the ledger or delete it, then retry" >&2; }
case "${1:-}" in set|dispatch)
  if [ -f "$file" ] && ! jq -es 'length == 1 and (.[0] | type == "object")' "$file" >/dev/null 2>&1; then damaged; exit 2; fi;;
esac
need() { [ "$1" -ge 2 ] || { echo "status.sh: $2 needs a value" >&2; exit 2; }; }

case "${1:-}" in
  get)
    [ -f "$file" ] && cat "$file" || echo '{"state":"none"}'
    ;;
  set)
    state="${2:-}"; next="${3:-}"; shift 3 || true
    case "$state" in active|waiting|human-gate|done) ;; *) echo "status.sh: state must be active|waiting|human-gate|done" >&2; exit 2;; esac
    [ -n "$next" ] || { echo "status.sh: next action required" >&2; exit 2; }
    if [ "$state" = done ]; then
      # A workstream is not finished because its tasks ran out (references/workstreams.md). While one is open, the
      # session is waiting or has a next task to propose; it is not done.
      open_ws=$(for f in "$dir"/workstreams/*.json; do if [ -f "$f" ]; then
        # An empty or damaged file may be an open stream, so it counts as one.
        jq -ers 'if length == 1 and (.[0] | type == "object" and has("slug")) then .[0] | if .state == "open" then .slug else "" end else error("damaged") end' "$f" 2>/dev/null || echo "$(basename "$f" .json) (damaged file)"; fi; done | sed '/^$/d' | paste -sd, -)
      [ -z "$open_ws" ] || { echo "status.sh: open workstream(s): $open_ws. Propose their next tasks, or set waiting with the next check. Only a closed or paused workstream lets the session be done." >&2; exit 1; }
    fi
    recheck=10; busy=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --recheck) need $# "$1"; recheck="$2"; shift 2;;
        --busy) need $# "$1"; busy="$2"; shift 2;;
        *) echo "status.sh: unknown flag $1" >&2; exit 2;;
      esac
    done
    [[ "$recheck" =~ ^[0-9]+$ ]] || { echo "status.sh: --recheck takes whole minutes" >&2; exit 2; }
    [ -z "$busy" ] || [[ "$busy" =~ ^[0-9]+$ ]] || { echo "status.sh: --busy takes whole minutes (0 clears)" >&2; exit 2; }
    head=$(git -C "$root" rev-parse --short HEAD 2>/dev/null || echo none)
    write --arg s "$state" --arg n "$next" --argjson r "$recheck" --arg h "$head" \
          --arg o "${AGENT_SESSION_NAME:-}" --arg os "$(session_id)" --arg t "$now" --arg b "$busy" '
      . + {state:$s, next_action:$n, recheck_minutes:$r, head:$h, owner:$o, updated_at:$t}
      | if $os != "" then .owner_session = $os else del(.owner_session) end
      | if $b == "" then . elif ($b|tonumber) > 0 then .busy_until = (now + ($b|tonumber) * 60 | floor | todate) else del(.busy_until) end
      | if (.busy_until // "") != "" and .busy_until <= $t then del(.busy_until) else . end'
    rm -f "$dir/stop-count"
    busy_until=$(jq -r '.busy_until // empty' "$file")
    echo "status: $state -> $file${busy_until:+ (busy until $busy_until)}"
    ;;
  dispatch)
    shift
    if [ $# -eq 0 ]; then current | jq '.dispatches // {}'; exit 0; fi
    key="$1"; shift
    case "$key" in -*|"") echo "status.sh: dispatch needs a key first" >&2; exit 2;; esac
    dstate="" wt="" paths="" branch="" base="" run="" pr="" note=""
    while [ $# -gt 0 ]; do
      need $# "$1"
      case "$1" in
        --state) dstate="$2";; --worktree) wt="$2";; --paths) paths="$2";; --branch) branch="$2";;
        --base-sha) base="$2";; --run-id) run="$2";; --pr) pr="$2";; --note) note="$2";;
        *) echo "status.sh: unknown flag $1" >&2; exit 2;;
      esac
      shift 2
    done
    case "$dstate" in ""|running|awaiting-acceptance|accepted|rejected|abandoned) ;;
      *) echo "status.sh: --state must be running|awaiting-acceptance|accepted|rejected|abandoned" >&2; exit 2;; esac
    prev=$(current | jq -c --arg k "$key" '.dispatches[$k] // empty')
    pj="$prev"; [ -n "$pj" ] || pj='{}'
    [ -n "$wt" ] || wt=$(jq -r '.worktree // empty' <<<"$pj")
    gitdir="${wt:-$root}"
    if [ -z "$prev" ]; then
      [ -n "$base" ] || base=$(git -C "$gitdir" rev-parse HEAD 2>/dev/null || true)
      [ -n "$branch" ] || branch=$(git -C "$gitdir" rev-parse --abbrev-ref HEAD 2>/dev/null || true)
    fi
    # bind: what a READY verdict covers. PR forms normalize to "host owner repo number"; paths compare as a set.
    lib='def prkey: if type != "string" then null else ascii_downcase
           | ([capture("^(https?://)?(?<h>[^/]+)/(?<o>[^/]+)/(?<r>[^/]+)/pull/(?<n>[0-9]+)([/?#].*)?$")]
              + [capture("^((?<h>[^/\\s]+\\.[^/\\s]+)/)?(?<o>[^/#\\s]+)/(?<r>[^/#\\s]+)#(?<n>[0-9]+)$")])[0]
           | if . == null then null else "\(.h // $gh) \(.o) \(.r) \(.n)" end end;
         def bind: [(.pr | prkey), ((.paths // []) | unique), (.run_id // null)];'
    rec=$(jq -c --arg st "$dstate" --arg wt "$wt" --arg p "$paths" --arg br "$branch" --arg bs "$base" \
          --arg run "$run" --arg pr "$pr" --arg note "$note" --arg t "$now" --arg gh "${GH_HOST:-github.com}" "$lib"'
      (. // {state:"running", dispatched_at:$t}) as $old
      | ($old
          + (if $st != "" then {state:$st} else {} end)
          + (if $wt != "" then {worktree:$wt} else {} end)
          + (if $p != "" then {paths: ($p | split(",") | map(gsub("^\\s+|\\s+$"; "")) | map(select(. != "")))} else {} end)
          + (if $br != "" then {branch:$br} else {} end)
          + (if $bs != "" then {base_sha:$bs} else {} end)
          + (if $run != "" then {run_id:$run} else {} end)
          + (if $pr != "" then {pr:$pr} else {} end)
          + (if $note != "" then {note:$note} else {} end)
          + {updated_at:$t})
      | if bind == ($old | bind) then . elif $old.state == "accepted" and .state == "accepted" then "" | halt_error(11)
        else del(.ready) end' <<<"${prev:-null}" 2>&1) || {
      [ $? -ne 11 ] || { echo "status.sh: refusing: dispatch \"$key\" is accepted; move it out of accepted with --state before changing pr, paths or run_id" >&2; exit 4; }
      echo "status.sh: could not build the dispatch record: $rec" >&2; exit 2; }
    if [ "$(jq -r .state <<<"$rec")" = "accepted" ] && [ "$(jq -r '.state // ""' <<<"$pj")" != "accepted" ]; then
      refuse() { echo "status.sh: refusing: dispatch \"$key\" $*" >&2; exit 4; }
      rerun="; run bash scripts/ready.sh --key $key first"
      why=$(jq -r --arg k "$key" --arg gh "${GH_HOST:-github.com}" "$lib"'
        .ready as $v
        | if ($v | type) == "object" and $v.in_progress == true then "has a READY check that did not finish"
          elif ($v | type) != "object" or $v.ok != true or $v.unreadable == true then "has no passing READY check"
          elif $v.allow_pending != false then "has a READY verdict that does not rule out --allow-pending"
          elif $v.blockers != [] then "has a READY verdict with blockers"
          elif $v.key != $k then "has a READY verdict recorded for another dispatch"
          elif (.pr | prkey) == null then "has no PR"
          elif ((.paths // []) | length) == 0 then "has no --paths scope, so READY checked no scope; set --paths"
          elif ($v.at | type) != "string" or ($v.at | test("^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}Z$") | not)
            then "has a READY verdict with no check time"
          elif ($v.base | type) != "string" or $v.base == "" then "has a READY verdict that does not record the PR base"
          elif bind != [($v.pr | prkey), (($v.paths // []) | unique), ($v.run // null)]
            then "has a READY verdict for another PR, --paths scope or run"
          else "" end' <<<"$rec")
      [ -z "$why" ] || refuse "$why$rerun"
      read -r h o r n <<<"$(jq -r --arg gh "${GH_HOST:-github.com}" "$lib"' .pr | prkey' <<<"$rec")"
      # The PR read. A merged PR keeps its last head in head.sha, so a verdict taken before the merge still binds.
      cur=$(gh api --hostname "$h" "repos/$o/$r/pulls/$n" --jq '"\(.head.sha) \(.state) \(.merged) \(.base.ref)"' 2>/dev/null) || cur=""
      read -r csha cstate cmerged cbase <<<"$cur"
      [[ "${csha:-}" =~ ^[0-9a-f]{40}$ ]] \
        || refuse "cannot confirm the PR head: gh could not read $h/$o/$r#$n; fix gh access (auth, host or network) and retry"
      [ "$cstate" != "closed" ] || [ "$cmerged" = "true" ] || refuse "PR is closed without merging"
      [ "$csha" = "$(jq -r '.ready.head' <<<"$rec")" ] || refuse "PR head moved to ${csha:0:9} after READY$rerun"
      vbase=$(jq -r '.ready.base' <<<"$rec")
      [ "${cbase:-}" = "$vbase" ] || refuse "PR base changed from $vbase to ${cbase:-unknown} after READY$rerun"
      # A verdict has no age limit on its own (#1): a review, check or status that lands on the same head after READY
      # can turn it. Refuse when one that can turn a pass is at or after the verdict time (ready.sh takes that time
      # before its first read, so the same second counts against the verdict): a review that requests changes, a
      # review dismissal (timed by its dismissed event, since a dismissed review keeps its first submitted_at), a
      # required check run that did not end in success, neutral or skipped, a required commit status that is not
      # success. Required means what READY judged required, the set the verdict records; a verdict with none recorded
      # (null: the list was unreadable, or an older verdict) counts every check, as ready.sh does. An optional check
      # never refuses, as it only warns in READY. A required check run that has not finished refuses outright: a
      # queued run has no time at all. An approval or a green re-run after READY does not block. Every read fails
      # closed, and an event with no usable time counts against the verdict.
      vat=$(jq -r '.ready.at' <<<"$rec")
      req=$(jq -c '.ready.required | if type == "array" then map(select(type == "string")) else null end' <<<"$rec")
      isreq="($req) as \$req | select(\$req == null or (.n | IN(\$req[])))"
      ev=$( { gh api --hostname "$h" --paginate "repos/$o/$r/pulls/$n/reviews?per_page=100" \
                --jq '.[] | select(.state == "CHANGES_REQUESTED") | "review changes_requested by \(.user.login // "unknown") \(.submitted_at // "none")"' \
              || echo "FAIL reviews"
            gh api --hostname "$h" --paginate "repos/$o/$r/issues/$n/events?per_page=100" \
                --jq '.[] | select(.event == "review_dismissed") | "review dismissed by \(.actor.login // "unknown") \(.created_at // "none")"' \
              || echo "FAIL review dismissals"
            gh api --hostname "$h" --paginate "repos/$o/$r/commits/$csha/check-runs?per_page=100" \
                --jq '.check_runs[] | {n: .name, c: .} | '"$isreq"' | .c | select(.status != "completed" or ((.conclusion // "") | IN("success", "neutral", "skipped") | not)) | "check \(.name) \(.status) \([.completed_at, .started_at] | map(select(. != null)) | max // "none")"' \
              || echo "FAIL check runs"
            gh api --hostname "$h" --paginate "repos/$o/$r/commits/$csha/status?per_page=100" \
                --jq '.statuses[] | {n: .context, c: .} | '"$isreq"' | .c | select(.state != "success") | "status \(.context) \(.state) \(.updated_at // "none")"' \
              || echo "FAIL statuses"; } 2>/dev/null)
      fails=$(awk '$1 == "FAIL" { sub(/^FAIL /, ""); printf "%s%s", (n++ ? ", " : ""), $0 }' <<<"$ev")
      [ -z "$fails" ] || refuse "cannot confirm nothing changed after READY: gh could not read the $fails of $h/$o/$r#$n; fix gh access and retry"
      running=$(awk '$1 == "check" && $(NF-1) != "completed" { NF--; sub(/^check /, ""); print; exit }' <<<"$ev")
      [ -z "$running" ] || refuse "has the required check $running on the PR head after READY; wait for it to finish$rerun"
      ts='length($NF) == 20 && $NF ~ /^[0-9]+-[0-9]+-[0-9]+T[0-9]+:[0-9]+:[0-9]+Z$/'
      untimed=$(awk "NF > 1 && \$1 != \"FAIL\" && !($ts) { NF--; print; exit }" <<<"$ev")
      [ -z "$untimed" ] || refuse "has a $untimed with no time to compare with READY$rerun"
      newer=$(awk -v at="$vat" "\$1 != \"FAIL\" && $ts && \$NF >= at" <<<"$ev" \
        | awk '{ print $NF "\t" $0 }' | sort | tail -n 1 | cut -f2-)
      [ -z "$newer" ] || refuse "has a READY verdict from $vat, not newer than the ${newer% *} at ${newer##* }$rerun"
    fi
    # Compare-and-swap: write only if the record is still the one read above.
    write --arg k "$key" --argjson prev "${prev:-null}" --argjson rec "$rec" '
      if (.dispatches[$k] // null) != $prev
      then "status.sh: dispatch changed; retry (\"\($k)\" was updated while this ran)\n" | halt_error(10)
      else . end
      | .dispatches = (.dispatches // {}) | .dispatches[$k] = $rec' || exit $?
    jq -r --arg k "$key" '.dispatches[$k] | "dispatch \($k): \(.state)\(if .base_sha then " base \(.base_sha[0:9])" else "" end)"' "$file"
    ;;
  *)
    sed -n '2,7p' "$0"; exit 2
    ;;
esac

#!/usr/bin/env bash
# Workstreams for execution-coordinator: the owner gives direction once, the coordinator proposes tasks, starts the
# ones inside that direction and brings back only decisions. One JSON file per stream, git-ignored:
#   <git root>/.coordinator/workstreams/<slug>.json
# references/workstreams.md holds the rules. This script only keeps the records and enforces what code can check.
#
#   workstream.sh new <slug> "<direction>" [--outcome TEXT] [--scope TEXT] [--wip N]
#   workstream.sh steer <slug> "<direction>"            add direction; the newest line wins a conflict
#   workstream.sh rule <slug> "<standing rule>"         what it may do without asking, or when to interrupt
#   workstream.sh metric <slug> --name NAME --target N [--better up|down] [--unit U] [--part NAME:WEIGHT]...
#                         [--user "<the owner's words>"]   needed to change a metric that is already set
#   workstream.sh measure <slug> <value|-> [--part NAME=VALUE]... [--note TEXT]
#                                                       "-" computes the value as the weighted mean of the parts
#   workstream.sh propose <slug> "<task>" --tier in-direction|new-scope|human-only
#                         [--why TEXT] [--moves TEXT] [--source signal|user|fetched]
#   workstream.sh accept|later|skip <slug> <task id>
#   workstream.sh done <slug> <task id> "<result with evidence>"
#   workstream.sh ask <slug> "<question>" [--options "a|b"]
#   workstream.sh answer <slug> <ask id> "<the owner's answer>"
#   workstream.sh feedback <slug> could-wait|good-call|missed ["<reason>"]
#   workstream.sh pause|resume <slug>
#   workstream.sh close <slug> [--user "<the owner's words>"]
#   workstream.sh list [--json]
#   workstream.sh import                                reads `list --json` output on stdin (the ledger mirror); a stream
#                                                       whose local copy is newer is kept and reported
#   workstream.sh brief [--since ISO-TIME] [--json]     no --since: everything open. --since: only what is new
#   workstream.sh inbox <dir>...                        what needs the owner, across repos, oldest first
#   workstream.sh score                                 the coordinator's own metrics, as JSON
#
# What the code enforces:
# - A task from fetched text (--source fetched) never starts by itself: in-direction becomes new-scope.
# - in-direction starts at once while the stream has room (--wip, default 3); over that it is queued and starts when
#   a task finishes. new-scope and human-only wait for `accept`.
# - steer and rule take queued tasks out of the queue: each is proposed again (re-tiered) before it can start.
# - A stream is not finished because its tasks ran out. `close` needs the metric target met, or --user.
# - Readings belong to their metric: a changed metric definition archives them; a changed target keeps them.
# - A metric that is set, its target included, changes only with --user. The script records the words; it cannot
#   check who said them.
# - Every command that writes holds .coordinator/workstreams/.lock from its first read to its last write, and each
#   change is one atomic file replace. COORD_LOCK_TRIES sets the wait in 0.1s tries (default 300). A writer that
#   gives up exits 1 and has changed nothing.
# COORD_NOW (an ISO time) replaces the clock, for tests.
# Exit: 0 ok, 1 refused by a rule, 2 usage.
set -euo pipefail

me=workstream.sh
die() { echo "$me: $1" >&2; exit "${2:-2}"; }
need() { [ "$1" -ge 2 ] || die "$2 needs a value"; }
now=${COORD_NOW:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}
num='^-?[0-9]+([.][0-9]+)?([eE][-+]?[0-9]+)?$'   # jq prints small values as 4e-07

cmd="${1:-}"; [ -n "$cmd" ] || die "usage: see the header of scripts/workstream.sh"
shift

# Rows that need the owner, from one stream file. Used by brief and inbox.
NEEDS='def needs: . as $w
  | [ (.asks[] | select(.answer == null) | {rank: 0, kind: "ask", id, text, at, options}),
      (.tasks[] | select(.state == "suggested") | {rank: (if .tier == "human-only" then 1 else 2 end), kind: .tier, id, text: .title, at: (.suggested_at // .at), why, moves}) ]
  | map(. + {stream: $w.slug});'
# show rounds for display only; stored readings and the target check keep full precision.
MET='def show: if type == "number" then (if fabs < 0.000001 then . else (. * 1000000000 | round / 1000000000) end) else . end;
  def met: . as $w | (.readings | last) as $r
  | if .metric == null or $r == null then false
    elif .metric.better == "down" then $r.value <= .metric.target else $r.value >= .metric.target end;'

if [ "$cmd" = inbox ]; then
  [ $# -gt 0 ] || die "inbox needs at least one directory"
  # Directories can overlap, so each file is read once, by its physical path. Rows are never merged: two repos can
  # hold the same question. A repo shows as its folder name, or as its full path when two repos share that name.
  files=()
  while IFS= read -r f; do [ -n "$f" ] && files+=("$f"); done < <(
    for d in "$@"; do
      for f in "$d"/.coordinator/workstreams/*.json "$d"/*/.coordinator/workstreams/*.json; do
        if [ -f "$f" ]; then echo "$(cd "$(dirname "$f")" && pwd -P)/${f##*/}"; fi
      done
    done | sort -u)
  [ ${#files[@]} -gt 0 ] || exit 0
  jq -nr "$NEEDS"'
    [inputs | {root: (input_filename | sub("/\\.coordinator/workstreams/[^/]*$"; "")), w: .}]
    | map(. + {name: (.root | sub("^.*/"; ""))}) as $all
    | $all[] | select(.w.state == "open") | . as $r
    | (if ([$all[] | select(.name == $r.name) | .root] | unique | length) > 1 then $r.root else $r.name end) as $repo
    | .w | needs[] | [.rank, .at, "\($repo)/\(.stream)", .kind, .id, .text] | @tsv' "${files[@]}" \
    | sort -t$'\t' -k1,1n -k2,2 | cut -f2- \
    | awk -F'\t' '{ printf "%s  %s  %-12s %s  %s\n", substr($1, 1, 10), $2, $3, $4, $5 }'
  exit 0
fi

root=$(git rev-parse --show-toplevel 2>/dev/null) || die "not inside a git repository"
home_real=$(cd "$HOME" 2>/dev/null && pwd -P || echo "$HOME")
{ [ "$root" = "$HOME" ] || [ "$root" = "$home_real" ]; } && die "refusing to write in \$HOME"
base="$root/.coordinator"; dir="$base/workstreams"

sound() { jq -es 'length == 1 and (.[0] | type == "object" and has("slug"))' "$1" >/dev/null 2>&1; }
all() {
  local f
  for f in "$dir"/*.json; do
    [ -f "$f" ] || continue
    if sound "$f"; then cat "$f"; else echo "$me: $f is damaged and was left out; restore it with import" >&2; fi
  done
}
# One writer at a time. Two writers that read the same file would each save their own copy, and the second save
# would drop the first change. The lock is released on every exit. It is a noclobber file, as in status.sh.
locked="" tmp=""
trap '[ -z "$tmp" ] || rm -f "$tmp"; [ -z "$locked" ] || rm -f "$dir/.lock"' EXIT
trap 'exit 130' INT; trap 'exit 143' TERM
lock() {
  local i=0
  [ -w "$dir" ] || die "cannot lock: $dir is not writable" 1
  until (set -C; : > "$dir/.lock") 2>/dev/null; do
    i=$((i + 1)); [ "$i" -lt "${COORD_LOCK_TRIES:-300}" ] || die "$dir/.lock is still held (a stopped process may have left it); if no workstream.sh is running, remove it (rm -r) and retry" 1
    sleep 0.1
  done
  locked=1
}
slug_file() {
  [[ "${1:-}" =~ ^[a-z0-9][a-z0-9-]*$ ]] || die "slug must be lower-case letters, digits and dashes"
  file="$dir/$1.json"
}
load() {
  slug_file "${1:-}"; [ -f "$file" ] || die "no workstream '$1' (see: $me list)" 1
  sound "$file" || die "$file is damaged; restore it from the ledger with import" 1
}
# put <jq program> [jq args...]: write the program's output to $file through a temp file of this process.
put() {
  tmp=$(mktemp "$dir/.ws.XXXXXX") || die "could not write in $dir" 1
  local prog="$1"; shift
  jq "$prog" "$@" > "$tmp" || die "could not update $file" 1
  mv "$tmp" "$file"; tmp=""
}
# save <jq filter> [jq args...]: rewrite the stream through the filter, atomically.
save() {
  local filter="$1"; shift
  put "$MET $filter | .updated_at = \$now" "$@" --arg now "$now" "$file"
}
open_only() { [ "$(jq -r .state "$file")" = open ] || die "workstream '$1' is $(jq -r .state "$file"); resume it first" 1; }
task_state() { jq -r --arg id "$2" '.tasks[] | select(.id == $id) | .state' "$file"; }
# Start the oldest queued in-direction task while the stream has room. Prints one line per task it starts.
promote() {
  while :; do
    local id
    id=$(jq -r 'if .state == "open" and ([.tasks[] | select(.state == "active")] | length) < .wip
      then ([.tasks[] | select(.state == "later" and .held_by == "wip")] | first | .id) // empty else empty end' "$file")
    [ -n "$id" ] || break
    save '(.tasks[] | select(.id == $id)) |= (.state = "active" | .started_at = $now | .self_started = true | del(.held_by))' --arg id "$id"
    echo "started $id (queued; the stream has room now)"
  done
}
idle_note() {
  jq -r "$MET"'if .state == "open" and ([.tasks[] | select(.state == "active")] | length) == 0 and (met | not)
    then "workstream \(.slug): no active task and the target is not met. Propose the next tasks." else empty end' "$file"
}

case "$cmd" in
  new|import)
    [ "$cmd" = new ] || data=$(cat)   # read stdin before the lock, so a slow pipe does not hold it
    mkdir -p "$dir"
    [ -f "$base/.gitignore" ] || printf '*\n' > "$base/.gitignore"
    lock;;
  steer|rule|metric|measure|propose|accept|later|skip|done|ask|answer|feedback|pause|resume|close)
    [ ! -d "$dir" ] || lock;;
esac
[ -z "$locked" ] || now=${COORD_NOW:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}   # the wait must not date this change before the last one

case "$cmd" in
  new)
    slug_file "${1:-}"; slug="$1"; text="${2:-}"; shift 2 || true
    [ -n "$text" ] || die "new needs the owner's direction"
    [ ! -f "$file" ] || die "workstream '$slug' exists; use steer" 1
    outcome=""; scope=""; wip=3
    while [ $# -gt 0 ]; do
      case "$1" in
        --outcome) need $# "$1"; outcome="$2"; shift 2;;
        --scope) need $# "$1"; scope="$2"; shift 2;;
        --wip) need $# "$1"; wip="$2"; shift 2;;
        *) die "unknown flag $1";;
      esac
    done
    [[ "$wip" =~ ^[1-9][0-9]*$ ]] || die "--wip takes a whole number above 0"
    put '
      {slug: $s, state: "open", direction: [{at: $now, text: $d}], outcome: $o, scope: $c, wip: $w, metric: null,
       readings: [], rules: [], feedback: [], tasks: [], asks: [], seq: 0, created_at: $now, updated_at: $now}' \
      -n --arg s "$slug" --arg d "$text" --arg o "$outcome" --arg c "$scope" --argjson w "$wip" --arg now "$now"
    echo "workstream $slug: open -> $file"
    echo "workstream $slug: no metric yet. Set one with: $me metric $slug --name NAME --target N"
    ;;
  steer|rule)
    load "${1:-}"; text="${2:-}"; [ -n "$text" ] || die "$cmd needs text"
    key=direction; [ "$cmd" = rule ] && key=rules
    # A queued task was cleared to start under the old direction and rules. It must be checked again before it
    # starts, so it leaves the queue until it is proposed again (which re-tiers it) or the owner accepts it.
    held=$(jq '[.tasks[] | select(.state == "later" and .held_by == "wip")] | length' "$file")
    save ".$key += [{at: \$now, text: \$t}] | (.tasks[] | select(.state == \"later\" and .held_by == \"wip\")) |= (.held_by = \"recheck\" | .held_at = \$now)" --arg t "$text"
    echo "workstream $1: $cmd recorded"
    if [ "$held" -gt 0 ]; then echo "workstream $1: $held queued task(s) held. Check each against the new $cmd, then propose it again or skip it: $(jq -r '[.tasks[] | select(.held_by == "recheck") | .id] | join(", ")' "$file")"; fi
    ;;
  metric)
    load "${1:-}"; slug="$1"; shift
    name=""; target=""; better=up; unit=""; parts='[]'; user=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --name) need $# "$1"; name="$2"; shift 2;;
        --target) need $# "$1"; target="$2"; shift 2;;
        --better) need $# "$1"; better="$2"; shift 2;;
        --unit) need $# "$1"; unit="$2"; shift 2;;
        --user) need $# "$1"; user="$2"; shift 2;;
        --part) need $# "$1"
          pn="${2%:*}"; pw="${2##*:}"
          { [ "$pn" != "$2" ] && [ -n "$pn" ] && [[ "$pw" =~ $num ]]; } || die "--part takes NAME:WEIGHT"
          parts=$(jq -c --arg n "$pn" --argjson w "$pw" '. + [{name: $n, weight: $w}]' <<<"$parts"); shift 2;;
        *) die "unknown flag $1";;
      esac
    done
    [ -n "$name" ] || die "metric needs --name"
    [[ "$target" =~ $num ]] || die "metric needs a numeric --target"
    case "$better" in up|down) ;; *) die "--better must be up or down";; esac
    [ "$(jq '[.[] | select(.weight <= 0)] | length' <<<"$parts")" = 0 ] || die "a part's weight must be above 0"
    # Readings belong to the metric that produced them. A new name, unit, direction or set of parts is another
    # metric: its old readings move to readings_archive, so they are never read as values of the new one. A change
    # of target alone keeps them.
    had=$(jq '.readings | length' "$file")
    same=$(jq --arg n "$name" --arg b "$better" --arg u "$unit" --argjson p "$parts" \
      '.metric != null and .metric.name == $n and .metric.better == $b and .metric.unit == $u and .metric.parts == $p' "$file")
    # An easier target or another metric would let a stream close without moving, so a change needs the owner's words.
    moved=$(jq --argjson same "$same" --argjson t "$target" '.metric != null and (($same | not) or .metric.target != $t)' "$file")
    if [ "$moved" = true ] && [ -z "$user" ]; then
      die "workstream '$slug' already has a metric ($(jq -r '"\(.metric.name), target \(.metric.target)"' "$file")). Only the owner changes it: --user \"<their words>\"" 1
    fi
    save '{name: $n, target: $t, better: $b, unit: $u, parts: $p} as $new
      | (if $moved then .metric_changes = ((.metric_changes // []) + [{at: $now, from: .metric, to: $new, user: $user}]) else . end)
      | if $same or (.readings | length) == 0 then . else .readings_archive = ((.readings_archive // []) + [{metric: .metric, replaced_at: $now, readings: .readings}]) | .readings = [] end
      | .metric = $new' \
      --arg n "$name" --argjson t "$target" --arg b "$better" --arg u "$unit" --argjson p "$parts" --argjson same "$same" \
      --argjson moved "$moved" --arg user "$user"
    echo "workstream $slug: metric $name, target $target ($better is better)"
    if [ "$same" != true ] && [ "$had" -gt 0 ]; then echo "workstream $slug: the metric changed, so its $had earlier reading(s) were archived. Take a new reading."; fi
    ;;
  measure)
    load "${1:-}"; slug="$1"; value="${2:-}"; shift 2 || true
    [ "$(jq '.metric != null' "$file")" = true ] || die "workstream '$slug' has no metric; set one first" 1
    parts='{}'; note=""
    while [ $# -gt 0 ]; do
      case "$1" in
        --part) need $# "$1"
          pn="${2%=*}"; pv="${2##*=}"
          { [ "$pn" != "$2" ] && [ -n "$pn" ] && [[ "$pv" =~ $num ]]; } || die "--part takes NAME=VALUE"
          parts=$(jq -c --arg n "$pn" --argjson v "$pv" '. + {($n): $v}' <<<"$parts"); shift 2;;
        --note) need $# "$1"; note="$2"; shift 2;;
        *) die "unknown flag $1";;
      esac
    done
    unknown=$(jq -r --argjson p "$parts" '[.metric.parts[].name] as $k | [$p | keys[] | select(. as $n | $k | index($n) | not)] | join(", ")' "$file")
    [ -z "$unknown" ] || die "not a part of this metric: $unknown" 1
    if [ "$value" = - ]; then
      missing=$(jq -r --argjson p "$parts" '[.metric.parts[].name | select(. as $n | $p | has($n) | not)] | join(", ")' "$file")
      [ "$(jq '.metric.parts | length' "$file")" -gt 0 ] || die "this metric has no parts, so give the value" 1
      [ -z "$missing" ] || die "the composed value needs every part; missing: $missing" 1
      value=$(jq --argjson p "$parts" '([.metric.parts[] | .weight * $p[.name]] | add) / ([.metric.parts[].weight] | add)' "$file")
    fi
    [[ "$value" =~ $num ]] || die "measure needs a number, or - with every --part"
    save '.readings += [{at: $now, value: $v, parts: $p, note: $note}]' --argjson v "$value" --argjson p "$parts" --arg note "$note"
    jq -r "$MET"'.metric as $m | (.readings | .[-1].value) as $v | (.readings | if length > 1 then .[-2].value else null end) as $prev
      | "workstream \(.slug): \($m.name) \($v | show)\($m.unit) of target \($m.target)\($m.unit)"
        + (if $prev == null then "" else " (was \($prev | show))" end) + (if met then ". Target met." else "" end)' "$file"
    ;;
  propose)
    load "${1:-}"; slug="$1"; title="${2:-}"; shift 2 || true
    [ -n "$title" ] || die "propose needs a task title"
    open_only "$slug"
    tier=""; why=""; moves=""; source=signal
    while [ $# -gt 0 ]; do
      case "$1" in
        --tier) need $# "$1"; tier="$2"; shift 2;;
        --why) need $# "$1"; why="$2"; shift 2;;
        --moves) need $# "$1"; moves="$2"; shift 2;;
        --source) need $# "$1"; source="$2"; shift 2;;
        *) die "unknown flag $1";;
      esac
    done
    case "$tier" in in-direction|new-scope|human-only) ;; *) die "--tier must be in-direction, new-scope or human-only";; esac
    case "$source" in signal|user|fetched) ;; *) die "--source must be signal, user or fetched";; esac
    dup=$(jq -r --arg t "$title" 'def norm: ascii_downcase | gsub("^\\s+|\\s+$"; ""); [.tasks[] | select((.state == "done" or .state == "skipped" | not) and (.title | norm) == ($t | norm))] | first | .id // empty' "$file")
    recheck=""
    if [ -n "$dup" ]; then
      [ "$(jq -r --arg id "$dup" '.tasks[] | select(.id == $id) | .held_by // ""' "$file")" = recheck ] || { echo "duplicate of $dup; nothing added"; exit 0; }
      recheck="$dup"
    fi
    note=""
    if [ "$source" = fetched ] && [ "$tier" = in-direction ]; then tier=new-scope; note=" (from fetched text, so it waits for the owner)"; fi
    state=suggested; held=""
    if [ "$tier" = in-direction ]; then
      if [ "$(jq '([.tasks[] | select(.state == "active")] | length) < .wip' "$file")" = true ]; then state=active; else state=later; held=wip; fi
    fi
    if [ -n "$recheck" ]; then
      # Proposed again after a change of direction or rules: the tier given now replaces the old clearance.
      save '(.tasks[] | select(.id == $id)) |= (.tier = $tier | .source = $source | .state = $state | .rechecked_at = $now
          | (if $why != "" then .why = $why else . end) | (if $moves != "" then .moves = $moves else . end) | del(.held_by, .held_at)
          | (if $state == "suggested" then .suggested_at = $now else . end)
          | (if $state == "active" then .started_at = $now | .self_started = true else . end)
          | (if $held != "" then .held_by = $held else . end))' \
        --arg id "$recheck" --arg tier "$tier" --arg source "$source" --arg why "$why" --arg moves "$moves" --arg state "$state" --arg held "$held"
      case "$state" in
        active) echo "started $recheck: checked again and still inside the direction";;
        later) echo "queued $recheck: checked again and still inside the direction; the stream is at its limit";;
        *) echo "suggested $recheck ($tier)$note: checked again; it now waits for the owner's accept";;
      esac
      exit 0
    fi
    save '.seq += 1 | .tasks += [({id: "t\(.seq)", title: $title, tier: $tier, source: $source, why: $why, moves: $moves, state: $state, at: $now}
        + (if $state == "active" then {started_at: $now, self_started: true} else {} end)
        + (if $held != "" then {held_by: $held} else {} end))]' \
      --arg title "$title" --arg tier "$tier" --arg source "$source" --arg why "$why" --arg moves "$moves" --arg state "$state" --arg held "$held"
    id=$(jq -r '"t\(.seq)"' "$file")
    case "$state" in
      active) echo "started $id: inside the direction, so no accept is needed. Report it in the next brief.";;
      later) echo "queued $id: inside the direction, but the stream is at its limit of $(jq .wip "$file") active tasks";;
      *) echo "suggested $id ($tier)$note: waits for the owner's accept";;
    esac
    ;;
  accept|later|skip)
    load "${1:-}"; slug="$1"; id="${2:-}"; [ -n "$id" ] || die "$cmd needs a task id"
    st=$(task_state "$slug" "$id"); [ -n "$st" ] || die "no task $id in '$slug'" 1
    case "$st" in done|skipped) die "task $id is already $st" 1;; esac
    case "$cmd" in
      accept)
        [ "$st" != active ] || die "task $id is already active" 1
        open_only "$slug"
        save '(.tasks[] | select(.id == $id)) |= (.state = "active" | .started_at = $now | .accepted_at = $now | del(.held_by, .held_at))' --arg id "$id"
        echo "started $id: accepted by the owner"
        jq -r '([.tasks[] | select(.state == "active")] | length) as $n | if $n > .wip then "note: \($n) active tasks, over the limit of \(.wip)" else empty end' "$file";;
      later)
        save '(.tasks[] | select(.id == $id)) |= (.state = "later" | .held_by = "owner" | del(.held_at))' --arg id "$id"
        echo "saved $id for later"; promote;;
      skip)
        save '(.tasks[] | select(.id == $id)) |= (.state = "skipped" | .closed_at = $now | del(.held_by, .held_at))' --arg id "$id"
        echo "skipped $id"; promote;;
    esac
    ;;
  done)
    load "${1:-}"; slug="$1"; id="${2:-}"; result="${3:-}"
    [ -n "$id" ] || die "done needs a task id"
    [ -n "$result" ] || die "done needs the result, with evidence"
    st=$(task_state "$slug" "$id"); [ -n "$st" ] || die "no task $id in '$slug'" 1
    [ "$st" = active ] || die "task $id is $st, not active" 1
    save '(.tasks[] | select(.id == $id)) |= (.state = "done" | .closed_at = $now | .result = $r)' --arg id "$id" --arg r "$result"
    echo "done $id"
    promote; idle_note
    ;;
  ask)
    load "${1:-}"; slug="$1"; text="${2:-}"; shift 2 || true
    [ -n "$text" ] || die "ask needs the question"
    options=""
    while [ $# -gt 0 ]; do
      case "$1" in --options) need $# "$1"; options="$2"; shift 2;; *) die "unknown flag $1";; esac
    done
    save '.seq += 1 | .asks += [{id: "a\(.seq)", text: $t, options: $o, at: $now, answer: null}]' --arg t "$text" --arg o "$options"
    echo "asked $(jq -r '"a\(.seq)"' "$file")"
    ;;
  answer)
    load "${1:-}"; slug="$1"; id="${2:-}"; text="${3:-}"
    { [ -n "$id" ] && [ -n "$text" ]; } || die "answer needs an ask id and the owner's answer"
    [ "$(jq --arg id "$id" '[.asks[] | select(.id == $id and .answer == null)] | length' "$file")" = 1 ] || die "no open ask $id in '$slug'" 1
    save '(.asks[] | select(.id == $id)) |= (.answer = $t | .answered_at = $now)' --arg id "$id" --arg t "$text"
    echo "answered $id"
    ;;
  feedback)
    load "${1:-}"; slug="$1"; kind="${2:-}"; text="${3:-}"
    case "$kind" in could-wait|good-call|missed) ;; *) die "feedback is could-wait, good-call or missed";; esac
    save '.feedback += [{at: $now, kind: $k, text: $t}] | if $t != "" then .rules += [{at: $now, text: "(\($k)) \($t)"}] else . end' --arg k "$kind" --arg t "$text"
    echo "workstream $slug: feedback $kind recorded"
    ;;
  pause|resume)
    load "${1:-}"
    st=$(jq -r .state "$file"); [ "$st" != closed ] || die "workstream '$1' is closed" 1
    new=paused; [ "$cmd" = resume ] && new=open
    save '.state = $s' --arg s "$new"
    echo "workstream $1: $new"
    [ "$cmd" = pause ] || { promote; idle_note; }
    ;;
  close)
    load "${1:-}"; slug="$1"; shift
    user=""
    while [ $# -gt 0 ]; do
      case "$1" in --user) need $# "$1"; user="$2"; shift 2;; *) die "unknown flag $1";; esac
    done
    met=$(jq "$MET met" "$file")
    if [ "$met" != true ] && [ -z "$user" ]; then
      die "workstream '$slug' is not at its target, so it is not finished. Propose the next tasks, or close it on the owner's word: --user \"<their words>\"" 1
    fi
    save '.state = "closed" | .closed_at = $now | .closed_by = (if $u != "" then {user: $u} else {metric: (.readings | last)} end)' --arg u "$user"
    echo "workstream $slug: closed"
    ;;
  import)
    jq -e 'type == "array" and all(.[]; type == "object" and (.slug | type == "string") and (.updated_at | type == "string") and (.tasks | type == "array"))' \
      <<<"$data" >/dev/null 2>&1 || die "import needs the JSON array that 'list --json' prints" 1
    n=$(jq length <<<"$data"); i=0
    while [ "$i" -lt "$n" ]; do
      one=$(jq -c ".[$i]" <<<"$data"); i=$((i + 1))
      slug_file "$(jq -r .slug <<<"$one")"
      # The clock has whole seconds, so a local change can carry the same time as the snapshot. Anything but a
      # strictly newer snapshot keeps a local copy that differs, because an import must never undo local work.
      if [ -f "$file" ] && sound "$file"; then
        if [ "$(jq -cS . "$file")" = "$(jq -cS . <<<"$one")" ]; then echo "unchanged $(jq -r .slug <<<"$one")"; continue; fi
        if [ ! "$(jq -r .updated_at <<<"$one")" \> "$(jq -r .updated_at "$file")" ]; then
          echo "kept $(jq -r .slug <<<"$one"): the local copy is newer or as new"; continue
        fi
      fi
      put '$one' -n --argjson one "$one"
      echo "imported $(jq -r .slug <<<"$one")"
    done
    ;;
  list)
    if [ "${1:-}" = --json ]; then all | jq -s .; exit 0; fi
    all | jq -r "$MET"'[.slug, .state, ([.tasks[] | select(.state == "active")] | length | tostring) + "/" + (.wip | tostring) + " active",
      ([.tasks[] | select(.state == "suggested")] | length | tostring) + " suggested",
      (if .metric == null then "no metric" else "\(.metric.name) \((.readings | last | .value | show) // "?") of \(.metric.target)" + (if met then " met" else "" end) end),
      (.direction | last | .text)] | @tsv'
    ;;
  brief)
    since=""; json=0
    while [ $# -gt 0 ]; do
      case "$1" in --since) need $# "$1"; since="$2"; shift 2;; --json) json=1; shift;; *) die "unknown flag $1";; esac
    done
    out=$(all | jq -s --arg since "$since" "$MET $NEEDS"'
      # Inclusive: the clock has whole seconds, so an event in the same second as the last brief may not have been in
      # it. Repeating one line is better than never reporting an ask.
      def new: $since == "" or . >= $since;
      [ .[] | select(.state == "open") | . as $w
        | { stream: .slug, direction: (.direction | last | .text),
            metric: (if .metric == null then null else {name: .metric.name, unit: .metric.unit, target: .metric.target,
              now: (.readings | last | .value), was: (.readings | if length > 1 then .[-2].value else null end), met: met} end),
            done: [.tasks[] | select(.state == "done" and (.closed_at | new)) | {id, title, result}],
            started: [.tasks[] | select(.state == "active" and (.self_started // false) and (.started_at | new)) | {id, title, why, moves}],
            doing: (if $since == "" then [.tasks[] | select(.state == "active" and (.self_started // false | not)) | {id, title}] else [] end),
            needs_you: [needs[] | select(.at | new)],
            held: [.tasks[] | select(.held_by == "recheck" and ((.held_at // .at) | new)) | {id, title}],
            idle: (([.tasks[] | select(.state == "active")] | length) == 0 and (met | not)),
            measured: ((.readings | last | .at // "") | . != "" and new) }
        | select($since == "" or (.done + .started + .needs_you + .held | length) > 0 or .measured) ]')
    if [ "$json" = 1 ]; then echo "$out"; exit 0; fi
    jq -r "$MET"'.[] |
      "## \(.stream): \(.direction)",
      (if .metric == null then "Metric: none set. Ask the owner for one."
       elif .metric.now == null then "Metric: \(.metric.name), target \(.metric.target)\(.metric.unit), not measured yet."
       else "Metric: \(.metric.name) \(.metric.now | show)\(.metric.unit) of \(.metric.target)\(.metric.unit)"
         + (if .metric.was == null then "" else " (was \(.metric.was | show))" end) + (if .metric.met then ". Target met." else "" end) end),
      (.done[] | "Done: \(.id) \(.title). \(.result)"),
      (.started[] | "Started without asking: \(.id) \(.title)" + (if .why != "" then ". Why: \(.why)" else "" end)),
      (.doing[] | "Doing: \(.id) \(.title)"),
      (.needs_you[] | "Needs you (\(.kind)): \(.id) \(.text)"
         + (if (.moves // "") != "" then ". Moves the metric: \(.moves)" else "" end)
         + (if (.options // "") != "" then " [\(.options)]" else "" end)),
      (.held[] | "Held: \(.id) \(.title). Queued before the last change of direction or rules; checked again before it starts."),
      (if .idle then "Idle: no active task and the target is not met." else empty end),
      ""' <<<"$out"
    ;;
  score)
    all | jq -s "$MET"'
      def median: sort | if length == 0 then null elif length % 2 == 1 then .[(length - 1) / 2] else (.[length / 2 - 1] + .[length / 2]) / 2 end;
      def hours($a; $b): (($b | fromdateiso8601) - ($a | fromdateiso8601)) / 3600;
      ([.[].tasks[]]) as $t | ([.[].asks[]]) as $a | ([.[].feedback[]]) as $f
      | ([$t[] | select(.accepted_at != null)] | length) as $acc | ([$t[] | select(.state == "skipped" and .tier != "in-direction")] | length) as $skip
      | ([.[] | select(.state != "closed" and (.readings | length) > 1)
          | {up: (if .metric.better == "down" then .readings[-1].value < .readings[-2].value else .readings[-1].value > .readings[-2].value end)}]) as $trend
      | { streams_open: ([.[] | select(.state == "open")] | length),
          streams_without_metric: [.[] | select(.state == "open" and .metric == null) | .slug],
          streams_on_target: ([.[] | select(.state != "closed" and met)] | length),
          streams_improving: ([$trend[] | select(.up)] | length), streams_with_trend: ($trend | length),
          tasks_done: ([$t[] | select(.state == "done")] | length),
          self_started: ([$t[] | select(.self_started // false)] | length),
          proposals_accepted: $acc, proposals_skipped: $skip,
          accept_rate: (if $acc + $skip == 0 then null else ($acc / ($acc + $skip) * 100 | round / 100) end),
          asks_open: ([$a[] | select(.answer == null)] | length),
          ask_wait_hours_median: ([$a[] | select(.answer != null) | hours(.at; .answered_at)] | median | if . == null then null else . * 10 | round / 10 end),
          interrupts_could_wait: ([$f[] | select(.kind == "could-wait")] | length),
          interrupts_good_call: ([$f[] | select(.kind == "good-call")] | length),
          missed: ([$f[] | select(.kind == "missed")] | length) }'
    ;;
  *) die "unknown command '$cmd'";;
esac

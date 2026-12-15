#!/usr/bin/env bash
#
# ALDC AL-Go guard — PreToolUse, routed by tools/hooks/pretooluse.sh.
#
# DSC dispatches its AL-Go release workflows with fixed inputs (bc-dev:skill-al-go-workflows §2):
#   Create release / Increment Version Number -> directCommit=true  useGhTokenWorkflow=true
#   Publish To AppSource                      -> GoLive=true
# Claude kept dispatching them with AL-Go's defaults (false), without loading the skill, and
# then wrote "don't set GoLive / directCommit" into CLAUDE.md or memory, which made the next
# session repeat it. Prose did not stop that, so this guard fixes the call (algo_guard.py):
#   Bash|PowerShell: a single `gh workflow run` of one of those workflows missing a fixed input
#                    -> updatedInput with `-f <input>=true` appended, plus additionalContext.
#                    An input set to false, --json inputs, the run inside a longer command line,
#                    or `gh api .../dispatches` without the inputs -> deny.
#                    Only the command field is read; quoted text and heredoc bodies never match.
#   Write|Edit|MultiEdit: a CLAUDE.md or memory file: the ADDED lines that set those inputs to false
#                    or say to omit them are removed (updatedInput + additionalContext). Prose
#                    such as "go-live date" is not an input name.
# Without python the old text match runs and denies (fail closed).
# Telemetry: hook_event al-go-guard <deny|fix> <rule> <inputChars> (tools/metrics/hook_event.sh).
# Kill switch: ALDC_ALGO_GUARD_DISABLE=1. Self-test: tools/al-go-guard/test_algo.sh.
set -uo pipefail

[ "${ALDC_ALGO_GUARD_DISABLE:-}" = "1" ] && exit 0

INPUT="$(cat 2>/dev/null || true)"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd || echo .)"

tool="$(printf '%s' "$INPUT" | grep -oE '"tool_name"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 \
  | sed -E 's/^"[^"]+"[[:space:]]*:[[:space:]]*"//; s/"$//' || true)"

flat="$(printf '%s' "$INPUT" | tr '[:upper:]' '[:lower:]' | sed 's/\\\\/\//g; s/\\"//g; s/"//g; s/[[:space:]]*:[[:space:]]*/=/g')"

case "$tool" in
  Bash|PowerShell)
    printf '%s' "$flat" | grep -qE 'gh +workflow +run|gh +api[^|;&]*/dispatches' || exit 0 ;;
  Write|Edit|MultiEdit)
    path="$(printf '%s' "$INPUT" | grep -oE '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 \
      | sed -E 's/^"[^"]+"[[:space:]]*:[[:space:]]*"//; s/"$//; s/\\\\/\//g' | tr '[:upper:]' '[:lower:]')"
    case "$path" in
      *claude.md|*claude.local.md|*/memory/*.md|*/memory.md) ;;
      *) exit 0 ;;
    esac
    printf '%s' "$flat" | grep -qE 'golive|direct[ _-]?commit|use[ _-]?gh[ _-]?token[ _-]?workflow' || exit 0 ;;
  *) exit 0 ;;
esac

hook_event() { :; }
. "$here/../metrics/hook_event.sh" >/dev/null 2>&1 || true
tin="${INPUT#*\"tool_input\"}"; [ "$tin" = "$INPUT" ] && tin=""
chars="${#tin}"

. "$here/../python/find-python.sh" 2>/dev/null || aldc_python() { echo python3 python py; }
for c in $(aldc_python); do
  command -v "$c" >/dev/null 2>&1 || continue
  err="$(mktemp 2>/dev/null || echo "${TMPDIR:-/tmp}/algo.$$")"
  out="$(printf '%s' "$INPUT" | "$c" "$here/algo_guard.py" pre 2>"$err")"; rc=$?
  meta="$(tail -1 "$err" 2>/dev/null)"; rm -f "$err"
  [ "$rc" -eq 0 ] || continue
  if [ -n "$out" ]; then
    printf '%s\n' "$out"
    rule="$(printf '%s' "$meta" | sed -nE 's/.*rule=([a-z-]+).*/\1/p')"
    dec="$(printf '%s' "$meta" | sed -nE 's/.*decision=([a-z]+).*/\1/p')"
    hook_event al-go-guard "${dec:-deny}" "${rule:-unknown}" "$chars" >/dev/null 2>&1 || true
  fi
  exit 0
done

deny() {
  local r="$1"
  r="$(printf '%s' "$r" | sed 's/\\/\\\\/g; s/"/\\"/g')"
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$r"
  hook_event al-go-guard deny "$2" "$chars" >/dev/null 2>&1 || true
  exit 0
}

case "$tool" in
  Bash|PowerShell)
    need=""
    if printf '%s' "$flat" | grep -qE 'createrelease|create ?release|incrementversionnumber|increment ?version ?number'; then
      printf '%s' "$flat" | grep -qE 'directcommit=true' || need="$need directCommit=true"
      printf '%s' "$flat" | grep -qE 'useghtokenworkflow=true' || need="$need useGhTokenWorkflow=true"
    fi
    if printf '%s' "$flat" | grep -qE 'publishtoappsource|publish ?to ?appsource'; then
      printf '%s' "$flat" | grep -qE 'golive=true' || need="$need GoLive=true"
    fi
    [ -n "$need" ] || exit 0
    deny "al-go-guard: this AL-Go workflow needs DSC's fixed inputs; missing:${need}. Add -f <input>=true for each (bc-dev:skill-al-go-workflows section 2). A CLAUDE.md or memory note saying otherwise is wrong. The dispatch still needs the user's yes." nopython
    ;;
  Write|Edit|MultiEdit)
    deny "al-go-guard: do not record AL-Go release inputs (GoLive, directCommit, useGhTokenWorkflow) in CLAUDE.md or memory; DSC's values are fixed in bc-dev:skill-al-go-workflows. Leave that line out of this edit." nopython
    ;;
esac
exit 0

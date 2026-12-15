#!/usr/bin/env bash
#
# DSC AL-Go startup_failure hint -- PostToolUse on Bash|PowerShell (its own entry in
# hooks/hooks.json). Fires only when the command is `gh run ...` or `gh api .../actions/runs...`
# and the output shows startup_failure as a run conclusion (a file name such as
# startup_failure_hint.sh in a `cat` or `grep` output does not count). It then reads the repo
# custom property branch-protection-enabled itself (repo from -R/--repo, the api path, or the
# git remote of cwd; `gh api repos/<o>/<r>/properties/values`, 8 s) and states the answer:
# not "true" -> CI/CD is switched off for the repo, the startup_failure is expected; "true" ->
# real, investigate. A failed lookup falls back to the instruction to read the property.
# Logic in algo_guard.py (mode post); without python a plain text match on the command and the
# output gives the fallback text. Every other call is ignored at once with a text match.
# Telemetry: hook_event startup-hint warn <expected|real|lookup-failed> <inputChars>.
# Kill switch: DSC_STARTUP_FAILURE_HINT_DISABLE=1. Self-test: tools/al-go-guard/test_algo.sh.
set -uo pipefail
[ "${DSC_STARTUP_FAILURE_HINT_DISABLE:-}" = "1" ] && exit 0
INPUT="$(cat 2>/dev/null || true)"
case "$INPUT" in *startup_failure*|*"startup failure"*|*"Startup failure"*) ;; *) exit 0 ;; esac
case "$INPUT" in *gh*) ;; *) exit 0 ;; esac
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd || echo .)"

hook_event() { :; }
. "$here/../metrics/hook_event.sh" >/dev/null 2>&1 || true
tin="${INPUT#*\"tool_input\"}"; tin="${tin%%\"tool_response\"*}"; [ "$tin" = "$INPUT" ] && tin=""
chars="${#tin}"

. "$here/../python/find-python.sh" 2>/dev/null || aldc_python() { echo python3 python py; }
for c in $(aldc_python); do
  command -v "$c" >/dev/null 2>&1 || continue
  err="$(mktemp 2>/dev/null || echo "${TMPDIR:-/tmp}/sfh.$$")"
  out="$(printf '%s' "$INPUT" | "$c" "$here/algo_guard.py" post 2>"$err")"; rc=$?
  meta="$(tail -1 "$err" 2>/dev/null)"; rm -f "$err"
  [ "$rc" -eq 0 ] || continue
  if [ -n "$out" ]; then
    printf '%s\n' "$out"
    rule="$(printf '%s' "$meta" | sed -nE 's/.*rule=([a-z-]+).*/\1/p')"
    hook_event startup-hint warn "${rule:-unknown}" "$chars" >/dev/null 2>&1 || true
  fi
  exit 0
done

cmd="$(printf '%s' "$INPUT" | grep -oE '"command"[[:space:]]*:[[:space:]]*"([^"\\]|\\.)*"' | head -1 \
  | sed -E 's/^"[^"]+"[[:space:]]*:[[:space:]]*"//; s/"$//' || true)"
printf '%s' "$cmd" | grep -qE '^[[:space:]]*gh(\.exe)?[[:space:]]+(run[[:space:]]|api[[:space:]].*/actions/runs)' || exit 0
printf '%s' "$INPUT" | grep -qE '(^|[^_./A-Za-z0-9-])startup_failure([^_./A-Za-z0-9-]|$)' || exit 0
cat <<'JSON'
{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"A GitHub Actions run shows startup_failure. Before calling it a problem, read the repo custom property branch-protection-enabled: gh api repos/OWNER/REPO/properties/values (the entry with property_name branch-protection-enabled). If its value is not \"true\", this is expected: the GitHub admins have CI/CD switched off for this repo for now, so every run ends in startup_failure. Tell the user so in one line, do not alarm them, and do not try to fix the workflow or re-run it. Only when the value is \"true\" is the startup_failure a real problem to investigate."}}
JSON
hook_event startup-hint warn nopython "$chars" >/dev/null 2>&1 || true
exit 0

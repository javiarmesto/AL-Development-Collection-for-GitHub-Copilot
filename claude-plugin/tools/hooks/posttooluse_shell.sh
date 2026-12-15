#!/usr/bin/env bash
#
# ALDC PostToolUse dispatcher for Bash|PowerShell — the ONLY hook of that matcher in
# hooks/hooks.json.
#
# Why one process: same reason as tools/hooks/pretooluse.sh (issue #77). Claude Code starts the
# hooks of one event in parallel, and concurrent Git Bash start-ups on Windows intermittently die,
# so the harness silently skips one of them. Before this dispatcher every Bash/PowerShell call
# started two bash processes after it ran.
#
# What it does: reads stdin once, feeds it to
#   tools/wait-guard/posttooluse_hook.sh       (arms the wait-guard when a command was moved to
#                                               the background)
#   tools/al-go-guard/startup_failure_hint.sh  (explains a startup_failure in gh run output)
# and prints one PostToolUse answer: a single output passes through unchanged; two outputs are
# merged into one additionalContext, in that order. A script that crashes is "no output".
#
# Self-test: bash tools/hooks/test_dispatchers.sh (section "PostToolUse shell").

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd || echo .)"
tools="$(cd "$here/.." 2>/dev/null && pwd || echo "$here/..")"

INPUT="$(cat 2>/dev/null || true)"

outs=()
for s in "$tools/wait-guard/posttooluse_hook.sh" "$tools/al-go-guard/startup_failure_hint.sh"; do
  [ -f "$s" ] || continue
  o="$(printf '%s' "$INPUT" | bash "$s" 2>/dev/null)" || o=""
  o="$(printf '%s' "$o" | tr -d '\r')"
  [ -n "${o//[[:space:]]/}" ] && outs+=("$o")
done

[ "${#outs[@]}" -eq 0 ] && exit 0
if [ "${#outs[@]}" -eq 1 ]; then
  printf '%s\n' "${outs[0]}"
  exit 0
fi

. "$tools/python/find-python.sh" 2>/dev/null || aldc_python() { echo python3 python py; }
for c in $(aldc_python); do
  command -v "$c" >/dev/null 2>&1 || continue
  merged="$(printf '%s\x1e%s' "${outs[0]}" "${outs[1]}" | "$c" -c '
import json, sys
parts = sys.stdin.read().split("\x1e")
ctx = []
for p in parts:
    p = p.strip()
    if not p:
        continue
    try:
        d = json.loads(p.splitlines()[-1])
    except ValueError:
        continue
    c = (d.get("hookSpecificOutput") or {}).get("additionalContext")
    if c:
        ctx.append(c)
if ctx:
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": "\n\n".join(ctx)}}))
' 2>/dev/null)" && [ -n "$merged" ] && { printf '%s\n' "$merged"; exit 0; }
done

printf '%s\n' "${outs[0]}"
exit 0

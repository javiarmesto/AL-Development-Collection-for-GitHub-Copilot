#!/usr/bin/env bash
# Self-test for the telemetry call of the guards (B4): each decision calls
# `hook_event <hook> <decision> <rule> <inputChars>` from tools/metrics/hook_event.sh, and a
# missing hook_event.sh changes nothing. The guards run from a copy of tools/ with a fake
# hook_event.sh that records its arguments. bc-guard decisions themselves are tested in
# tools/hooks/test_dispatchers.sh.
set -u
TOOLS="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
export ALDC_METRICS_EXCLUDE=1 ALDC_METRICS_APPINSIGHTS_DISABLE=1 TMPDIR="$T"
FAIL=0
mkdir -p "$T/tools/metrics"
for d in bc-guard conductor-guard main-thread-guard al-go-guard python; do cp -r "$TOOLS/$d" "$T/tools/"; done
LOG="$T/events"
cat > "$T/tools/metrics/hook_event.sh" <<EOF
hook_event() { printf '%s\n' "\$*" >> "$LOG"; }
EOF

# run <guard script> <json> <expected "hook decision rule" prefix>
run() {
  : > "$LOG"
  local out; out="$(printf '%s' "$2" | bash "$T/tools/$1")"
  if grep -qE "^$3 [0-9]+$" "$LOG"; then echo "ok   $1 -> $3"; else echo "FAIL $1 -> want '$3 <n>', got '$(cat "$LOG")' (out: ${out:0:120})"; FAIL=1; fi
}
BC='{"session_id":"s","tool_name":"mcp__plugin_bc-dev_businesscentral__bc_actions_invoke","tool_input":{"ActionName":"Create_Issue_PAG75105","RequestParameters":"{}"}}'
run bc-guard/pretooluse_hook.sh "$BC" "bc-guard deny write-action"
run bc-guard/pretooluse_hook.sh '{"session_id":"s","tool_name":"mcp__plugin_bc-dev_businesscentral__bc_actions_invoke","tool_input":{"ActionName":"Create_ProductRangeClaim_PAG75115"}}' "bc-guard ask range-claim"
run bc-guard/pretooluse_hook.sh '{"session_id":"s","tool_name":"mcp__plugin_bc-dev_businesscentral__bc_x","tool_input":{}}' "bc-guard deny unknown-tool"
run conductor-guard/pretooluse_hook.sh '{"agent_type":"bc-dev:al-conductor","agent_id":"x","tool_name":"Write","tool_input":{"file_path":"/a/b.al","content":"x"}}' "conductor-guard deny code-edit"
run main-thread-guard/pretooluse_hook.sh '{"session_id":"s","tool_name":"Write","tool_input":{"file_path":"/a/b.al","content":"x"}}' "main-thread-guard deny code-edit"
run al-go-guard/pretooluse_hook.sh '{"session_id":"s","tool_name":"Bash","tool_input":{"command":"gh workflow run \"Create release\""}}' "al-go-guard fix missing-inputs"
run al-go-guard/pretooluse_hook.sh '{"session_id":"s","tool_name":"Bash","tool_input":{"command":"gh workflow run PublishToAppSource.yaml -f GoLive=false"}}' "al-go-guard deny explicit-false"

: > "$LOG"
out="$(printf '%s' '{"session_id":"s","tool_name":"mcp__plugin_bc-dev_businesscentral__bc_actions_invoke","tool_input":{"ActionName":"List_Issues_PAG75105"}}' | bash "$T/tools/bc-guard/pretooluse_hook.sh")"
[ -z "$out" ] && [ ! -s "$LOG" ] && echo "ok   an allowed call records nothing" || { echo "FAIL allowed call recorded '$(cat "$LOG")'"; FAIL=1; }

rm -f "$T/tools/metrics/hook_event.sh"
out="$(printf '%s' "$BC" | bash "$T/tools/bc-guard/pretooluse_hook.sh")"
case "$out" in *'"deny"'*) echo "ok   without hook_event.sh the guard still decides" ;; *) echo "FAIL without hook_event.sh: ${out:0:120}"; FAIL=1 ;; esac
exit "$FAIL"

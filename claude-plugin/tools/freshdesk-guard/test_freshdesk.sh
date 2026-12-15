#!/usr/bin/env bash
# Self-test for the freshdesk-guard private-note fix (B2 #10). The allowlist and budget cases
# live in tools/hooks/test_dispatchers.sh. Exits non-zero on any failure.
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
H="$HERE/pretooluse_hook.sh"
. "$HERE/../python/find-python.sh" 2>/dev/null || aldc_python() { echo python3 python py; }
PY=""; for c in $(aldc_python); do command -v "$c" >/dev/null 2>&1 && { PY="$c"; break; }; done
[ -n "$PY" ] || { echo "skip: no python"; exit 0; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
export ALDC_FRESHDESK_DIR="$T/fd" ALDC_FRESHDESK_GUARD_NO_METRICS=1
unset ALDC_FRESHDESK_GUARD_DISABLE ALDC_FRESHDESK_SESSION_LIMIT
FAIL=0
ok()  { echo "ok   $1"; }
bad() { echo "FAIL $1"; FAIL=1; }
get() { printf '%s' "$1" | "$PY" -c 'import json,sys
d=json.load(sys.stdin)
for k in sys.argv[1].split("."): d=d.get(k) if isinstance(d,dict) else None
sys.stdout.write("" if d is None else (d if isinstance(d,str) else json.dumps(d)))' "$2" 2>/dev/null; }
note() { printf '{"session_id":"%s","tool_name":"mcp__plugin_bc-dev_freshdesk__createTicketNote","tool_input":%s}' "$1" "$2" | bash "$H"; }

out="$(note a '{"ticket_id":1,"body":"say \"hi\"","private":false}')"
[ "$(get "$out" hookSpecificOutput.permissionDecision)" = ask ] && ok "private:false -> ask, not deny" || bad "private:false decision (${out:0:200})"
[ "$(get "$out" hookSpecificOutput.updatedInput.private)" = true ] && ok "private:false -> updatedInput.private true" || bad "updatedInput.private (${out:0:200})"
[ "$(get "$out" hookSpecificOutput.updatedInput.body)" = 'say "hi"' ] && ok "rest of the input kept" || bad "body kept"
get "$out" hookSpecificOutput.additionalContext | grep -q "set private to true" && ok "context says it was made private" || bad "context"
get "$out" hookSpecificOutput.permissionDecisionReason | grep -q "must be private" && ok "reason still says must be private" || bad "reason"

out="$(note a '{"ticket_id":1,"body":"x"}')"
[ "$(get "$out" hookSpecificOutput.updatedInput.private)" = true ] && ok "private missing -> set to true" || bad "missing private (${out:0:200})"
get "$out" hookSpecificOutput.additionalContext | grep -q "private was missing" && ok "context names missing" || bad "context missing"

out="$(note a '{"ticket_id":1,"body":"x","private":true}')"
[ "$(get "$out" hookSpecificOutput.permissionDecision)" = ask ] && [ -z "$(get "$out" hookSpecificOutput.updatedInput)" ] \
  && ok "private:true -> plain ask, no rewrite" || bad "private true (${out:0:200})"

note a '{"ticket_id":1,"body":"x","private":true}' >/dev/null
out="$(note a '{"ticket_id":1,"body":"x","private":false}')"
[ "$(get "$out" hookSpecificOutput.permissionDecision)" = deny ] && ok "budget deny unchanged (5th call)" || bad "budget (${out:0:200})"

# Telemetry carries the agent: a copy of the guard next to a fake emit.py that records its argv.
F="$T/tools"; mkdir -p "$F/freshdesk-guard" "$F/metrics" "$F/python"
cp "$H" "$F/freshdesk-guard/"; cp "$HERE/../python/find-python.sh" "$F/python/" 2>/dev/null || true
cat > "$F/metrics/emit.py" <<'EOF'
import sys, os
open(os.environ["FD_ARGV"], "a").write(" ".join(sys.argv[1:]) + "\n")
EOF
seen() { # $1 label, $2 HOOK_AGENT ("" = unset), $3 agent_type in payload ("" = none), $4 expected
  local f="$T/argv-$RANDOM" extra="" i
  [ -n "$3" ] && extra=",\"agent_type\":\"$3\""
  printf '{"session_id":"m%s","tool_name":"mcp__plugin_bc-dev_freshdesk__fetchTicket"%s,"tool_input":{"id":1}}' "$RANDOM" "$extra" \
    | env -u ALDC_FRESHDESK_GUARD_NO_METRICS ${2:+HOOK_AGENT="$2"} FD_ARGV="$f" bash "$F/freshdesk-guard/pretooluse_hook.sh" >/dev/null
  for i in $(seq 1 50); do [ -s "$f" ] && break; sleep 0.1; done
  grep -q "agent=$4 " "$f" 2>/dev/null && ok "$1" || bad "$1 ($(cat "$f" 2>/dev/null))"
}
unset HOOK_AGENT
seen "metric agent from HOOK_AGENT" "bc-dev:al-triage" "" al-triage
seen "metric agent from agent_type" "" "bc-dev:al-developer" al-developer
seen "metric agent main when neither" "" "" main
exit "$FAIL"

#!/usr/bin/env bash
# Self-test for conductor-guard: plugin agents arrive prefixed (bc-dev:al-conductor), and the
# guard must fire for the bare and the prefixed name alike.
set -u
H="$(cd "$(dirname "$0")" && pwd)/pretooluse_hook.sh"
FAIL=0
# case <ALLOW|DENY> <label> <agent_type> <tool> <path>
case_() {
  local want="$1" label="$2" agent="$3" tool="$4" path="$5" out got
  out="$(printf '{"session_id":"s","agent_type":"%s","agent_id":"x","tool_name":"%s","tool_input":{"file_path":"%s","content":"x"}}' \
    "$agent" "$tool" "$path" | bash "$H")"
  if [ -n "$out" ]; then got=DENY; else got=ALLOW; fi
  if [ "$got" = "$want" ]; then echo "ok   $label"; else echo "FAIL $label (want $want, got $got)"; FAIL=1; fi
}
case_ DENY  "bare al-conductor writes .al"              al-conductor        Write "C:/app/src/A.Codeunit.al"
case_ DENY  "prefixed bc-dev:al-conductor writes .al"   bc-dev:al-conductor Write "C:/app/src/A.Codeunit.al"
case_ DENY  "prefixed al-conductor edits .AL"           bc-dev:al-conductor Edit  "C:/app/src/B.Page.AL"
case_ ALLOW "prefixed al-conductor writes the plan .md" bc-dev:al-conductor Write "C:/app/plan.md"
case_ ALLOW "al-developer writes .al"                   bc-dev:al-developer Write "C:/app/src/A.Codeunit.al"
case_ ALLOW "an agent named x-al-conductor is not it"   bc-dev:x-al-conductor Write "C:/app/src/A.Codeunit.al"
exit "$FAIL"

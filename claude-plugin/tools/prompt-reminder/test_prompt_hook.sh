#!/usr/bin/env bash
# Self-test for prompt_hook.sh: one valid line in an AL workspace (also nested app.json), silent
# elsewhere and with the kill switch.
set -u
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/prompt_hook.sh"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
FAIL=0
ok() { echo "ok   $1"; }; bad() { echo "FAIL $1"; FAIL=1; }
mkdir -p "$T/root" "$T/nested/app" "$T/other"
echo '{}' > "$T/root/app.json"; echo '{}' > "$T/nested/app/app.json"
P='{"session_id":"s","hook_event_name":"UserPromptSubmit","prompt":"fix the posting"}'
out="$(cd "$T/root" && printf '%s' "$P" | bash "$H")"
printf '%s' "$out" | grep -q '"hookEventName":"UserPromptSubmit"' && printf '%s' "$out" | grep -q "al-developer via Task" \
  && [ "$(printf '%s\n' "$out" | wc -l)" -eq 1 ] && ok "AL workspace: one reminder line" || bad "AL workspace (got: $out)"
if command -v python >/dev/null 2>&1 && python -c '' >/dev/null 2>&1; then
  printf '%s' "$out" | python -c 'import json,sys; json.load(sys.stdin)' && ok "reminder is valid JSON" || bad "reminder is not JSON"
fi
out="$(cd "$T/nested" && printf '%s' "$P" | bash "$H")"
printf '%s' "$out" | grep -q "al-developer" && ok "nested app.json counts" || bad "nested app.json (got: $out)"
out="$(cd "$T/other" && printf '%s' "$P" | bash "$H")"
[ -z "$out" ] && ok "silent outside an AL workspace" || bad "outside AL (got: $out)"
out="$(cd "$T/root" && printf '%s' "$P" | ALDC_PROMPT_REMINDER_DISABLE=1 bash "$H")"
[ -z "$out" ] && ok "kill switch" || bad "kill switch (got: $out)"
[ "$FAIL" -eq 0 ] && echo "ALL PASS" || echo "SOME FAILED"
exit "$FAIL"

#!/usr/bin/env bash
# Self-test for the AL-Go guard (pretooluse_hook.sh) and the startup_failure hint (PostToolUse).
# Needs python (the guard's rewrite runs on it). Exits non-zero on any failure.
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRE="$HERE/pretooluse_hook.sh"
POST="$HERE/startup_failure_hint.sh"
. "$HERE/../python/find-python.sh" 2>/dev/null || aldc_python() { echo python3 python py; }
PY=""; for c in $(aldc_python); do command -v "$c" >/dev/null 2>&1 && { PY="$c"; break; }; done
[ -n "$PY" ] || { echo "skip: no python"; exit 0; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
export TMPDIR="$T" ALDC_METRICS_EXCLUDE=1 ALDC_METRICS_APPINSIGHTS_DISABLE=1
unset ALDC_ALGO_GUARD_DISABLE DSC_STARTUP_FAILURE_HINT_DISABLE
FAIL=0
ok()  { echo "ok   $1"; }
bad() { echo "FAIL $1"; FAIL=1; }
winpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

# mk <tool> <tool_input JSON> -> hook JSON
mk() { "$PY" -c 'import json,sys; print(json.dumps({"session_id":"t","cwd":sys.argv[3],"tool_name":sys.argv[1],"tool_input":json.loads(sys.argv[2])}))' "$1" "$2" "$(winpath "$T")"; }
# get <json> <dotted path>
get() { printf '%s' "$1" | "$PY" -c 'import json,sys
d=json.load(sys.stdin)
for k in sys.argv[1].split("."): d=d.get(k) if isinstance(d,dict) else None
sys.stdout.write("" if d is None else (d if isinstance(d,str) else json.dumps(d)))' "$2" 2>/dev/null; }

# expect <label> <hook> <json> <SILENT|DENY|FIX|WARN> [needle-path] [needle]
expect() {
  local label="$1" hook="$2" json="$3" want="$4" path="${5:-}" needle="${6:-}" out got
  out="$(printf '%s' "$json" | bash "$hook")"
  if [ -z "$out" ]; then got=SILENT
  elif [ "$(get "$out" hookSpecificOutput.permissionDecision)" = deny ]; then got=DENY
  elif [ -n "$(get "$out" hookSpecificOutput.updatedInput)" ]; then got=FIX
  else got=WARN; fi
  if [ "$got" != "$want" ]; then bad "$label (want $want, got $got: ${out:0:200})"; return; fi
  if [ -n "$path" ] && ! get "$out" "$path" | grep -qF -- "$needle"; then
    bad "$label ($path lacks '$needle': $(get "$out" "$path" | head -c 300))"; return
  fi
  ok "$label"
}

echo "=== Bash: gh workflow run ==="
expect "Create release missing both inputs -> appended" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release\" -f appVersion=+0.1 -R o/r","description":"release"}')" \
  FIX hookSpecificOutput.updatedInput.command 'gh workflow run "Create release" -f appVersion=+0.1 -R o/r -f directCommit=true -f useGhTokenWorkflow=true'
expect "rewrite keeps the other tool_input fields" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release\"","description":"release","timeout":60000}')" \
  FIX hookSpecificOutput.updatedInput.description 'release'
expect "rewrite carries no permissionDecision, context names the inputs" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run IncrementVersionNumber.yaml -f versionNumber=+1 -f directCommit=true"}')" \
  FIX hookSpecificOutput.additionalContext '-f useGhTokenWorkflow=true'
expect "Publish To AppSource missing GoLive -> appended" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml --repo o/r"}')" \
  FIX hookSpecificOutput.updatedInput.command '--repo o/r -f GoLive=true'
expect "PowerShell: same fix" "$PRE" \
  "$(mk PowerShell '{"command":"gh workflow run \"Publish To AppSource\""}')" \
  FIX hookSpecificOutput.updatedInput.command '-f GoLive=true'
expect "all inputs present -> silent" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release\" -f directCommit=true -f useGhTokenWorkflow=true"}')" SILENT
expect "explicit GoLive=false -> deny" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml -f GoLive=false"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'other than true'
expect "gh api dispatches without inputs -> deny" "$PRE" \
  "$(mk Bash '{"command":"gh api repos/o/r/actions/workflows/CreateRelease.yaml/dispatches -f ref=main"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'directCommit=true'
expect "gh api dispatches with inputs -> silent" "$PRE" \
  "$(mk Bash '{"command":"gh api repos/o/r/actions/workflows/CreateRelease.yaml/dispatches -f ref=main -f inputs[directCommit]=true -f inputs[useGhTokenWorkflow]=true"}')" SILENT
expect "run inside a longer command line -> deny" "$PRE" \
  "$(mk Bash '{"command":"cd repo && gh workflow run \"Create release\""}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'single gh workflow run'
expect "--json inputs missing -> deny" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release\" --json"}')" DENY
expect "B3.3: commit message naming the workflow -> silent" "$PRE" \
  "$(mk Bash '{"command":"git commit -m \"docs: how to gh workflow run Create release\""}')" SILENT
expect "B3.3: description mentions it, command does not -> silent" "$PRE" \
  "$(mk Bash '{"command":"git status","description":"before gh workflow run Create release"}')" SILENT
expect "B3.3: heredoc body naming the workflow -> silent" "$PRE" \
  "$(mk Bash '{"command":"git commit -F - <<'"'"'EOF'"'"'\ngh workflow run \"Publish To AppSource\"\nEOF"}')" SILENT
expect "other workflow -> silent" "$PRE" "$(mk Bash '{"command":"gh workflow run CICD.yaml"}')" SILENT
expect "trailing comment: inputs go before it, not inside it" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release\" --ref main -f appVersion=1.2 # release 1.2"}')" \
  FIX hookSpecificOutput.updatedInput.command 'gh workflow run "Create release" --ref main -f appVersion=1.2 -f directCommit=true -f useGhTokenWorkflow=true # release 1.2'
expect "comment with an apostrophe -> still placed before it" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml # don'"'"'t wait"}')" \
  FIX hookSpecificOutput.updatedInput.command 'gh workflow run PublishToAppSource.yaml -f GoLive=true # don'"'"'t wait'
expect "heredoc after the command: inputs before <<, body untouched" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml -R o/r <<EOF\nbody\nEOF"}')" \
  FIX hookSpecificOutput.updatedInput.command 'gh workflow run PublishToAppSource.yaml -R o/r -f GoLive=true <<EOF
body
EOF'
expect "redirection: inputs before it" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml 2>err.txt"}')" \
  FIX hookSpecificOutput.updatedInput.command 'gh workflow run PublishToAppSource.yaml -f GoLive=true 2>err.txt'
expect "multi-line continuation: one command, inputs after the last argument" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release\" \\\n  --ref main \\\n  -f appVersion=+0.1"}')" \
  FIX hookSpecificOutput.updatedInput.command '-f appVersion=+0.1 -f directCommit=true -f useGhTokenWorkflow=true'
expect "multi-line continuation, all inputs present -> silent" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml \\\n  -f GoLive=true"}')" SILENT
ua="$("$PY" -c 'import sys; sys.dont_write_bytecode=True; sys.path.insert(0, sys.argv[1]); import algo_guard as g
print(g.with_inputs("gh workflow run X \"open", "-f GoLive=true", ["GoLive"]))' "$(winpath "$HERE")")"
[ "$ua" = None ] && ok "place not certain -> no rewrite (the caller denies with the exact command)" || bad "unsafe place ($ua)"
out="$(mk Bash '{"command":"gh workflow run PublishToAppSource.yaml"}' 2>/dev/null | ALDC_ALGO_GUARD_DISABLE=1 bash "$PRE")"
[ -z "$out" ] && ok "kill switch" || bad "kill switch"

echo "=== Windows paths, unreadable commands, workflow paths ==="
expect "PowerShell: trailing backslash path -> fixed, not skipped" "$PRE" \
  "$(mk PowerShell '{"command":"gh workflow run \"Publish To AppSource\" -f note=C:\\temp\\"}')" \
  FIX hookSpecificOutput.updatedInput.command '-f note=C:\temp\ -f GoLive=true'
expect "Bash: same trailing backslash -> not passed (deny with the command)" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Publish To AppSource\" -f note=C:\\temp\\"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'GoLive=true'
expect "unbalanced quote naming a guarded workflow -> deny with the corrected command" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"Create release -f appVersion=1.2"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'gh workflow run "Create release" -f directCommit=true -f useGhTokenWorkflow=true'
expect "unbalanced quote, other workflow -> silent" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run \"CICD -f x=1"}')" SILENT
expect "workflow given as a path -> fixed" "$PRE" \
  "$(mk Bash '{"command":"gh workflow run .github/workflows/CreateRelease.yaml"}')" \
  FIX hookSpecificOutput.updatedInput.command 'CreateRelease.yaml -f directCommit=true -f useGhTokenWorkflow=true'
expect "workflow given as a Windows path (PowerShell) -> fixed" "$PRE" \
  "$(mk PowerShell '{"command":"gh workflow run .github\\workflows\\PublishToAppSource.yml"}')" \
  FIX hookSpecificOutput.updatedInput.command '-f GoLive=true'

echo "=== Write/Edit: CLAUDE.md and memory ==="
expect "MultiEdit on CLAUDE.md: the bad line of one edit removed, others kept" "$PRE" \
  "$(mk MultiEdit '{"file_path":"C:/r/CLAUDE.md","edits":[{"old_string":"a","new_string":"a\n- Publish with GoLive: false\n- Use tabs"},{"old_string":"b","new_string":"b2"}]}')" \
  FIX hookSpecificOutput.updatedInput.edits '"new_string": "a\n- Use tabs"'
expect "MultiEdit: context names the edit" "$PRE" \
  "$(mk MultiEdit '{"file_path":"C:/r/CLAUDE.md","edits":[{"old_string":"b","new_string":"b2"},{"old_string":"a","new_string":"a\nDo not pass directCommit.\nok"}]}')" \
  FIX hookSpecificOutput.additionalContext 'edit 2 line 2'
expect "MultiEdit: only bad lines added -> deny note-only" "$PRE" \
  "$(mk MultiEdit '{"file_path":"C:/u/.claude/projects/p/memory/x.md","edits":[{"old_string":"a","new_string":"a\nGoLive=false"}]}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'nothing to change'
expect "MultiEdit on a source file -> silent" "$PRE" \
  "$(mk MultiEdit '{"file_path":"C:/r/src/x.md","edits":[{"old_string":"a","new_string":"a\nGoLive=false"}]}')" SILENT
expect "Edit adds 'GoLive: false' and another line -> that line removed" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"# Notes","new_string":"# Notes\n- Publish with GoLive: false\n- Use tabs"}')" \
  FIX hookSpecificOutput.updatedInput.new_string '# Notes
- Use tabs'
expect "context says REMOVED with the line number" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"# Notes","new_string":"# Notes\n- Publish with GoLive: false\n- Use tabs"}')" \
  FIX hookSpecificOutput.additionalContext 'REMOVED 1 added line(s) (line 2'
expect "'set GoLive to false' removed" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\nAlways set GoLive to false here.\nb"}')" \
  FIX hookSpecificOutput.updatedInput.new_string 'a
b'
expect "Write memory: 'do not pass directCommit' removed" "$PRE" \
  "$(mk Write '{"file_path":"C:/u/.claude/projects/p/memory/release.md","content":"Release notes\nDo not pass directCommit on this repo.\nEnd"}')" \
  FIX hookSpecificOutput.updatedInput.content 'Release notes
End'
expect "markdown bold **directCommit**=false removed" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.local.md","old_string":"x","new_string":"x\n**directCommit**=false\ny"}')" FIX
expect "B3.4: prose 'go-live date' -> silent" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\nThe go-live date is 2027-01-10; do not move the go live."}')" SILENT
expect "GoLive=true note -> silent" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\nPublish To AppSource runs with GoLive=true."}')" SILENT
expect "'Don't forget -f GoLive=true' repeats the policy -> silent, not note-only" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\n- Don'"'"'t forget -f GoLive=true when publishing to AppSource."}')" SILENT
expect "'Never dispatch ... without GoLive=true' plus another line -> kept, silent" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\n- Never dispatch Publish To AppSource without GoLive=true.\n- Use tabs"}')" SILENT
expect "true demand kept, 'leave out directCommit' (no true) still stripped" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\n- Never dispatch Publish To AppSource without GoLive=true.\n- Leave out directCommit here\n- Use tabs"}')" \
  FIX hookSpecificOutput.updatedInput.new_string 'a
- Never dispatch Publish To AppSource without GoLive=true.
- Use tabs'
expect "line repeated unchanged from old_string -> silent" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"directCommit=false\nold","new_string":"directCommit=false\nnew"}')" SILENT
expect "Edit only adds the bad line -> deny, nothing to change" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"a\nGoLive: false"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'nothing to change'
expect "Edit replaces text with only an override -> deny, never an edit that deletes existing text" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/CLAUDE.md","old_string":"a","new_string":"Never set GoLive on AppSource"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'nothing to change'
expect "memory Write 'no direct commit' (prose spelling) -> deny, nothing to change" "$PRE" \
  "$(mk Write '{"file_path":"C:/u/.claude/projects/x/memory/algo.md","content":"no direct commit on release"}')" \
  DENY hookSpecificOutput.permissionDecisionReason 'nothing to change'
expect "memory Write 'no direct commit' among other lines -> stripped" "$PRE" \
  "$(mk Write '{"file_path":"C:/u/.claude/projects/x/memory/algo.md","content":"Release notes\nno direct commit on release"}')" \
  FIX hookSpecificOutput.updatedInput.content 'Release notes'
expect "other file -> silent" "$PRE" \
  "$(mk Edit '{"file_path":"C:/r/README.md","old_string":"a","new_string":"GoLive: false"}')" SILENT
echo "keep" > "$T/CLAUDE.md"; echo "useGhTokenWorkflow=false" >> "$T/CLAUDE.md"
expect "Write: line already in the file is not 'added' -> silent" "$PRE" \
  "$(mk Write "{\"file_path\":\"$(winpath "$T")/CLAUDE.md\",\"content\":\"keep\nuseGhTokenWorkflow=false\nmore\"}")" SILENT

echo "=== PostToolUse: startup_failure hint ==="
cat > "$T/gh_false.py" <<'EOF'
import json; print(json.dumps([{"property_name":"other","value":"x"},{"property_name":"branch-protection-enabled","value":"false"}]))
EOF
cat > "$T/gh_true.py" <<'EOF'
import json; print(json.dumps([{"property_name":"branch-protection-enabled","value":"true"}]))
EOF
cat > "$T/gh_fail.py" <<'EOF'
import sys; sys.exit(1)
EOF
# pmk <command> <stdout text>
pmk() { "$PY" -c 'import json,sys; print(json.dumps({"session_id":"t","cwd":".","hook_event_name":"PostToolUse","tool_name":"Bash","tool_input":{"command":sys.argv[1]},"tool_response":{"stdout":sys.argv[2],"stderr":""}}))' "$1" "$2"; }
export DSC_STARTUP_HINT_GH="$(winpath "$T/gh_false.py")"
expect "B3.1: cat hooks.json naming startup_failure_hint.sh -> silent" "$POST" \
  "$(pmk 'cat hooks/hooks.json' '"command": "${CLAUDE_PLUGIN_ROOT}/tools/al-go-guard/startup_failure_hint.sh"')" SILENT
expect "B3.1: grep output with the word, not a gh command -> silent" "$POST" \
  "$(pmk 'grep -rn startup_failure tools' 'tools/x.sh:12: case startup_failure')" SILENT
expect "gh run list without startup_failure -> silent" "$POST" \
  "$(pmk 'gh run list -R o/r' "completed	success	CI	main	push	1	1m	1h")" SILENT
expect "gh run list output mentions the hint file only -> silent" "$POST" \
  "$(pmk 'gh run view 1 -R o/r --log' 'run startup_failure_hint.sh')" SILENT
expect "gh run list, property false -> expected" "$POST" \
  "$(pmk 'gh run list -R o/r' "completed	startup_failure	CICD	main	push	1	0s	1h")" \
  WARN hookSpecificOutput.additionalContext 'startup_failure is expected here: CI/CD is switched off for this repo (branch-protection-enabled=false)'
expect "gh api .../actions/runs JSON conclusion, repo from the path" "$POST" \
  "$(pmk 'gh api repos/o/r/actions/runs --jq .workflow_runs[0]' '{"status": "completed", "conclusion": "startup_failure"}')" \
  WARN hookSpecificOutput.additionalContext 'expected here'
export DSC_STARTUP_HINT_GH="$(winpath "$T/gh_true.py")"
expect "property true -> real" "$POST" \
  "$(pmk 'gh run view 123 --repo o/r' 'X main CICD #12 · 123  startup_failure')" \
  WARN hookSpecificOutput.additionalContext 'branch-protection-enabled=true: this startup_failure is real; investigate.'
export DSC_STARTUP_HINT_GH="$(winpath "$T/gh_fail.py")"
expect "lookup fails -> fallback instruction" "$POST" \
  "$(pmk 'gh run list -R o/r' "completed	startup_failure	CICD")" \
  WARN hookSpecificOutput.additionalContext 'read the repo custom property branch-protection-enabled'
out="$(pmk 'gh run list -R o/r' "completed	startup_failure" 2>/dev/null | DSC_STARTUP_FAILURE_HINT_DISABLE=1 bash "$POST")"
[ -z "$out" ] && ok "hint kill switch" || bad "hint kill switch"

exit "$FAIL"

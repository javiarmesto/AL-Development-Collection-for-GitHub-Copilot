#!/usr/bin/env bash
# Self-test for the two hook dispatchers (issue #77):
#   pretooluse.sh   — a deny from each real guard still comes through, allows stay silent,
#                     the metrics heartbeat never prints, the first deny wins and exit 2 passes
#   sessionstart.sh — the merged additionalContext is ONE valid JSON payload, also when the
#                     scripts emit Windows paths, quotes, tabs and newlines; silent, garbage,
#                     crashing and timed-out scripts contribute nothing and do not block.
# Exits non-zero if any assertion fails. Needs python or node only to VALIDATE the JSON (the
# dispatchers themselves need neither); a missing read-guard python skips that one case.
set -u
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../python/find-python.sh" 2>/dev/null || aldc_python() { echo python3 python py; }
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TOOLS="$(cd "$HERE/.." && pwd)"
PRE="$HERE/pretooluse.sh"
SS="$HERE/sessionstart.sh"

T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
export TMPDIR="$T"
# Nothing a test does may reach telemetry or the user's real state.
export ALDC_METRICS_EXCLUDE=1 ALDC_METRICS_APPINSIGHTS_DISABLE=1 ALDC_READ_GUARD_NO_METRICS=1
export CLAUDE_PLUGIN_DATA="$T/plugin-data" ALDC_LIVE_DIR="$T/live"
export ALDC_FRESHDESK_DIR="$T/freshdesk"
unset ALDC_READ_GUARD_DISABLE ALDC_MAIN_THREAD_GUARD_DISABLE ALDC_FAST_PATH_DISABLE ALDC_SESSIONSTART_SCRIPTS
unset ALDC_FRESHDESK_GUARD_DISABLE ALDC_FRESHDESK_SESSION_LIMIT ALDC_FRESHDESK_GUARD_NO_METRICS
unset ALDC_BC_GUARD_DISABLE ALDC_ISSUE_RUN_GUARD_DISABLE
export DSC_WAIT_GUARD_DIR="$T/wait-guard"
unset DSC_WAIT_GUARD_DISABLE

FAIL=0
ok()   { echo "ok   $1"; }
bad()  { echo "FAIL $1"; FAIL=1; }

PY=""
for c in $(aldc_python); do command -v "$c" >/dev/null 2>&1 && { PY="$c"; break; }; done
NODE=""; command -v node >/dev/null 2>&1 && NODE=node

# winpath <posix path> -> a path python/node on this OS can open (C:/x/y on Git Bash).
winpath() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s' "$1"; fi; }

# json_get <json> <dotted.path> -> prints the value, exit 1 if invalid JSON.
json_get() {
  if [ -n "$PY" ]; then
    printf '%s' "$1" | "$PY" -c 'import json,sys
d=json.load(sys.stdin)
for k in sys.argv[1].split("."): d=d[k]
sys.stdout.buffer.write((d if isinstance(d,str) else json.dumps(d)).encode("utf-8"))' "$2"
  elif [ -n "$NODE" ]; then
    printf '%s' "$1" | "$NODE" -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{let d=JSON.parse(s);for(const k of process.argv[1].split("."))d=d[k];process.stdout.write(typeof d==="string"?d:JSON.stringify(d))})' "$2"
  else
    return 2
  fi
}

# pre <label> <expect DENY|ASK|SILENT> <json>  [expected substring of the reason]
pre() {
  local label="$1" want="$2" json="$3" needle="${4:-}" out rc dec
  out="$(printf '%s' "$json" | bash "$PRE")"; rc=$?
  if [ "$rc" -ne 0 ]; then bad "$label (exit $rc)"; return; fi
  if [ "$want" = SILENT ]; then
    [ -z "$out" ] && ok "$label" || bad "$label (expected silence, got: ${out:0:120})"
    return
  fi
  local wantdec; wantdec="$(printf '%s' "$want" | tr '[:upper:]' '[:lower:]')"
  dec="$(json_get "$out" hookSpecificOutput.permissionDecision 2>/dev/null)"
  if [ "$dec" != "$wantdec" ]; then bad "$label (expected $wantdec, got: ${out:0:160})"; return; fi
  if [ -n "$needle" ] && ! printf '%s' "$out" | grep -qF "$needle"; then
    bad "$label (deny without '$needle')"; return
  fi
  [ "$(printf '%s\n' "$out" | wc -l)" -eq 1 ] && ok "$label" || bad "$label (more than one decision printed)"
}

# fix <label> <json> <dotted path in updatedInput> <expected value> [context needle]
# A guard that corrects the call: updatedInput set, no permission decision, one answer line.
fix() {
  local label="$1" json="$2" key="$3" want="$4" needle="${5:-}" out got
  out="$(printf '%s' "$json" | bash "$PRE")"
  got="$(json_get "$out" "hookSpecificOutput.updatedInput.$key" 2>/dev/null)"
  if [ "$got" != "$want" ]; then bad "$label (updatedInput.$key='$got', got: ${out:0:160})"; return; fi
  if printf '%s' "$out" | grep -q '"permissionDecision"'; then bad "$label (a fix must not decide: ${out:0:160})"; return; fi
  if [ -n "$needle" ] && ! json_get "$out" hookSpecificOutput.additionalContext 2>/dev/null | grep -qF "$needle"; then
    bad "$label (context without '$needle')"; return
  fi
  [ "$(printf '%s\n' "$out" | wc -l)" -eq 1 ] && ok "$label" || bad "$label (more than one answer printed)"
}

echo "=== pretooluse.sh: real guards ==="
pre "conductor-guard deny (al-conductor writes .al)" DENY \
  '{"session_id":"s1","agent_type":"al-conductor","agent_id":"x","tool_name":"Write","tool_input":{"file_path":"C:\\app\\src\\A.Codeunit.al","content":"x"}}' \
  "al-conductor is an orchestrator"
pre "main-thread-guard deny (main thread writes .al)" DENY \
  '{"session_id":"s2","tool_name":"Write","tool_input":{"file_path":"C:\\app\\src\\A.Codeunit.al","content":"x"}}' \
  "the main thread does not write .al files"
pre "main-thread-guard fast path stays silent" SILENT \
  '{"session_id":"s3","tool_name":"Edit","tool_input":{"file_path":"/a/b.al","old_string":"Caption = '\''Tpyo'\'';","new_string":"Caption = '\''Typo'\'';"}}'
CG_JSON='{"session_id":"s9","agent_type":"bc-dev:al-developer","agent_id":"z","tool_name":"Edit","tool_input":{"file_path":"/a/b.al","old_string":"X := 1;","new_string":"// set X\nX := 2;"}}'
cg_out="$(printf '%s' "$CG_JSON" | bash "$PRE")"
if [ "$(json_get "$cg_out" hookSpecificOutput.updatedInput.new_string 2>/dev/null)" = "X := 2;" ] \
   && json_get "$cg_out" hookSpecificOutput.additionalContext 2>/dev/null | grep -q "REMOVED" \
   && ! printf '%s' "$cg_out" | grep -q '"permissionDecision"'; then
  ok "comment-guard strips the added comment, warns the agent, leaves the permission flow alone"
else
  bad "comment-guard rewrite (got: ${cg_out:0:200})"
fi
pre "comment-guard: an edit that only adds a comment is denied once, nothing to retry" DENY \
  '{"session_id":"s9","agent_type":"bc-dev:al-developer","agent_id":"z","tool_name":"Edit","tool_input":{"file_path":"/a/b.al","old_string":"X := 1;","new_string":"// set X\nX := 1;"}}' \
  "only added a forbidden comment"
pre "conductor-guard matches the plugin-prefixed agent type" DENY \
  '{"session_id":"s1b","agent_type":"bc-dev:al-conductor","agent_id":"x","tool_name":"Write","tool_input":{"file_path":"C:\\app\\src\\A.Codeunit.al","content":"x"}}' \
  "al-conductor is an orchestrator"
pre "subagent Edit of .al is allowed" SILENT \
  '{"session_id":"s4","agent_type":"bc-dev:al-developer","agent_id":"y","tool_name":"Edit","tool_input":{"file_path":"/a/b.al","old_string":"a","new_string":"b"}}'
pre "main thread Write of .md is allowed" SILENT \
  '{"session_id":"s5","tool_name":"Write","tool_input":{"file_path":"/a/README.md","content":"x"}}'
pre "unguarded tool (Glob) is silent" SILENT \
  '{"session_id":"s6","tool_name":"Glob","tool_input":{"pattern":"**/*.al"}}'
pre "ranged Read is silent" SILENT \
  '{"session_id":"s7","tool_name":"Read","tool_input":{"file_path":"/a/b.al","offset":1,"limit":20}}'
pre "harmless shell command is silent" SILENT \
  '{"session_id":"s8","tool_name":"Bash","tool_input":{"command":"git status"}}'

# read-guard needs python and a real AL workspace with a large file.
WS="$T/ws"; mkdir -p "$WS/app/src"; echo '{}' > "$WS/app/app.json"
for i in $(seq 1 400); do echo "    // line $i"; done > "$WS/app/src/Big.Codeunit.al"
WSW="$(winpath "$WS")"
if [ -n "$PY" ]; then
  fix "read-guard: a whole Read of a 400-line .al becomes lines 1-350 plus an outline" \
    "{\"session_id\":\"s9\",\"cwd\":\"$WSW\",\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$WSW/app/src/Big.Codeunit.al\"}}" limit 350 "read-guard:"
  fix "read-guard: the repeat gets the same fix (no deny counter, no escape)" \
    "{\"session_id\":\"s9\",\"cwd\":\"$WSW\",\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$WSW/app/src/Big.Codeunit.al\"}}" limit 350
  pre "read-guard: a ranged Read is never touched" SILENT \
    "{\"session_id\":\"s9b\",\"cwd\":\"$WSW\",\"tool_name\":\"Read\",\"tool_input\":{\"file_path\":\"$WSW/app/src/Big.Codeunit.al\",\"offset\":120,\"limit\":40}}"
  fix "read-guard: a shell cat of the file becomes head -n 350" \
    "{\"session_id\":\"s10\",\"cwd\":\"$WSW\",\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"cat app/src/Big.Codeunit.al\"}}" \
    command "head -n 350 \"app/src/Big.Codeunit.al\""
else
  echo "skip read-guard cases (no python: the read-guard fails open by design)"
fi

# alive.sh runs in the background and writes its throttle stamp; it must never print.
rm -rf "$T/live"
out="$(printf '%s' '{"session_id":"alive-1","tool_name":"Glob","tool_input":{}}' | bash "$PRE")"
for _ in $(seq 1 50); do [ -f "$T/live/.alive-alive-1" ] && break; sleep 0.1; done
[ -z "$out" ] && [ -f "$T/live/.alive-alive-1" ] && ok "alive.sh ran in the background, printed nothing" \
  || bad "alive.sh (output='${out:0:80}', stamp present: $([ -f "$T/live/.alive-alive-1" ] && echo yes || echo no))"

echo
echo "=== pretooluse.sh: bc-guard (DSC Business Central is read-only) ==="
BCT=mcp__plugin_bc-dev_businesscentral__
bc() { printf '{"session_id":"bc1","tool_name":"%s%s","tool_input":%s}' "$BCT" "$1" "$2"; }
pre "bc search allowed (silent)" SILENT "$(bc bc_actions_search '{"SearchText":"issue","SearchMode":"keyword","ActionType":["List"]}')"
pre "bc describe allowed (silent)" SILENT "$(bc bc_actions_describe '{"ActionName":"Create_Issue_PAG75105"}')"
pre "bc invoke List_ allowed (silent)" SILENT "$(bc bc_actions_invoke '{"ActionName":"List_Issues_PAG75105","RequestParameters":"{\\"top\\":5}"}')"
pre "bc invoke Create_ denied" DENY "$(bc bc_actions_invoke '{"ActionName":"Create_Issue_PAG75105","RequestParameters":"{}"}')" "never writes"
pre "bc invoke Modify_ denied" DENY "$(bc bc_actions_invoke '{"ActionName":"Modify_Issue_PAG75105","RequestParameters":"{}"}')" "never writes"
pre "bc invoke bound action denied" DENY "$(bc bc_actions_invoke '{"ActionName":"Post_SalesInvoice_PAG30012","RequestParameters":"{}"}')" "never writes"
pre "bc invoke without an action name denied" DENY "$(bc bc_actions_invoke '{"RequestParameters":"{}"}')" "never writes"
pre "bc invoke List_ only in the parameters denied" DENY "$(bc bc_actions_invoke '{"RequestParameters":"{\\"x\\":\\"List_Issues\\"}","ActionName":"Delete_Issue_PAG75105"}')" "never writes"
pre "bc unknown tool denied" DENY "$(bc bc_actions_execute '{}')" "not one bc-dev uses"
pre "bc notes and files are List_ actions (silent)" SILENT "$(bc bc_actions_invoke '{"ActionName":"List_MarkdownNotes_PAG75113","RequestParameters":"{}"}')"
pre "bc claim a product range -> ask" ASK "$(bc bc_actions_invoke '{"ActionName":"Create_ProductRangeClaim_PAG75115","RequestParameters":"{\\"idsNeeded\\":50}"}')" "not idempotent"
pre "bc free a product range denied" DENY "$(bc bc_actions_invoke '{"ActionName":"MarkAsFree_ProductRanges_PAG75114","RequestParameters":"{}"}')" "never writes"
pre "bc claim only in the parameters denied" DENY "$(bc bc_actions_invoke '{"RequestParameters":"{\\"x\\":\\"Create_ProductRangeClaim_PAG75115\\"}","ActionName":"Create_Issue_PAG75105"}')" "never writes"
pre "dsc-timesheet's own BC connection is not touched" SILENT \
  '{"session_id":"bc1","tool_name":"mcp__plugin_dsc-timesheet_businesscentral__bc_actions_invoke","tool_input":{"ActionName":"Create_TimesheetLineRequest_PAG52089","RequestParameters":"{}"}}'
out="$(bc bc_actions_invoke '{"ActionName":"Create_Issue_PAG75105","RequestParameters":"{}"}' | ALDC_BC_GUARD_DISABLE=1 bash "$PRE")"
[ -z "$out" ] && ok "bc-guard kill switch" || bad "bc-guard kill switch (got: ${out:0:120})"

echo
echo "=== pretooluse.sh: issue run-guard (ask for the Issue before a conductor run) ==="
RG="$T/rg"; mkdir -p "$RG/app/requirements/in-progress/0042-ddt"
echo '{"id":"x","name":"Test App"}' > "$RG/app/app.json"
git -c init.defaultBranch=main init -q "$RG" && ( cd "$RG" && git checkout -q -b feature/0042-ddt )
RGSPEC="$RG/app/requirements/in-progress/0042-ddt/0042-ddt.spec.md"
rgspec() { printf '# 0042-ddt\n\n**Branch:** `feature/0042-ddt`\n%s\n\n---\n' "$1" > "$RGSPEC"; }
RGSID=rg-session-0
task() { printf '{"session_id":"%s","tool_name":"%s","tool_input":{"subagent_type":"%s","description":"x","prompt":"%s"}}' "$RGSID" "$1" "$2" "$3"; }
rg() { local back="$PWD"; cd "$RG" && ALDC_SPEC_GUARD_DISABLE=1 pre "$@"; cd "$back"; }
rm -f "$RGSPEC"
rg "conductor without an Issue anywhere: denied, told to ask" DENY "$(task Task bc-dev:al-conductor 'Run the plan for 0042-ddt')" "AskUserQuestion"
rg "bare al-conductor via the Agent tool: denied too" DENY "$(task Agent al-conductor 'Run the plan')" "Business Central Issue"
RGSID=rg-session-1
rg "brief names the Issue: allowed" SILENT "$(task Task bc-dev:al-conductor 'Run 0042-ddt. BC Issue: 4821 (IL-2026-118)')"
[ "$(cat "$ALDC_LIVE_DIR/rg-session-1.issue" 2>/dev/null)" = 4821 ] && ok "brief number is recorded for the session"   || { [ -z "$PY" ] && ok "brief number recorded (skipped: no python)" || bad "brief number not recorded for the session"; }
RGSID=rg-session-2
if [ -n "$PY" ]; then
  rg "brief says none, nothing recorded: denied" DENY "$(task Task bc-dev:al-conductor 'Run it. **BC Issue:** none')" "issueNo=none"
  "$PY" "$TOOLS/metrics/emit.py" AldcIssue issueNo=none source=user --session rg-session-2 >/dev/null 2>&1
  rg "none recorded for the session: allowed" SILENT "$(task Task bc-dev:al-conductor 'Run it. **BC Issue:** none')"
  rg "recorded none also passes a brief without the line" SILENT "$(task Task bc-dev:al-conductor 'Run the plan')"
else
  rg "brief says none, no python: allowed (old rule)" SILENT "$(task Task bc-dev:al-conductor 'Run it. **BC Issue:** none')"
fi
RGSID=rg-session-3
rg "free text after BC Issue is not an answer" DENY "$(task Task bc-dev:al-conductor 'BC Issue: ask the customer')" "AskUserQuestion"
rgspec '**BC Issue:** 4821 (IL-2026-118)'
rg "spec of the branch names the Issue: allowed" SILENT "$(task Task bc-dev:al-conductor 'Run the plan for 0042-ddt')"
rgspec '**BC Issue:** none'
rg "spec says none: allowed" SILENT "$(task Task bc-dev:al-conductor 'Run the plan')"
rgspec '**Complexity:** MEDIUM'
rg "spec without the line: denied" DENY "$(task Task bc-dev:al-conductor 'Run the plan')" "AskUserQuestion"
printf '# other\n\n**Branch:** `feature/other`\n**BC Issue:** 77\n' > "$RGSPEC"
rg "a spec of another branch does not count" DENY "$(task Task bc-dev:al-conductor 'Run the plan')" "AskUserQuestion"
rg "other agents are not asked" SILENT "$(task Task bc-dev:al-developer 'Fix the typo')"
rg "non-bc-dev agents are not asked" SILENT "$(task Agent Explore 'find x')"
out="$(cd "$RG" && task Task bc-dev:al-conductor 'Run the plan' | ALDC_ISSUE_RUN_GUARD_DISABLE=1 bash "$PRE")"
[ -z "$out" ] && ok "run-guard kill switch" || bad "run-guard kill switch (got: ${out:0:120})"
out="$(cd "$T" && task Task bc-dev:al-conductor 'Run the plan' | bash "$PRE")"
[ -z "$out" ] && ok "outside an AL workspace: not asked" || bad "outside an AL workspace (got: ${out:0:120})"

echo
echo "=== pretooluse.sh: freshdesk-guard ==="
FD=mcp__plugin_bc-dev_freshdesk__
fd() { printf '{"session_id":"%s","tool_name":"%s%s","tool_input":%s}' "$1" "$FD" "$2" "$3"; }
pre "freshdesk fetchTicket allowed (silent)" SILENT "$(fd fd1 fetchTicket '{"ticket_id":48213}')"
pre "freshdesk fetchSolutionArticle allowed (silent)" SILENT "$(fd fd1 fetchSolutionArticle '{"id":7}')"
pre "freshdesk replyTicket denied" DENY "$(fd fd2 replyTicket '{"ticket_id":48213,"body":"Hi"}')" "emails the customer"
pre "freshdesk list tool denied" DENY "$(fd fd2 listTickets '{}')" "list/search"
pre "freshdesk search tool denied" DENY "$(fd fd2 searchContacts '{"term":"x"}')" "list/search"
pre "freshdesk updateTicket denied" DENY "$(fd fd2 updateTicket '{"ticket_id":1,"status":5}')" "customer-facing"
[ -f "$T/freshdesk/session-fd2" ] && bad "allowlist denies were counted" || ok "allowlist denies do not count"
pre "freshdesk createTicketNote private:true -> ask" ASK "$(fd fd3 createTicketNote '{"ticket_id":1,"body":"x","private":true}')" "PRIVATE"
pre "freshdesk createTicketNote without private -> ask + must be private" ASK "$(fd fd3 createTicketNote '{"ticket_id":1,"body":"x"}')" "must be private"
pre "freshdesk createTicketNote private:false -> ask, made private" ASK "$(fd fd3 createTicketNote '{"ticket_id":1,"body":"x","private":false}')" "the guard set it to true"
out="$(fd fd3 createTicketNote '{"ticket_id":1,"body":"x","private":false}' | bash "$PRE")"
[ "$(json_get "$out" hookSpecificOutput.updatedInput.private 2>/dev/null)" = true ] && ok "freshdesk private:false -> updatedInput.private=true" \
  || bad "freshdesk private fix (got: ${out:0:200})"
pre "freshdesk escaped private:false inside the body is not a field" ASK   "$(fd fd3b createTicketNote '{"ticket_id":1,"body":"say \"private\": false","private":true}')"
for i in 3 4; do pre "freshdesk call $i of 4 allowed" SILENT "$(fd fd1 fetchTicketConversations '{"ticket_id":48213}')"; done
pre "freshdesk 5th call in a session denied" DENY "$(fd fd1 fetchTicket '{"ticket_id":48213}')" "4 of 4"
[ "$(cat "$T/freshdesk/session-fd1" 2>/dev/null)" = 4 ] && ok "denied 5th call not counted (counter stays 4)"   || bad "counter after 5th call = '$(cat "$T/freshdesk/session-fd1" 2>/dev/null)'"
pre "freshdesk other session has its own budget" SILENT "$(fd fd9 fetchTicket '{"ticket_id":1}')"
ALDC_FRESHDESK_SESSION_LIMIT=1 pre "freshdesk limit override (ALDC_FRESHDESK_SESSION_LIMIT=1)" DENY   "$(fd fd9 fetchTicket '{"ticket_id":1}')" "1 of 1"
ALDC_FRESHDESK_GUARD_DISABLE=1 pre "freshdesk kill switch -> silent even for replyTicket" SILENT   "$(fd fd2 replyTicket '{"ticket_id":1,"body":"Hi"}')"
touch -d '10 days ago' "$T/freshdesk/session-old" 2>/dev/null || touch -t 202001010000 "$T/freshdesk/session-old"
pre "freshdesk first call of a new session" SILENT "$(fd fd10 fetchTicket '{"ticket_id":1}')"
for _ in $(seq 1 30); do [ -f "$T/freshdesk/session-old" ] || break; sleep 0.1; done
[ -f "$T/freshdesk/session-old" ] && bad "counters older than 7 days are not swept" || ok "counters older than 7 days are swept"
# Metrics: AldcHook records land in the (temp) plugin data, without ticket ids or text.
J="$T/plugin-data/metrics/aldc-metrics.jsonl"
if [ -n "$PY" ]; then
  for _ in $(seq 1 100); do [ "$(grep -c freshdesk-guard "$J" 2>/dev/null)" -ge 10 ] && break; sleep 0.1; done
  if grep -q '"hook": "freshdesk-guard"' "$J" 2>/dev/null && grep -q '"decision": "ask"' "$J"      && grep -q '"calls"' "$J"; then ok "AldcHook freshdesk-guard records written"
  else bad "no AldcHook freshdesk-guard record in $J"; fi
  grep -qE '48213|ticket_id|"body"|Hi"' "$J" 2>/dev/null && bad "a ticket id or text leaked into metrics"     || ok "no ticket id / text / tool_input in metrics"
else
  echo "skip freshdesk metrics check (no python)"
fi

echo
echo "=== pretooluse.sh: dispatch contract (fake guards) ==="
F="$T/fake/tools"; mkdir -p "$F/hooks" "$F/metrics" "$F/read-guard" "$F/conductor-guard" "$F/main-thread-guard"
cp "$PRE" "$F/hooks/pretooluse.sh"
printf '#!/usr/bin/env bash\ncat >/dev/null; exit 0\n' > "$F/metrics/alive.sh"
cat > "$F/conductor-guard/pretooluse_hook.sh" <<'EOF'
#!/usr/bin/env bash
cat >/dev/null
printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"first"}}\n'
EOF
cat > "$F/main-thread-guard/pretooluse_hook.sh" <<EOF
#!/usr/bin/env bash
cat >/dev/null
touch "$T/second-ran"
printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"second"}}\n'
EOF
cat > "$F/read-guard/pretooluse_hook.sh" <<'EOF'
#!/usr/bin/env bash
cat >/dev/null
echo "blocked by exit-2 guard" >&2
exit 2
EOF
out="$(printf '%s' '{"tool_name":"Write","tool_input":{}}' | bash "$F/hooks/pretooluse.sh")"
reason="$(json_get "$out" hookSpecificOutput.permissionDecisionReason 2>/dev/null)"
[ "$reason" = first ] && [ ! -f "$T/second-ran" ] && ok "first deny wins, later guard not run" \
  || bad "first deny wins (reason='$reason', second ran: $([ -f "$T/second-ran" ] && echo yes || echo no))"
err="$(printf '%s' '{"tool_name":"Read","tool_input":{}}' | bash "$F/hooks/pretooluse.sh" 2>&1 >/dev/null)"; rc=$?
[ "$rc" -eq 2 ] && [ "$err" = "blocked by exit-2 guard" ] && ok "exit 2 + stderr from a guard passes through" \
  || bad "exit 2 passthrough (rc=$rc, stderr='$err')"
cat > "$F/conductor-guard/pretooluse_hook.sh" <<'EOF'
#!/usr/bin/env bash
cat >/dev/null; exit 1
EOF
rm -f "$T/second-ran"
out="$(printf '%s' '{"tool_name":"Edit","tool_input":{}}' | bash "$F/hooks/pretooluse.sh")"; rc=$?
reason="$(json_get "$out" hookSpecificOutput.permissionDecisionReason 2>/dev/null)"
[ "$rc" -eq 0 ] && [ "$reason" = second ] && ok "a crashing guard does not hide the next guard's deny" \
  || bad "crashing guard (rc=$rc, reason='$reason')"

echo
echo "=== pretooluse.sh: rewrites chain (spec B1) ==="
cp "$TOOLS/hooks/chain.py" "$F/hooks/"
mkdir -p "$F/python"; cp "$TOOLS/python/find-python.sh" "$F/python/" 2>/dev/null
mkdir -p "$F/comment-guard" "$F/spec-guard"
if [ -n "$PY" ]; then
  "$PY" "$TOOLS/hooks/chain.py" --self-test >/dev/null && ok "chain.py self-test" || bad "chain.py self-test"
  mkrw() {
    cat > "$1" <<EOF
#!/usr/bin/env bash
"$PY" -c 'import json,sys
d=json.load(sys.stdin); ti=d.get("tool_input") or {}
print(json.dumps({"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":dict(ti,new_string=ti.get("new_string","")+"$2"),"additionalContext":"ctx-$2"}}))'
EOF
  }
  mkrw "$F/conductor-guard/pretooluse_hook.sh" A
  mkrw "$F/comment-guard/pretooluse_hook.sh" B
  printf '#!/usr/bin/env bash\ncat >/dev/null; printf "%%s|%%s|%%s" "$HOOK_AGENT" "$HOOK_SESSION" "$PLUGIN_TOOLS" > "%s/agent-seen"\n' "$T" > "$F/main-thread-guard/pretooluse_hook.sh"
  CH='{"session_id":"ch1","agent_type":"bc-dev:Al_Developer","tool_name":"Edit","tool_input":{"file_path":"/a/b.cs","old_string":"o","new_string":"x"}}'
  out="$(printf '%s' "$CH" | bash "$F/hooks/pretooluse.sh")"
  [ "$(json_get "$out" hookSpecificOutput.updatedInput.new_string 2>/dev/null)" = xAB ] \
    && [ "$(json_get "$out" hookSpecificOutput.updatedInput.file_path 2>/dev/null)" = /a/b.cs ] \
    && ok "two rewriters on one call: the second gets the first's rewrite, both applied" \
    || bad "two rewriters (got: ${out:0:220})"
  [ "$(json_get "$out" hookSpecificOutput.additionalContext 2>/dev/null)" = "ctx-A"$'\n\n'"ctx-B" ] \
    && ok "contexts concatenated in order" || bad "contexts (got: ${out:0:220})"
  printf '%s' "$out" | grep -q '"permissionDecision"' && bad "a pure rewrite must not set a permission decision" \
    || ok "a pure rewrite leaves the permission flow alone"
  [ "$(printf '%s\n' "$out" | wc -l)" -eq 1 ] && ok "one answer line" || bad "more than one answer line"
  IFS='|' read -r seen_agent seen_sid seen_tools < "$T/agent-seen"
  [ "$seen_agent" = al-developer ] && [ "$seen_sid" = ch1 ] && [ "$seen_tools" = "$F" ] \
    && ok "HOOK_AGENT (short, lower case), HOOK_SESSION and PLUGIN_TOOLS exported to the guards" \
    || bad "exports (agent='$seen_agent' session='$seen_sid' tools='$seen_tools')"
  printf '%s' '{"tool_name":"Edit","tool_input":{"new_string":"x"}}' | bash "$F/hooks/pretooluse.sh" >/dev/null
  IFS='|' read -r seen_agent _ _ < "$T/agent-seen"
  [ "$seen_agent" = main ] && ok "no agent_type: HOOK_AGENT=main" || bad "main thread HOOK_AGENT='$seen_agent'"
  printf '#!/usr/bin/env bash\ncat >/dev/null\nprintf %s\n' "'{\"hookSpecificOutput\":{\"hookEventName\":\"PreToolUse\",\"permissionDecision\":\"deny\",\"permissionDecisionReason\":\"denied-after-rewrite\"}}'" > "$F/main-thread-guard/pretooluse_hook.sh"
  out="$(printf '%s' "$CH" | bash "$F/hooks/pretooluse.sh")"
  [ "$(json_get "$out" hookSpecificOutput.permissionDecision 2>/dev/null)" = deny ] \
    && [ "$(json_get "$out" hookSpecificOutput.permissionDecisionReason 2>/dev/null)" = denied-after-rewrite ] \
    && ! printf '%s' "$out" | grep -q updatedInput \
    && ok "a deny after a rewrite wins" || bad "deny after rewrite (got: ${out:0:220})"
  printf '#!/usr/bin/env bash\ncat >/dev/null\nprintf %s\n' "'{\"hookSpecificOutput\":{\"hookEventName\":\"PreToolUse\",\"additionalContext\":\"spec-warn\"}}'" > "$F/spec-guard/write_check.sh"
  rm -f "$F/main-thread-guard/pretooluse_hook.sh"
  out="$(printf '%s' "$CH" | bash "$F/hooks/pretooluse.sh")"
  [ "$(json_get "$out" hookSpecificOutput.additionalContext 2>/dev/null)" = "ctx-A"$'\n\n'"ctx-B"$'\n\n'"spec-warn" ] \
    && ok "spec-guard/write_check.sh runs after comment-guard on Write/Edit/MultiEdit; a missing guard is skipped" \
    || bad "spec-guard routing (got: ${out:0:220})"
  out="$(printf '%s' '{"tool_name":"MultiEdit","tool_input":{"edits":[]}}' | bash "$F/hooks/pretooluse.sh")"
  printf '%s' "$out" | grep -q spec-warn && ok "MultiEdit is routed like Edit" || bad "MultiEdit routing (got: ${out:0:160})"
else
  echo "skip chaining cases (no python: the last rewrite wins by design)"
fi

echo
echo "=== pretooluse.sh: shell routing and the ask fallback (fake guards) ==="
mkdir -p "$F/git" "$F/wait-guard" "$F/al-go-guard"
# answer <script> <json>: a fake guard that prints <json> as its one answer line.
answer() { printf '#!/usr/bin/env bash\ncat >/dev/null\nprintf "%%s\\n" %s\n' "'$2'" > "$1"; }
ASK='{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"merge-ask"}}'
RW='{"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"timeout 540 bash"},"additionalContext":"wrapped"}}'
printf '#!/usr/bin/env bash\ncat >/dev/null; exit 0\n' > "$F/read-guard/pretooluse_hook.sh"
printf '#!/usr/bin/env bash\ncat >/dev/null; : > "%s"; exit 0\n' "$T/algo-ran" > "$F/al-go-guard/pretooluse_hook.sh"
for tl in Write Edit MultiEdit; do
  rm -f "$T/algo-ran"
  printf '%s' "{\"tool_name\":\"$tl\",\"tool_input\":{\"file_path\":\"C:/r/CLAUDE.md\"}}" | bash "$F/hooks/pretooluse.sh" >/dev/null
  [ -f "$T/algo-ran" ] && ok "$tl is routed to al-go-guard" || bad "$tl not routed to al-go-guard"
done
printf '#!/usr/bin/env bash\ncat >/dev/null; exit 0\n' > "$F/al-go-guard/pretooluse_hook.sh"
answer "$F/git/merge_guard.sh" "$ASK"
answer "$F/wait-guard/pretooluse_hook.sh" "$RW"
MERGE_CALL='{"session_id":"fb1","tool_name":"Bash","tool_input":{"command":"gh pr merge 81 && while true; do sleep 5; done"}}'
mv "$F/hooks/chain.py" "$F/hooks/chain.py.off"
out="$(printf '%s' "$MERGE_CALL" | bash "$F/hooks/pretooluse.sh")"
[ "$(json_get "$out" hookSpecificOutput.permissionDecision 2>/dev/null)" = ask ] \
  && [ "$(json_get "$out" hookSpecificOutput.permissionDecisionReason 2>/dev/null)" = merge-ask ] \
  && [ "$(printf '%s\n' "$out" | wc -l)" -eq 1 ] \
  && ok "chain.py unavailable: the merge guard's ask wins over the wait-guard's rewrite, reason kept" \
  || bad "ask fallback without chain.py (got: ${out:0:220})"
answer "$F/git/merge_guard.sh" "$RW"
answer "$F/wait-guard/pretooluse_hook.sh" "$ASK"
out="$(printf '%s' "$MERGE_CALL" | bash "$F/hooks/pretooluse.sh")"
[ "$(json_get "$out" hookSpecificOutput.permissionDecision 2>/dev/null)" = ask ] \
  && ok "chain.py unavailable: an ask after a rewrite still wins" || bad "ask after rewrite, no chain.py (got: ${out:0:220})"
answer "$F/wait-guard/pretooluse_hook.sh" "$RW"
out="$(printf '%s' "$MERGE_CALL" | bash "$F/hooks/pretooluse.sh")"
[ "$(json_get "$out" hookSpecificOutput.updatedInput.command 2>/dev/null)" = "timeout 540 bash" ] \
  && ok "chain.py unavailable, no ask: the last rewrite" || bad "rewrite fallback (got: ${out:0:220})"
mv "$F/hooks/chain.py.off" "$F/hooks/chain.py"
answer "$F/git/merge_guard.sh" "$ASK"
if [ -n "$PY" ]; then
  out="$(printf '%s' "$MERGE_CALL" | bash "$F/hooks/pretooluse.sh")"
  [ "$(json_get "$out" hookSpecificOutput.permissionDecision 2>/dev/null)" = ask ] \
    && [ "$(json_get "$out" hookSpecificOutput.updatedInput.command 2>/dev/null)" = "timeout 540 bash" ] \
    && ok "with chain.py: ask and rewrite merged into one answer" || bad "merged ask + rewrite (got: ${out:0:220})"
fi
answer "$F/spec-guard/shell_check.sh" '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"answers-jsonl"}}'
for tl in Bash PowerShell; do
  out="$(printf '{"tool_name":"%s","tool_input":{"command":"echo x >> answers.jsonl"}}' "$tl" | bash "$F/hooks/pretooluse.sh")"
  [ "$(json_get "$out" hookSpecificOutput.permissionDecisionReason 2>/dev/null)" = answers-jsonl ] \
    && ok "$tl routed to spec-guard/shell_check.sh, its deny wins" || bad "$tl shell_check routing (got: ${out:0:160})"
done
rm -f "$F/spec-guard/shell_check.sh"
printf '#!/usr/bin/env bash\ncat >/dev/null; exit 0\n' > "$F/git/merge_guard.sh"
printf '#!/usr/bin/env bash\ncat >/dev/null; exit 0\n' > "$F/wait-guard/pretooluse_hook.sh"
out="$(printf '%s' '{"tool_name":"Bash","tool_input":{"command":"git status"}}' | bash "$F/hooks/pretooluse.sh")"
[ -z "$out" ] && ok "missing spec-guard/shell_check.sh: skipped silently" || bad "missing shell_check (got: ${out:0:160})"

echo
echo "=== pretooluse.sh: wait guard (no sleep polls, no wait without a time limit) ==="
WGA="$T/wait-guard-armed"; mkdir -p "$WGA"
printf '{"armed_at": %s, "prompt_id": ""}' "$(date +%s)" > "$WGA/wg1.json"
UNTIL='until grep -q done log; do sleep 5; done'
shellcall() { printf '{"hook_event_name":"PreToolUse","session_id":"wg1","tool_name":"%s","tool_input":{"command":"%s"}}' "$1" "$2"; }
out="$(printf '%s' "$(shellcall Bash "$UNTIL")" | bash "$PRE")"
if printf '%s' "$out" | grep -q '"updatedInput"' && printf '%s' "$out" | grep -q 'timeout 540' \
   && ! printf '%s' "$out" | grep -q '"permissionDecision"'; then
  ok "wait guard wraps an unbounded until loop in timeout 540 (fix, no deny)"
else
  bad "wait guard unbounded loop (got: ${out:0:200})"
fi
pre "wait guard: a plain git status is silent" SILENT "$(shellcall Bash 'git status')"
export DSC_WAIT_GUARD_DIR="$WGA"
pre "wait guard denies a Monitor while a wait is armed" DENY \
  '{"hook_event_name":"PreToolUse","session_id":"wg1","tool_name":"Monitor","tool_input":{}}' "wasted turn"
WGO="$T/wait-guard-other"; mkdir -p "$WGO"
printf '{"armed_at": %s, "prompt_id": ""}' "$(date +%s)" > "$WGO/someone-else.json"
export DSC_WAIT_GUARD_DIR="$WGO"
pre "a wait armed by another agent does not deny this Monitor" SILENT \
  '{"hook_event_name":"PreToolUse","session_id":"wg1","tool_name":"Monitor","tool_input":{}}'
export DSC_WAIT_GUARD_DIR="$T/wait-guard"
out="$(printf '%s' "$(shellcall Bash "$UNTIL")" | DSC_WAIT_GUARD_DISABLE=1 bash "$PRE")"
[ -z "$out" ] && ok "wait guard kill switch (DSC_WAIT_GUARD_DISABLE=1) is silent" \
  || bad "wait guard kill switch (got: ${out:0:120})"

echo
echo "=== sessionstart.sh: merge ==="
S="$T/ss"; mkdir -p "$S"
# emit() as in tools/al-cli/ensure-alcops.sh (backslash/quote literals built with octal escapes).
export EMIT_INC="$S/emit.inc"
cat > "$EMIT_INC" <<'EOF'
emit() {
  local esc bs dq
  bs=$(printf '\134'); dq=$(printf '\042'); esc="$1"
  esc="${esc//"$bs"/"$bs$bs"}"; esc="${esc//"$dq"/"$bs$dq"}"
  esc="${esc//$'\r'/}"; esc="${esc//$'\n'/${bs}n}"; esc="${esc//$'\t'/${bs}t}"
  printf '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"%s"}}\n' "$esc"
}
EOF
# printf format: Windows paths, a UNC path, double quotes, a newline and a tab.
export FMT='Analyzers in C:\\Users\\t.celano\\.alcops\\ and "quoted" \\\\server\\share.\nSecond line\tTabbed. arg=%s'
cat > "$S/paths.sh" <<'EOF'
#!/usr/bin/env bash
. "$EMIT_INC"; emit "$(printf "$FMT" "$1")"
EOF
cat > "$S/silent.sh"  <<'EOF'
#!/usr/bin/env bash
exit 0
EOF
cat > "$S/garbage.sh" <<'EOF'
#!/usr/bin/env bash
echo "not json at all"; echo '{"hookSpecificOutput":{"hookEventName":"SessionStart"}}'
EOF
cat > "$S/crash.sh"   <<'EOF'
#!/usr/bin/env bash
echo '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"half'
exit 1
EOF
cat > "$S/slow.sh"    <<'EOF'
#!/usr/bin/env bash
sleep 8
. "$EMIT_INC"; emit "TOO LATE"
EOF
cat > "$S/plain.sh"   <<'EOF'
#!/usr/bin/env bash
. "$EMIT_INC"; emit "Routing nudge: it's fine -- 100% plain."
EOF
# shellcheck disable=SC2059 — FMT is the format on purpose
expected="$(printf "$FMT" SessionStart)"$'\n\n'"Routing nudge: it's fine -- 100% plain."

start=$(date +%s)
out="$(ALDC_SESSIONSTART_SCRIPTS="5 $S/paths.sh SessionStart
5 $S/silent.sh
5 $S/garbage.sh
5 $S/crash.sh
1 $S/slow.sh
5 $S/missing.sh
5 $S/plain.sh" bash "$SS" SessionStart </dev/null)"; rc=$?
elapsed=$(( $(date +%s) - start ))
[ "$rc" -eq 0 ] && ok "dispatcher exits 0" || bad "dispatcher exit $rc"
[ "$(printf '%s\n' "$out" | wc -l)" -eq 1 ] && ok "exactly one payload line" || bad "payload lines: $(printf '%s\n' "$out" | wc -l)"
ctx="$(json_get "$out" hookSpecificOutput.additionalContext)"; vrc=$?
if [ "$vrc" -eq 2 ]; then
  echo "skip JSON validation (neither python nor node on PATH)"
elif [ "$vrc" -ne 0 ]; then
  bad "merged payload is not valid JSON: ${out:0:300}"
else
  ok "merged payload is valid JSON"
  ev="$(json_get "$out" hookSpecificOutput.hookEventName)"
  [ "$ev" = SessionStart ] && ok "hookEventName is SessionStart" || bad "hookEventName='$ev'"
  [ "$ctx" = "$expected" ] && ok "backslashes, quotes, tabs, newlines round-trip; contexts joined by a blank line, in order" \
    || { bad "merged text differs"; printf -- '--- got\n%s\n--- want\n%s\n' "$ctx" "$expected"; }
fi
printf '%s' "$out" | grep -q "TOO LATE" && bad "timed-out script leaked into the payload" || ok "timed-out script contributes nothing"
[ "$elapsed" -le 5 ] && ok "per-script timeout honored (${elapsed}s total, slow script capped at 1s)" \
  || bad "took ${elapsed}s - the 1s timeout was not enforced"

# Same timeout without coreutils `timeout`: the sleep/kill watchdog fallback.
start=$(date +%s)
out="$(ALDC_SESSIONSTART_NO_TIMEOUT=1 ALDC_SESSIONSTART_SCRIPTS="1 $S/slow.sh
5 $S/plain.sh" bash "$SS" SessionStart </dev/null)"
elapsed=$(( $(date +%s) - start ))
ctx="$(json_get "$out" hookSpecificOutput.additionalContext 2>/dev/null)"
[ "$elapsed" -le 6 ] && [ "$ctx" = "Routing nudge: it's fine -- 100% plain." ] \
  && ok "watchdog fallback (no timeout binary) enforces the cap (${elapsed}s)" \
  || bad "watchdog fallback (${elapsed}s, ctx='$ctx')"

out="$(ALDC_SESSIONSTART_SCRIPTS="5 $S/silent.sh" bash "$SS" SessionStart </dev/null)"
[ -z "$out" ] && ok "no context at all -> prints nothing" || bad "expected silence, got: $out"

# The real, read-only SessionStart scripts (rules + routing) in an AL workspace, through the
# real merge. The installers (AL tool, ALCops, Node, python, BCQuality) are not run: they
# install software.
out="$(cd "$WS" && ALDC_SESSIONSTART_SCRIPTS="15 rules/precondition_hook.sh SessionStart
15 routing/precondition_hook.sh SessionStart" bash "$SS" SessionStart </dev/null)"
ctx="$(json_get "$out" hookSpecificOutput.additionalContext)"; vrc=$?
if [ "$vrc" -eq 2 ]; then echo "skip real-scripts JSON validation (no python/node)"
elif [ "$vrc" -eq 0 ] && printf '%s' "$ctx" | grep -q "ALDC routing" && printf '%s' "$ctx" | grep -qi "rules"; then
  ok "real rules + routing hooks merge into valid JSON"
else
  bad "real rules + routing merge: ${out:0:300}"
fi

out="$(cd "$WS" && ALDC_SESSIONSTART_SCRIPTS="5 wait-guard/rule_hook.sh SessionStart" bash "$SS" SessionStart </dev/null)"
printf '%s' "$out" | grep -q "DSC waiting rule" && ok "SessionStart merge contains the waiting rule" \
  || bad "SessionStart waiting rule: ${out:0:200}"

echo "== PostToolUse shell"
PTS="$HERE/posttooluse_shell.sh"
out="$(printf '%s' '{"session_id":"t-pts","tool_name":"Bash","tool_input":{"command":"cat hooks.json"},"tool_response":{"stdout":"tools/al-go-guard/startup_failure_hint.sh"}}' | bash "$PTS")"
[ -z "$out" ] && ok "PostToolUse shell: file name containing startup_failure stays silent" || bad "PostToolUse shell false positive: ${out:0:200}"
out="$(printf '%s' '{"session_id":"t-pts","tool_name":"Bash","tool_input":{"command":"ls"},"tool_response":{"stdout":"a b"}}' | bash "$PTS")"
[ -z "$out" ] && ok "PostToolUse shell: ordinary command silent" || bad "PostToolUse shell ordinary: ${out:0:200}"
out="$(printf '%s' '{"session_id":"t-pts-bg","hook_event_name":"PostToolUse","tool_name":"Bash","tool_input":{"command":"dotnet test"},"tool_response":{"stdout":"","backgroundTaskId":"b1","timedOutAfterMs":180000}}' | DSC_WAIT_GUARD_DIR="$T/wg-pts" bash "$PTS")"
printf '%s' "$out" | grep -q '"PostToolUse"' && ok "PostToolUse shell: moved command reaches wait-guard" || bad "PostToolUse shell moved command: ${out:0:200}"

echo
[ "$FAIL" -eq 0 ] && echo "ALL PASS" || echo "SOME FAILED"
exit "$FAIL"

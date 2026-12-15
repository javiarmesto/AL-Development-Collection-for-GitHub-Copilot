#!/usr/bin/env bash
#
# UserPromptSubmit hook (spec B5, the only UserPromptSubmit entry in hooks/hooks.json, one bash
# process, no python). In an AL workspace (app.json at the session folder or one level down) it
# adds one line of context to every user prompt: AL code goes to al-developer, and a main-thread
# Write/Edit of .al is denied. A PreToolUse guard only runs after the model has written the whole
# file, so the reminder has to arrive before the model decides; recency beats the SessionStart
# routing text. Silent anywhere else.
#
# Kill switch: ALDC_PROMPT_REMINDER_DISABLE=1. Self-test: bash tools/prompt-reminder/test_prompt_hook.sh
set -uo pipefail
[ "${ALDC_PROMPT_REMINDER_DISABLE:-}" = "1" ] && exit 0
cat >/dev/null 2>&1 || true
found=0
for f in ./app.json ./*/app.json; do [ -f "$f" ] && { found=1; break; }; done
[ "$found" = 1 ] || exit 0
printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"Code edits in this repo go to al-developer via Task; describe the change, do not paste the code; a main-thread Write/Edit of .al is denied."}}'
exit 0

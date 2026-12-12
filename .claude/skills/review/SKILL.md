---
name: review
description: Independent read-only review of an AL increment implemented directly by Developer, without Conductor. Checks acceptance, BCQuality and current validation evidence before human approval.
argument-hint: Objective, acceptance criteria, files/diff and available build/test evidence
---

# /aldc:review

Delegate this to the `aldc:al-reviewer` subagent with the `Agent`/`Task` tool (`subagent_type: "aldc:al-reviewer"`, `run_in_background: false`), so that it runs with its own read-only tool list instead of this session's. The reviewer has no shell, so compute the scope here first: the files named in the input, or else `git diff --name-only main...HEAD` plus `git status --porcelain` for uncommitted changes, filtered to `*.al`. Then run BCQuality's own review skill for the domains of the change, outside this session: `node "${CLAUDE_PROJECT_DIR}/claude-plugin/tools/factory/factory.js" --step review --project . --base main` (Bash timeout 600000; `--files a.al,b.al` instead of `--base` for files the input names; add `--host copilot` on Copilot CLI). It runs `bcquality:al-code-review` once per knowledge domain (up to four), each in its own isolated subsession, and prints one JSON line: `result` (`executed`, `failed`, or `not-run` with the reason), `skills-run`, the report `file`, and the findings as `gating` and `other`. Do not load the BCQuality skill yourself in its place. In the prompt, state `scope: increment`, add either *"BCQuality provider: ALDC executed BCQuality's review skill before you, one isolated step per domain (<skills-run>); its reports are in <file>. Record provider.executed true, provider.execution "runner-domain-scoped", skills-run and that file, and do not repeat their findings."* or *"No BCQuality provider review ran (<reason>)."*, and pass the input below, the project root, that file list, the build/test evidence you have and any plan or spec path under `.claude/plans/`. Return its report to the user as it comes, without rewriting its verdict, followed by the BCQuality findings of that step (`gating` first), each with its article path and location; a `gating` finding there means the increment needs revision whatever the reviewer's verdict says. Only if the host cannot launch subagents, read `${CLAUDE_PROJECT_DIR}/claude-plugin/agents/al-reviewer.md` in full and act as that agent in scope `increment`, stating that the read-only tool list is not enforced.

Input: **$ARGUMENTS**

Requirement artifacts live under `.claude/plans/` in the project; run `/aldc:al-initialize` once if that folder does not exist.

---
name: develop
description: AL Developer - Tactical implementation specialist for Business Central extensions. Edits AL, builds via the terminal, and validates with tests. Implements features following specifications without making architectural decisions. Use when you need to implement, code, debug, or fix AL code directly.
argument-hint: Implementation task, bug fix, or feature to code (e.g., "Add email validation field to Customer table")
---

**Codex only.** Read [Codex bindings](${CLAUDE_PROJECT_DIR}/claude-plugin/docs/codex-runtime.md) first for paths, delegation, checks and host selection.

# /aldc:develop

Read `${CLAUDE_PROJECT_DIR}/claude-plugin/agents/al-implementer.md` in full (if a read stops before the end of the file, read the rest with offset/limit and state the line ranges you read; a part you could not read is a declared gap) and act as that agent in mode `direct` for the rest of this session. The runtime line at the top of that file and `${CLAUDE_PROJECT_DIR}/claude-plugin/docs/claude-runtime.md` are binding. This skill changes session instructions, not host permissions; for an enforced agent tool list launch `claude --agent aldc:al-implementer` and verify its effective tools. Activating the role is not a delegation: do not launch `aldc:al-implementer` for it. A second opinion from that subagent is a separate act, only on request, and follows *Role activation, full reading and delegation* in `${CLAUDE_PROJECT_DIR}/claude-plugin/docs/claude-runtime.md`.

Input: **$ARGUMENTS**

Requirement artifacts live under `.claude/plans/` in the project; run `/aldc:al-initialize` once if that folder does not exist.

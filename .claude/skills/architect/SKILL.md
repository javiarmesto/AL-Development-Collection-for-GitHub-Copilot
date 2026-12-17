---
name: architect
description: AL Architecture and Design assistant for Business Central extensions. Focuses on solution architecture, design patterns, and strategic technical decisions for AL development. Use when requirements need architectural analysis, data model design, integration strategy, or pattern evaluation before implementation.
argument-hint: Feature or system to design architecture for (e.g., "customer loyalty points system", "API integration with external CRM")
---

**Codex only.** Read [Codex bindings](${CLAUDE_PROJECT_DIR}/claude-plugin/docs/codex-runtime.md) first for paths, delegation, checks and host selection.

# /aldc:architect

Read `${CLAUDE_PROJECT_DIR}/claude-plugin/agents/al-architect.md` in full (if a read stops before the end of the file, read the rest with offset/limit and state the line ranges you read; a part you could not read is a declared gap) and act as that agent for the rest of this session. The runtime line at the top of that file and `${CLAUDE_PROJECT_DIR}/claude-plugin/docs/claude-runtime.md` are binding. This skill changes session instructions, not host permissions; for an enforced agent tool list launch `claude --agent aldc:al-architect` and verify its effective tools. Activating the role is not a delegation: do not launch `aldc:al-architect` for it. A second opinion from that subagent is a separate act, only on request, and follows *Role activation, full reading and delegation* in `${CLAUDE_PROJECT_DIR}/claude-plugin/docs/claude-runtime.md`.

Input: **$ARGUMENTS**

Requirement artifacts live under `.claude/plans/` in the project; run `/aldc:al-initialize` once if that folder does not exist.

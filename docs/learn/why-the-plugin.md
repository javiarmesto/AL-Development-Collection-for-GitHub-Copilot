# Why the plugin, and why fewer agents

[Español](why-the-plugin-es.md) · [Learn ALDC 6.0](index.md)

## Why new work moved to the plugin

The collection for VS Code Copilot Chat is frozen at 5.3.0 since 12 December 2026 and gets only
security and bug fixes. New work goes into the `aldc` plugin. The repository gives these reasons.

**VS Code is retiring the harness the collection depends on.** VS Code deprecated its Local agent
harness in 1.146 and plans to remove it in February 2027. The collection's handoffs between agents
run only in that harness. Its workflows already moved to skills in 5.3.0 for the same reason: the
Copilot harness does not load prompt files.

**One plugin, two hosts.** The same `aldc` plugin runs on Claude Code and on GitHub Copilot CLI,
with the same files in `.claude/plans/`. A spec approved on one host can be built on the other.

**The checks run by code, not by goodwill.** The plugin brings what the collection could not:

- Hooks on session start, tool use, subagent start and stop. In `pre-approved` mode the stop hook
  blocks a final report that the evidence does not back: a red or stale build, tests reported as
  passed without a test runner, tables without tabledata in a permission set.
- Tickets with disjoint object ID ranges, built in parallel in git worktrees, and merged by a
  deterministic script that refuses an object outside the ticket's range.
- BCQuality called by phase: knowledge questions before the cut, a review by domain before the
  final review, security and privacy first.
- Stray whitespace found and fixed by code, with no model.
- The unattended factory ([Why the factory](why-the-factory.md)).

**What is still open.** VS Code agent plugins accept the Claude plugin format, so the plugin may
run in VS Code too. That has not been tested. Until it is, the collection remains the edition for
VS Code, and extension 5.4.x lets you follow plugin projects there.

## From 13 agents to 10

The collection ships 13 agents in `agents/`. The plugin ships 8 in `claude-plugin/agents/` and 2 in
the optional `claude-plugin-extras/agents/`. Both counts were checked against the files.

| Collection (5.3.0) | Group | Plugin (6.0.16) |
| --- | --- | --- |
| `al-architect` | Core | `al-architect` |
| `al-spec-agent` | Core | `al-spec-agent` |
| `al-conductor` | Core | `al-conductor` |
| `al-developer` | Core | `al-implementer`, mode `direct` (`/aldc:develop`) |
| `al-presales` | Core | `al-presales` in `aldc-extras` |
| `al-triage` | On demand | `al-triage` |
| `dredd` | On demand | `al-reviewer`, scope `audit` (`/aldc:audit`) |
| `al-developer-reviewer` | On demand | `al-reviewer`, scope `increment` (`/aldc:review`) |
| `al-planning-subagent` | Subagent | `al-researcher` |
| `al-implement-subagent` | Subagent | `al-implementer`, mode `phase` |
| `al-review-subagent` | Subagent | `al-reviewer`, scope `phase` |
| `al-knowledge-consultant` | Subagent | `al-knowledge-consultant` |
| `al-agent-builder` | Extension | `al-agent-builder` in `aldc-extras` |

Five plus three plus four plus one is 13. In the plugin, 13 names became 10 agents: no role was
dropped. `al-reviewer` also gained a fourth scope, `validate`, which checks the delivered work
against the original request (6.0.0).

## Why fewer agents

The change was made in plugin 5.4.0, described as "prune before the factory", and finished in 6.0.0.

- **One contract per job.** The direct developer and the implementation subagent both wrote AL
  from a spec; three agents reviewed code read-only (the review subagent, the developer reviewer
  and Dredd). Each pair or trio became one agent with an explicit mode or scope, so a rule
  changes in one place. `al-reviewer` has no write or shell tool in any scope.
- **A rename that says what it does.** The planning subagent researches; it does not plan. It is
  now `al-researcher`.
- **A smaller core.** Pre-sales and agent building do not take part in building a requirement.
  They moved to `aldc-extras`, which you install only if you need them.
- **What stayed out of the count.** The `al-agent-toolkit` rule stays in the core plugin, because
  the implementer and the reviewer apply it to any app that extends `Agent Metadata Provider`.

The six old names lived as aliases in 5.4.x and were removed in 6.0.0. A caller that launches an
old name gets "agent not found". Report `skill.id` values (`al-review-subagent`,
`al-developer-reviewer`, `dredd`) did not change: they name report formats, not agents.

## A note on the collection's own counts

`CLAUDE.md` in the repository root describes the collection as "5 core + 3 on-demand +
4 subagents + 1 extension", which matches `agents/`. Its project-structure block says
"3 subagents"; the files show four.

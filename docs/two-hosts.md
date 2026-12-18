# Using three hosts in one repository

ALDC 6.1.1 Public Preview shares a single factory across Claude Code, GitHub Copilot CLI and Codex CLI. Use the same checkout, including its local plans. Stop one runner before starting another. Review blocked.md, decisions and pending tests before resuming. Never remove an active lock.

[Installation](preview-6-1.md) · [Codex project setup, permissions and costs](codex-6.md) · [Three-host evaluation](cronus-042-regenerado.md)

## Claude Code and Copilot CLI

The comparison below covers the two clients measured in the original setup study. Codex has its own instructions and hook trust model. Consult the Codex setup guide above before changing clients.

![What each host loads in one repository](assets/images/aldc-two-hosts.svg)

## What Claude Code and Copilot CLI share

| Shared | Where |
|---|---|
| The plugin: agents, skills, hooks, factory | `aldc@aldc-marketplace` from the shared preview archive |
| Requirements, specs, tickets, reviews, memory | `.claude/plans/` |
| Path-scoped AL rules | `.claude/rules/`, copied by `/aldc:al-initialize` |
| Project instructions | `CLAUDE.md`, with the block that `/aldc:al-initialize` manages |
| Worktrees of the factory and of the Conductor | `.claude/worktrees/` |
| Deterministic checks | `factory.js --step` with `probe`, `knowledge`, `review` or `whitespace`, `aldc-verify` |

A spec approved in one host can be built in the other: the factory and the Conductor read
the same files.

## Where they differ: instruction files

Measured offline in December 2026 with Claude Code and with Copilot CLI 1.0.124 on Linux,
by placing a marker in each file and checking which markers reached the model.

| File | Claude Code | Copilot CLI, main session | Copilot CLI, subagent |
|---|---|---|---|
| `CLAUDE.md` | loaded | loaded | not loaded |
| `.claude/rules/*.md` | loaded | loaded | not loaded |
| `AGENTS.md` | not loaded | loaded | not loaded |
| `.github/copilot-instructions.md` | not loaded | loaded | not loaded |
| `.github/instructions/*.instructions.md` | not loaded | loaded | not loaded |
| `GEMINI.md` | not loaded | loaded | not loaded |

Two things follow from the table.

- **Copilot CLI's main session reads more than Claude Code does.** A file that only one
  host reads, such as `AGENTS.md`, can make these clients behave differently on the same
  request. If ALDC 5.3.0 is still installed in `.github/`, Copilot CLI's main session
  receives two versions of ALDC's rules.
- **Copilot CLI's subagents read no instruction file.** The implementers, reviewers and
  other roles that the plugin delegates to get only their own agent contract and what
  their caller passes them. That is why the plugin keeps the rules that matter in the
  agents and skills themselves, and checks the result by code: the build, the review by
  domain and, since 6.0.15, the stray whitespace step run whatever the model read.

## Set up the repository

1. [Install the same preview](preview-6-1.md) in each client you use. Check `aldc` 6.1.1 in a fresh session.
2. Run `/aldc:al-initialize` for Claude Code or GitHub Copilot CLI. For [Codex CLI](codex-6.md), preview the initializer, review collisions and inspect the resulting profiles.
3. Keep shared rules in `CLAUDE.md` and `.claude/rules/`. Review any `AGENTS.md` or `AGENTS.override.md` before switching clients. Each client loads instructions differently.
4. If anyone still uses Copilot Chat, preserve the toolkit files under `.github/`. [Plan the migration](migrate-from-5.3.md) before retiring them.
5. Run one client at a time for each requirement. Preserve `.claude/plans/<req>/` and the `aldc/<req>` branch in the same checkout.

## What this page does not cover

- VS Code Copilot Chat. The 5.3.0 collection, in maintenance only, is the edition for VS Code;
  it installs into `.github/`. Its extension (5.4.x) shows plugin projects in Visor. Whether VS Code's agent plugins load the `aldc` plugin has not been tested.
- Claude Code's subagents: the table measures its main session only.
- Copilot CLI on Windows or macOS: the table was measured on Linux.

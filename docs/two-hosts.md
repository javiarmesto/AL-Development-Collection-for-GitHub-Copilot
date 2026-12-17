# Using three hosts in one repository

ALDC 6.1.0 Public Preview shares a single factory across Claude Code, GitHub Copilot CLI and Codex CLI. Use the same checkout, including its local plans. Stop one runner before starting another. Review blocked.md, decisions and pending tests before resuming. Never remove an active lock.

[Installation](preview-6-1.md) · [Codex project setup, permissions and costs](codex-6.md) · [Three-host evaluation](cronus-042-regenerado.md)

## Claude Code and Copilot CLI

The comparison below covers the two clients measured in the original setup study. Codex has its own instructions and hook trust model. Consult the Codex setup guide above before changing clients.

![What each host loads in one repository](assets/images/aldc-two-hosts.svg)

## What both hosts share

| Shared | Where |
|---|---|
| The plugin: agents, skills, hooks, factory | `aldc` from `aldc-marketplace` (Claude Code) or from `javiarmesto/ALDC-AL-Development-Collection:claude-plugin` (Copilot CLI) |
| Requirements, specs, tickets, reviews, memory | `.claude/plans/` |
| Path-scoped AL rules | `.claude/rules/`, copied by `/aldc:al-initialize` |
| Project instructions | `CLAUDE.md`, with the block that `/aldc:al-initialize` manages |
| Worktrees of the factory and of the Conductor | `.claude/worktrees/` |
| Deterministic checks | `factory.js --step probe | knowledge | review | whitespace`, `aldc-verify` |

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
  host reads, such as `AGENTS.md`, can make the two hosts behave differently on the same
  request. If ALDC 5.3.0 is still installed in `.github/`, Copilot CLI's main session
  receives two versions of ALDC's rules.
- **Copilot CLI's subagents read no instruction file.** The implementers, reviewers and
  other roles that the plugin delegates to get only their own agent contract and what
  their caller passes them. That is why the plugin keeps the rules that matter in the
  agents and skills themselves, and checks the result by code: the build, the review by
  domain and, since 6.0.15, the stray whitespace step run whatever the model read.

## Set up the repository

1. **Install the same plugin version on both hosts.** On Claude Code:
   `claude plugin marketplace update aldc-marketplace` and
   `claude plugin update aldc@aldc-marketplace`. On Copilot CLI: `copilot plugin update aldc`
   (and `aldc-verify`, `bcquality`). Open a new session on each host.
2. **Run `/aldc:al-initialize` once.** Since 6.0.14 it lists the instruction files that
   another host would also load, and never deletes them.
3. **Keep the rules in one place.** Put project rules in `CLAUDE.md` and `.claude/rules/`.
   Both hosts read them.
4. **Remove what ALDC 5.3.0 left in `.github/`** when the project has moved to the plugin:
   `copilot-instructions.md`, `instructions/al-*.instructions.md`, `agents/al-*.agent.md`
   and `prompts/al-*.prompt.md`. If someone on the team still uses the 5.3.0 collection in
   VS Code Copilot Chat, keep them and expect Copilot CLI to read both.
5. **Avoid a second source of rules.** If the repository needs an `AGENTS.md` for another
   tool, keep it short and point to `CLAUDE.md` instead of repeating the rules.
6. **One requirement, one host at a time.** Both hosts write to `.claude/plans/<req>/` and
   to the branch `aldc/<req>`. Do not run the factory or the Conductor for the same
   requirement on both hosts at once.

## What this page does not cover

- VS Code Copilot Chat. The 5.3.0 collection, in maintenance only, is the edition for VS Code;
  it installs into `.github/`. Its extension (5.4.x) shows plugin projects in Visor. Whether VS Code's agent plugins load the `aldc` plugin has not been tested.
- Claude Code's subagents: the table measures its main session only.
- Copilot CLI on Windows or macOS: the table was measured on Linux.

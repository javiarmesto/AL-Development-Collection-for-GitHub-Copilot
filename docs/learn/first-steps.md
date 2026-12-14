# First steps with the plugin

[Español](first-steps-es.md) · [Learn ALDC 6.0](index.md)

This page takes you from nothing to a first requirement with the `aldc` plugin 6.0.16, on
Claude Code or on GitHub Copilot CLI, in interactive mode and with the factory.

## Before you start

ALDC brings the method, the agents and the checks. It does not bring Business Central or the
AL toolchain. You need:

- An AL project with `app.json` and its symbols in `.alpackages`, and a Business Central
  sandbox for anything you publish or test.
- Node.js 20+ and Git on `PATH`.
- An AL compiler: `alc.exe` from the AL Language extension (Windows) or the `al` dotnet tool.
- Claude Code 2.1.278 or later, or GitHub Copilot CLI (the repository records runs with 1.0.124
  and 1.0.125).
- Python 3.9+ only if you want Doctor.

## 1. Install the plugin

The plugin depends on two others: **aldc-verify** (compile and analyzer checks) and
**bcquality** (Microsoft's BCQuality knowledge).

**Claude Code** installs the dependencies for you. Add BCQuality's marketplace first:

```bash
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

Restart Claude Code. `/plugin` shows `aldc` 6.0.16.

**GitHub Copilot CLI** does not install a plugin's dependencies, so install the three:

```bash
copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
```

`copilot plugin list` shows `aldc`, `aldc-verify` and `bcquality`. Install `aldc`, not `aldc-cli`
(the 5.3.0 roles for Copilot CLI) in the same session.

Pre-sales estimation and Business Central agent building are in the optional `aldc-extras`
plugin: `/plugin install aldc-extras@aldc-marketplace` on Claude Code.

## 2. Initialize the project

Open the host in the AL project folder and run, on either host:

```
/aldc:al-initialize
```

It shows a preview first. Then it copies nine path-scoped AL rules to `.claude/rules/`, seeds
`.claude/plans/memory.md` and adds a managed block to the project's `CLAUDE.md`. It never
deletes anything. Read its `warnings`: they list instruction files another host would also load,
and a `plans.root` that does not point at `.claude/plans`.

Type `/aldc:` to see the commands. On Claude Code you should see 8 agents, 8 entry skills,
5 workflow skills and 12 knowledge skills. Installation proves that the plugin loads; it does
not prove that your project compiles or that Business Central is reachable.

## 3. Interactive mode: one role at a time

You drive the work and approve each step. The gates stop and ask you by default (`human` mode).

| Step | Command | You approve |
| --- | --- | --- |
| Design (medium or high complexity) | `/aldc:architect` | `<req>.architecture.md` |
| Specification | `/aldc:spec` | `<req>.spec.md`, with acceptance criteria and requirement points |
| Cut into tickets | `/aldc:tickets <req>` | The tickets, checked by `tickets.js` (no cycles, disjoint object ID ranges, every criterion covered) |
| Build | `/aldc:conduct <req>` | Research, waves of tickets in git worktrees, integration, final review |

For a small change, skip the chain: `/aldc:develop` implements and builds, then
`/aldc:review` reviews the increment in an independent context before you accept it.

Two roles never edit code: `/aldc:audit` (a static audit against BCQuality) and
`/aldc:triage` (from a symptom to a diagnosis and a minimal fix proposal).

Everything is written under `.claude/plans/<req>/`. A new session resumes from those files.

**On Copilot CLI** the commands are the same. The interactive Conductor, `/aldc:review` and
`/aldc:develop` call the same `factory.js --step` commands as the factory, and since 6.0.13 they
find their host and the plugin folder by themselves. That was measured offline with Copilot CLI
1.0.124 on Linux; the interactive roles have not been run with GitHub's models.

## 4. Factory mode: from an approved spec to a reviewed branch

When the spec is approved, the factory can build it with no person in between. It needs git
and must run in the project's main checkout.

**Claude Code:**

```bash
node <plugin folder>/tools/factory/factory.js <req> --project . --host claude --verify "<compile command>"
```

**Copilot CLI:**

```bash
node <plugin folder>/tools/factory/factory.js <req> --project . --host copilot
```

`<plugin folder>` is a clone's `claude-plugin/` or the installed copy of the plugin (on Copilot
CLI, under the CLI's `installed-plugins/_direct/`). With no `--verify`, the runner compiles with
`aldc-verify` when it finds it beside the plugin. The build command is tried once before any role
runs.

What you get, all under `.claude/plans/<req>/` and the branch `aldc/<req>`:

- `factory-run.json`: every step, its result and its cost.
- `blocked.md` when a cap (budget, time, retries) or a check stops the run. Run the same command
  again to resume from the files.
- The final report with a `signoff` list: the risk areas a person must check when no test ran.
- `retro.md`: proposals for rules, skills and `crew.json`. The runner never applies them.

The default caps are 15 USD, 2 hours and 2 retries per ticket (`crew.json`, or `--budget`,
`--hours`, `--parallel`). Exit code 0 means finished, 1 blocked, 3 a tool failure. Tests run only
if you give `--test` or configure a test runner; otherwise they are compiled and reported as
not run.

You review the branch and merge it yourself. The GitHub issue-label trigger is a preview that has
not run on GitHub yet.

## 5. If you work on both hosts

Both hosts read the same `.claude/plans/` and `.claude/rules/`. A spec approved in one can be
built in the other. Keep one plugin version on both, keep your rules in `CLAUDE.md` and
`.claude/rules/`, and never run one requirement on both hosts at once. Details and the measured
table of instruction files: [Using both hosts in one repository](../two-hosts.md).

## Not measured

- 6.0.16 on Windows, and 6.0.16 with a real model on either host.
- The interactive roles on Copilot CLI with GitHub's models.
- Doctor on Copilot CLI with this plugin.

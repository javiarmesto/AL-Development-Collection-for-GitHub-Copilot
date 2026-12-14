# Move a project from the 5.3.0 collection to the aldc plugin

The collection for VS Code Copilot Chat is frozen at 5.3.0 (security and bug fixes only).
New work goes into the `aldc` plugin, which runs on Claude Code and on GitHub Copilot CLI.
This guide moves one AL project from the collection to the plugin without losing its
requirements, specs or memory. It takes about fifteen minutes and every step can be undone
with git.

## What changes

| In 5.3.0 | With the plugin |
| --- | --- |
| Toolkit copied into `.github/` (agents, instructions, prompts, skills) | Nothing copied into `.github/`: the plugin brings its agents and skills; `/aldc:al-initialize` copies only the AL rules to `.claude/rules/` and adds a block to `CLAUDE.md` |
| Plans in `.github/plans/<req>/` | Plans in `.claude/plans/<req>/` |
| Audits in `.github/audits/` | Audits in `.claude/audits/` |
| Phases (`<req>-phase-N-complete.md`) | Tickets (`tickets/T-NN.md`), built in parallel in git worktrees |
| Update with **AL Collection: Update Toolkit** | Update with `claude plugin update` or `copilot plugin update` |

The plan files keep their names: `<req>.architecture.md`, `<req>.spec.md`,
`<req>.test-plan.md` and `memory.md` move as they are.

## Commands and agents

| 5.3.0 (VS Code Copilot Chat) | Plugin (Claude Code or Copilot CLI) |
| --- | --- |
| `@AL Architecture & Design Specialist` | `/aldc:architect` |
| `@AL Spec Agent`, `/al-spec-create` | `/aldc:spec` |
| `@AL Development Conductor` | `/aldc:tickets <req>`, then `/aldc:conduct <req>`, or the unattended factory |
| `@AL Implementation Specialist` | `/aldc:develop` |
| `@AL Developer Reviewer` | `/aldc:review` |
| `@Dredd` | `/aldc:audit` |
| `@AL Triage` | `/aldc:triage` |
| `/al-build`, `/al-pr-prepare`, `/al-memory-create`, `/al-context-create`, `/al-initialize` | `/aldc:al-build`, `/aldc:al-pr-prepare`, `/aldc:al-memory-create`, `/aldc:al-context-create`, `/aldc:al-initialize` |
| `@AL Pre-Sales & Project Estimation Specialist` | the `aldc-extras` plugin |
| BC Agent Builder (`/al-agent-create`, `/al-agent-task`, `/al-agent-instructions`, `/al-agent-test`) | the `aldc-extras` plugin |

## Steps

**In VS Code (extension 5.4.0 or later)** the Project Manager's **Move this project to the
aldc plugin** does steps 4, 5 and 7 for you. It shows a preview first. It moves the plans
and audits, adds `plans.root` and `audits.root` to `aldc.yaml`, and removes the 5.3.0
toolkit files its installation receipt records, if they are unchanged. It never touches a
file the receipt does not record. **Undo the move** restores everything, but only while
nothing the move wrote has changed. It does not install the plugin: do steps 1 to 3 first,
then 6 to 9.

1. **Start from a clean working tree.** Commit or stash your changes, so that every step
   below shows up in `git status` and can be undone.
2. **Decide who stays on 5.3.0.** If someone on the team still works in VS Code with the
   collection, keep the `.github/` files until they move too, and read
   [Using both hosts in one repository](two-hosts.md).
3. **Install the plugin** on your host. See
   [Installation](https://github.com/javiarmesto/ALDC-AL-Development-Collection#installation).
4. **Move the plans and audits** before the plugin writes anything:

   ```bash
   git mv .github/plans .claude/plans
   git mv .github/audits .claude/audits   # if the folder exists
   ```

5. **Point `aldc.yaml` at the new folders.** The plugin keeps a project's own `aldc.yaml`,
   and its tools read `plans.root` from it:

   ```yaml
   plans:
     root: ".claude/plans"
   audits:
     root: ".claude/audits"
   ```

   The plugin's agents always write to `.claude/plans/`, so the two must match. Since
   6.0.15, `/aldc:al-initialize` warns when they do not.
6. **Run `/aldc:al-initialize`.** It shows a preview first. Read its `warnings`: it lists the
   5.3.0 files it finds in `.github/` and an `AGENTS.md`, and never deletes them. Then
   apply.
7. **Remove the 5.3.0 files** that the warnings list, unless someone still uses them
   (step 2). Use `git rm`, so the change is reviewable:
   `.github/copilot-instructions.md`, `.github/instructions/al-*.instructions.md`,
   `.github/agents/al-*.agent.md`, `.github/agents/dredd.agent.md`,
   `.github/prompts/al-*.prompt.md`, and the toolkit's folders `.github/skills/` and `.github/tools/`
   (validator and Doctor).
   Keep any file your team wrote itself.
8. **Open a new session and check.**
   - The plugin's version: `/plugin` on Claude Code, `copilot plugin list` on Copilot CLI.
   - `/aldc:al-initialize` again: no warnings.
   - `.claude/plans/` lists your requirement folders and `memory.md`.
9. **Commit** the move as one change, for example `chore: move ALDC to the aldc plugin`.

## Requirements in progress

- **Approved spec, not built yet:** cut it into tickets with `/aldc:tickets <req>` and build
  it with `/aldc:conduct <req>` or the factory.
- **Half built in phases:** finish it with 5.3.0, or re-cut what is left with
  `/aldc:tickets <req>` from the approved spec. The plugin does not read
  `<req>-phase-N-complete.md`.
- **Architecture only:** go on with `/aldc:spec`.

## Tools you used in VS Code

| Tool | With the plugin |
| --- | --- |
| Doctor | Ships with the plugin: `python3 <plugin folder>/tools/context-doctor/aldc_context_doctor.py --workspace . --host claude --toolkit <plugin folder>`. On Copilot CLI it has not been measured with this plugin yet. See [Doctor](doctor.md). |
| Project Manager and Visor | Part of the VS Code extension. Since 5.4.0 Visor reads `.claude/plans` and the plugin factory's tickets, runs and blocks, and the Project Manager shows the project's edition and copies the plugin's install commands. With extension 5.3.0 they read only `.github/plans/`. |
| Validate Installation | `/aldc:al-initialize` (preview and `--verify`). |

## Undo

Every step is a git change: `git restore --staged . && git restore .` before you commit,
or `git revert <commit>` after. The plugin itself is removed with `claude plugin uninstall
aldc@aldc-marketplace` or `copilot plugin uninstall aldc`.

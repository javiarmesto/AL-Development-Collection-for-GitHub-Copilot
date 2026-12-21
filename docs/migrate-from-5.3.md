# Move a project from the 5.3.0 collection to the aldc plugin

The collection for VS Code Copilot Chat is frozen at 5.3.0 (security and bug fixes only).
The [shared factory](preview-6-2.md) runs on Claude Code, GitHub Copilot CLI and Codex CLI. For a Copilot Chat project, migrate to the **aldc** plugin on Copilot CLI.
This guide moves one AL project from the collection to the plugin without losing its
requirements, specs or memory. If you only want to read plugin plans, open **ALDC Visor** in VS Code extension
[5.4.0 or 5.4.1](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection). Both retain toolkit 5.3.0. You can skip the migration.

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

## Move with VS Code extension 5.4.x

Use this route **or** the manual steps below. Updating the extension alone keeps toolkit 5.3.0 in place.

1. Commit your work and confirm that everyone can stop using the project's Copilot Chat
   agents and skills. If the team needs both editions, [plan how to share the repository](two-hosts.md) first.
2. In a trusted workspace, run **AL Collection: Open Project Manager**. Select the solution
   and use **ALDC edition** to copy the install commands for Claude Code or GitHub Copilot CLI.
   Install the plugin in that host and check that it loads.
3. Choose **Preview the move**. Check the plans and audits going to `.claude/`, the
   `aldc.yaml` changes and the files marked for removal. Resolve any conflicting destination
   files first. The default keeps edited toolkit files and files outside the toolkit folder.
   Without a receipt, review and remove obsolete toolkit files manually as in step 7 below.
4. Choose **Move** and inspect the result in **ALDC Visor** and `git status`. If you need
   to go back, select **Undo the move** before anything edits the files the move wrote.
   Undo leaves newly created plugin files in place. After edits, use version control.
5. To keep the move, run `/aldc:al-initialize` in the terminal host. Review the warnings,
   check the requirements in `.claude/plans/` and commit the reviewed changes.
   **Install Toolkit** and **Update Toolkit** would copy the collection back.

## Steps

Use this manual route if you prefer Git or do not have extension 5.4.0.

1. **Start from a clean working tree.** Commit or stash your changes, so that every step
   below shows up in `git status` and can be undone.
2. **Decide who stays on 5.3.0.** If someone on the team still works in VS Code with the
   collection, keep the `.github/` files until they move too, and read
   [Using three clients in one repository](two-hosts.md).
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
| Project Manager and Visor | Extension 5.4.0 detects the plugin and shows tickets, factory runs and blockers. Visor follows `plans.root` or discovers `.claude/plans/`, `.agents/plans/` and `.github/plans/` when unset. |
| Validate Installation | `/aldc:al-initialize` (preview and `--verify`). |

## Undo

For the guided route, try **Undo the move** first while the files are unchanged.
Otherwise, inspect `git status` and restore only the paths involved in the move.
Review untracked files separately. If you committed the migration on its own, use
`git revert <commit>`. To remove the plugin from your host as well, run
`claude plugin uninstall aldc@aldc-marketplace` or `copilot plugin uninstall aldc`.

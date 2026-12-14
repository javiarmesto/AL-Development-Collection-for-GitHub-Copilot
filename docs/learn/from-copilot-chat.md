# From Copilot Chat to the plugin

[Español](from-copilot-chat-es.md) · [Learn ALDC 6.0](index.md)

You use the ALDC 5.3.0 collection in VS Code Copilot Chat. This page helps you decide whether to
move, and shows the two ways to do it. The full checklist is
[Move a project from the 5.3.0 collection to the aldc plugin](../migrate-from-5.3.md).

## Do you need to move?

| Your situation | What to do |
| --- | --- |
| You want to keep working in Copilot Chat | Stay. The collection gets security and bug fixes as 5.3.x. Update only the VS Code extension. |
| You only want to follow plugin work in VS Code | No move. Extension 5.4.x shows plugin plans, tickets, factory runs and `blocked.md` in **ALDC Visor**. |
| You want tickets, parallel builds, BCQuality checks by phase or the factory | Move the project to the plugin. Those exist only there. |
| Part of the team stays in Copilot Chat | Read [Using both hosts in one repository](../two-hosts.md) before anything else. |

The move does not install the plugin. Install it first on Claude Code or Copilot CLI and check that
it loads ([First steps](first-steps.md)).

## What changes in the project

| 5.3.0 | Plugin |
| --- | --- |
| Toolkit copied into `.github/` | Nothing copied into `.github/`; the host loads the plugin |
| Plans in `.github/plans/<req>/` | Plans in `.claude/plans/<req>/`, same file names |
| Audits in `.github/audits/` | Audits in `.claude/audits/` |
| Phases (`<req>-phase-N-complete.md`) | Tickets (`tickets/T-NN.md`), built in git worktrees |
| **AL Collection: Update Toolkit** | `claude plugin update` or `copilot plugin update` |

## Route A: the extension's Project Manager (5.4.x)

Extension 5.4.0 added **Move this project to the aldc plugin** to the Project Manager.

1. Commit your work. Agree with the team: after the move, the 5.3.0 agents and `/al-*` skills
   leave the project.
2. Run **AL Collection: Open Project Manager** in a trusted workspace. The **ALDC edition** card
   says whether the project uses the collection, the plugin, both or neither, and copies the
   plugin's install commands.
3. Choose **Preview the move**. It lists the plans and audits that go to `.claude/`, the two lines
   that change in `aldc.yaml` (`plans.root` and `audits.root`), the unchanged toolkit files that go
   and the edited ones that stay. A file that exists in both places with different content stops
   the plan.
4. Choose **Move**, then check **ALDC Visor** and `git status`.
5. To keep it, run `/aldc:al-initialize` in the terminal host and read its warnings. Commit.

**Undo the move** works only while nothing the move wrote has changed. After that, use version
control. Do not run **Install Toolkit** or **Update Toolkit** on a moved project: it copies the
5.3.0 files back. Without an installation receipt (a toolkit from before 5.0.0, or copied by hand),
the move only moves plans and audits and updates `aldc.yaml`; remove the old files by hand.

## Route B: by hand with Git

1. Start from a clean working tree.
2. Install the plugin on your host.
3. Move plans and audits before the plugin writes anything:

   ```bash
   git mv .github/plans .claude/plans
   git mv .github/audits .claude/audits   # if the folder exists
   ```

4. Point `aldc.yaml` at them:

   ```yaml
   plans:
     root: ".claude/plans"
   audits:
     root: ".claude/audits"
   ```

5. Run `/aldc:al-initialize`. Since 6.0.15 it warns when `plans.root` does not match; since
   6.0.14 it lists the 5.3.0 files left in `.github/` and any `AGENTS.md`.
6. Remove the 5.3.0 files it lists with `git rm`, unless someone still uses them. Keep files your
   team wrote.
7. Open a new session, run `/aldc:al-initialize` again (no warnings), and commit the move as one
   change.

## Requirements in progress

- **Approved spec, not built:** `/aldc:tickets <req>`, then `/aldc:conduct <req>` or the factory.
- **Half built in phases:** finish it with 5.3.0, or cut what is left with `/aldc:tickets <req>`.
  The plugin does not read phase files.
- **Architecture only:** go on with `/aldc:spec`.

## What you call now

| You used (5.3.0) | You call (plugin) |
| --- | --- |
| `@AL Architecture & Design Specialist` | `/aldc:architect` |
| `@AL Spec Agent`, `/al-spec-create` | `/aldc:spec` |
| `@AL Development Conductor` | `/aldc:tickets <req>`, then `/aldc:conduct <req>` or the factory |
| `@AL Implementation Specialist` | `/aldc:develop` |
| `@AL Developer Reviewer` | `/aldc:review` |
| `@Dredd` | `/aldc:audit` |
| `@AL Triage` | `/aldc:triage` |
| `/al-build`, `/al-pr-prepare`, `/al-memory-create`, `/al-context-create`, `/al-initialize` | The same names under `/aldc:` |
| `@AL Pre-Sales & Project Estimation Specialist`, the `/al-agent-*` workflows | The optional `aldc-extras` plugin |

Why there are fewer agents, and where each one went: [Why the plugin, and why fewer agents](why-the-plugin.md).

## Not measured

- The migration guide on a real 5.3.0 project ([6.0.15 changelog](../CHANGELOG.md)).
- The initializer's warnings on a real project with 5.3.0 installed (6.0.14).
- Loading the plugin inside VS Code agent plugins.

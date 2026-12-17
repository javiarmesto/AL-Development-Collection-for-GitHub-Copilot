# Moving from Copilot Chat

[Español](from-copilot-chat-es.md) · [Learn ALDC 6.1](index.md)

If you use ALDC 5.3.0 in VS Code, you already work the ALDC way: the architect before the code, a
specification you approve, reviews that cite their sources. Moving to the plugin does not ask you
to unlearn any of that. It changes where the agents live, not how you think.

This page helps you decide, and then walks you through the move.

## First, decide whether you need to move

There is no deadline on your project. The 5.3.0 collection keeps receiving security and bug fixes,
and the VS Code extension 5.4 shows plugin projects in its **ALDC Visor**, so a team can follow
plugin work from VS Code without moving anything.

Move when you want what only the plugin offers: requirements cut into tickets and built in
parallel, Business Central guidance consulted at each phase, the unattended factory, and the same
agents on Claude Code, GitHub Copilot CLI and Codex CLI. If part of your team will stay in Copilot Chat for a while,
read [Using three clients in one repository](../two-hosts.md) before you start.

## What travels with you

Your work is in your plans: architectures, specifications, test plans and the project memory.
All of it moves as it is, with the same file names, from `.github/plans/` to `.claude/plans/`.
Audits move from `.github/audits/` to `.claude/audits/`.

What you leave behind is the toolkit copy in `.github/`. The plugin is loaded by the host, so
nothing needs to be copied into your project any more, and updating ALDC becomes one command
instead of a toolkit refresh.

One thing works differently. In 5.3.0 the conductor built a requirement in phases. The plugin cuts
it into tickets. A specification you approved but have not built yet is ready for tickets as it
is. A requirement half built in phases is better finished in 5.3.0, or you can cut what is left
into tickets.

## The guided way: let the extension do it

The VS Code extension 5.4 can move the project for you, and show you everything before it does.

1. Commit your work and agree with your team. After the move, the 5.3.0 agents leave the project.
2. Install the plugin in Claude Code or Copilot CLI and check that it loads
   ([Your first requirement](first-steps.md) shows how). The move does not install it.
3. In VS Code, open **AL Collection: Open Project Manager**. The **ALDC edition** card tells you
   which edition the project uses and gives you the install commands.
4. Choose **Preview the move**. Read it like a pull request: the plans and audits that go to
   `.claude/`, the two lines that change in `aldc.yaml`, the toolkit files that go and the ones you
   edited, which stay.
5. Choose **Move**, then look at **ALDC Visor** and `git status`.
6. Run `/aldc:al-initialize` in the terminal host, read what it tells you and commit.

If the result is not what you expected, **Undo the move** puts everything back, as long as you
have not edited the moved files yet. After that, your version control is the way back.

## The hand-made way: Git and three edits

If you prefer to see every step in your own terms:

```bash
git mv .github/plans .claude/plans
git mv .github/audits .claude/audits   # if the folder exists
```

Tell the plugin where the plans now live, in `aldc.yaml`:

```yaml
plans:
  root: ".claude/plans"
audits:
  root: ".claude/audits"
```

Then run `/aldc:al-initialize`. It looks at your project with fresh eyes and tells you what is
left over from 5.3.0 in `.github/`. Remove those files with `git rm`, keep anything your team
wrote itself, and commit the move as one change. The full checklist is in
[Move a project from the 5.3.0 collection](../migrate-from-5.3.md).

## Same roles, new names

| You used to call | Now you call |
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

Why there are fewer agents, and why that is a good thing:
[Why the plugin](why-the-plugin.md).

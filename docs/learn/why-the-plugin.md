# Why the plugin

[Español](why-the-plugin-es.md) · [Learn ALDC 6.0](index.md)

Every tool rests on the ground it stands on. For ALDC 5.x, that ground was VS Code Copilot Chat,
and it started to move.

## The ground moved

The collection was designed around handoffs: the architect passes to the spec agent, the spec
agent to the conductor, with a button between each. Those handoffs run in an agent harness that
VS Code deprecated in version 1.146 and plans to remove in February 2027. We could have rebuilt
the same flow on top of whatever comes next, and then rebuilt it again.

Instead, new work went where the method could stand on its own feet: a plugin that the host loads
as it is. Today two hosts load it, Claude Code and GitHub Copilot CLI, and both read the same
plans in your repository. The 5.3.0 collection stays, receives fixes, and remains the edition for
VS Code Copilot Chat.

## From good intentions to things that hold

In a chat, a rule is a request. You ask the model to compile before it reports, to keep each
change inside its object range, to never claim tests passed when none ran. Most of the time it
does. "Most of the time" is not good enough for code that posts sales orders.

A plugin can do more than ask. It can check:

- A final report is not accepted when the build is red, or when it claims tests that never ran.
- Tickets are merged by a script that refuses any object outside the ticket's range.
- Business Central guidance is consulted before the code is cut and again before the final
  review, with security and privacy first.
- Small style slips in the lines that changed are fixed by code, not by another round with a
  model.

None of this replaces your judgement. It means your judgement is spent on design and on the
business, not on catching what a program can catch.

## Fewer agents, each with one clear job

The collection had 13 agents. The plugin has 10: eight in the core and two in the optional
`aldc-extras`. No role was lost. What changed is that each job now has one owner.

In 5.3.0, two agents wrote AL from a spec (the direct developer and the conductor's implementation
subagent), and three reviewed code (the phase reviewer, the developer reviewer and Dredd). They
did the same work in different situations, with rules copied between them. In the plugin, one
implementer works in two modes and one reviewer works in four scopes. A rule now lives in one
place. The reviewer never gets a tool that writes, in any scope, so an independent review stays
independent.

The planning subagent was renamed `al-researcher`, because research is what it does. Pre-sales
and agent building, which do not take part in building a requirement, moved to `aldc-extras`, so
the core stays focused.

| Collection 5.3.0 | Group | Plugin 6.0 |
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

The reviewer also learned something new: a `validate` scope that checks the delivered work against
the original request, not only against the spec. A spec can be perfectly met and still miss what
the business asked for; this is where that gets caught.

## What did not change

The method. You still approve the design and the specification before any code is written. Agents
still work under contracts. Reviews still cite their sources. The plugin is a better home for the
same way of working.

Next: [Why the factory](why-the-factory.md).

# Learn ALDC 6.0

[Español](index-es.md)

This path explains the `aldc` plugin 6.0.16 to two kinds of reader:

- **You are new to ALDC.** You write AL for Business Central and want to start with the plugin
  on Claude Code or GitHub Copilot CLI.
- **You use the 5.3.0 collection** in VS Code Copilot Chat and need to decide whether, when
  and how to move.

The reference pages ([installation](../start.md), [move from 5.3.0](../migrate-from-5.3.md),
[both hosts in one repository](../two-hosts.md), [BCQuality](../bcquality.md) and the
[plugin guide](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/README.md))
stay the source of detail. These pages put them in order and say why.

## Choose your route

| I want to… | Read |
| --- | --- |
| Install the plugin and run my first requirement, by role or with the factory | [First steps with the plugin](first-steps.md) |
| Move a 5.3.0 project from Copilot Chat to the plugin | [From Copilot Chat to the plugin](from-copilot-chat.md) |
| Understand why new work moved to the plugin, and where each old agent went | [Why the plugin, and why fewer agents](why-the-plugin.md) |
| Decide between the unattended factory and the interactive roles | [Why the factory](why-the-factory.md) |

## Two hosts, two modes

The same plugin runs on two hosts, and each host has two ways of working. Every page here
covers the four combinations.

| | Interactive roles (`/aldc:*`) | Unattended factory (`factory.js`) |
| --- | --- | --- |
| **Claude Code** | `/aldc:architect`, `/aldc:spec`, `/aldc:tickets`, `/aldc:conduct`, `/aldc:develop`, `/aldc:review`, `/aldc:audit`, `/aldc:triage` | One `claude -p` per role; `--host claude` |
| **GitHub Copilot CLI** | The same commands | One Copilot CLI session per role; `--host copilot` |

In both modes a person approves the specification first and reviews the branch last.

## What is measured and what is not

The pages state only what the repository records. In short:

- 6.0.16 was checked with the test suite and with Copilot CLI 1.0.125 offline against a stub
  model. **It has not been run on Windows or with a real model on either host.**
- Earlier 6.0.x releases were run end to end with real models: on Claude Code (6.0.0)
  and on Copilot CLI on Windows with GitHub's models (6.0.6 to 6.0.13). The figures, with their
  version, are in the [changelog](../CHANGELOG.md).
- **Loading the plugin inside VS Code agent plugins has not been tested.** Until it is, the
  5.3.0 collection remains the edition for VS Code Copilot Chat.

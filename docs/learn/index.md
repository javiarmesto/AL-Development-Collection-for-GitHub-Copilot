# Learn ALDC 6.0

[Español](index-es.md)

An AI model can write AL faster than any of us. That was never the hard part. The hard part is
knowing that what it wrote is what the business asked for, that it respects how Business Central
already works, and that someone can stand behind it in a review. ALDC exists for that gap.

The idea behind it is simple, and it has not changed from the first version to this one:

> **People decide. Agents do the work. The evidence shows it was done well.**

You decide what to build and approve the design before any code exists. Specialist agents
research, specify, implement and review, each with a clear contract. Builds, reviews against the
specification and Business Central guidance, and a written trail of every step are what let you
trust the result, instead of hoping.

Version 6.0 brings that idea to the terminal, as the `aldc` plugin for **Claude Code** and
**GitHub Copilot CLI**. This guide is written for two kinds of reader.

## If you are new to ALDC

You write AL and you want AI to help you without losing control of your project. Start with
[Your first requirement](first-steps.md). It follows one real-looking requirement, a credit check
when a sales order is released, from the first question to a reviewed branch. You will see the
method at work before you read about it.

## If you already use ALDC 5.3.0 in VS Code

You know the agents and the gates. You want to know whether to move, what you keep and what
changes. Read [Moving from Copilot Chat](from-copilot-chat.md) first: your plans travel with you,
and you decide when. Then [Why the plugin](why-the-plugin.md) explains why new work moved and
where each agent you know went.

## Two ways of working

Once a specification is approved, you can build it in two ways. Think of a workshop and a factory.

In the **workshop** you work beside the agents. You call each role (`/aldc:architect`,
`/aldc:spec`, `/aldc:conduct`…), read what it gives you and approve the next step. It is the best
place to learn, to shape a design that is still open, or to make a small change.

In the **factory** you hand over an approved specification and let it be built without anyone in
between, within a budget and a time limit you set. You come back to an integrated, reviewed
branch and a record of everything that happened. [Why the factory](why-the-factory.md) explains
when that pays off.

Both work the same way on Claude Code and on Copilot CLI, and both read the same files in your
repository. A specification approved in one host can be built in the other.

## The path

| Page | What you take away |
| --- | --- |
| [Your first requirement](first-steps.md) | The method, end to end, on one example, in the workshop and in the factory |
| [Moving from Copilot Chat](from-copilot-chat.md) | How to bring a 5.3.0 project across without losing its history |
| [Why the plugin](why-the-plugin.md) | Why new work moved, and why fewer agents do the same job better |
| [Why the factory](why-the-factory.md) | What changes when the order and the limits live outside the model |

When you need every flag and option, the reference pages are there:
[installation](../start.md), [move from 5.3.0](../migrate-from-5.3.md),
[both hosts in one repository](../two-hosts.md), [BCQuality](../bcquality.md) and the
[plugin guide](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/README.md).

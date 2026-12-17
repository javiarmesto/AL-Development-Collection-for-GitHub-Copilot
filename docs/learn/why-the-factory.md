# Why the factory

[Español](why-the-factory-es.md) · [Learn ALDC 6.1](index.md)

There is a moment in every requirement when the thinking is done. The design is approved, the
specification says exactly what "done" means, and what is left is careful, repetitive work:
research the code, build each ticket, integrate, compile, review, correct, review again. That is
the moment the factory was made for.

## The workshop and the factory

In the **workshop**, you sit beside the agents. The conductor proposes, you approve, it continues.
You see every step as it happens. That is how you learn ALDC, how you shape a design that is still
moving, and how you handle a change that needs your eye at each turn.

In the **factory**, you hand over an approved specification and walk away. The same agents do the
same work, but nobody waits for you between steps. You come back to an integrated, reviewed branch
and a full account of how it got there.

Neither is better. They answer different moments of the same requirement.

## What makes the factory trustworthy

Letting AI work unattended only makes sense if something other than the model keeps it honest.
That is the core idea of the factory.

**The order and the limits are not up to the model.** A small program decides which role runs next
and stops the run when it reaches the applicable spending, time or retry limit. A
model cannot talk its way past them.

**Each role starts clean.** The researcher, the implementers, the reviewers and the others each run
in their own session. No role inherits another's assumptions; they share only the files each one
leaves behind, which you can read too.

**Nothing is hidden.** Every step is recorded with its result and its cost. If the run stops, it
writes down why, and running the same command again continues from there, without redoing what is
already done.

**It learns, but you decide what it learns.** At the end of every run, a retrospective proposes
improvements to rules, skills and settings. The factory never applies them on its own. You read the
proposals and choose.

## What always stays with you

The factory starts only from a specification you approved, and refuses one that still has an open
decision without a default. It ends with a branch you review and merge. In between, it hands you a
short list of the areas a person should check by hand, so you know where to look first.

In other words, the factory takes over the work between your decisions. It does not take over the
decisions.

## Choosing, in practice

Reach for the **workshop** when the design is still open, when the change is small, when you are
learning the project, or when you only want to analyse with `/aldc:audit` or `/aldc:triage`.

Reach for the **factory** when the spec is approved and stable, the requirement splits into several
tickets that can be built side by side, and you value a complete record of what was done.

Many teams will use both on the same requirement: the workshop for the architecture and the spec,
the factory for the build. On Claude Code and on Copilot CLI the command is the same; only
`--host` changes.

In Bash, set `ALDC_ROOT` to the extracted `claude-plugin` folder. Choose one command in the test project.

```bash
node "$ALDC_ROOT/tools/factory/factory.js" demo --project . --host claude
```

```bash
node "$ALDC_ROOT/tools/factory/factory.js" demo --project . --host copilot
```

For [Codex CLI](../codex-6.md), use `--host codex --budget unmetered` only after accepting the unknown monetary cost. Time and retry limits do not cap spending.

To see the whole journey on one example, go back to [Your first requirement](first-steps.md).

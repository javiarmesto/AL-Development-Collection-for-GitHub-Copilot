# Your first requirement

[Español](first-steps-es.md) · [Learn ALDC 6.1](index.md)

The best way to understand ALDC is to watch it work on something concrete. On this page we take
one requirement from a sentence to a reviewed branch:

> *Sales asks that a sales order cannot be released when the customer is over their credit limit,
> unless a manager approves it.*

It sounds small. It touches standard posting, customer data, permissions and the user's screen.
That is exactly the kind of change where a fast answer from an AI model can go wrong quietly.

## Get ready

ALDC brings the method and the agents. Your project brings the rest: an AL project with `app.json`
and its symbols, a Business Central sandbox, Node.js 20+, Git and an AL compiler. Then install
the plugin in the host you use.

Follow the [6.1 setup guide](../preview-6-1.md) for your client. In Claude Code or GitHub Copilot CLI, review the changes proposed by `/aldc:al-initialize`. In [Codex CLI](../codex-6.md), review project initialization and permissions. The role commands below illustrate Claude Code and Copilot CLI. In Codex, ask the corresponding profile to perform the same task. All three share `.claude/plans/`.

## Step one: understand before you build

Start with the architect.

```
/aldc:architect
```

Paste the requirement. The architect does not write code. It asks what Business Central already
does: there is a standard credit limit check, there are release events you can subscribe to,
there are approval patterns. It proposes a design that extends them instead of fighting them, and
writes it to `credit-check.architecture.md`.

This is the first moment that belongs to you. Read it. Push back. Approve it only when it is the
design you would defend.

## Step two: turn the design into a promise

```
/aldc:spec
```

The specification is where vague becomes testable. "Cannot be released" becomes acceptance
criteria you can check one by one: which error the user sees, who counts as a manager, what
happens to orders already released. Each thing the requester asked for is traced to the criteria
that prove it, so nothing the business asked for gets lost on the way.

Save the original request alongside the draft. [Check coverage](../control-previo-especificacion.md) and resolve any gaps before approving the specification.

## Step three: cut the work

```
/aldc:tickets credit-check
```

The approved spec is cut into small vertical tickets: one for the release check, one for the
manager approval, one for permissions. Each ticket gets its own range of object IDs, and a check
confirms that every criterion is covered and that no two tickets step on each other. Independent
tickets can then be built at the same time.

## Step four: build it, in the workshop or in the factory

**In the workshop**, the conductor guides the build and stops for you at each checkpoint:

```
/aldc:conduct credit-check
```

It researches the code, builds the tickets in parallel, each in its own copy of the repository,
integrates them, compiles, and runs an independent review against your spec and against Business
Central guidance. You see each result and approve the next step.

**In the factory**, you hand the approved spec over and let it run:

In Bash, set `ALDC_ROOT` to the extracted `claude-plugin` folder. Run this from your test project.

```bash
node "$ALDC_ROOT/tools/factory/factory.js" credit-check --project . --host claude
```

Use `--host copilot` in GitHub Copilot CLI. For [Codex CLI](../codex-6.md), review the cost warning before using `--host codex --budget unmetered`. Resolve any issue in `blocked.md` before resuming.

Before accepting the branch, [check the delivery](../control-coherencia.md) and review any manual tests that still need to run. You decide whether to merge.

## When the change is small

Not every change needs the whole journey. To fix a label or add a field:

```
/aldc:develop
/aldc:review
```

The first implements and compiles; the second reviews the change in a separate context, as a
colleague would, before you accept it. When you only need to look, `/aldc:audit` reviews existing
code and `/aldc:triage` goes from a symptom to a diagnosis. Neither of them edits code.

## What you just learned

You never typed AL, and you were never out of the loop. You approved a design, a specification
and a cut. Agents did the research, the code and the reviews. The files in `.claude/plans/` tell
the whole story to anyone who asks later, including you in six months.

Next: if your team already works with ALDC in VS Code, read
[Moving from Copilot Chat](from-copilot-chat.md). If you want to know when to choose the factory,
read [Why the factory](why-the-factory.md). If you work across clients, read
[Using three clients in one repository](../two-hosts.md).

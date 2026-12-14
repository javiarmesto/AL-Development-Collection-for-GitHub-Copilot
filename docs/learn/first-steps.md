# Your first requirement

[Español](first-steps-es.md) · [Learn ALDC 6.0](index.md)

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

On **Claude Code**:

```bash
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

On **GitHub Copilot CLI**, which does not install dependencies by itself:

```bash
copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
```

Open the host in your project folder and run `/aldc:al-initialize`. It shows you what it will
write before it writes it: the AL rules your agents will follow, a project memory and a short
block in `CLAUDE.md`. It never deletes anything. From now on, every requirement lives in its own
folder under `.claude/plans/`, so any session, on either host, can pick up where another left off.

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

Approve the spec, and you have made a promise the rest of the process must keep.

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

```bash
node <plugin folder>/tools/factory/factory.js credit-check --project . --host claude
```

On Copilot CLI, use `--host copilot`. The factory runs the same roles, one after another, within
a budget, a time limit and a number of retries. If something stops it, it writes down why in
`blocked.md`; run the same command again and it continues from where it stopped.

Either way, you end with the branch `aldc/credit-check` and a final report. The report includes a
short list of the areas a person should still check by hand. The last decision, merging, is yours.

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
read [Why the factory](why-the-factory.md). If you work on both hosts, read
[Using both hosts in one repository](../two-hosts.md).

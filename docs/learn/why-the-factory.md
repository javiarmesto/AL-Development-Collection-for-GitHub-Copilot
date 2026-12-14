# Why the factory

[Español](why-the-factory-es.md) · [Learn ALDC 6.0](index.md)

The plugin offers two ways to build an approved specification: the interactive roles, where you
approve each step, and the unattended factory (`factory.js`), which goes from the spec to a
reviewed branch with no person in between. This page says what the factory adds and when to use
each.

## What the factory does that the interactive flow does not

**Order and limits live outside the model.** `factory.js` is a Node runner with no dependencies.
It decides the order of the steps and enforces a total budget, a time limit and a number of
retries per ticket (15 USD, 2 hours and 2 retries by default, in `crew.json`). It never calls a
model itself. In the interactive flow the Conductor, a model, follows its contract; in the factory
a program does.

**One isolated session per role.** Researcher, ticket cutter, one implementer per ticket in its
own worktree, integrator, reviewers, validator, reporter and retro each run as a separate session
of the host: one `claude -p` on Claude Code, one Copilot CLI session on Copilot CLI. No role sees
another role's conversation, only the files it leaves.

**Every step is on record.** `factory-run.json` lists each step, its result and its cost. When a
cap or a check stops the run, `blocked.md` says why, and running the same command again resumes
from the files: nothing already done is built twice.

**Deterministic checks between the roles.** The build is tried before any role runs and after
each integration. Stray whitespace is fixed by code. BCQuality's knowledge and review skills are
called by the runner, not left to a role. Minor findings of an approved review get one correction
and one more review; a correction that does not build is set aside.

**A retro on every run.** Each run that launched a role ends with `retro.md`: proposals for rules,
skills and `crew.json`. The runner puts back any file the retro changed; you decide what to adopt.

## What both modes share

The same agents, skills, rules, hooks and plan files. The interactive Conductor and `/aldc:review`
call the same deterministic steps as the factory (`factory.js --step probe | knowledge | review |
whitespace`). The specification, its approval and the review of the final branch stay with a
person in both.

## When to use each

| Use the interactive roles when… | Use the factory when… |
| --- | --- |
| The design or the spec is still open | The spec is approved and its open decisions have a default |
| You want to approve the cut, each wave and each review | You want the branch reviewed and integrated, then judge the result |
| The change is small: `/aldc:develop` then `/aldc:review` | The requirement has several tickets that can be built in parallel |
| You are learning ALDC or the project | You need a record of every step and its cost, and hard limits |
| You only analyse: `/aldc:audit`, `/aldc:triage` | You want to run on either host with the same command |

The factory refuses to start without `<req>.spec.md`, or when the spec has an open human decision
with no default. It must run in the project's main checkout.

## What a person still does

1. Approves the architecture and the specification before the run.
2. Reads the final report, the `signoff` list (risk areas to check by hand when no test ran) and
   `retro.md`.
3. Reviews the branch `aldc/<req>` and merges it.

Without a test command (`--test`, `ALDC_TEST_RUNNER` or `testing.runner` in `aldc.yaml`), tests
are compiled but not run, and the report says so.

## What has been measured

| Version and host | Result |
| --- | --- |
| 6.0.0, Claude Code, one requirement | Three runs from the approved spec to the reviewed branch, 8/8 checks each, 4.63–4.91 USD and 11.6–12.9 min per run |
| 6.0.11, Copilot CLI on Windows, GitHub's models, new project | Finished: 656 s, 2.01 USD; one minor finding corrected, second review approved |
| 6.0.13, Copilot CLI on Windows, GitHub's models, new project | Finished: 44 steps, 880 s, 3.61 USD; review by domain ran five domains |
| 6.0.16, both hosts | Test suite and Copilot CLI 1.0.125 offline with a stub model. **No run on Windows and no run with a real model.** |

Still open: the GitHub issue-label trigger (a preview, never run on GitHub), a factory run with
executed tests, and the certified BCQuality review from Copilot CLI. Sources: the
[changelog](../CHANGELOG.md) and the
[plugin guide](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/README.md#unattended-factory).

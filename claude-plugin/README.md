# ALDC 6.2.2

One multi-agent factory for Microsoft Dynamics 365 Business Central on Claude Code, GitHub Copilot CLI and Codex CLI. A reviewer compares the original request and draft specification before approval. After approval, the factory cuts tickets, integrates changes and checks the delivery against the original request. A blocked run is a result to inspect, never a deployment approval.

[Install and test ALDC](../docs/preview-6-2.md) · [Codex setup](../docs/codex-6.md) · [Codex runtime](docs/codex-runtime.md) · [Claude runtime](docs/claude-runtime.md) · [Changelog](../CHANGELOG.md)

For a local installation, extract the release archive and follow the instructions in the guide. Repository installation commands track the published branch. Confirm version 6.2.2 before running the factory. The VS Code extension 5.4.x helps Copilot Chat users migrate from toolkit 5.3.0 to the Copilot CLI plugin.

## Prerequisites

| Need | Why | Required for |
| --- | --- | --- |
| Claude Code CLI, recent (2.1.278 or later) | Plugin dependencies, subagents, hooks; `claude -p` for the factory | Everything |
| Node.js 20+ on `PATH` | Hooks, `init.js`, the tools under `tools/` (tickets, trace, integrate, factory), the `aldc-symbols` server, the `al-symbols-mcp` server via `npx` | Everything |
| Git | Branches, worktrees per ticket, file-by-file commits | Conductor and factory |
| An AL compiler: `alc.exe` from the AL Language extension for VS Code (Windows), or the `al` dotnet tool (`Microsoft.Dynamics.BusinessCentral.Development.Tools`, any platform) | aldc-verify compiles and runs the analyzers; without a compiler every build is reported `not-run` | Compile evidence |
| An AL project with `app.json` and its symbols in `.alpackages` | Compilation and symbol lookups | Compile evidence |
| The BCQuality marketplace (`microsoft/BCQuality`) | `aldc` depends on the `bcquality` plugin | Installation |
| Python 3.9+ | ALDC Doctor (read-only checks) | Optional |
| A Business Central sandbox | Publishing and running tests stay human- or CI-gated | Optional |

ALDC never installs Node, Python, the compiler or a Business Central environment.
Network access is used by the MCP servers (`al-mcp-server` through `npx`, Context7 and
Microsoft Learn).

## Installation

`aldc` requires two plugins and installs them with it: **aldc-verify** (compile and
analyzer brakes, listed in this marketplace from `javiarmesto/aldc-verify-plugin`) and
**bcquality** (Microsoft's BCQuality, from its own marketplace). Add BCQuality's
marketplace first, or the install stops with *"Is the bcquality marketplace added?"*.

<img src="../docs/assets/images/claude-code-install-en.svg" alt="Install ALDC for Claude Code 6.2.2 in four steps" width="760">

### 1. From the marketplace (recommended)

In a Claude Code session:

```
/plugin marketplace add microsoft/BCQuality
/plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
/plugin install aldc@aldc-marketplace
```

Or from a terminal:

```
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

Restart Claude Code after installing. If you installed aldc-verify earlier from its own
`aldc-verify-dev` marketplace, uninstall that copy
(`/plugin uninstall aldc-verify@aldc-verify-dev`): with two copies every compile gate runs
twice, and the session start warns about it.

### 2. Updating an existing installation

```
claude plugin marketplace update aldc-marketplace
claude plugin update aldc@aldc-marketplace
```

Open a new session and check that `/plugin` shows `aldc` 6.2.2. The project files copied by
`/aldc:al-initialize` (rules, `CLAUDE.md`) are updated separately: run it again and review
the preview.

### 3. From a clone

Register the clone as a local marketplace. The repository root also lists `aldc-extras`
and `aldc-verify`:

```
git clone https://github.com/javiarmesto/ALDC-AL-Development-Collection.git
/plugin marketplace add ./ALDC-AL-Development-Collection
/plugin install aldc@aldc-marketplace
```

To try a checkout for one session without installing it, use
`claude --plugin-dir <clone>/claude-plugin`. Do not load it next to an installed copy of
`aldc`.

### 4. Cloud and headless sessions

Plugins declared in a repository's `.claude/settings.json` are not installed in cloud
sessions (claude.ai/code) or in `claude -p`. Put the `claude plugin marketplace add` and
`claude plugin install` lines of option 1 in the environment's setup script. The factory's
GitHub workflow (`templates/github/aldc-factory.yml`) already does this on its runner.

### Check the installation

Verify with `/plugin`, the actual Agent catalog and `/`. Claude 2.1.278 removed the `/agents`
wizard. You should see 8 agents, 8 entry skills (7 roles and `/aldc:tickets`), 5 workflow
skills and 12 knowledge skills, all prefixed `aldc:`, plus `/aldc-verify:*` and
`/bcquality:*`. Plugin loading, tool availability and any Business Central operation still
need local verification; installation certifies none of them.

## Ways of working

| Mode | Commands | Human gates |
| --- | --- | --- |
| Guided, by role | `/aldc:architect` → `/aldc:spec` → `/aldc:tickets` → `/aldc:conduct <req>` | Design, spec, ticket cut and each review |
| Direct, small change | `/aldc:develop` then `/aldc:review` | Your review of the increment |
| Read-only analysis | `/aldc:audit` (static) and `/aldc:triage` (from a symptom) | None: they never edit code |
| Unattended factory | `node tools/factory/factory.js <req>` (see [Unattended factory](#unattended-factory)) | Spec approval before, `signoff` list and branch review after |
| Factory from GitHub (preview) | Label an issue `aldc-factory` | Draft PR review |

`aldc.yaml` sets the autonomy (`autonomy.gates`: `human` stops at every gate;
`pre-approved` means the requester approved in advance and each gate is recorded instead of
asked; override per run with `ALDC_GATES`) and the test runner. Without a test runner, tests are compiled,
not run, and reported as not-run.

## Optional: aldc-extras

Pre-sales (`al-presales`, `skill-estimation`) and Business Central agent building
(`al-agent-builder`, the `al-agent-*` workflows and the `skill-agent-*` skills) moved in
5.4.0 to the optional `aldc-extras` plugin of the same marketplace, which requires this one:

```
/plugin install aldc-extras@aldc-marketplace
```

The `/aldc:presales` and `/aldc:agent-builder` pointers were removed in 6.0.0. The `al-agent-toolkit` rule stays in this
plugin: the implementer and reviewer apply it (and `review.agent-sdk`) to any app that
extends `Agent Metadata Provider`, with or without `aldc-extras`. From a clone, install
`aldc-extras` from the repository-root marketplace (`/plugin marketplace add .`).

## First-time setup

```
/aldc:al-initialize
```

Initialization runs `scripts/init.js`: preview with `--project <dir>`, apply with
`--apply`, inspect drift with `--verify`, restore with `--rollback`. Customized
files stay collisions unless a reviewed replacement uses `--force`. Node 20+ is
required. It copies the path-scoped AL rules to `.claude/rules/`, seeds
`.claude/plans/memory.md` and adds a managed block to the project's `CLAUDE.md`.

Since 6.0.14 the preview also lists `warnings`: instruction files that another host would
load as well, such as ALDC 5.3.0 files left in `.github/` or an `AGENTS.md`. Since 6.0.15 it
also warns when the project's own `aldc.yaml` points `plans.root` somewhere other than
`.claude/plans` (as a 5.3.0 project does): the plugin's tools read `plans.root`, while its
agents write to `.claude/plans`. It never deletes anything; each warning says why it matters
and what to do. See [Sharing a repository across hosts](../docs/two-hosts.md) and
[Move a project from 5.3.0 to the plugin](../docs/migrate-from-5.3.md).

## Layout

```
claude-plugin/
├── .claude-plugin/plugin.json      # manifest (MCP servers, userConfig)
├── .claude-plugin/marketplace.json # marketplace entry
├── agents/                         # 8 agent contracts
├── skills/<role>/                  # 7 short role entry skills and /aldc:tickets
├── skills/<workflow>/              # 5 explicit workflow skills
├── skills/skill-*/                 # 12 knowledge skills
├── rules/                          # 9 path-scoped AL rules
├── docs/claude-runtime.md          # binding runtime rules on this surface
├── docs/claude-al-tooling.md       # LSP/MCP bindings and role grants
├── docs/templates/                 # requirement artifact templates
├── tools/                          # Context Doctor, BCQuality, validator
├── hooks/                          # 7 hooks on 5 events, plus shared modules (see below)
├── aldc.yaml                       # toolkit root (plans.root: .claude/plans)
├── CLAUDE.md                       # plugin guidance
└── README.md                       # this file
```

## Hooks

`hooks/hooks.json` registers eight commands on five events:

| Event | Hook | Does |
|---|---|---|
| SessionStart | `session-context.js` | Routing, autonomy mode, test runner, missing rules/BCQuality warnings, missing or duplicated aldc-verify |
| SessionStart | `hooks/bcquality-notice.js` | BCQuality compatibility notice (in Node since 6.0.6, so it needs no `bash`) |
| PreToolUse (Agent/Task) | `agent-brief.js` | Foreground ALDC (and `aldc-extras`) subagents; appends AL rules, autonomy, BCQuality candidates, Standard Flow |
| SubagentStart (`aldc:*`, `aldc-extras:*`) | `agent-brief.js` | The same context for subagents no PreToolUse briefed, such as those a workflow launches |
| PreToolUse (reads, writes, MCP) | `flow-scout.js` | Blocks once an event subscriber to a publisher nobody investigated |
| PreToolUse (SendMessage) | `send-guard.js` | Blocks continuing a subagent by message while a plan is open |
| PostToolUse (Write/Edit) | `artifact-gate.js` | Checks review reports and subscriber comments |
| Stop | `stop-guard.js` | In `pre-approved` mode, checks for unfinished plans, red or stale builds, test claims without matching runner evidence and unresolved tabledata diagnostics |

### Tabledata checks

The Stop hook, the standalone `scripts/check-codex.js` command and the final delivery check in all three Factory clients share the same static analysis. Each non-test app has its own scope, including nested projects. The check looks for explicit direct or indirect `tabledata` entries in permission sets and extensions. An indirect operation also needs an intermediary declaring the operation and a role that can execute that object. The reader follows local `IncludedPermissionSets` and avoids inferring access through exclusions.

| Code | Action |
|---|---|
| `ALDC-PERM-001` | Inspect the table and role at the reported location. The reader found no matching grant. Review required operations and any inherent permissions before changing a role. |
| `ALDC-PERM-002` | An explicit object-level `TableType = Temporary;` exempts this table from the tabledata check. This finding is informational and available through `evidence.permissionAnalysis(cwd)`. |
| `ALDC-PERM-003` | Resolve conditional or conflicting declarations. The reader cannot safely infer which table definition applies. |
| `ALDC-PERM-004` | Review the observed operations against `InherentPermissions` in the intended application and user context. |
| `ALDC-PERM-005` | Check the reported read, insert, modify or delete operation and the permissions of its caller. |
| `ALDC-PERM-006` | Inspect incomplete input, unreadable files or scan limits and rerun the check. |
| `ALDC-PERM-007` | Verify a dynamic record target, cross-app access or the execution path for an indirect grant. |
| `ALDC-PERM-008` | Compare the table, role and operation with the compiled symbols for this variant. |

Only 002 is informational. The independent check lists every finding in the JSON `permissions` array and shows up to ten blockers in the summary. The reader does not evaluate preprocessor symbols or infer effective rights from `InherentPermissions`. A matching grant establishes a reference. Verify each required operation with the intended user and execution context separately.

The reader recognizes explicit record calls and `Rec` usage on tables, pages and their extensions. It flags extension calls whose target it cannot resolve in the app. Temporary variables and temporary page records do not make a persistent table temporary. Implicit operations, dynamic dispatch, names resolved by other extensions, runtime role assignments and licensing still require review.

See [Build and test evidence](docs/verification-evidence.md) for scoped Verify capture, optional compiled packages and the test runner protocol.

## AL language tooling

Read [Claude AL tooling](docs/claude-al-tooling.md) to reuse the existing AL LSP
for Agents companion and verify access from each agent mode. ALDC declares no
second LSP server and does not change user or project provider configuration.

## MCP servers

**aldc-symbols** (short answers about AL symbols; see below), **al-symbols-mcp** (read-only
AL symbol queries, community server), **context7** (library docs) and
**microsoft-docs** (Microsoft Learn). A declaration in the manifest is not proof
of connection: a server that is not loaded is `unavailable`, never simulated.

The Microsoft AL MCP is optional and separately configured under user/project
alias `al`; see [setup and role grants](docs/claude-al-tooling.md). ALDC grants
its query operations explicitly and compilation/build/restore only to
`al-implementer`. It does not start that server or grant publish/authentication.
Optional BC29 profiling/snapshot proxies are granted only to Triage after explicit
connection setup; see the same guide for capture scope and runtime acceptance.

### aldc-symbols

ALDC's own read-only server over the packages in `.alpackages`, `tools/symbols/server.js`. It needs Node.js only and three queries cover the usual questions:

| Query | Answers |
|---|---|
| `find` | Which objects have this name, with type, ID, namespace and app |
| `members` | Exact fields, event and procedure signatures, keys, enum values, page controls and actions, including what extensions add |
| `refs` | Which fields, signatures, pages and extensions name an object, with totals |

Answers hold 20 results by default and give the total when there are more. The index of each package is kept outside the project (`%LOCALAPPDATA%\aldc\symbols`, or `~/.cache/aldc/symbols`; `ALDC_SYMBOLS_CACHE` changes it). The same queries run in a terminal: `node tools/symbols/symbols.js members Sales-Post --kind event --match OnBeforePost --project App`.

Symbols hold declarations. They do not say where an event fires or what a procedure body uses, and the project's own source is not in them: use LSP or `Grep` for that, and the compiler as the final check.

## Tickets and resumable work (5.5.0)

New requirements are cut into tickets rather than phases. `/aldc:tickets <req>` cuts the approved spec into vertical tickets under `.claude/plans/<req>/tickets/T-NN.md`. Each ticket has its dependencies, its own object ID range and the acceptance criteria it closes. `tools/tickets/tickets.js` checks the cut deterministically, without a model:

- the dependency graph has no cycles;
- ID ranges do not overlap and sit inside `app.json`;
- every criterion in `tickets/criteria.md` is covered.

The same tool gives the next ticket to build. `/aldc:conduct <req>` builds one ticket at a time, each with a new implementer, and writes `T-NN.result.md` for each. Research is saved in `research.md`.

### Building tickets in parallel

Tickets that do not depend on each other are built at the same time. Up to `tickets.parallel` run at once (default 3; set it in `aldc.yaml` or `ALDC_PARALLEL`). Each implementer works in its own git worktree, created with `isolation: worktree`.

- **Compile brake.** aldc-verify ≥ 0.3.1 compiles each worktree when its implementer stops.
- **Integration.** `tools/tickets/integrate.js` does all the git work, deterministically:
  - it refuses a ticket that uses an object ID outside its range or edits a shared file;
  - it commits the ticket's files on its branch and merges them into `aldc/<req>`;
  - it removes the worktree.
- **Integration step.** After each wave, one implementer applies the entries the tickets need in shared files (permission sets, `app.json`, XLF). Then the branch is compiled and the tests run, in series, because there is one Business Central.
- **Review.** There is no review per ticket. One final review has two axes: BCQuality's own review skill, run by domain outside the reviewer (the certified review of the whole composition only on request), and the spec criteria checked against the integrated branch.
- **Delivery.** `/aldc-verify:al-go` delivers the branch. It runs locally only when the repository has no remote.

Without git, tickets are built one at a time in the checkout.

When a session stops partway, the next one is told at start which requirement is unfinished. Running `/aldc:conduct <req>` again picks up from the files: it does not repeat the research, the cut or tickets already done. Since 6.0.0 there is no phase path: a plan started by phases in 5.4.x is treated as research, and only the work it does not record as done is cut into tickets.

## Unattended factory

**Status (6.2.2).** The local factory (`factory.js`) is available, with human review and sign-off: a person approves the spec, checks the `signoff` list and reviews the branch before it is merged. Without a test command (`--test`, or the one the project configured), tests are compiled but not run. The GitHub issue-label trigger is still a preview: it has not run on GitHub yet.

`tools/factory/factory.js <req>` takes an approved spec to an integrated, reviewed branch with no human in between. It is a dependency-free Node runner that decides the order and enforces the caps. It never calls a model itself.

- **Roles as subsessions.** Every piece of judgement is one subsession of a crew role, run through a host adapter (`tools/factory/hosts/`). The roles are researcher, ticket cutter, one implementer per ticket in its own worktree, integrator, spec reviewer, validator, reporter and retro, plus two that run BCQuality's skills when it is installed: knowledge and standards. With the `claude` adapter, each role is one `claude -p` run, with the plugin's hooks active inside it.
- **Caps outside the model.** The run has a total budget, a time limit and retries per ticket, set in `crew.json` or with `--budget`, `--hours` and `--parallel`. When a cap is hit, the runner writes `blocked.md` and stops.
- **Log.** `factory-run.json` records every step with its cost.
- **Resuming.** Running the factory again resumes from the files. Tickets that were merged and then blocked by a red build are built and tested again, not rebuilt.
- **Minor findings.** When the final review approves the work and leaves minor findings it marks actionable, the integrator corrects them once and the review runs once more. The correction is checked with one build and no fixer: one that does not build is set aside in a git stash and the run goes on with the approved code. It is skipped when the run budget or time left would not also pay for the rest of the run. `--minor report` (or `"minor": "report"` in `crew.json`) only lists the findings, as before 6.0.11. Since 6.0.13, when the review after the correction repeats one of the corrected findings (same file, and the same id or lines at most ten apart), there is one second correction and one more review; what is left after that is reported.
- **Stray whitespace (6.0.14).** Before the review by domain, and again after each correction, the runner finds runs of spaces inside a string or between tokens, and blanks at the end of a line, in the AL lines added since the base commit. It fixes them by code, leaving indentation, comments and quoted names alone, builds once and makes one commit, `style(<req>): stray whitespace in edited lines`. If that build is red, it puts the lines back. `"whitespace": "report"` in `crew.json` (or `--whitespace report`) only lists them; `off` skips the step. No model, no cost. The interactive roles use the same step: `factory.js --step whitespace --project . --base <commit> [--fix]`.
- **BCQuality, called by the runner.** When BCQuality is installed, the runner calls its skills itself instead of leaving that to a role. Before the cut, the knowledge questions the researcher leaves (up to three) go to `bcquality:al-knowledge`, one isolated consultation each; an answer is kept only when it repeats the question as asked and every article it cites exists in the installed BCQuality, and `knowledge.md` is what the implementers read. Before the final review, `bcquality:al-code-review` runs once per knowledge domain of the change (up to five, one isolated step each, with a focused goal that BCQuality's Entry routes to the domain skill). Since 6.0.13 security and privacy go first whenever the change matches them; since 6.0.14 the domains that the changed file types point to come next (a table → `data-modeling`, a permission set → `security`, a report → `reporting`, an API page → `web-services`); and a domain whose skill finds nothing to review (`not-applicable`, `no-knowledge`) gives its place to the next matching domain, once. Blocker and major findings gate the review; minor ones join the correction of minor findings when they are at high confidence, or at medium confidence with a location and a `fix-hint` or `suggested-code` (marked `fix: true` in the step's output); the rest are reported in `<req>-bcquality-review.json`; a finding that cites an article BCQuality does not have is dropped. This is not the whole `al-code-review` composition: that is the certified review, which runs only when you ask for it with `--certified`, and then the review by domain is left out. `--bcquality off` turns both steps off, and `"bcquality": { "questions": 3, "domains": 5, "priority": ["security", "privacy"] }` in `crew.json` sets the limits (`"priority": []` keeps the plain order by matching articles). The interactive roles use the same two steps through `factory.js [<req>] --step knowledge|review`: the Conductor after the research and before the spec review, and `/aldc:review` before it launches the reviewer. The Conductor first runs `--step probe` (no model, no cost) and uses BCQuality whenever it is installed and not turned off. Measured on Claude Code with a real model (Sonnet): a complete factory run finished with three consultations (two kept) and four domain reviews completed by BCQuality's skills, about 0.31 and 0.40 USD each, some 2.5 of the run's 5.6 USD; the limit of four left eight matching domains out, security and privacy among them. The interactive Conductor, also with a real model: a complete run finished in 402 seconds and 3.32 USD, with the review by domain (four domains, 1.54 USD) before an approved spec review and no certified review; it skipped the knowledge step by its own judgement, which the probe now settles, and a run after that fix asked three questions and kept two answers. On Copilot CLI with GitHub's models, a complete run on Windows with 6.0.12 finished with three consultations (two kept) and four domain reviews (three completed, `web-services` not applicable), 3.52 USD; its two minor style findings were left uncorrected because they were at medium confidence, and the limit left security and privacy out. 6.0.13 changes those three things (see the changelog). Not yet run with a real model: `/aldc:review`.
- **Tests.** The runner runs the command given with `--test`, or else the one the project configured (`ALDC_TEST_RUNNER`, or `testing.runner` in `aldc.yaml`), and logs which. With none, tests are not run and the report says so. Two routes fit an unattended run. With AL-Go for GitHub, the repository's pipeline builds and runs the test apps when the factory's branch is pushed, so the result is in the pull request's checks and not in `factory-run.json`. With Microsoft's AL tool, `al runtests` runs test codeunits against a Business Central server and prints the result as JSON, so it can be the `--test` command; Microsoft documents it for 2026 release wave 2 and later, and it has not been tried with the factory.
- **Retro on close.** Every run that launched a role ends with a retro role, finished or blocked. It reads `factory-run.json`, the results and the reviews, and writes `retro.md` with proposals for rules, skills, `crew.json` and `memory.md`. It never applies them: the runner puts back any tracked file the retro changed, and the retro never changes the outcome.
- **Trigger by issue label (preview).** `templates/github/aldc-factory.yml` is a GitHub workflow to copy into your project. Labelling an issue `aldc-factory` runs the factory for the `req: <name>` the issue body gives, on a GitHub-hosted runner, and opens a draft PR from `aldc/<req>`. The approved spec must already be committed. The workflow installs the Claude Code CLI and the plugins itself instead of using `claude-code-action`, because the runner already starts one `claude -p` per role. The compile and test commands come from repository variables; without them, the run reports the build and the tests as not-run.
- **Other hosts.** The `fake` adapter runs the whole flow in tests, with no model. The `copilot` adapter runs each role with GitHub Copilot CLI (see below). The `codex` adapter runs Codex CLI with explicit approval of unmetered model costs. See the [Codex guide](../docs/codex-6.md).

```
node tools/factory/factory.js <req> --project . --host claude --verify "<compile command>"
```

### On GitHub Copilot CLI

Copilot CLI loads this plugin as it is. Measured with Copilot CLI 1.0.124 running offline against a stub model: the factory finishes, each role is delegated to its `aldc:` agent, the plugin's hooks act, and `aldc-verify` 0.4.3 stops AL that does not compile. A first run with GitHub's models on Windows (Copilot CLI 1.0.125, the agents' own model resolved to `claude-sonnet-5.5`) got through research and the cut, with delegation and cost recorded, and stopped at the tickets: there `Bash` gives an agent no shell. Since 6.0.6 the agents that need a shell also list `execute`, which that CLI turns into `powershell` on Windows and `bash` elsewhere. With that fix the factory finished on Windows with GitHub's models (plugin 6.0.6, `aldc-verify` 0.4.3, an existing AL app with two tickets): 1.84 USD, under 12 minutes, each ticket built in its worktree at the first try and compiled green, and the delivered AL compiles with no errors. That run also showed the final review letting a `NEEDS_REVISION` pass, which 6.0.7 corrects. A second run on Windows with 6.0.7 confirmed that correction and showed the role that cuts the tickets building them itself in the main checkout; since 6.0.8 the runner undoes that and the crew builds them. A third run with 6.0.8 confirmed it (the cutter stopped after the cut, both tickets were built in their worktrees and merged) and was blocked by the runner itself: a build command with a wrong path was taken for a red build, and the permission lines of one ticket were dropped because its implementer wrote them in a shape the runner did not read. 6.0.9 corrects both, checks the build command before any role runs, resumes tickets that a red build blocked, and uses `aldc-verify`'s compile check when no `--verify` is given. With 6.0.9 that blocked run was resumed on Windows with no `--verify` and finished: 285 seconds, 1.01 USD, nothing built twice, the permission lines added by the integration step, the build green and the nine criteria met in the final review (see the changelog). A complete run from a new project followed on Windows with 6.0.10 and finished: 491 seconds, 1.74 USD, the build checked before any change and after integration, both tickets built in their worktrees at the first try, the permission lines of one ticket read from its implementer and applied by the integration step, and both requirement points covered in the validation. Its final review approved the work with two minor findings, which were reported and not corrected: a tooltip shipped with a missing sentence break. Since 6.0.11 the runner sends such findings to one correction and reviews once more; a complete run from a new project with 6.0.11 confirmed it on Windows (656 seconds, 2.01 USD: the review left one minor finding, the integration step corrected it, the build stayed green and the second review approved with none). Both complete runs ended with BCQuality selected by keyword and its provider not executed, because no role is made to load its skills. Since 6.0.12 the runner calls them itself: `al-knowledge` before the cut and `al-code-review` by domain before the final review. Offline, with Copilot CLI 1.0.124 and a stub model, the reviewer, the knowledge consultant and the architect each list BCQuality's skills and load them with the `skill` tool; what a GitHub model then does with them is not measured yet. A complete run with 6.0.12 then finished on Windows with both BCQuality steps executed by GitHub's models (43 steps, 1167 seconds, 3.52 USD). The credit cap, `agent` mode on Windows and a run with executed tests are still open; the certified BCQuality review stays an option on request and has not run from this host.

**The interactive roles on Copilot CLI.** `/aldc:conduct`, `/aldc:review` and `/aldc:develop` call the same `factory.js --step` commands, and the step finds its host by itself (Copilot CLI sets `COPILOT_CLI` in its agents' shell), so no `--host` is needed. Copilot CLI does not expand `${CLAUDE_PLUGIN_ROOT}` in the agents' and skills' text and does not set it in the shell; since 6.0.13 the plugin's session hook and its subagent hook give every ALDC session and subagent on Copilot CLI the plugin's real folder, to write in those commands. Measured offline with Copilot CLI 1.0.124 on Linux; not yet run with GitHub's models.

Copilot CLI does not install a plugin's dependencies, so install the three plugins:

```
copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
```

`copilot plugin list` then shows `aldc`, `aldc-verify` and `bcquality`. To update them, `copilot plugin update aldc` (and the same for `aldc-verify` and `bcquality`), then open a new session. The CLI warns that an install by repository is deprecated in favour of `plugin@marketplace`. The factory plugin is not in the marketplace Copilot CLI reads from this repository (`.github/plugin/marketplace.json`): its `aldc` entry is the 5.3.0 collection, and Copilot CLI names a plugin's agents after its marketplace entry, so another entry name would not give the `aldc:` agents the factory asks for. To try the plugin without installing it, set `ALDC_FACTORY_PLUGIN_DIRS` to `<clone>/claude-plugin` and a checkout of `aldc-verify-plugin` (separated by `;` on Windows, `:` elsewhere).

**One BCQuality copy (since 6.0.16).** On Copilot CLI the plugin's hooks look for BCQuality only beside this plugin, never in Claude Code's cache: in a rehearsal on 12 Dec 2026 the session loaded BCQuality 1.11.0 while the hook briefed the architect from Claude Code's 1.9.0 copy. When you load BCQuality with `--plugin-dir`, set `BCQUALITY_HOME` to the same folder; a `BCQUALITY_HOME` that does not exist is reported, never replaced by another copy. `tools/bcquality/index-state.js status .` shows which BCQuality and which knowledge index a step would use. See [One BCQuality copy per session](../docs/bcquality.md#one-bcquality-copy-per-session-6016).

Run the factory from the plugin's folder: a clone (`<clone>/claude-plugin`) or the installed copy under the CLI's `installed-plugins/_direct/`.

```
node <plugin folder>/tools/factory/factory.js <req> --project . --host copilot
```

With no `--verify`, the runner looks for `aldc-verify` installed beside this plugin and compiles with it (`factory-run.json` records the command in a `verify-command` step). `--verify "<compile command>"` sets another one, `--verify none` turns the build check off, and `ALDC_VERIFY_ROOT` names the `aldc-verify` folder when it is somewhere else. The command is tried once before any role runs: a command that cannot run, or a build that is already red, stops the run there.

- The approved spec is read from `.claude/plans/<req>/` and worktrees go under `.claude/worktrees`, as on Claude Code.
- `ALDC_FACTORY_MODEL` sets the model of every role. Unset, each agent's own model or the CLI default is used.
- `ALDC_FACTORY_AGENT_MODE=agent` makes the role's agent the session instead of delegating to it.
- `ALDC_FACTORY_COPILOT` names the executable (default `copilot`). On Windows an npm install leaves a `copilot.cmd` shim, which cannot take a prompt with line breaks; the adapter then runs the package's launcher script with Node. That lookup was checked with a simulated layout. On the Windows run above the CLI did start; which of the two routes it took was not recorded.

## One repository, three hosts

Use the same plugin version and the same checkout with its local .claude/plans/ folder. Stop the previous runner before switching clients. Inspect blocked.md and resolve the cause before resuming. Keep the approved inputs intact. Each client handles project instructions, hooks and permissions differently. Follow the [shared project guide](../docs/two-hosts.md) and [Codex setup](../docs/codex-6.md). Preview migration before moving a Copilot Chat project.

## Removed in 6.0.0

The 5.4.0 aliases are gone. A caller that launches an old name gets "agent not found";
launch the new agent with the mode or scope below. Entry skills keep their names
(`/aldc:develop`, `/aldc:review`, `/aldc:audit`, `/aldc:conduct`).

| Old agent | New agent and mode |
|---|---|
| `al-developer` | `al-implementer`, mode `direct` |
| `al-implement-subagent` | `al-implementer`, mode `phase` |
| `al-developer-reviewer` | `al-reviewer`, scope `increment` |
| `al-review-subagent` | `al-reviewer`, scope `phase` |
| `dredd` | `al-reviewer`, scope `audit` |
| `al-planning-subagent` | `al-researcher` |

Also removed:
- the `/aldc:al-spec-create` workflow: use `/aldc:spec`, the one specification entry;
- the `/aldc:presales` and `/aldc:agent-builder` pointers: install `aldc-extras`;
- the Conductor's phase path (plan → phase N → phase-complete file → commit gate). Every
  requirement is built by tickets, and the approved cut is the plan gate. The
  `phase-complete-template.md` template went with it.

Report `skill.id` values (`al-review-subagent`, `al-developer-reviewer`, `dredd`) are
unchanged: they identify report formats, not agents. `al-reviewer` has no write or shell
tool in any scope, so `/aldc:audit` computes the changed-file list with `git diff` and
saves the returned Audit-Report under `.claude/audits/` itself.

## Requirements

See [Prerequisites](#prerequisites). Publishing, running tests and debugging remain human- or
CI-gated steps.

## En castellano

**6.2.2** · [Instalación para Claude Code, Copilot CLI y Codex](../docs/preview-6-2-es.md).

**Requisitos.** Claude Code CLI reciente (2.1.278 o posterior), Node.js 20+ en el `PATH`, Git,
un compilador AL (`alc.exe` de la extensión AL Language de VS Code en Windows, o la
herramienta dotnet `al` en cualquier plataforma), un proyecto AL con `app.json` y sus
símbolos en `.alpackages`, y el marketplace de BCQuality. Opcionales: Python 3.9+ para
Doctor y un sandbox de Business Central. ALDC no instala ninguno de ellos.

<img src="../docs/assets/images/claude-code-install-es.svg" alt="Instala ALDC para Claude Code 6.2.2 en cuatro pasos" width="760">

**Instalación desde el marketplace (recomendada):**

```
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

Reinicia Claude Code y ejecuta `/aldc:al-initialize` en el proyecto. Para actualizar:
`claude plugin marketplace update aldc-marketplace` y `claude plugin update aldc@aldc-marketplace`.
Desde un clon: `/plugin marketplace add ./ALDC-AL-Development-Collection`; para probarlo una
sesión sin instalar: `claude --plugin-dir <clon>/claude-plugin`. En sesiones en la nube o
`claude -p`, pon las líneas de instalación en el script de preparación del entorno.

**Formas de trabajar.** Guiada por roles (`/aldc:architect` → `/aldc:spec` →
`/aldc:tickets` → `/aldc:conduct`), directa para cambios pequeños (`/aldc:develop` y
`/aldc:review`), análisis sin editar (`/aldc:audit`, `/aldc:triage`) y fábrica desatendida
(`node tools/factory/factory.js <req>`), con aprobación humana de la spec antes y revisión de
la lista `signoff` y de la rama después. El disparo desde una issue de GitHub sigue en preview.

**Fábrica con GitHub Copilot CLI.** Copilot CLI carga este plugin tal cual. Medido
con Copilot CLI 1.0.124 sin conexión y un modelo simulado: la fábrica termina, cada rol se
delega en su agente `aldc:`, los hooks actúan y `aldc-verify` 0.4.3 para el AL que no compila.
Una primera ejecución en Windows con los modelos de GitHub superó la
investigación y el corte y se paró en los tickets, porque allí `Bash` no da terminal al agente;
desde la 6.0.6 esos agentes declaran también `execute`. Con ese cambio la fábrica terminó en
Windows con los modelos de GitHub (1,84 USD, menos de 12 minutos, dos tickets compilados en
verde) y destapó que la revisión final dejaba pasar un `NEEDS_REVISION`, corregido en la 6.0.7.
Una segunda ejecución con la 6.0.7 lo confirmó y mostró al rol que corta los tickets
construyéndolos él mismo; desde la 6.0.8 la fábrica lo deshace y los construye el equipo.
Una tercera ejecución con la 6.0.8 lo confirmó y se bloqueó por la propia fábrica: tomó por
compilación roja un comando de compilación con la ruta mal escrita y perdió las líneas de
permisos de un ticket. La 6.0.9 lo corrige, comprueba el comando antes de gastar en ningún
rol, reanuda los tickets que una compilación roja dejó bloqueados y, si no se le pasa
`--verify`, compila con `aldc-verify`. Con la 6.0.9 esa ejecución bloqueada se reanudó en
Windows y terminó: 285 segundos, 1,01 USD, sin construir nada dos veces y con los nueve
criterios cumplidos en la revisión final. Después, con la 6.0.10, una ejecución completa
desde un proyecto nuevo terminó en Windows: 491 segundos, 1,74 USD, los dos tickets
construidos a la primera y los dos puntos del requisito cubiertos. Su revisión final dejó
dos hallazgos menores sin corregir; desde la 6.0.11 la fábrica los manda a una corrección
y revisa una vez más (`--minor report` los deja solo anotados). Una ejecución completa con
la 6.0.11 lo confirmó en Windows: 656 segundos, 2,01 USD, un hallazgo menor corregido y una
segunda revisión aprobada sin hallazgos. Las dos ejecuciones terminaron con BCQuality
seleccionada por palabras clave y sin ejecutar sus skills, porque ningún rol estaba obligado
a cargarlas. Desde la 6.0.12 las llama la propia fábrica cuando BCQuality está instalada:
`al-knowledge` antes de cortar los tickets, con las preguntas que deja la investigación, y
`al-code-review` por dominio antes de la revisión final (`--bcquality off` lo desactiva).
El Conductor y `/aldc:review` usan esos mismos dos pasos (`factory.js --step`); el Conductor, con un
modelo real, terminó una ejecución completa con la revisión por dominio (402 segundos, 3,32 USD). En Claude Code, con un
modelo real, una ejecución completa terminó con tres consultas y cuatro revisiones de dominio
ejecutadas por las skills de BCQuality (unos 2,5 de sus 5,6 USD). En Windows, con los modelos
de GitHub y la 6.0.12, una ejecución completa terminó con los dos pasos de BCQuality ejecutados
(43 pasos, 1167 segundos, 3,52 USD), pero dejó sin corregir dos hallazgos menores de estilo
por tener confianza media, y el límite dejó fuera seguridad y privacidad. La 6.0.13 lo cambia:
hasta cinco dominios, seguridad y privacidad primero cuando el cambio los toca, un dominio que
no aplica cede su sitio al siguiente, los hallazgos menores de confianza media con ubicación y
corrección propuesta entran en la corrección, y un hallazgo que la revisión repite tiene una
segunda corrección. Vale para los dos anfitriones (Claude Code y Copilot CLI) y para los dos
modos: la fábrica y los roles interactivos (`/aldc:conduct`, `/aldc:develop` con
`/aldc:review`). En Copilot CLI, que no expande `${CLAUDE_PLUGIN_ROOT}`, los hooks del plugin
dan a cada sesión y subagente la carpeta real del plugin. En Windows, con la 6.0.13, una
ejecución completa revisó los cinco dominios (seguridad y privacidad incluidas) y corrigió
sus dos hallazgos, dos espacios de más en líneas editadas. Desde la 6.0.14 esos espacios los
quita el código antes de la revisión (`--step whitespace`, sin modelo ni coste), la revisión
por dominio sigue los tipos de fichero cambiados (una tabla → `data-modeling`) y
`/aldc:al-initialize` avisa de los ficheros de instrucciones que Copilot CLI cargaría además
de `CLAUDE.md`, como los que dejó ALDC 5.3.0 en `.github/` o un `AGENTS.md`. Para usar los dos
anfitriones en un mismo repositorio, ver [Sharing a repository across hosts](../docs/two-hosts.md).
La colección 5.3.0 para VS Code queda congelada (solo correcciones); para pasar un proyecto
al plugin, ver [Move a project from 5.3.0 to the plugin](../docs/migrate-from-5.3.md). Desde la
6.0.15 `/aldc:al-initialize` avisa si el `aldc.yaml` del proyecto deja los planes fuera de
`.claude/plans`.
Desde la 6.0.16 los hooks, la fábrica e `index-state.js` usan una sola copia de BCQuality por
sesión: la que indica `BCQUALITY_HOME` (si no existe, lo avisan y no buscan otra), en Copilot CLI
la que está junto al plugin (nunca la caché de Claude Code) y en Claude Code la que carga Claude
Code. Si cargas BCQuality con `--plugin-dir`, pon la misma carpeta en `BCQUALITY_HOME`.
`node <carpeta del plugin>/tools/bcquality/index-state.js status .` dice qué copia y qué índice de
conocimiento usaría un paso, si está vigente y, si no se puede generar, la alternativa (búsqueda
por rutas). El plugin trae su propio lector YAML, así que ya no hace falta `npm install` para
leer `aldc.yaml`. Al activar un rol, la sesión lee el contrato completo (si la lectura se corta,
pide el resto y declara los huecos) y no lanza un subagente por ello; una segunda opinión es otro
paso, solo si se pide, y queda registrada aparte del informe original. Detalle en
[One BCQuality copy per session](../docs/bcquality.md#one-bcquality-copy-per-session-6016).
La revisión certificada queda como opción bajo petición, también en el Conductor (`--certified` en la fábrica). Sin `--test`,
la fábrica usa el comando de pruebas configurado en el proyecto (`ALDC_TEST_RUNNER` o
`testing.runner` en `aldc.yaml`); las dos vías para pruebas desatendidas son AL-Go for
GitHub, cuyo resultado queda en la pull request, y `al runtests` de la herramienta AL de
Microsoft como comando de `--test`, aún sin probar con la fábrica.
Copilot CLI no instala las dependencias de un plugin: los comandos
de instalación de los tres plugins y las variables están en
[On GitHub Copilot CLI](#on-github-copilot-cli). Se lanza con
`node <carpeta del plugin>/tools/factory/factory.js <req> --project . --host copilot`.

## License

MIT · [javiarmesto](https://github.com/javiarmesto)

<div align="center">

<img src="docs/assets/images/aldc-brand-banner.svg" alt="ALDC — AL Agentic Engineering System" width="900">

# ALDC — AL Agentic Engineering System

**Build AL extensions for Microsoft Dynamics 365 Business Central with specialist agents and human review.**

[Get started](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start/) · [Guía en español](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start-es/) · [Update](#update) · [Move to the plugin](docs/migrate-from-5.3.md) · [Learn ALDC 6.0](docs/learn/index.md) ([en castellano](docs/learn/index-es.md))

[![ALDC Core](https://img.shields.io/badge/ALDC%20Core-v1.2%20Compliant-0891B2.svg?style=flat-square&labelColor=0F172A)](docs/framework/ALDC-Core-Spec-v1.2.md)
[![GitHub Release](https://img.shields.io/github/v/release/javiarmesto/ALDC-AL-Development-Collection?style=flat-square&labelColor=0F172A&color=D946EF&label=GitHub%20release)](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases)
[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/javierarmestogonzalez.al-development-collection?style=flat-square&labelColor=0F172A&color=0891B2&label=Marketplace)](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection)
[![aldc plugin](https://img.shields.io/badge/aldc%20plugin-6.1.0-38BDF8.svg?style=flat-square&labelColor=0F172A)](claude-plugin/)
[![License](https://img.shields.io/badge/license-MIT-0891B2?style=flat-square&labelColor=0F172A)](./LICENSE)

</div>

Start with a change your users need, such as a credit check when releasing a sales order.
Architect checks what Business Central already does. Spec turns the gaps into acceptance
criteria. You approve the design and spec, then review the implementation and test results.

## Choose your edition

**[ALDC 6.1.0 Public Preview](docs/preview-6-1.md)** · One multi-agent factory for **Claude Code, GitHub Copilot CLI and Codex CLI**. Compare the original request with the draft before approval, build tickets in separate Git worktrees and review the delivery before sign-off. [Real-model evaluation and limits](docs/cronus-042-regenerado.md).

<img src="docs/assets/images/aldc-editions.svg" alt="ALDC 6.1.0 Public Preview. Three clients share the factory. VS Code 5.4.x provides a migration path for Copilot Chat users." width="900">

| Where you work | What to install | Get started |
| --- | --- | --- |
| Claude Code | `aldc` plugin 6.1.0 | [Install from aldc-marketplace](claude-plugin/README.md) |
| GitHub Copilot CLI | `aldc` plugin 6.1.0 | [Install from this repository](claude-plugin/README.md#on-github-copilot-cli-preview) |
| Codex CLI | `aldc` plugin 6.1.0 | [Installation and controls](docs/codex-6.md) |
| VS Code with Copilot Chat | Extension 5.4.x · Toolkit 5.3.0 | [Marketplace](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) · [Setup](#vs-code-with-copilot-chat-collection-530) |

The [VS Code extension 5.4.0 and 5.4.1](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) lets Copilot Chat users preview a move to the Copilot CLI plugin while keeping toolkit 5.3.0 projects intact.

### What can I do with extension 5.4.x?

Check the [Marketplace version](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) before you start. The features below require extension 5.4.0 or later.

Run **AL Collection: Open Project Manager** and check **ALDC edition**. It shows
which files identify the collection, the plugin or both in the selected solution.

| I want to… | Start here |
| --- | --- |
| See which requirement needs me | Expand **ALDC Visor** in Explorer. Open a spec awaiting approval, inspect ticket progress or read the reason in a red `blocked.md`. |
| Keep using Copilot Chat | Update the extension. If your toolkit is already 5.3.0, leave the project files alone. |
| Follow a plugin project | Open the workspace in VS Code. Visor reads plugin plans without installing the Copilot Chat toolkit. |
| Move the team to the plugin | Install the plugin in your terminal, then use **Preview the move**. [Check what changes and when you can undo it](docs/migrate-from-5.3.md). |

Visor follows `plans.root` in `aldc.yaml`. When unset, it looks in `.claude/plans/`,
`.agents/plans/` and `.github/plans/`, in that order, with a branch for each folder it finds.

The plugin supports tickets, parallel implementation in Git worktrees, BCQuality checks
and the local factory. To use it from both terminal hosts, see [Using three clients in one repository](docs/two-hosts.md).

### Collection 5.3.0: maintenance only

The Copilot Chat toolkit has received only security and bug fixes since December 2026.
The [VS Code extension](https://github.com/javiarmesto/aldc-vscode-extension/releases/latest) and the `aldc` plugin have separate releases.

| Topic | What it means for you |
| --- | --- |
| Existing projects | Keep working as they are. Extension 5.4.x accepts the existing 5.3.0 installation receipt. |
| Fixes | Security and bug fixes are released as 5.3.x. |
| VS Code changes | VS Code is retiring its Local agent harness (deprecated in 1.146, removal planned for February 2027). The collection's handoffs run only in that harness; its workflow skills already run in the Copilot harness. |
| What comes next | VS Code agent plugins accept the Claude plugin format, so the `aldc` plugin may run in VS Code too. That is being tested; until it is confirmed, the collection remains the edition for VS Code. |
| Doctor | Ships with both editions (Python 3.9+, read-only). |

Other distributions in this repository, generated from the same sources: `aldc-cli`
(the 5.3.0 roles for Copilot CLI, in [`copilot-cli-plugin/`](copilot-cli-plugin/)) and the
Codex plugin (in `plugins/aldc-codex/`). These are separate 5.x packages. Select `aldc` for the 6.1 factory.
The [architecture and distribution map](ARCHITECTURE.md) shows what is source and what is
generated.

## Update

| Edition | Commands | Then |
| --- | --- | --- |
| Plugin on Claude Code | `claude plugin marketplace update aldc-marketplace`<br>`claude plugin update aldc@aldc-marketplace` | Open a new session; `/plugin` shows `aldc` 6.1.0 |
| Plugin on Copilot CLI | `copilot plugin update aldc` (and `aldc-verify`, `bcquality`) | Open a new session; `copilot plugin list` |
| Plugin on Codex CLI | [Use the 6.1 setup guide](docs/codex-6.md) | Confirm `aldc` 6.1.0 and review hook trust |
| Collection in VS Code | Update the extension. Run **AL Collection: Update Toolkit** only for toolkits older than 5.3.0 | If updating the toolkit, review collisions, verify and reload |

After a Claude Code or Copilot CLI plugin update, run `/aldc:al-initialize` once in each project. It refreshes the
project's rules and, since 6.0.14, lists instruction files that another host would also load.
Updating one edition never updates the other. See [installation and recovery](docs/plugin-packaging.md).

## Start here

1. Pick your edition above and install it.
2. Open your own AL project with a Business Central sandbox. Check its `app.json`, symbols
   and permissions first: ALDC brings the method and the agents, not a Business Central
   environment.
3. Start with one small, bounded requirement. Architect and Spec prepare the design and the
   technical specification for your review before any code is written.

New to ALDC, or moving from the 5.3.0 collection? [Learn ALDC 6.0](docs/learn/index.md)
([en castellano](docs/learn/index-es.md)) follows one requirement from a sentence to a reviewed branch, on
both hosts and in both ways of working, then explains the move from Copilot Chat, why new work
moved to the plugin and when to let the factory build.

[Installation guide](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start/) ·
[Guía en castellano](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start-es/) ·
[Doctor](tools/context-doctor/README.md) ·
[Public BC/AL/MCP repository catalogue](docs/public-repositories.md)

---

## Why ALDC?

AI accelerates AL development — but raw code generation is unpredictable, hard to review, and easy to get wrong against Business Central's extension rules. ALDC adds the engineering discipline around it.

| Without ALDC | With ALDC |
| --- | --- |
| Ad-hoc, one-shot code generation | **Contract-driven** development (architecture → spec → human approval → test-plan → code) |
| No checkpoints — you find out at the end | **Human-in-the-loop gates** at every phase |
| Tests written last (or never) | **TDD-orchestrated** — tests FIRST, then code |
| Base-app edits sneak in | **Extension-only** by construction |
| "Looks fine to me" reviews | **Cited reviews & audits** against BC knowledge |

---

## What is ALDC?

ALDC (AL Development Collection) replaces ad-hoc code generation with **structured,
contract-driven development**: specialist agents, composable skills and human approval at
each gate. It has host-specific distributions:

- **Claude Code, GitHub Copilot CLI and Codex CLI**: the `aldc` plugin in `claude-plugin/`.
- **VS Code Copilot Chat**: the collection's agents, skills (workflows included) and
  instructions, installed into `.github/`.
- **Generated distributions**: `aldc-cli` in `copilot-cli-plugin/` and the Codex plugin in
  `plugins/aldc-codex/`.

---

## Installation

[Installation guide for every host](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start/) · [Guía en castellano](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start-es/)

### Claude Code (plugin 6.1.0)

<img src="docs/assets/images/claude-code-install-en.svg" alt="Install ALDC for Claude Code 6.1.0 in four steps" width="760">

([en castellano](docs/assets/images/claude-code-install-es.svg))

Requires Claude Code (2.1.278 or later), Node.js 20+, Git and an AL compiler; see the
[prerequisites](claude-plugin/README.md#prerequisites). Add BCQuality's marketplace first,
because `aldc` depends on it:

```bash
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

Restart Claude Code, then run `/aldc:al-initialize` in your AL project. It copies
path-scoped rules to `.claude/rules/`, generates a project `CLAUDE.md` and configures the
workspace. Updating, installing from a clone and cloud sessions are covered in
[`claude-plugin/README.md`](claude-plugin/README.md#installation).

### GitHub Copilot CLI (plugin 6.1.0)

Copilot CLI loads the same plugin. It does not install a plugin's dependencies, so install
the three plugins:

```bash
copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
```

`copilot plugin list` then shows `aldc`, `aldc-verify` and `bcquality`. Run
`/aldc:al-initialize` in your AL project. See
[On GitHub Copilot CLI](claude-plugin/README.md#on-github-copilot-cli-preview) for the factory
on this host and what has been measured.

### Codex CLI (plugin 6.1.0)

Install the shared plugin using the [preview guide](docs/preview-6-1.md). Check [client permissions, cost controls and project initialization](docs/codex-6.md) before calling a model.

### VS Code with Copilot Chat (collection 5.3.0)

Install from the VS Code Marketplace or:

```bash
code --install-extension javierarmestogonzalez.al-development-collection
```

For a plugin-only project, open **ALDC Visor** and skip toolkit installation. For Copilot Chat, use the Command Palette.

- `AL Collection: Install Toolkit to Workspace` copies the framework into your project's `.github/`.
- `AL Collection: Update Toolkit` updates the toolkit content; review the collisions it shows.
- `AL Collection: Validate Installation` checks the installation.

In VS Code, **AL Collection: Open Project Manager** (also a view in the Explorer) previews
and confirms an update, verifies the installation, restores the previous transaction and
runs Doctor; the **ALDC Visor** view lists the plan files of each requirement. The optional
`al-collection.autoInstall` setting is `false` by default. Restoring the toolkit covers
installation files, not Business Central data. See
[installation and recovery](docs/plugin-packaging.md).

For the opt-in **BC29 / AL18 native profile in Copilot Chat**, see
[installation, role changes and local validation](docs/native-bc29.md). BC28 remains the
installer default.

The collection also ships as a Copilot plugin (`plugin.json` at the repository root) for
editors that read the Copilot plugin marketplace, and as `aldc-cli`, its terminal
distribution for Copilot CLI (`copilot plugin install ./copilot-cli-plugin` from a
checkout). For new work on Copilot CLI, use the `aldc` plugin above.

### Working on ALDC itself

Clone this repository and open it with Claude Code. The `.claude/` directory and
`CLAUDE.md` are detected automatically. For your AL projects, use the plugin.

---

## Quick Start

### With the plugin (Claude Code or Copilot CLI)

1. Install the plugin and run `/aldc:al-initialize`.
2. Design and specify: `/aldc:architect`, then `/aldc:spec`. Approve the spec.
3. Cut the approved spec into tickets: `/aldc:tickets <req>`.
4. Build it: `/aldc:conduct <req>` (guided) or `node tools/factory/factory.js <req>` (unattended).
5. For a small change: `/aldc:develop`, then `/aldc:review`.

### With the collection (VS Code Copilot Chat)

1. Install the extension and open your AL project.
2. Run `AL Collection: Install Toolkit to Workspace`.
3. Start with `/al-spec-create` and your requirement.
4. Follow the guided flow.

---

## Key Features

This section and [How It Works](#how-it-works) describe the collection (5.3.0). The plugin is
described in [The aldc plugin](#the-aldc-plugin-claude-code-and-copilot-cli).

### 🤖 5 Core Agents — one specialist per development phase

| Agent | Role |
| --- | --- |
| `@AL Architecture & Design Specialist` | Designs solutions, information flows, technical decisions |
| `@AL Spec Agent` | Specifies approved designs through the shared `al-spec-create` contract |
| `@AL Implementation Specialist` | Implements, debugs, quick adjustments |
| `@AL Development Conductor` | Orchestrates TDD implementation with subagents |
| `@AL Pre-Sales & Project Estimation Specialist` | Estimation and scoping |

### 🔬 4 Internal Subagents — launched by Architect, Spec Agent or Conductor, never picked directly

- **AL Planning Subagent** — research and context gathering
- **AL Implementation Subagent** — TDD-only (tests FIRST, code SECOND)
- **AL Code Review Subagent** — review against spec + architecture
- **AL Knowledge Consultant** — one BCQuality knowledge consultation per question, for Architect, Spec Agent and Conductor

### 🩺 3 On-demand Specialists — user-invocable, read-only on code

- `@AL Triage` — reactive diagnosis: reproduce → root-cause → minimal-fix recommendation
- `@Dredd` — independent auditor: BCQuality-cited static audit with an advisory verdict
- `@AL Developer Reviewer` — independent review of direct Developer increments

### 🧠 Core domain skills — knowledge loaded on demand

- **Required:** api · copilot · debug · performance · events · permissions · testing
- **Recommended:** migrate · pages · translate · estimation
- The complete source has 16 skill directories, including contribution assistance, BC Agent modules and the shared AL review pipeline. See [skills/](skills/). Host distributions also package role entries and workflows; their folder counts measure a different scope.

### ⚙️ 10 Workflows — skills run as slash commands

- **Core (6):** `/al-spec-create` · `/al-build` · `/al-pr-prepare` · `/al-context-create` · `/al-memory-create` · `/al-initialize`
- **BC Agent Builder (4, optional):** `/al-agent-create` · `/al-agent-task` · `/al-agent-instructions` · `/al-agent-test`

### 📐 Scoped instructions and the Copilot entrypoint

Nine `*.instructions.md` files apply by their declared globs, including the security rule and the optional BC Agent toolkit rule. `copilot-instructions.md` is the always-on entrypoint and `index.md` is documentation; neither is an additional scoped rule. See [instructions/](instructions/).

### 📚 BCQuality (recommended) — external, citable BC knowledge layer

Optional cited review through an explicitly selected host plugin or external multiroot knowledge base. Agents distinguish discovery, loading, execution and best-effort index generation; unavailable providers retain native A–G coverage. See [`docs/bcquality.md`](docs/bcquality.md).

### 📄 Contracts per Requirement — structured docs in `.github/plans/{req_name}/`

- `{req_name}.architecture.md` — solution design (from architect)
- `{req_name}.spec.md` — technical blueprint (from `/al-spec-create`)
- `{req_name}.test-plan.md` — test strategy
- `memory.md` — global context across sessions

---

## How It Works

### Development Flow

```text
LOW complexity:
  al-spec-create → @AL Implementation Specialist

MEDIUM/HIGH complexity:
  @AL Architecture & Design Specialist → al-spec-create → @AL Development Conductor
```

The architect designs the solution and can decompose complex requirements into multiple specs, each implemented independently by the conductor.

```mermaid
flowchart TD
    REQ[Requirement] --> CLASSIFY{Complexity?}
    CLASSIFY -->|LOW| SPEC_LOW[al-spec-create]
    SPEC_LOW --> DEV["@AL Implementation Specialist"]

    CLASSIFY -->|MEDIUM/HIGH| ARCH["@AL Architecture & Design Specialist"]
    ARCH -->|Designs solution| ARCH_DOC[architecture.md]
    ARCH --> DECOMPOSE{Decompose?}
    DECOMPOSE -->|Yes| SPEC_A[al-spec-create → spec-A]
    DECOMPOSE -->|Yes| SPEC_B[al-spec-create → spec-B]
    DECOMPOSE -->|No| SPEC_SINGLE[al-spec-create → spec.md]
    SPEC_A --> COND_A["@AL Development Conductor"]
    SPEC_B --> COND_B["@AL Development Conductor"]
    SPEC_SINGLE --> COND["@AL Development Conductor"]
```

### TDD Orchestration

The conductor enforces Test-Driven Development:

```mermaid
flowchart LR
    PLAN[Phase 1\nPlanning] --> IMPL[Phase N\nImplementation]
    IMPL --> REVIEW[Review\nSubagent]
    REVIEW --> HITL{HITL Gate}
    HITL -->|Approved| NEXT[Next Phase]
    HITL -->|Revise| IMPL

    subgraph IMPL_DETAIL[Implement Subagent - TDD]
        RED[RED\nWrite failing tests] --> GREEN[GREEN\nMinimal code]
        GREEN --> REFACTOR[REFACTOR\nAL patterns]
    end
```

1. Planning subagent researches context
2. Implement subagent creates tests FIRST (RED)
3. Implement subagent writes code to pass tests (GREEN)
4. Implement subagent refactors to AL patterns (REFACTOR)
5. Review subagent validates against spec + architecture
6. Human approves each phase (HITL gate)

### Framework Architecture

```mermaid
graph TB
    subgraph PUBLIC["Public Agents (user-invocable)"]
        ARCH["@AL Architecture & Design Specialist"]
        SPEC["@AL Spec Agent"]
        DEV["@AL Implementation Specialist"]
        COND["@AL Development Conductor"]
        PRE["@AL Pre-Sales & Project Estimation Specialist"]
    end

    subgraph INTERNAL["Internal Subagents (not user-invocable)"]
        PLAN[AL Planning Subagent]
        IMPL[AL Implementation Subagent]
        REV[AL Code Review Subagent]
        KNOW[AL Knowledge Consultant]
    end

    subgraph SKILLS["Knowledge Skills (11 of 16 shown)"]
        S1[skill-api]
        S2[skill-copilot]
        S3[skill-debug]
        S4[skill-performance]
        S5[skill-events]
        S6[skill-permissions]
        S7[skill-testing]
        S8[skill-migrate]
        S9[skill-pages]
        S10[skill-translate]
        S11[skill-estimation]
    end

    subgraph WORKFLOWS["Core Workflows (6 of 10)"]
        W1[al-spec-create]
        W2[al-build]
        W3[al-pr-prepare]
        W4[al-context-create]
        W5[al-memory-create]
        W6[al-initialize]
    end

    ARCH --> SKILLS
    DEV --> SKILLS
    COND --> INTERNAL
    PRE --> SKILLS

    W1 --> SPEC
    W1 --> ARCH
    W1 --> COND
```

### Contract Structure

```text
.github/
└── plans/
    ├── memory.md                          ← Global (cross-session context)
    └── {req_name}/
        ├── {req_name}.architecture.md    ← From @AL Architecture & Design Specialist
        ├── {req_name}.spec.md            ← From al-spec-create
        ├── {req_name}.test-plan.md       ← From al-spec-create or conductor
        ├── {req_name}-plan.md            ← From @AL Development Conductor (Planning)
        ├── {req_name}-phase-1-complete.md
        └── {req_name}-phase-N-complete.md
```

---

## Routing Guide

These routes use the collection's agents in VS Code. With the plugin, the same routes are
`/aldc:spec` → `/aldc:develop` (LOW) and `/aldc:architect` → `/aldc:spec` → `/aldc:conduct` (MEDIUM, HIGH).

| Complexity | Route | When |
| ---------- | ----- | ---- |
| **LOW** | `al-spec-create` → `@AL Implementation Specialist` | Simple field, validation, single UI change |
| **MEDIUM** | `@AL Architecture & Design Specialist` → `al-spec-create` → `@AL Development Conductor` | Business logic, event-driven feature |
| **HIGH** | `@AL Architecture & Design Specialist` → `al-spec-create` → `@AL Development Conductor` | Multi-module, external integration, architectural change |

**Not sure where to start?**

```text
@AL Architecture & Design Specialist

I need to [describe your requirement]
```

The architect analyzes requirements, designs the solution, and recommends the appropriate workflow.

---

## The aldc plugin (Claude Code, Copilot CLI and Codex CLI)

The plugin (`claude-plugin/`, version **6.1.0**) is installed from the `aldc-marketplace`
catalog. The [preview guide](docs/preview-6-1.md) covers each host and its dependency setup. The plugin declares **aldc-verify** (compile and analyzer checks) and
**bcquality** (Microsoft BCQuality) as dependencies. The full guide is
[`claude-plugin/README.md`](claude-plugin/README.md).

<img src="docs/assets/images/aldc-factory-flow.svg" alt="The aldc factory: a person approves the spec; research, tickets, integration and quality checks run in order; a person reviews the branch" width="900">

### What's included

| Primitive | Contents |
| --------- | -------- |
| Agents | `al-architect`, `al-spec-agent`, `al-conductor`, `al-implementer`, `al-reviewer`, `al-researcher`, `al-triage`, `al-knowledge-consultant` |
| Entry skills | `/aldc:architect`, `/aldc:spec`, `/aldc:tickets`, `/aldc:conduct`, `/aldc:develop`, `/aldc:review`, `/aldc:audit`, `/aldc:triage` |
| Workflow skills | `/aldc:al-initialize`, `/aldc:al-build`, `/aldc:al-pr-prepare`, `/aldc:al-memory-create`, `/aldc:al-context-create` |
| Knowledge skills | 12 `skill-*` modules (API, events, pages, permissions, testing, performance and more) |
| Tools | `tickets.js`, `trace.js`, `integrate.js`, `factory.js`, Doctor |
| Hooks | SessionStart, PreToolUse, PostToolUse, SubagentStart and Stop |
| MCP servers | `al-symbols-mcp`, Context7, Microsoft Learn |

Pre-sales and Business Central agent building are in the optional `aldc-extras` plugin
of the same marketplace.

### Ways of working

| Mode | Commands | Human gates |
| --- | --- | --- |
| Guided, by role | `/aldc:architect` → `/aldc:spec` → `/aldc:tickets` → `/aldc:conduct <req>` | Design, spec, ticket cut, reviews |
| Direct | `/aldc:develop` → `/aldc:review` | Review of the increment |
| Read-only | `/aldc:audit`, `/aldc:triage` | None: no code edits |
| Unattended factory | `node tools/factory/factory.js <req> --project . --verify "<compile command>"` | Spec approval before; `signoff` list and branch review after |
| Factory from GitHub (preview) | Issue label `aldc-factory` | Draft PR review |

The local factory runs one isolated session per role (researcher, ticket cutter, one
implementer per ticket in its own worktree, integrator, reviewers, reporter, retro) under a
budget, a time limit and a retry cap set outside the model (15 USD, 2 h and 2 retries by
default). On Claude Code each role is one `claude -p` run; on Copilot CLI the factory finds
its host by itself. It leaves an integrated, reviewed branch; a person reviews it before
merging.

Quality checks run in both hosts and in both modes (the factory and the interactive roles):

| Check | How | Since |
| --- | --- | --- |
| Build | `aldc-verify`, or your `--verify` command | 6.0.9 |
| BCQuality knowledge | `al-knowledge`, up to 3 questions, before the tickets | 6.0.12 |
| Stray whitespace | By code, no model: edited lines only, one build, one `style` commit | 6.0.14 |
| BCQuality review | `al-code-review` by domain, up to 5: security and privacy first, then the domains of the changed file types | 6.0.12, order 6.0.14 |
| Final review | Against the spec, and the work checked against the request; one correction of minor findings | 6.0.11 |

See [BCQuality by phase](docs/bcquality.md#bcquality-by-phase) and
[Using both hosts in one repository](docs/two-hosts.md).

### Plugin user configuration

On first enable, the plugin prompts for optional settings:

| Setting | Description |
| ------- | ----------- |
| `bcSandboxUrl` | URL of your Business Central sandbox environment |
| `publisherName` | Your extension publisher name for app.json |

---

## Using BCQuality (recommended)

BCQuality supports explicit `plugin` and `external-multiroot` modes in `aldc.yaml`.
Plugin mode loads the configured skill (default `al-code-review`); multiroot
retains the external Entry workflow. An expected version or commit is not proof of
the installed identity, and catalog discovery is not execution. When unavailable,
native review continues. See [configuration and evidence](docs/bcquality.md). The `aldc`
plugin (on Claude Code and on Copilot CLI) runs BCQuality's skills by phase, in the
factory and in the interactive roles: see [BCQuality by phase](docs/bcquality.md#bcquality-by-phase).

### Independent review

Use **Developer Reviewer** after a direct Developer increment; use the Conductor's
review subagent for orchestrated phases. **Dredd** remains the independent advisory
auditor for an explicit file set, changes or a broader codebase. All three share
provider execution and coverage rules: loading BCQuality is not execution, and
skipping its optional index refresh does not stop path-based review. A partial
review never becomes approval from zero findings. See
[the review contract](docs/templates/review-report-contract.md).

## BC Agent Builder (optional)

Build Business Central Agents with the AI Development Toolkit and Agent SDK.
Includes: `@AL Agent Builder` agent, 3 skills, 4 workflows, validation tools.
See [BC Agent Builder documentation](docs/bc-agent-builder.md).

---

## Validation

```bash
node tools/aldc-validate/index.js --config aldc.yaml
```

Expected result: a final line starting with `✅ ALDC Core v1.1 COMPLIANT`. The validator's banner still reads v1.1; it checks the Core v1.2 manifest in `aldc.yaml`.

---

## File Structure

```text
ALDC-AL-Development-Collection/
│
│── GitHub Copilot ─────────────────────────────────────
├── .github/
│   ├── copilot-instructions.md           # Master coordination
│   └── plans/                            # Per-requirement contracts
│       ├── memory.md                     # Global memory (cross-session)
│       └── {req_name}/
│           ├── {req_name}.architecture.md
│           ├── {req_name}.spec.md
│           └── {req_name}.test-plan.md
├── agents/                               # 13 agents (5 core + 3 on-demand + 4 subagents + 1 extension)
├── skills/                               # 16 knowledge skills + 10 workflow skills (slash commands)
├── instructions/                         # 9 scoped rules + entrypoint (10 contracts); documentation excluded
│
│── Claude Code (Direct) ───────────────────────────────
├── CLAUDE.md                             # Master instructions
├── .mcp.json                             # MCP server configuration
├── .claude/
│   ├── agents/                           # 13 agents (9 public + 4 internal)
│   ├── skills/                           # 9 role entries + 10 workflows + 16 knowledge
│   ├── rules/                            # 9 path-scoped coding standards
│   └── settings.json                     # Hooks + permissions
│
│── Claude Code Plugin ─────────────────────────────────
├── claude-plugin/                        # the aldc plugin (Claude Code, Copilot CLI and Codex CLI)
│   ├── .claude-plugin/plugin.json        # Plugin manifest
│   ├── agents/                           # 13 agents (auto-discovered)
│   ├── skills/                           # 9 role entries + 10 workflows + 16 knowledge
│   ├── hooks/hooks.json                  # SessionStart, PreToolUse, PostToolUse and Stop hooks
│   ├── rules/                            # 9 rules (injected via al-initialize)
│   ├── .mcp.json                         # 3 MCP servers
│   └── README.md                         # Plugin documentation
│
│── Shared ─────────────────────────────────────────────
├── docs/
│   ├── framework/                        # Normative spec + diagrams
│   └── templates/                        # Immutable contract templates (7)
├── tools/aldc-validate/                  # ALDC Core validator
├── aldc.yaml                             # Core v1.2 configuration
├── CHANGELOG.md                          # Version history
└── README.md                             # This file
```

---

## Reference

### Framework Documentation

- [Core Specification v1.2](docs/framework/ALDC-Core-Spec-v1.2.md)
- [Architecture Diagrams](docs/framework/ALDC-Architecture-Diagrams.md)
- [Manifesto](docs/framework/ALDC-Manifesto.md)
- [Quickstart](docs/framework/QUICKSTART.md)
- [Governance](docs/framework/ALDC-Governance.md)
- [Compliance Model](docs/framework/ALDC-Compliance-Model.md)
- [Migration Guide v1.0→v1.1](docs/framework/ALDC-Migration-v1.0-to-v1.1.md)

### MCP Servers Integration

| Server | Purpose |
| ------ | ------- |
| [al-symbols-mcp](https://github.com/StefanMaron/AL-Dependency-MCP-Server) | AL object analysis from compiled .app packages |
| [context7](https://github.com/upstash/context7) | Up-to-date library documentation retrieval |
| [microsoft-docs](https://learn.microsoft.com/training/support/mcp) | Official Microsoft/Azure documentation search |

### Requirements

**Collection (VS Code Copilot Chat)**
- Visual Studio Code 1.85.0+
- GitHub Copilot (agent and skill features)
- AL Language Extension
- Node.js 20+ (for validator)

**Plugin (Claude Code or GitHub Copilot CLI)**
- Claude Code 2.1.278 or later, or GitHub Copilot CLI (measured with 1.0.124 and 1.0.125)
- Node.js 20+ and Git
- An AL compiler: the AL Language extension (`alc.exe`, Windows) or the `al` dotnet tool
- The BCQuality plugin (`microsoft/BCQuality`); on Copilot CLI also `aldc-verify`
- Optional: Python 3.9+ for Doctor

---

## Release history

See the [plugin and collection changelog](CHANGELOG.md) and the [VS Code extension changelog](https://github.com/javiarmesto/aldc-vscode-extension/blob/main/CHANGELOG.md).

| Edition | Latest | Recent highlights |
| --- | --- | --- |
| `aldc` plugin | 6.1.0 Public Preview | Three-host factory, pre-approval coverage and independent delivery review |
| | 6.0.15 | Initializer warns when `aldc.yaml` points plans elsewhere; migration guide from 5.3.0 |
| | 6.0.14 | Stray whitespace fixed by code; BCQuality review follows the changed file types; initializer warns about other instruction files |
| | 6.0.13 | BCQuality minor findings reach the correction; security and privacy reviewed first; the interactive roles on Copilot CLI |
| | 6.0.12 | The factory and the interactive roles call BCQuality's skills by phase |
| VS Code extension | 5.4.x | Visor reads plugin plans and tickets. Project Manager previews migration to the plugin. |
| Collection | 5.3.0 | The ten workflows ship as skills run as slash commands |
| | 5.2.1 | Architect, Spec and Conductor launch their subagents in the Copilot harness and the Copilot CLI |
| | 5.2.0 | Explicit security review, BCQuality article dispositions, configurable Conductor autonomy |

---

## Author

**Javier Armesto González**
Microsoft MVP (Business Central)
Head of R&D & AI at VS Sistemas
[LinkedIn](https://www.linkedin.com/in/jarmesto/) · [Tech Sphere Dynamics](https://techspheredynamics.com)

---

## Support & Contributing

- Report issues: [GitHub Issues](https://github.com/javiarmesto/ALDC-AL-Development-Collection/issues)
- Ask questions: [GitHub Discussions](https://github.com/javiarmesto/ALDC-AL-Development-Collection/discussions)
- See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines

---

## License

MIT — See [LICENSE](LICENSE) for details.

<div align="center">

**Status:** ALDC Core v1.2 COMPLIANT · **aldc plugin (Claude Code, Copilot CLI, Codex CLI):** 6.1.0 Public Preview · **VS Code extension** 5.4.x · **Collection (VS Code Copilot Chat):** 5.3.0, maintenance only

</div>

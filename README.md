# ALDC — The AL Development Factory

**Build AL extensions for Microsoft Dynamics 365 Business Central with Claude Code, GitHub Copilot CLI or Codex CLI.**

[**ALDC 6.2.2 stable**](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.2.2) · [Download ZIP](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.2/aldc-6.2.2.zip) · [SHA-256](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.2/aldc-6.2.2.zip.sha256) · [Installation](docs/preview-6-2.md) · [Changelog](CHANGELOG.md) · [Interactive demo](#factory-demo) · [Quick start](#quick-start) · [English](https://javiarmesto.github.io/ALDC-AL-Development-Collection/) / [Español](https://javiarmesto.github.io/ALDC-AL-Development-Collection/index-es/)

[![One AL factory, three clients. Check the spec, approve scope, build in parallel and review the code.](docs/assets/images/aldc-editions.svg)](docs/preview-6-2.md)

**New in 6.2.2** · The factory distinguishes zero BCQuality matches from missing review evidence. It checks the Python validator before optional consultations. Claude Code now respects project overrides for plugin activation. [What changed](CHANGELOG.md)

All three clients check table permissions, build inputs and linked AL test results before closing a delivery. [Build and test evidence](claude-plugin/docs/verification-evidence.md) · [Guía en español](docs/preview-6-2-es.md).

## Before you write the spec

**“Show me my open tickets.”** Ana creates a ticket and assigns it to Leo. Who should see it? The answer changes the filter and the acceptance test.

[Assess a proposal](docs/proposal-assessment.md) · [View the infographic](docs/assets/images/aldc-6-1-1-proposal.svg) · [Guía en español](docs/proposal-assessment-es.md)

Run `--step proposal --through environment` to check the project locally without a model call. Continue with BCQuality to explore the alternatives and verify article reads. You decide the scope before specification or tickets.

[Historical 6.1.1 release checks](https://github.com/javiarmesto/ALDC-AL-Development-Collection/actions/runs/50263173225) · The public ZIP passed installation, inventory and local assessment resumption in all three clients with BCQuality 1.11.0.

## Factory demo

[**▶ Play in English**](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo/) · [**▶ Ver en español**](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo-es/)

> “Show me **my** open tickets.”

An extension that shows everyone's tickets can compile successfully. How would you catch the missing filter? Write an acceptance test with two users. Give each user an open ticket and a closed one. Each user should see only their own open ticket.

In this six-stage simulation, catch the missing rule, approve the revised spec and follow two agents working in parallel. Switch between Ana and Leo, inspect the AL fix and decide whether to accept the branch. The demo uses sample data and never calls a model.

[![Simulated delivery review. Ana sees both open tickets before the fix and only her own afterwards. Open the interactive factory demo.](docs/assets/images/factory-demo.svg)](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo/)

[Read the walkthrough](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo/#step-by-step-guide) · [Guía en español](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo-es/#guia-paso-a-paso)

## Choose your edition

| Where you work | What to install | Start here |
| --- | --- | --- |
| Claude Code, GitHub Copilot CLI or Codex CLI | **[aldc 6.2.2](docs/preview-6-2.md)** | [Install the shared factory](#quick-start) |
| VS Code with Copilot Chat | **[Stable toolkit 5.3.0](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/v5.3.0)** with the [VS Code extension 5.4.x](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) | [Keep the toolkit](#collection-530-maintenance-only) or [move to Copilot CLI](docs/migrate-from-5.3.md) |

Choose the `aldc` plugin for the three CLI clients. The VS Code extension and toolkit have separate versions. The older `aldc-cli` and `aldc-codex` packages have separate release cycles.

<a id="start-here"></a>

## Quick Start

### Installation

Use Git, Node.js 20+, your chosen CLI and a test copy of an AL project. To build and test, prepare the compiler, symbols and a Business Central sandbox.

1. Select the ALDC plugin version in [GitHub Releases](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases). For 6.2.2, use `aldc-6.2.2.zip` and `aldc-6.2.2.zip.sha256`. [Verify the checksum](docs/preview-6-2.md#verify-the-download) and extract the complete archive, including hidden directories. Keep the folder in place.
2. Open PowerShell in the extracted folder containing `.claude-plugin` and `claude-plugin`. If `aldc-marketplace` already exists, check its source or use a clean profile.
3. Run **one** of the following blocks. Confirm `aldc` **6.2.2** in the plugin list and start a new session.

#### Claude Code

```powershell
$repo = (Get-Location).Path
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add "$repo"
claude plugin install aldc@aldc-marketplace
claude plugin list
```

Claude resolves the declared dependencies. [Windows setup and cache recovery](docs/preview-6-2.md#claude-code)

#### GitHub Copilot CLI

```powershell
$repo = (Get-Location).Path
copilot plugin marketplace add "$repo"
copilot plugin install aldc@aldc-marketplace
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
copilot plugin list
```

Check that `aldc-verify` is at least 0.4.3. Keep the legacy `aldc-cli` plugin disabled. [Copilot CLI setup](docs/preview-6-2.md#github-copilot-cli)

#### Codex CLI

```powershell
$repo = (Get-Location).Path
codex plugin marketplace add "$repo"
codex plugin add aldc@aldc-marketplace
codex plugin marketplace add microsoft/BCQuality
codex plugin add bcquality@bcquality
codex plugin list --marketplace aldc-marketplace --json
```

[Check hook trust, ALDC Verify and project setup](docs/codex-6.md). A live Codex factory run requires explicit acceptance of unmetered model costs.

### Check the installation without calling a model

From the same folder, set `$client` to `claude`, `copilot` or `codex` and point `$app` at your test project.

```powershell
$client = 'codex'
$app = (Resolve-Path 'C:\work\my-extension').Path
node .\claude-plugin\tools\factory\factory.js demo --step probe --host $client --project "$app"
```

`available` means ALDC found BCQuality. If you see `not-available`, read the reported reason. The probe only checks discovery. [Set up a first requirement](docs/preview-6-2.md#first-requirement)

## How it works

| Stage | What to look for |
| --- | --- |
| [Assess an unapproved proposal](docs/proposal-assessment.md) | Compare alternatives and verify BCQuality sources before committing to a design. Available from this checkout. |
| [Check the spec](docs/control-previo-especificacion.md) | Each obligation in the original request maps to a testable acceptance criterion. Resolve omissions before approval. |
| Approve scope | You decide which requirements, exclusions and tests the team will implement. |
| Build in parallel | Agents implement tickets in separate worktrees. A compiler failure recorded by ALDC Verify blocks integration until a successful build clears it. |
| [Review the code](docs/control-coherencia.md) | Compare the approved spec, the original request and the delivery. Inspect `blocked.md` if a check fails. You decide whether to merge. ALDC does not deploy to Business Central automatically. |

[6.2.2 live model results](docs/preview-6-2.md#local-factory-evaluation-with-622) · [Resultados en español](docs/preview-6-2-es.md#prueba-local-de-aldc-622)

**Earlier evaluation.** In the [CRONUS-042 evaluation](docs/cronus-042-regenerado.md) on the 6.0.16 development build, all three clients compiled the extension and all three stopped before acceptance. Runtime testing in Business Central and certified review remain open. The 6.1.0 installation checks are separate.

[Share a project across clients](docs/two-hosts.md) · [BCQuality](docs/bcquality.md) · [Doctor](docs/doctor.md) · [LinkedIn announcement](https://www.linkedin.com/feed/update/urn:li:activity:7539354403330457600/)

## Update

For a ZIP installation, verify the new archive in a separate folder. Check the local catalog path before switching versions. Keep the previous folder until you have verified the new installation. For a repository installation, follow the [update and recovery guide](docs/plugin-packaging.md). After updating, check the version in a fresh session and review project initialization again.

## Collection 5.3.0: maintenance only

The stable Copilot Chat toolkit receives security and bug fixes. If your project already uses 5.3.0, update only the VS Code extension. For a new Copilot Chat project, [install the toolkit in VS Code](https://javiarmesto.github.io/ALDC-AL-Development-Collection/start/?surface=vscode).

**ALDC Visor** shows tickets and blockers without migrating the project. Open **AL Collection: Open Project Manager** and choose **Preview the move** before [migrating to Copilot CLI](docs/migrate-from-5.3.md).

<details>
<summary>Toolkit reference · roles, skills, workflows and routing</summary>

## Key Features

This section and [How the toolkit works](#how-the-toolkit-works) describe the collection (5.3.0). The plugin is
described in [Quick Start](#quick-start).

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

## How the toolkit works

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

</details>

## Developer reference

For guided work, use the architect, specification and conductor roles. See [your first requirement](docs/learn/first-steps.md) for role commands and [when to run the factory](docs/learn/why-the-factory.md) for an approved plan. The [migration guide](docs/learn/from-copilot-chat.md) explains how to preserve existing plans.


[Architecture and distribution map](ARCHITECTURE.md) · [Contributor guide](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Source of the shared plugin](claude-plugin/)

<details>
<summary>Repository layout, validation, framework and MCP servers</summary>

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

| Directory | Purpose |
| --- | --- |
| `claude-plugin/` | Shared 6.1 factory, eight specialist agents, skills, hooks and tools |
| `.claude-plugin/` and `.github/plugin/` | Marketplace catalogs |
| `agents/`, `skills/` and `instructions/` | Copilot Chat toolkit |
| `copilot-cli-plugin/` and `plugins/aldc-codex/` | Separate 5.x distributions |
| `docs/` and `docs/templates/` | Product documentation and contract templates |

### Framework documentation

- [Core specification v1.2](docs/framework/ALDC-Core-Spec-v1.2.md)
- [Architecture diagrams for Core v1.1](docs/framework/ALDC-Architecture-Diagrams.md)
- [Agent and workflow guide](docs/al-development.md)
- [Shared factory setup](docs/preview-6-2.md)

### MCP Servers Integration

| Server | Purpose |
| ------ | ------- |
| [al-symbols-mcp](https://github.com/StefanMaron/AL-Dependency-MCP-Server) | AL object analysis from compiled .app packages |
| [context7](https://github.com/upstash/context7) | Up-to-date library documentation retrieval |
| [microsoft-docs](https://learn.microsoft.com/training/support/mcp) | Official Microsoft/Azure documentation search |

</details>

## Community

[Report an issue](https://github.com/javiarmesto/ALDC-AL-Development-Collection/issues) · [Join a discussion](https://github.com/javiarmesto/ALDC-AL-Development-Collection/discussions) · [Documentation](https://javiarmesto.github.io/ALDC-AL-Development-Collection/)

Created by [Javier Armesto González](https://www.linkedin.com/in/jarmesto/), Microsoft MVP for Business Central. [MIT license](LICENSE)

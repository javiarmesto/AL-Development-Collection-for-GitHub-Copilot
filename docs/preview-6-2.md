# ALDC 6.2.1

**6.2.1** · Preflight checks each proof, including repeated obligations. The article selector keeps short keyword qualifiers. Doctor recognizes the shared plugin in all three clients. Delivery verification loads without a circular import.

The factory checks permissions and evidence before closing a delivery in all three clients. Only a table declared temporary is exempt from the tabledata check. Temporary record variables leave the underlying table in scope.

Use `aldc.build.json` for project and variant results. To credit AL execution, the test command must emit `ALDC-RESULT` cases linked to tickets and criteria. Rerun older tests that lack current fingerprints. See `claude-plugin/docs/verification-evidence.md` in the ZIP. Optional package comparisons require Python 3.9+ and an adapter that writes each package to its assigned path for that run.

**English** · [Español](preview-6-2-es.md)

**One AL factory, three clients.** Use Claude Code, GitHub Copilot CLI or Codex CLI to build extensions for Microsoft Dynamics 365 Business Central.

[Download ZIP](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.1/aldc-6.2.1.zip) · [SHA-256](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.1/aldc-6.2.1.zip.sha256) · [Stable release 6.2.1](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.2.1) · [Evaluation](cronus-042-regenerado.md)

![Check the spec, approve scope, build in parallel and review the code.](assets/images/aldc-editions.svg)

[**▶ Try the demo**](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo/) · Follow a request through six stages, from the first draft to delivery review, with simulated data.

**Known dependency risk (21 December 2026).** The plugin still declares `al-mcp-server@2.5.0` for AL symbols. A fresh npm audit reported four packages at moderate severity in its dependency tree (`al-mcp-server`, `glob`, `minimatch`, `stream-json`). npm offered no automatic fix. Review the [upstream package](https://www.npmjs.com/package/al-mcp-server/v/2.5.0) before enabling the server. Use trusted inputs in an isolated profile.

| Resolved package | Severity | Reported by npm |
|---|---|---|
| `al-mcp-server@2.5.0` | Moderate | Via `glob` and `stream-json` |
| `glob@11.1.0` | Moderate | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), via `minimatch` |
| `minimatch@10.2.6` | Moderate | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| `stream-json@1.9.1` | Moderate | [GHSA-528h-pc64-c93x](https://github.com/advisories/GHSA-528h-pc64-c93x), [GHSA-hqr4-qq8f-hg3x](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x), [GHSA-mjw6-4jj6-33hc](https://github.com/advisories/GHSA-mjw6-4jj6-33hc) |

**Offline symbol lookup.** The symbol server starts through `npx`. An empty npm cache with offline mode enabled returned `ENOTCACHED` in the isolated test. Review the dependency notice before enabling it. For offline use, make the approved package and dependencies available in the npm cache used by the client. With the package cached, a separate local check found table 18 (Customer) in the project's BC28 symbol packages. The AL compiler can use `.alpackages` independently of the MCP connection.

## Verify the download

Use Git, Node.js 20 or later, your chosen CLI and a test copy of an AL project. These steps were tested on Windows. Open PowerShell in the folder containing the two downloaded files.

```powershell
$zip = 'aldc-6.2.1.zip'
$expected = ((Get-Content "$zip.sha256" -Raw).Trim() -split '\s+')[0]
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $expected) { throw 'Checksum mismatch' }
```

Extract the full ZIP, including hidden directories. Keep the extracted folder in place while the local catalog uses it. Open PowerShell in the directory containing both `.claude-plugin` and `claude-plugin`.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
(Get-Content "$aldc/.claude-plugin/plugin.json" -Raw | ConvertFrom-Json).version
```

Expect `6.2.1`. Check the source of any existing `aldc-marketplace` before replacing it. For an isolated trial, start with a clean profile. Choose one client below.

## Claude Code

```powershell
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add "$repo"
claude plugin install aldc@aldc-marketplace
claude plugin list
```

Claude resolves `aldc-verify` and `bcquality`. If the first command reports `EPERM` while renaming the BCQuality cache on Windows, use a fresh profile and a new folder outside the archive. Replace the first command with the following block, keep that checkout and resume at `claude plugin marketplace add "$repo"`.

```powershell
$bq = Join-Path (Split-Path -Parent $repo) 'BCQuality'
git clone --depth 1 https://github.com/microsoft/BCQuality.git "$bq"
if ($LASTEXITCODE -ne 0) { throw "Could not clone BCQuality" }
claude plugin marketplace add "$bq"
```

## GitHub Copilot CLI

```powershell
copilot plugin marketplace add "$repo"
copilot plugin install aldc@aldc-marketplace
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
copilot plugin list
```

Install the dependencies separately. Check that `aldc-verify` is 0.4.3 or later. On Windows, 0.4.2 can block Copilot CLI before compilation. The CLI tested here warned that direct installation of Verify would be deprecated. Keep the legacy `aldc-cli` plugin disabled to avoid duplicate roles. For a Copilot Chat project, [review migration](migrate-from-5.3.md) before initialization.

## Codex CLI

```powershell
codex plugin marketplace add "$repo"
codex plugin add aldc@aldc-marketplace
codex plugin list --marketplace aldc-marketplace --json
```

If your profile lacks BCQuality, add it separately. Check for an existing catalog first.

```powershell
codex plugin marketplace add microsoft/BCQuality
codex plugin add bcquality@bcquality
```

[Review hook trust, ALDC Verify, MCP servers and effective permissions](codex-6.md). Live Codex factory runs require `--budget unmetered`. The CLI does not report monetary cost and a time limit cannot cap spending.

## Check the installation

Confirm `aldc` 6.2.1 and restart the client. Keep your PowerShell window open. Set `$client` to `claude`, `copilot` or `codex` and point `$app` to a test project outside the distribution folder.

```powershell
$client = 'codex'
$app = (Resolve-Path 'C:\work\my-extension').Path
node "$aldc/tools/factory/factory.js" demo --step probe --host $client --project "$app"
```

The probe runs locally without calling a model. `available` means the client found BCQuality. `not-available` includes a reason. Discovery alone does not establish that a review ran.

For proposals awaiting acceptance, the [read-only assessment guide](proposal-assessment.md) covers the 6.2.1 workflow and its client requirements.

## First requirement

1. In Claude Code or GitHub Copilot CLI, run `/aldc:al-initialize` and review its proposed changes. In Codex CLI, preview `node "$aldc/scripts/init.js" --host codex --project "$app"` before applying anything.
2. Keep the original request in `.claude/plans/demo/request.md` and the draft in `.claude/plans/demo/demo.spec.md`. For “Show me my open tickets”, include a two-user test that catches both incorrect ownership and incorrect status.
3. Review permissions and model costs, then [check the draft against the request](control-previo-especificacion.md). Resolve omissions before approving scope. BCQuality can inform the design when available.
4. After approval, the factory divides work into tickets in separate Git worktrees. Review compiler configuration, symbols and the test runner first. A compiler failure recorded by ALDC Verify blocks integration until a successful build clears it. Missing evidence on retry cannot clear a failure.
5. [Review the delivery](control-coherencia.md) and check `blocked.md` for unresolved issues. You decide whether to accept the branch. ALDC does not deploy automatically. To [switch clients](two-hosts.md), stop the current runner and keep the same checkout.

## Copilot Chat in VS Code

The [5.4.x extension](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) retains the stable 5.3.0 toolkit. Use ALDC Visor to follow plans. In **AL Collection: Open Project Manager**, select **Preview the move** and review the [migration and recovery steps](migrate-from-5.3.md) before adopting Copilot CLI.

## Local factory evaluation with 6.2.1

Three isolated Windows profiles used the same synthetic project and BC28 symbols. The request asked for two independent integer helpers, one for a positive value and one for an inclusive range. The first specification treated zero as positive. All three clients detected the conflict before creating tickets. Each reviewed both drafts in one attempt per draft. The 6.2.0 reference run with Codex took two attempts per draft.

| Client | Model | Integrated tickets | AL compilation | Passing simulations |
|---|---|---:|---|---:|
| Claude Code 2.1.302 | Sonnet 5.5 | 2/2 | Pass | 1,010 |
| GitHub Copilot CLI 1.0.125 | Sonnet 5.5 | 2/2 | Pass | 1,010 |
| Codex CLI 0.179.0 | GPT-6.3 Astra (1) | 2/2 | Pass | 1,010 |

(1) Codex used the model selected in its native CLI profile. The factory log does not attest the served model ID for each call.

- Copilot initially paraphrased the criteria. The coherence check stopped the run. We archived that cut and repeated it with an explicit instruction to copy the text verbatim. Claude and Codex also repeated the revised ticket step. The approved criteria remained unchanged.
- Each client verified two BCQuality responses during preflight. With the 1.11.0 catalog, the selector excluded barcode guidance from the integer helpers and retained it for an explicit `Barcode Font Provider` use. Claude's review applied one of six selected articles and dismissed the other five. Codex and Copilot had no matching review domain. Neither run took credit for an article review.
- Each set of 1,010 simulations evaluated expressions extracted from source. An independent check rejected four deliberate changes in disposable copies. The AL compiler built the package locally. **No tests ran inside Business Central.** The five existing compiler warnings and the temporary table diagnostic remained. The run did not deploy or perform certified review.

## Scope and limits

The earlier [CRONUS-042 evaluation](cronus-042-regenerado.md) used the 6.0.16 development build. All three deliveries compiled and accounted for 60 articles each. All stopped before acceptance. The initial audit was partial. Delivery checks can request AL references for documentary evidence. Business Central runtime tests and certified BCQuality review remain outstanding. Keep production credentials out of evaluation projects.

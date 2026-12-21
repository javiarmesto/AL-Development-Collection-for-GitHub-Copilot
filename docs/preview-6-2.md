# ALDC 6.2.0 Public Preview

**New in 6.2.0** · Factory checks permissions and evidence before closing a delivery in all three clients. Only a table declared temporary is exempt from the tabledata check. Temporary record variables leave the underlying table in scope.

Use `aldc.build.json` for project and variant results. To credit AL execution, the test command must emit `ALDC-RESULT` cases linked to tickets and criteria. Rerun older tests that lack current fingerprints. See `claude-plugin/docs/verification-evidence.md` in the ZIP. Optional package comparisons require Python 3.9+ and an adapter that writes each package to its assigned path for that run.

**English** · [Español](preview-6-2-es.md)

**One AL factory, three clients.** Use Claude Code, GitHub Copilot CLI or Codex CLI to build extensions for Microsoft Dynamics 365 Business Central.

[Download the ZIP](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.0-preview.1/aldc-6.2.0-public-preview.zip) · [SHA-256](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.0-preview.1/aldc-6.2.0-public-preview.zip.sha256) · [Release notes](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.2.0-preview.1) · [Evaluation](cronus-042-regenerado.md)

![Check the spec, approve scope, build in parallel and review the code.](assets/images/aldc-editions.svg)

[**▶ Try the demo**](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo/) · Follow a request through six stages, from the first draft to delivery review, with simulated data.

**Known dependency risk (21 December 2026).** The plugin still declares `al-mcp-server@2.5.0` for AL symbols. A fresh npm audit reported four packages at moderate severity in its dependency tree (`al-mcp-server`, `glob`, `minimatch`, `stream-json`). npm offered no automatic fix. Review the [upstream package](https://www.npmjs.com/package/al-mcp-server/v/2.5.0) before enabling the server. Use trusted inputs in an isolated profile.

## Verify the download

Use Git, Node.js 20 or later, your chosen CLI and a test copy of an AL project. These steps were tested on Windows. Open PowerShell in the folder containing the two downloaded files.

```powershell
$zip = 'aldc-6.2.0-public-preview.zip'
$expected = ((Get-Content "$zip.sha256" -Raw).Trim() -split '\s+')[0]
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $expected) { throw 'Checksum mismatch' }
```

Extract the full ZIP, including hidden directories. Keep the extracted folder in place while the local catalog uses it. Open PowerShell in the directory containing both `.claude-plugin` and `claude-plugin`.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
(Get-Content "$aldc/.claude-plugin/plugin.json" -Raw | ConvertFrom-Json).version
```

Expect `6.2.0`. Check the source of any existing `aldc-marketplace` before replacing it. For an isolated trial, start with a clean profile. Choose one client below.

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

Confirm `aldc` 6.2.0 and restart the client. Keep your PowerShell window open. Set `$client` to `claude`, `copilot` or `codex` and point `$app` to a test project outside the distribution folder.

```powershell
$client = 'codex'
$app = (Resolve-Path 'C:\work\my-extension').Path
node "$aldc/tools/factory/factory.js" demo --step probe --host $client --project "$app"
```

The probe runs locally without calling a model. `available` means the client found BCQuality. `not-available` includes a reason. Discovery alone does not establish that a review ran.

For proposals awaiting acceptance, the [read-only assessment guide](proposal-assessment.md) covers the 6.2.0 workflow and its client requirements.

## First requirement

1. In Claude Code or GitHub Copilot CLI, run `/aldc:al-initialize` and review its proposed changes. In Codex CLI, preview `node "$aldc/scripts/init.js" --host codex --project "$app"` before applying anything.
2. Keep the original request in `.claude/plans/demo/request.md` and the draft in `.claude/plans/demo/demo.spec.md`. For “Show me my open tickets”, include a two-user test that catches both incorrect ownership and incorrect status.
3. Review permissions and model costs, then [check the draft against the request](control-previo-especificacion.md). Resolve omissions before approving scope. BCQuality can inform the design when available.
4. After approval, the factory divides work into tickets in separate Git worktrees. Review compiler configuration, symbols and the test runner first. A compiler failure recorded by ALDC Verify blocks integration until a successful build clears it. Missing evidence on retry cannot clear a failure.
5. [Review the delivery](control-coherencia.md) and check `blocked.md` for unresolved issues. You decide whether to accept the branch. ALDC does not deploy automatically. To [switch clients](two-hosts.md), stop the current runner and keep the same checkout.

## Copilot Chat in VS Code

The [5.4.x extension](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) retains the stable 5.3.0 toolkit. Use ALDC Visor to follow plans. In **AL Collection: Open Project Manager**, select **Preview the move** and review the [migration and recovery steps](migrate-from-5.3.md) before adopting Copilot CLI.

## Preview limits

The [real-model evaluation](cronus-042-regenerado.md) used the 6.0.16 development build. All three deliveries compiled and accounted for 60 articles each. All stopped before acceptance. The initial audit was partial. Delivery checks can request AL references for documentary evidence. Business Central runtime tests and certified BCQuality review remain outstanding. Keep production credentials out of preview projects.

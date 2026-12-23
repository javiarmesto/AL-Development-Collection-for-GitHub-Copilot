# ALDC 6.3.1

**6.3.1 stable** · Compare BCQuality content across clients, detect duplicate providers and check design prerequisites before starting a full proposal. [Check a trusted baseline without model calls](proposal-assessment.md#check-bcquality-across-clients).

The factory checks permissions and evidence before closing a delivery in all three clients. Only a table declared temporary is exempt from the tabledata check. Temporary record variables leave the underlying table in scope.

Use `aldc.build.json` for project and variant results. To credit AL execution, the test command must emit `ALDC-RESULT` cases linked to tickets and criteria. Rerun older tests that lack current fingerprints. See `claude-plugin/docs/verification-evidence.md` in the ZIP. Optional package comparisons require Python 3.9+ and an adapter that writes each package to its assigned path for that run.

**English** · [Español](aldc-6-3-es.md)

**One AL factory, three clients.** Use Claude Code, GitHub Copilot CLI or Codex CLI to build extensions for Microsoft Dynamics 365 Business Central.

[Download ZIP](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.3.1/aldc-6.3.1.zip) · [SHA-256](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.3.1/aldc-6.3.1.zip.sha256) · [Stable release 6.3.1](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.3.1) · [Evaluation](cronus-042-regenerado.md)

![Check the spec, approve scope, build in parallel and review the code.](assets/images/aldc-editions.svg)

[**▶ Try the demo**](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo/) · Follow a request through six stages, from the first draft to delivery review, with simulated data.

**Known dependency risk (23 December 2026).** The plugin still declares `al-mcp-server@2.5.0` for AL symbols. A fresh npm audit reported four packages at moderate severity in its dependency tree (`al-mcp-server`, `glob`, `minimatch`, `stream-json`). The four entries cover six underlying advisories. npm offered no automatic fix. Review the [upstream package](https://www.npmjs.com/package/al-mcp-server/v/2.5.0) before enabling the server. Use trusted inputs in an isolated profile.

| Resolved package | Severity | Reported by npm |
|---|---|---|
| `al-mcp-server@2.5.0` | Moderate | Via `glob` and `stream-json` |
| `glob@11.1.0` | Moderate | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), via `minimatch` |
| `minimatch@10.2.6` | Moderate | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| `stream-json@1.9.1` | Moderate | [GHSA-528h-pc64-c93x](https://github.com/advisories/GHSA-528h-pc64-c93x), [GHSA-hqr4-qq8f-hg3x](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x), [GHSA-mjw6-4jj6-33hc](https://github.com/advisories/GHSA-mjw6-4jj6-33hc) |

**Offline symbol lookup.** The symbol server starts through `npx`. An empty npm cache with offline mode enabled returned `ENOTCACHED` in the isolated test. Review the dependency notice before enabling it. For offline use, make the approved package and dependencies available in the npm cache used by the client. With the package cached, a separate local check found table 18 (Customer) in the project's BC28 symbol packages. The AL compiler can use `.alpackages` independently of the MCP connection.

## Verify the download

Use Git, Node.js 20 or later, your chosen CLI and a test copy of an AL project. These steps were tested on Windows. Open PowerShell in the folder containing the two downloaded files.

```powershell
$zip = 'aldc-6.3.1.zip'
$expected = ((Get-Content "$zip.sha256" -Raw).Trim() -split '\s+')[0]
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $expected) { throw 'Checksum mismatch' }
```

Extract the full ZIP, including hidden directories. Keep the extracted folder in place while the local catalog uses it. Open PowerShell in the directory containing both `.claude-plugin` and `claude-plugin`.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
(Get-Content "$aldc/.claude-plugin/plugin.json" -Raw | ConvertFrom-Json).version
```

Expect `6.3.1`. Check the source of any existing `aldc-marketplace` before replacing it. For an isolated trial, start with a clean profile. Choose one client below.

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

Confirm `aldc` 6.3.1 and restart the client. Keep your PowerShell window open. Set `$client` to `claude`, `copilot` or `codex` and point `$app` to a test project outside the distribution folder.

```powershell
$client = 'codex'
$app = (Resolve-Path 'C:\work\my-extension').Path
node "$aldc/tools/factory/factory.js" demo --step probe --host $client --project "$app"
```

The probe runs locally without calling a model. `available` means the client found BCQuality. `not-available` includes a reason. Discovery alone does not establish that a review ran.

For proposals awaiting acceptance, the [read-only assessment guide](proposal-assessment.md) covers the 6.3.1 workflow and its client requirements.

## First requirement

1. In Claude Code or GitHub Copilot CLI, run `/aldc:al-initialize` and review its proposed changes. In Codex CLI, preview `node "$aldc/scripts/init.js" --host codex --project "$app"` before applying anything.
2. Keep the original request in `.claude/plans/demo/request.md` and the draft in `.claude/plans/demo/demo.spec.md`. For “Show me my open tickets”, include a two-user test that catches both incorrect ownership and incorrect status.
3. Review permissions and model costs, then [check the draft against the request](control-previo-especificacion.md). Resolve omissions before approving scope. BCQuality can inform the design when available.
4. After approval, the factory divides work into tickets in separate Git worktrees. Review compiler configuration, symbols and the test runner first. A compiler failure recorded by ALDC Verify blocks integration until a successful build clears it. Missing evidence on retry cannot clear a failure.
5. [Review the delivery](control-coherencia.md) and check `blocked.md` for unresolved issues. You decide whether to accept the branch. ALDC does not deploy automatically. To [switch clients](two-hosts.md), stop the current runner and keep the same checkout.

## Copilot Chat in VS Code

The [5.4.x extension](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) retains the stable 5.3.0 toolkit. Use ALDC Visor to follow plans. In **AL Collection: Open Project Manager**, select **Preview the move** and review the [migration and recovery steps](migrate-from-5.3.md) before adopting Copilot CLI.

## Review coverage and local testing

Inspect the coverage matrix in the BCQuality review report. The factory screens domains without a preselected article, records justified exclusions and dispatches applicable or uncertain domains in batches. A specialist with no matching articles must give a specific reason and report no findings for the domain to count as `not-applicable`. Missing evidence blocks approval. Each selected article still requires an individual decision.

If a broad screen yields no usable exclusions, Copilot CLI asks for an explicit decision before proceeding. Claude Code retries an unusable classification once, then records a full review if the retry fails. A quota error stops further model calls.

To simulate tests locally, install AL Runner v3 separately. Set `ALDC_AL_RUNNER` to the absolute path of the executable and `ALDC_AL_RUNNER_CACHE` to a prepared offline cache. Create `aldc.al-test.json` in the project using the [profile example](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/aldc-v6.3.1/claude-plugin/skills/al-test/SKILL.md). Invoke `al-test` explicitly or pass `--al-runner aldc.al-test.json` to the factory. Check the VM results separately from compiler output and tests run in Business Central.

## Factory verification

For 6.3.1, the three local clients resolved the same BCQuality 1.11.0 content. The probe counted 589 articles, 33 review domains and one design domain with 14 articles. These counts describe the [tested provider revision](https://github.com/microsoft/BCQuality/commit/1fee36f98688c11fd9067b00fcb597804ae8023e). Installed layers and revisions can differ.

A second copy declaring 1.11.0 had only 573 articles. The fingerprint check rejected the mismatch and a full proposal stopped before its first question because design support was missing. No model or Business Central instance was used to verify this patch.

When updating a local marketplace, check the source in the client's settings as well as the registered path. Start a fresh session and verify the loaded directory. If you have an older proposal without a provider fingerprint, keep its evidence and use a new output folder.

### Earlier 6.3.0 live exercise

The [release candidate](https://github.com/javiarmesto/ALDC-AL-Development-Collection/commit/5a1dd865aeaf2f72594aea17239dc0b7cfffbbb2) completed a synthetic two-ticket exercise with Claude Code and `claude-sonnet-5-5`. It blocked an inconsistent draft, accepted the correction and passed eight independent checks in 11 min 31 s. The CLI reported USD 5.86 for 28 calls. This measurement applies to one run.

Both reviews accounted for all 34 domains in BCQuality 1.11.0. Four specialists were dispatched per pass. The final matrix recorded one reviewed domain, 32 justified exclusions and one design domain. All four selected articles received a decision.

The app and tests compiled against BC28 symbols. Three of three AL Runner simulations passed before and after the review fix. There was no deployment or execution in Business Central. Codex and Copilot CLI were checked offline on this candidate. The earlier live runs used different revisions.

## Scope and limits

The earlier [CRONUS-042 evaluation](cronus-042-regenerado.md) used the 6.0.16 development build. All three deliveries compiled and accounted for 60 articles each. All stopped before acceptance. The initial audit was partial. Delivery checks can request AL references for documentary evidence. Business Central runtime tests and certified BCQuality review remain outstanding. Keep production credentials out of evaluation projects.

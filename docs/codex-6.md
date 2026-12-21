# Codex CLI · ALDC 6.2.1

**English** · [Español](codex-6-es.md)

Use the shared `aldc@aldc-marketplace` plugin from the [plugin ZIP](preview-6-2.md). The older `aldc-codex` 5.x package has its own lifecycle.

The [6.2.1 evaluation](preview-6-2.md#local-factory-evaluation-with-621) used Codex CLI 0.179.0 with `gpt-6.3-astra` selected in its profile. The factory used the native CLI with no launcher or model override. Check `codex --version` in the shell that will run the factory. Model availability depends on the client and account. This test does not establish a minimum CLI version.

## Isolated Windows setup

Open a new PowerShell window in the extracted folder containing `.claude-plugin/marketplace.json` and `claude-plugin/`. Use Git, Node.js 20+ and Codex CLI. The following commands set a fresh profile for this window. Closing the window restores your usual environment. Keep the catalog directory in place.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
$env:CODEX_HOME = Join-Path ([IO.Path]::GetTempPath()) ('aldc-check-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:CODEX_HOME | Out-Null
@('[windows]', 'sandbox = "unelevated"') | Set-Content -LiteralPath (Join-Path $env:CODEX_HOME 'config.toml') -Encoding ascii
codex plugin marketplace add "$repo"
codex plugin add aldc@aldc-marketplace
codex plugin list --marketplace aldc-marketplace --json
```

Use the configuration above only for the new temporary profile. Keep the approved sandbox policy on existing profiles. Before starting a full Windows Factory run, ALDC checks that Codex can copy a temporary file with `workspace-write` and removes the probe directory. If this fails, check `[windows]` in the active profile and project write access, then rerun the same requirement. The probe makes no model calls and leaves profile settings unchanged.

The new profile has no saved credentials or hook trust. Configure access before calling a model. Check [BCQuality installation](preview-6-2.md#codex-cli), ALDC Verify and MCP availability separately. Inspect each hook before enabling it. Use independent checks if hooks remain untrusted.

## Project setup

Select a clean test checkout outside the ALDC distribution. These checks do not require model access.

```powershell
$app = 'C:\work\my-extension'
$init = Join-Path $aldc 'scripts/init.js'
$factory = Join-Path $aldc 'tools/factory/factory.js'
node $init --host codex --project "$app"
node $factory --host codex --project "$app" --step probe
node $factory --host codex --project "$app" --step whitespace --base HEAD
```

Review `conflicts` and `collision` actions. Back up any existing `.agents` or `.github` plans and reconcile them with `.claude` before retiring duplicate 5.x initialization. The installer stops at conflicts and leaves old plans in place. Once you have reviewed the changes, run the following commands.

```powershell
node $init --host codex --project "$app" --apply
node $init --host codex --project "$app" --verify
```

Expect `drift: []`. A repeat application with no changes returns `transaction: null`. The installer maintains shared rules and `CLAUDE.md`, adds a managed block to `AGENTS.override.md` if present or `AGENTS.md` otherwise, and creates eight profiles under `.codex/agents`. Research, review, knowledge and triage request read-only access. Restart Codex to check what actually loaded and verify tool permissions.

To undo the latest shared installation transaction, inspect `.aldc-install/claude.json` and run `node $init --host codex --project "$app" --rollback`. This may also revert shared instructions. Tickets and branches have their own history.

## Resume a requirement

Stop the previous runner. Use the same checkout, including the original request, approved spec, decisions, research and tickets under `.claude/plans/<req>/`. Inspect `factory-run.json`, `decisions.md`, `traceability.md`, test results and any `blocked.md` before resuming. After a crash, check the process, host, branch and worktrees before treating `.claude/plans/.factory.lock` as abandoned.

Set `$base` to the Git reference preceding the first change. For direct work omit `--req` from the check. If independent delegation is unavailable, leave the review pending.

```powershell
$req = 'demo'
$base = 'main'
node "$aldc/tools/tickets/tickets.js" status $req --project "$app"
node "$aldc/scripts/check-codex.js" --project "$app" --base $base --req $req
```

Check changed and untracked code, subscribers, permissions and `build.status`. A failed or stale build blocks completion. Record `Build: not-run` with a reason when evidence is missing. Do not report passed tests without a runner. `ok: true` describes the checks performed, so also inspect pending work.

## Factory and BCQuality

Point `ALDC_VERIFY_ROOT` at the trusted folder containing `scripts/al-verify.js`. Prepare the compiler and symbols. Use `BCQUALITY_HOME` to select the correct installation when several exist. Configure `testing.runner` in `aldc.yaml` or `ALDC_TEST_RUNNER` for Business Central tests. Inspect these commands before running them from the project root.

The following steps can call a model. Knowledge reads questions from `research.md`. Domain review records the provider, scope and articles. Certified review is disabled for Codex in 6.2.1.

```powershell
node $factory $req --project "$app" --host codex --step knowledge
node $factory $req --project "$app" --host codex --step review --base $base
```

## Optional live run

Run the [pre-approval check](control-previo-especificacion.md) and obtain approval first. Use a clean primary checkout and authorize local commits and model usage. The following command switches to `aldc/<req>` and creates temporary worktrees. **Unmetered means the monetary cost is unknown.** Numeric dollar limits are rejected. Time and retry limits apply to role calls and cannot guarantee a deadline for all external commands.

```powershell
node $factory $req --project "$app" --host codex --budget unmetered --hours 1 --parallel 2 --request "$app/.claude/plans/$req/request.md"
```

Each role runs through ephemeral `codex exec` with instructions on standard input and JSONL output. Research and evaluation use `read-only`. File generation uses `workspace-write`. The runner does not publish or merge into the base branch. Review [delivery checks](control-coherencia.md) and the [real-model evaluation](cronus-042-regenerado.md) before sign-off.

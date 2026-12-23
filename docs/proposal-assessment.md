# Assess an unapproved proposal

[Español](proposal-assessment-es.md)

Use the runner from this checkout or the 6.3.1 ZIP with Claude Code, GitHub Copilot CLI or Codex. The original 6.1.0 preview archive predates this command. Assessment stops at a human decision. It does not write a formal architecture, create tickets, run a build, install an app or change approval status.

## Who owns “my open tickets”?

Ana creates an open ticket and assigns it to Leo. If the team chooses **current assignee**, Leo should see it and Ana should not. If the team chooses **creator**, the result reverses. Ask the business owner to decide and keep both users in the acceptance test. Check permissions separately.

![Inspect the project, verify BCQuality reads and decide whether to filter by creator or assignee.](assets/images/aldc-6-1-1-proposal.svg)

## What we tested with the public download

We installed ALDC 6.1.1 in isolated profiles of Claude Code 2.1.302, GitHub Copilot CLI 1.0.127 and Codex CLI 0.160.0. Each client detected BCQuality 1.11.0, validated an index of 587 articles and resumed the local environment stage. This installation check used no model calls or Business Central runtime.

[Installation](aldc-6-3.md) · [Package tests on GitHub Actions](https://github.com/javiarmesto/ALDC-AL-Development-Collection/actions/runs/50263173225)

## Local checks

Use Node 20+, a trusted BCQuality installation with the knowledge validator and experimental feature-design skill (tested with 1.11.0), Python 3 with jsonschema and PowerShell 7. Set ALDC_PYTHON if the default python on Windows or python3 elsewhere is unsuitable. Install the ALDC plugin and its dependencies for the chosen CLI. A live run uses your model account. Use a separate, private output directory outside the project per requirement and client.

~~~powershell
$runner = (Resolve-Path .\claude-plugin\tools\factory\factory.js).Path
$project = (Resolve-Path C:\work\sample).Path
$env:BCQUALITY_HOME = (Resolve-Path C:\tools\bcquality).Path
$client = 'codex'  # claude, copilot or codex
$dir = "C:\work\assessment\sample-$client"
$common = @('sample','--host',$client,'--project',$project)
node $runner @common --step inventory
$proposal = $common + @('--step','proposal','--request','proposal.md','--out',$dir)
node $runner @proposal --through environment
~~~

Both commands run locally. The inventory reads AL declarations and manifests. It lists unused numbers across object types, free ranges per type and numbers unreserved by tickets of this requirement. AL can reuse numbers across different types. Parallel tickets still require disjoint numeric reservations. Check symbols, generated objects and external range allocations before assigning IDs. Package filenames alone do not prove compatibility. The environment report records the local symbols, validator prerequisites and whether verification and test commands are configured.

A schema error on a consultation with complete reads allows one automatic retry of that question with fresh reads. The first attempt stays in `knowledge/first/`. If a phase remains blocked, `--resume` restarts that entire phase.

## Check BCQuality across clients

The 6.3.1 runner can compare installations without model calls. Use a fresh shell with no `BCQUALITY_HOME` or `ALDC_FACTORY_PLUGIN_DIRS` override to check each client's own provider. The example uses a previously verified Claude Code installation as the baseline. For an update, save its fingerprint **before** switching providers.

~~~powershell
$baseline = node $runner --step probe --host claude --project $project | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$baseline.health.fingerprint) { throw 'BCQuality baseline unavailable' }
$pin = $baseline.health.fingerprint
foreach ($hostName in 'claude','copilot','codex') {
    node $runner --step probe --host $hostName --project $project --expect-bcquality $pin
    if ($LASTEXITCODE -ne 0) { throw "BCQuality mismatch ($hostName)" }
}
~~~

`health.sourceSnapshot` covers the Markdown articles on disk in the enabled layers. `health.fingerprint` also covers the provider version, layer and disabled-skill settings, examples, skills, schemas and tools. Paths are relative and file bytes matter. Generated indexes, timestamps and client caches are excluded. Review `health.index`, `health.warnings` and `health.duplicates` separately. A null duplicate count means the registry could not be assessed. A matching fingerprint is a content comparison and does not certify review quality.

A plain probe is informational. With an expected fingerprint, a missing or different provider exits with 1. An invalid fingerprint exits with 3. Check differences in an isolated profile before replacing a trusted baseline. The probe never installs or updates a provider.

A full proposal checks the experimental design files, schema, PowerShell and Python before paying for questions. `--through environment` still reports missing capabilities. Shorter assessments and code reviews can proceed without design. If provider content changes, start again with a fresh `--out`.

## Live assessment

Run only after deciding on model use. Codex requires explicit acceptance of unmetered spend. Other adapters use the factory's USD estimates and provider limits. The default budget is 10 USD across resumptions, with a soft limit for Copilot. Client usage remains authoritative.

~~~powershell
$budget = if ($client -eq 'codex') { 'unmetered' } else { '10' }
node $runner @proposal --resume --through feature --budget $budget --hours 1 --minutes 30
~~~

Use ALDC_FACTORY_MODEL to select an available model before starting. Set ALDC_FACTORY_PLUGIN_DIRS to the native path-delimited list of plugin directories for isolated Claude or Copilot trials. Include aldc-verify for Claude and use the same BCQuality root for every step. Keep BCQuality outside the app. Each step reads the proposal as data. Use a trusted project and inspect local hooks before starting a model.

| Stop after | Result |
| --- | --- |
| environment | Input snapshot and inventory |
| questions | One to three focused AL questions |
| knowledge | Independently checked al-knowledge responses |
| architect | Alternatives, risks, source references and open decisions |
| feature (default) | Experimental al-feature-design report and human decision |

Read proposal-run.json for the outcome, stage directories, limits, usage and errors. A paused or blocked 6.3.1 run can resume with the same arguments plus --resume. Start a new output directory for a proposal begun with an earlier runner that did not record a provider fingerprint. Fix missing prerequisites before retrying. Completed stages are checked against the input, source inventory, recorded files and article hashes. Changed inputs require a new directory. Time is bounded per invocation by --hours. Individual calls start at ten minutes or fifteen for feature design, doubling on a repeated step up to --minutes. A single unsuccessful design can trigger one corrective call. Keep failed attempts for audit.

The consumer accepts only successful, complete tool reads. It compares UTF-8 bytes and allows reversible line-ending conversion. A model's own citation list is insufficient. Responses marked partial still require a human to resolve the gaps. The runner checks the design schema, original request, registry, referenced files and official converter. Unlinked registry entries remain visible for review. A missing registry entry can be appended in a derived copy. Incomplete reading requires new tool evidence. Corrections never overwrite the first report.

After the owner accepts the scope, use the regular architecture and specification workflow, [pre-approval check](control-previo-especificacion.md) and final delivery review. An assessment checkpoint provides no approval for those stages.

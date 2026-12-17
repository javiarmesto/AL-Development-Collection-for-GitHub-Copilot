# Check the delivery against the request

**English** · [Español](control-coherencia-es.md)

Run the [pre-approval check](control-previo-especificacion.md) before approving the specification. At delivery, ALDC checks both implementation against the approved spec and coverage of the original request.

## Inputs and resumption

A request file, `--request` or requirement rows activate this check. ALDC stops before a model call if the original is missing, empty or identical to the spec, or if traceable rows are absent. Legacy plans without either source record `not-run`.

Use a clean test project, an approved spec and the shared plugin directory for `$aldc`. The factory can spend model credits and create local commits. Choose one client. With Codex CLI, proceed only if you accept unmetered costs.

```powershell
$req = 'demo'
$original = ".claude/plans/$req/request.md"
$factory = Join-Path $aldc 'tools/factory/factory.js'
$control = Join-Path $aldc 'tools/factory/coherence.js'
$client = 'claude' # claude, copilot or codex
$options = @()
if ($client -eq 'codex') { $options = @('--budget', 'unmetered') }
node $factory $req --project . --host $client --request $original @options
```

The runner records paths and SHA-256 digests in `factory-run.json`. It compares single-line `- AC-NN: text` criteria with ticket copies, allowing trailing requirement references. Other formats rely on matching IDs and semantic validation. After ticket validation it also records the digest of `tickets/criteria.md`. Changes stop resumption and leave a reason in `blocked.md`. Restore the approved sources or obtain a new approval under a new plan ID if the business decision changed.

## What can block acceptance

1. The reviewer checks the implementation against the criteria. A snapshot of the commit, AL files and manifests includes new files visible to Git. The traceability matrix links requests, criteria, tickets, reviews and tests.
2. The independent validator starts from the original, separates obligations and checks inputs, initialization, limits, identities, persistence and visible results. It cites the request and code and looks for missing requirements.
3. ALDC checks individual rows, completed tickets, coverage and citations. Contradictions, partial coverage, missing assignments or pending manual evidence block delivery.
4. A single correctable code contradiction within integrated AL paths may trigger one repair attempt followed by the configured build, review, matrix and validation again. Business decisions require approval.
5. ALDC rechecks hashes. See `<req>-coherence.json` for findings and `<req>-blocked-report.md` for an explanation when available. A blocked report is never a completion report.

## Independent verification

Use the same checkout and inputs to verify the evidence without calling a model.

```powershell
node $control verify $req --project .
```

For interactive work, run `node $control snapshot $req --project . --request $original` after integration and before independent review. Save the review, generate the matrix and record validation following the [contract](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/docs/templates/validation-contract.md). Run `node $control check $req --project .` and then `verify`. Refresh independent evidence after any fix.

The model interprets meaning. The local checks verify references and freshness. Test results are separate. A `not-run` result never counts as a pass. [Read the CRONUS-042 results](cronus-042-regenerado.md).

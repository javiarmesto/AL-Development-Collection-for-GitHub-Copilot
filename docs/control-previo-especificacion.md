# Check the specification before approval

**English** · [Español](control-previo-especificacion-es.md)

ALDC checks the draft against the original request in Claude Code, GitHub Copilot CLI and Codex CLI. If a traceable specification arrives without a report, the factory runs this check (P2) before compilation, research or ticket planning. Failed, stale or altered reports require an explicit rerun. A pass lets you request approval. It does not grant it.

## Run from the project root

Use the shared 6.1 plugin directory for `$aldc`. Keep the original in `.claude/plans/demo/request.md` beside `demo.spec.md` or supply its external path to both commands. The first command sends the request and draft to your chosen model and can incur charges. Use `codex` only if you accept unmetered costs.

```powershell
$aldc = 'C:\work\ALDC\claude-plugin'
$client = 'claude' # claude, copilot or codex
$plan = 'demo'
$original = '.claude/plans/demo/request.md'
$options = @()
if ($client -eq 'codex') { $options = @('--budget', 'unmetered') }
node "$aldc/tools/factory/factory.js" $plan --step preflight --host $client --project . --request $original @options
if ($LASTEXITCODE -ne 0) { throw 'Review the blocker before approval' }
node "$aldc/tools/tickets/trace.js" gate $plan --project . --request $original --json
if ($LASTEXITCODE -ne 0) { throw 'The draft needs revision' }
```

The factory reports `ready-for-approval` or `blocked`. The second command rechecks local evidence without calling a model.

## What the check covers

1. Keep the original and the draft independent. Each `REQ-NN` row identifies the request, its source and acceptance criteria. Give each criterion an observable outcome on a line such as `- AC-01: Each user sees only their own open tickets`.
2. When available, BCQuality supplies design guidance via `al-knowledge`. The default limit is three questions, set by `bcquality.questions` in `crew.json`. ALDC stores responses under `preflight-knowledge-*`. Choosing `--bcquality off` keeps the coverage check enabled.
3. An independent read-only reviewer classifies every line containing letters or numbers. It separates observations from obligations and checks conditions, exclusions, defaults, visible outcomes and documentation.
4. ALDC validates quotes, links and criterion text. A misplaced line number can be recovered only from a unique normalized quotation of at least 20 characters. `reportedLine` retains the original number. A structural error can trigger a targeted retry. A valid functional gap blocks approval.
5. The `<req>-preflight.json` report records findings, structural errors, SHA-256 digests and attempts. Draft changes require review again, except for line endings and `**Status:**` or `**Approval:**` headers in the first ten lines. Delivery checks retain full hashes.
6. Resolve `missing`, `partial` and `conflict` findings with the owner, revise the draft and rerun. Preserve the request. ALDC retains the earlier report.

The model can miss multiple obligations in a sentence. Local reports are not signatures. Prompts above the estimated 27,000-character portability limit stop before submission. Legacy plans without a request, requirement rows or an earlier report retain the old workflow. New work requires the original.

P2 does not run AL. The [delivery check](control-coherencia.md) remains in force. [See the evaluation](cronus-042-regenerado.md).

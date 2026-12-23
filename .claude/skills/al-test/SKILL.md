---
name: al-test
description: "Run local AL Runner v3 simulations against AL source and report passing, flagged, failed and unexecuted tests. Invoke explicitly."
disable-model-invocation: true
---

**Codex only.** Read [Codex bindings](${CLAUDE_PROJECT_DIR}/claude-plugin/docs/codex-runtime.md) first for paths, delegation, checks and host selection.

## Local AL tests

Resolve the installed plugin root and the project directory. Use the user-selected profile, or
`aldc.al-test.json` in the project. This command runs local code. Use a user-trusted binary set
in `ALDC_AL_RUNNER` and an already prepared directory in `ALDC_AL_RUNNER_CACHE`. Both are
absolute paths. Do not install a tool, download data, contact BC or deploy as a fallback.

Run `node "${CLAUDE_PROJECT_DIR}/claude-plugin/tools/factory/al-test.js" --project "<project>" --config "<profile>"`.
Pass arguments separately. To restrict an unfiltered profile use `--codeunit 50100` or
`--test-exact Codeunit50100.Method`. Use `--out "<evidence folder>"` to retain the separate
run directory outside the temporary directory. Never concatenate untrusted command text.

A profile lists source folders relative to the project, in dependency order, with the test app last.
Pin versions that match the prepared offline cache. For example

```json
{
  "version": "3.0.0-alpha.17",
  "bcVersion": "28.5.54976.60398",
  "apps": ["App", "Test"],
  "testData": true,
  "companies": "all",
  "isolation": "codeunit",
  "strictOrder": false,
  "testTimeoutSeconds": 90,
  "seed": 622
}
```

Set `testData` to false and omit `companies` for tests without demo data. The optional profile
filter is either `codeunit` (number) or `tests` (array of exact CodeunitID.Method names).
Keep project isolation semantics. Disclose the effective selection and every change to it.

Read the JSON summary and the linked run.json, result.json, result.xml and stderr.txt.
Report totals split into passes without a flag, flagged passes, failures and tests without
a verdict. Count timeouts once. Mention missing dependencies and global baseline assumptions.
A simulation alone cannot establish official compilation, BC execution, or acceptance.
Exit 0 means the selected VM tests passed, 1 indicates failures, 6 an empty selection,
7 an incomplete result, 3 a configuration or evidence error. Diagnose the first discrepancy
and reproduce it in isolation before proposing any AL fix. Never change code to silence
a runner limitation. After a confirmed correction, rerun the case and the selected suite.

For an approved factory delivery, `--al-runner <profile>` adds this simulation before review
and after corrections. The ordinary verify and test commands still apply. The adapter does
not issue al-runtime evidence. Preserve the final BC validation for permissions, concurrency,
sessions, UI and real integrations.

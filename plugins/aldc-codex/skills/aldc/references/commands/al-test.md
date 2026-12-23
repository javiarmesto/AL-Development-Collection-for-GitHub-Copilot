## Codex host contract

Resolve .agents/skills/aldc paths below against the installed ALDC skill root
if using plugin discovery instead of local bootstrap. Workflow names below are
reference files in commands/, not automatically registered slash commands.
Packaged domain entrypoints named SKILL.md in the source are stored as GUIDE.md
under references/skills/. This alias applies only when reading packaged guidance;
new discoverable skills must still be created with SKILL.md. Role names are
routing destinations, not chat mentions. Use the discovered native delegation
schema and exact custom-agent identity; do not launch nested CLI processes or
substitute a general agent to simulate a missing independent role.

Read the terminal-host contract at
`.agents/skills/aldc/references/skills/skill-migrate/references/cli-al-tools.md`
before choosing AL tools, changing dependencies or reporting BC29 / AL18
validation. Use only tools actually exposed by this session. Model, reasoning and approval
settings inherit from the parent; this profile grants no extra tools. Read
`.agents/skills/aldc/references/al-tooling.md` for Codex-specific AL availability.
It supersedes availability examples in the shared terminal contract. A read-only
filesystem mode is not an MCP tool allowlist. Its
`sandbox_mode` follows canonical write grants, and the session's own permission profile is reapplied over it, so that key
does not establish the effective runtime policy by itself. Inspect the actual
loaded permissions, including parent overrides. The narrower role write scopes stated below are still
behavioral: `sandbox_mode` cannot express them, and honouring them is yours. Discover MCP
providers before using their examples; none are installed by this package.
If delegation is unavailable, report that the affected independent review or
Conductor workflow is pending; do not certify self-review as independent review.

The `handoffs:` entries of the canonical contract, and the `send: false` on some
of them, have no equivalent here. In Copilot a handoff is a button the human
clicks, and `send: false` additionally hands them the prompt to review before it
is sent: the host supplies the approval. Codex has no such step, so the gate is
yours to keep — never auto-delegate. Present your output, get explicit approval,
and only then delegate or switch role.
## Local AL tests

Resolve the installed plugin root and the project directory. Use the user-selected profile, or
`aldc.al-test.json` in the project. This command runs local code. Use a user-trusted binary set
in `ALDC_AL_RUNNER` and an already prepared directory in `ALDC_AL_RUNNER_CACHE`. Both are
absolute paths. Do not install a tool, download data, contact BC or deploy as a fallback.

Run `node "../../scripts/factory/al-test.js" --project "<project>" --config "<profile>"`.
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

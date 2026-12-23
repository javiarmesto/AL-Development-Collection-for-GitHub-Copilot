---
description: Run local AL Runner v3 simulations against AL source and report passing, flagged, failed and unexecuted tests. Invoke explicitly. ALDC workflow skill al-test; invoke explicitly.
disable-model-invocation: true
---

> **Copilot CLI adapter — generated; do not edit this distribution.**
> Select a role using /agent or copilot --agent <id>. Role names in this contract
> are routing destinations, never chat mentions or evidence of an invocation.
> Delegate only through the native task tool, using the exact discovered agent ID
> as agent_type (for example al-planning-subagent). Inspect list_agents and the
> actual task schema first. Keep all canonical human gates. Pass bounded context
> inline; wait for completion (read_agent for a background task) before consuming
> the result. A delegated role returns questions to its caller for the human gate.
> If task or the requested custom agent is unavailable in this context, return
> the blocked handoff to the caller/user. Never impersonate a missing subagent,
> silently substitute general-purpose, or launch another CLI process to fake it.
> Tool aliases in frontmatter select capabilities; call the actual tools exposed
> by the host: view, glob, grep/rg, edit/create/apply_patch, bash/powershell,
> web_fetch, task. Use a capability only when granted to this role and available.
> Load domain skills through the host's skill mechanism when exposed, otherwise
> read the complete bundled SKILL.md. A read is not a native skill invocation.
> Resolve PLUGIN_ROOT to this installed agent's plugin directory (not the project
> or original checkout). It is a path placeholder here, not a promised global
> shell variable. Read docs/copilot-cli-al-tooling.md there for LSP/MCP bindings;
> it supersedes older availability examples in the shared terminal contract at
> skills/skill-migrate/references/cli-al-tools.md, never role duties or human gates.
> Project instructions and matching .github/instructions rules remain binding;
> pass the relevant excerpts to delegated roles. Canonical artifacts remain in
> .github/plans/. Role write scopes are behavioral, not filesystem sandboxes.
> AL execution requires a verified terminal command/runner or an actually exposed
> MCP capability. Reuse the configured AL LSP for Agents wrapper through native
> CLI semantic tools when exposed to this role. Inspect the catalog; do not invent
> tool aliases or broaden read-only grants to enable rename/write operations.
> Editor debugger controls remain separate from semantic navigation. Official AL
> MCP selectors use al/<tool>; only Developer/Implementer receive compile/build/
> restore. Discover the actual callable names and pass the correct App/Test path.
> No official publish/authentication tool is granted by this adapter. Triage alone
> receives the optional dedicated bc-profiling and bc-snapshot proxies; discover
> their schemas and confirm an authorized target/window before capture. Other
> roles consume evidence. Capture does not prove autonomous snapshot debugging.
> Symbol MCP: before any tools/call, verify AL CLI prerequisites are already
> provisioned; this provider may auto-install AL tools on first use. A read-only
> role must return that prerequisite to the caller, never bootstrap software.
> Load symbols via al_packages(action: load, path: absolute consumer path).
> The MCP process may run from the plugin cache; never assume its cwd is the
> consumer. Use the discovered schema and report missing .app packages explicitly.
> Record missing capabilities and unexecuted checks explicitly; never simulate.

## Local AL tests

Resolve the installed plugin root and the project directory. Use the user-selected profile, or
`aldc.al-test.json` in the project. This command runs local code. Use a user-trusted binary set
in `ALDC_AL_RUNNER` and an already prepared directory in `ALDC_AL_RUNNER_CACHE`. Both are
absolute paths. Do not install a tool, download data, contact BC or deploy as a fallback.

Run `node "${PLUGIN_ROOT}/tools/factory/al-test.js" --project "<project>" --config "<profile>"`.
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

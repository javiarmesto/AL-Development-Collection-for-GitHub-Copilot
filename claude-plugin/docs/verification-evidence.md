# Build and test evidence

The three preview clients use the same checks. A successful compile, a source review and a successful AL test each answer a different question. Record each result separately.

## Capture an explicit build scope

For a single project, the existing Verify history still works. That fallback uses timestamps. For content checks and several project graphs, put `aldc.build.json` at the repository root and list the required targets. The example assumes `Core/app.json` and `Tests/app.json` under `Development` and a separate release graph under `Delivery`.

```json
{
  "targets": [
    {"root":"Development","project":"Core","variant":"dev","bcMajor":29,"analyzers":["CodeCop"]},
    {"root":"Development","project":"Tests","variant":"dev","bcMajor":29},
    {"root":"Delivery","project":"Core","variant":"release","bcMajor":30,"inputs":["config"]}
  ]
}
```

Run each root and variant with an explicitly chosen local Verify script. In PowerShell, set `$plugin` to the preview plugin folder and `$verify` to the trusted `scripts/al-verify.js` entry point. Run these commands from the repository root.

```powershell
node "$plugin/scripts/capture-build.js" --project . --root Development --variant dev --verify "$verify"
node "$plugin/scripts/capture-build.js" --project . --root Delivery --variant release --verify "$verify"
node "$plugin/scripts/check-codex.js" --project .
```

For Factory, a local verification command can call the captures in sequence and propagate a failed exit code. Use `.` for a project at its graph root. Target and input paths use forward slashes and stay within the graph. Use a separate output path per package.

The capture invokes the supplied Node script with `--root <absolute graph directory> --json`. A trusted adapter may read `ALDC_BUILD_VARIANT` and `ALDC_BUILD_BC_MAJOR` to select the build. Its JSON must follow Verify's report format. Report the actual `variant` when two variants share the same root, project and BC major. Separate graphs are the simplest way to use stock Verify in that case.

The capture checks the reported root, major, compiler version, successful exit, project names, errors and analyzers. Set `compilerVersion` to require a specific reported version. The input digest covers the graph's AL, manifests, rulesets, settings, ALDC configuration and local symbol cache. List any other local compiler, configuration and dependency files or directories under `inputs`. Stage nonstandard symbol caches inside the graph and list them explicitly. Keep outputs out of these input directories.

Receipts live in `.claude/.aldc-verify/targets/`. A missing target prevents a green aggregate. A mix of present and absent results is `partial`. Changed inputs or edited receipts are `stale`. Failed runs are `red` and interrupted captures remain `not-run`. Only a complete, current set can be green. The recorded commit provides context and the content digest determines freshness across integration commits. Receipts detect drift and depend on a trusted local runner and workspace.

## Optional compiled evidence

Add `"package":"out/Core.app"` to a target when the selected build adapter retains that output. Verify 0.4.x removes its temporary outputs, so use a build adapter that produces the actual package during the capture. Inspection requires Python 3.9 or later (`python` on Windows or `python3` elsewhere). It uses the standard library and reads the package without extracting it.

The capture creates a new, empty staging directory. In your adapter, read `JSON.parse(process.env.ALDC_BUILD_OUTPUTS)`. It maps each project path from the selected graph to a unique absolute output filename. For the Core example, pass `outputs.Core` as the compiler output. For a project at the graph root use `outputs['.']`. Projects without package inspection have no entry. The capture verifies the new output before moving it to the configured destination. Keep the destination outside all input directories. A previous package with a new timestamp cannot supply evidence for this invocation. The adapter is responsible for sending the selected compiler to these destinations.

The package must include `SymbolReference.json` and matching AL sources. The check compares the app ID, name, publisher, version and embedded sources, then binds the package digest to that target. Missing, replaced or unrelated artifacts cannot establish coverage. The reader compares temporary flags, inherent permissions and direct and indirect rights by role. A conflict blocks closure even if the build succeeded. Omit the optional package field for builds that cannot include sources. Source checks remain active.

## Link a test run to the plan

Factory reads one line prefixed with `ALDC-RESULT ` from the configured test command's standard output. The command should emit the line from actual runner results and return a nonzero exit code for failures. An example for a method listed as `CreateDraft` in ticket `T-01` follows.

```text
ALDC-RESULT {"type":"al-runtime","runner":"BC test runner","environment":"isolated BC29","cases":[{"ticket":"T-01","criterion":"AC-01","test":"CreateDraft","result":"pass"}]}
```

Each case must be unique within the run. Use `pass`, `fail` or `not-run`. Report a separate case for each linked criterion. The latest command supplies the result set, so a runner that executes several batches should combine its cases. Avoid secrets and personal data in runner and environment names.

Only `al-runtime` can credit AL execution. Other supported types are `external-test`, `simulation`, `compile`, `analyzer`, `static-review` and `manual-acceptance`. A successful legacy command without a result line records command success only. A partial set credits only matching cases. Changes to AL files, manifests, settings, dependencies, the target list and explicitly declared inputs invalidate execution evidence. Recompiling alone cannot refresh it. Rerun tests and regenerate the coherence report for older plans. Factory writes a final `ALDC execution` summary from the linked cases and checks the report before closing. All three 6.2 clients run the check even when a session hook is unavailable. A review of security or posting still needs sign-off for the actual role and scenario.

Review `factory-run.json`, `traceability.md` and the requirement's coherence record together. Report counts for compilation, AL execution and other tools separately. Confirm functional acceptance in the authorized environment.

## Check access per profile

For each local permission set with an explicit `Assignable = true` and execute access to a caller, the checker considers that set and its local includes. It resolves local permission set extensions and uses the base page for a page extension. An indirect operation also needs matching permissions on the intermediary and execute access in the same profile. Exclusions prevent inference through includes. Temporary records still require a provable temporary declaration.

`ALDC-PERM-009` means that another set can cover the operation but the named profile has no demonstrated path. Review the intended role combination, guards and record state. For example, an insert on first opening a page may only run when the row is absent. Test that state under the intended user before proposing any grant. The analysis does not know effective assignments or reachable branches. An operation covered only by `InherentPermissions` requires contextual review under `ALDC-PERM-004`. Unresolved or cross-app access still needs separate investigation.

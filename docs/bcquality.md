# BCQuality — optional cited reviews

ALDC supports two explicit BCQuality providers with the same evidence and native
fallback contract. Existing projects retain `external-multiroot`; plugin mode is
opt-in. No provider is installed or invoked simply by declaring it in `aldc.yaml`.

| Mode | Source | Entry | When unavailable |
|---|---|---|---|
| `plugin` | Host-installed plugin with the configured identity | Configured skill, default `al-code-review` | Full native A–G; no automatic clone substitution |
| `external-multiroot` | External folder configured by `home` | `entryPoint`, default `skills/entry.md` | Full native A–G |
| Either with `enabled: false` | None read | No probe or invocation | Full native A–G |

## BCQuality by phase

The Claude Code edition (`claude-plugin/`, 6.0.12 and later) calls BCQuality's skills itself
at two points of a requirement, on Claude Code and on GitHub Copilot CLI, in the unattended
factory and in the interactive roles. Each call is an isolated subsession started by
`factory.js`, not a skill that the calling agent loads.

| Phase | BCQuality skill | Factory (`factory.js <req>`) | Interactive |
|---|---|---|---|
| Is it installed? | none (no model, no cost) | at the start | Conductor: `factory.js --step probe` |
| Before the tickets | `al-knowledge`, up to 3 questions | after the research | Conductor: `--step knowledge` |
| Before the review by domain | none: stray whitespace, fixed by code (6.0.14) | before it, and after each correction | Conductor and `/aldc:develop`: `--step whitespace --fix`; `/aldc:review` lists only |
| Before the final review | `al-code-review`, once per domain, up to 5 | before the spec review | Conductor and `/aldc:review`: `--step review` |
| On request | the whole `al-code-review` composition | `--certified` | when the user or the requirement asks |

`/aldc:develop` reaches the review step through `/aldc:review`. The host is detected: Copilot
CLI sets `COPILOT_CLI` in its agents' shell, and `ALDC_FACTORY_HOST` or `--host` overrides it.

**Which domains.** The plugin's keyword selection gives the knowledge domains of the changed AL
files, most matching articles first. Security and privacy go first whenever the change matches
them (6.0.13). Next come the domains that the changed file types point to (6.0.14): a table or
table extension → `data-modeling`, a permission set → `security`, a report → `reporting`, a query
→ `query`, an API page → `web-services`, an install or upgrade codeunit → `breaking-changes`. A
domain whose skill finds nothing to review (`not-applicable`, `no-knowledge`)
gives its place to the next matching domain, once. The domains left out are listed in
`<req>-bcquality-review.json` and in the final report.

**What happens to a finding.**

| Finding | What is done |
|---|---|
| Blocker or major | Gates the final review: one correction, then the review again |
| Minor at high confidence | Joins the correction of minor findings |
| Minor at medium confidence with a location and a `fix-hint` or `suggested-code` | Joins the correction of minor findings (6.0.13) |
| Any other | Reported, with its article |
| Cites an article the installed BCQuality does not have | Dropped and counted |

Findings that join the correction are marked `fix: true` in the step's output. When the review
after the correction repeats one of them (same file, and the same id or lines at most ten
apart), there is one second correction and one more review; what is left is reported.

**Settings.**

| Setting | Effect |
|---|---|
| `"bcquality": { "questions": 3, "domains": 5, "priority": ["security", "privacy"] }` in `crew.json` | The limits; `"domains": 0` turns the review by domain off, `"priority": []` keeps the plain order |
| `--bcquality off` (factory) | Both steps off for that run |
| `external.bcquality.enabled: false` in `aldc.yaml` | No BCQuality step anywhere |
| `--minor report` (factory) | Minor findings are only listed, never corrected |
| `"whitespace": "fix"` in `crew.json`, or `--whitespace` | Stray whitespace: `fix` (default), `report` or `off` |

**Cost.** Measured with a real model (Sonnet) on Claude Code: about 0.3 USD per knowledge
question and about 0.4 USD per review domain, the domains in parallel (some 40 to 60 seconds
in all). With GitHub's models on Copilot CLI, a complete factory run on Windows with three
questions and four domains cost 3.52 USD in all.

## Plugin configuration

Merge this small block into the **project's** configuration, preserving other
settings. Install the intended plugin through the chosen host first.

```yaml
external:
  bcquality:
    mode: plugin
    enabled: auto
    plugin:
      id: bcquality
      skill: al-code-review
      expectedVersion: "0.2.0"
      sourceRef: "" # Optional full commit SHA; verify against the actual installation.
```

This selects a compatible adapter exposing that skill; it does not imply that
current upstream supplies it. Inspect the installed manifest and skill body.
If a release exposes a differently named review skill, configure that exact skill
and its actual expected version explicitly. A renamed skill is not a discovery alias.
An expected revision/version that cannot be observed remains unverified; an
observed mismatch uses native fallback. Do not copy consumer fork layers or pins
into shared defaults.

The configured skill owns routing, supported layer controls and index preparation.
Pass the real request and paths, and retain actual dispatch results unchanged.
`pilotSkills` is a multiroot policy, not an implicit plugin denylist.

## One BCQuality copy per session (6.0.16)

The host loads BCQuality's skills from one folder, and the plugin's hooks, the factory
runner and `index-state.js` must read the same one. Since 6.0.16 they resolve it the same way:

| Situation | Root used |
| --- | --- |
| `BCQUALITY_HOME` is set | That folder, and nothing else. If it does not exist, or is not a BCQuality plugin (no `skills/al-code-review/SKILL.md`), ALDC says so and gives no keyword candidates; it never falls back to another copy |
| Copilot CLI, nothing set | A BCQuality folder beside the `aldc` plugin (Copilot CLI's own plugin folders). Claude Code's plugin cache is never read there |
| Claude Code, nothing set | The copy Claude Code loads (a directory marketplace, else the installed cache) |
| Factory runner | A `bcquality` folder among `ALDC_FACTORY_PLUGIN_DIRS` (the copy its steps load). A `BCQUALITY_HOME` that names another folder stops the BCQuality steps with both paths |

Reviewers and Architect/Spec see the same provenance line: the root, its source, the version
its `plugin.json` declares and the git HEAD observed in its `.git`, kept apart. A factory step
that reports another folder as `pluginRoot` is not used. When a launcher loads BCQuality from a
folder with `--plugin-dir`, give the same folder to `BCQUALITY_HOME` and restore the variable
on exit, even when the run is cancelled:

```powershell
$bcq = (Resolve-Path 'C:\tools\BCQuality').Path
$previous = $env:BCQUALITY_HOME
try {
    $env:BCQUALITY_HOME = $bcq
    copilot --plugin-dir $bcq
}
finally {
    $env:BCQUALITY_HOME = $previous
}
```

The candidates the hook lists are an ALDC keyword match, not a BCQuality consultation. An
empty list says "no heuristic keyword match"; neither replaces nor skips the provider route
of the role's contract. The list follows `BCQUALITY_ENABLED_LAYERS` and is recomputed when an
article changes, even without a new version. A brief that asks for a second opinion
("Second opinion: contrast the existing report …") is told to contrast the evidence it gets,
not to run a new consultation.

## Knowledge index in plugin mode (6.0.16)

```
node <plugin folder>/tools/bcquality/index-state.js status . [--index-path <file>] [--json]
node <plugin folder>/tools/bcquality/index-state.js build  . [--index-path <file>] [--json]
```

`status` reports the root and its source, the index file a step would use (`--index-path`,
else `ALDC_BCQ_INDEX_PATH`, else `<root>/knowledge-index.json`), whether it is valid and fresh
for that root and the enabled layers, whether this machine can generate one (PowerShell 7
and BCQuality's generator) and, when it cannot, the fallback: READ's path-based discovery.
Freshness is checked in Node the way BCQuality checks it (envelope, rows, `sourceSnapshot`)
and against the disk (each article's SHA-256, articles added later, layers and filters).

| State | Meaning |
| --- | --- |
| `reusable` | A fresh index of this root: discovery metadata, not a certified `prebuilt` receipt |
| `generated` | `build` ran BCQuality's generator in this run and validated the result; the command, exit code, path, SHA-256 and validation are in `<index>.aldc-evidence.json` |
| `not-attempted` | Missing, stale or invalid, with the reason, whether `build` could fix it here, and the fallback |

`build` never writes inside the project: pass `--index-path` to a folder the launcher owns
when BCQuality's own folder is read-only. A failed build leaves the previous index as it was.
The factory runner checks the index before its BCQuality steps; when `ALDC_BCQ_INDEX_PATH`
names a runner-owned file and the index there is missing or stale, it asks for a build. Its
steps have no shell: they record `not-attempted` and use path-based discovery, and the runner's
own preparation is recorded apart, in the `provider.index` block of its report.

## External multiroot setup

Keep BCQuality outside AL source folders. Configuration supports `url`, `ref`,
optional full `pinnedCommit`, `home`, `entryPoint` and the existing `pilotSkills`.
`BCQUALITY_HOME` overrides the install location. Open the external folder in the
host so the reviewer can actually read it.

From the project root, after installing ALDC's declared npm dependencies:

```sh
bash tools/bcquality/install.sh
# Windows alternative:
pwsh -File tools/bcquality/install.ps1
```

### Using an organization fork

Point `url` at the fork and set `pinnedCommit`. The `/custom/` layer then carries
organization rules with precedence over Community and Microsoft, and the evidence CI
resolves those citations because it clones from the same configured `url`. Keep the
upstream as a second remote in the fork and merge deliberately; never overwrite the fork
with an upstream snapshot — that discards the custom layer. Authoring rules for that
layer live in the provider's own WRITE contract, not here.

These commands clone/update only in enabled multiroot mode. In plugin mode or
when disabled, they exit before any Git/provider operation. YAML is parsed by the
shared `tools/bcquality/config.js`, so another provider's `url` or `ref` is not
mistaken for BCQuality's. An installed toolkit can obtain the YAML dependency by
explicitly running `npm install --prefix <toolkit>/tools/aldc-validate`. The plugin needs
no such step since 6.0.16: it ships its own copy of the YAML reader (`tools/vendor/js-yaml`).

## Review and index evidence

Conductor passes selection and task-context; the executing reviewer loads the
appropriate provider instructions. Dredd and Triage use the same contract when
invoked independently. Native coverage shrinks only for domains covered by actual
completed results. ALDC hard rules remain in force.

| Observation | What it establishes |
|---|---|
| Configured | Project selected a provider and expectations |
| Discovered | Host catalog or external entry found |
| Loaded | Exact skill/entry body read in the executing context |
| Executed | An actual result returned for these review inputs, with its outcome |
| Index generated | Successful generator invocation plus verified output and freshness evidence |

Index generation is best-effort. Missing PowerShell, read-only cache, an execution
restriction or generator failure must be recorded; use the provider's path-based
fallback. A pre-existing `knowledge-index.json` alone proves no refresh. Doctor
never runs the generator, compiles AL or installs a provider.

See [the shared provider contract](templates/bcquality-provider-contract.md),
[task-context](templates/bcquality-task-context.md) and
[Doctor usage](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/tools/context-doctor/README.md).

## Validation limits

`validate_evidence.py` checks report shape and resolves citations only when a
matching corpus is available. Plugin mode requires an explicit `--bcquality-root`
for this offline check; it never borrows `home` from a multiroot setup. A configured
pin is compared with an observable Git revision, when available. Missing corpus
or unobservable identity is reported as **UNVERIFIED**, not citation success.
CI does not certify plugin discovery, loading, execution or index freshness.

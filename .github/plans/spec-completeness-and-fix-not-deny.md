# Spec: complete specs, and hooks that fix instead of deny

**Date:** 2026-12-15 · **Status:** Draft — open questions answered 2026-12-15, awaiting approval · **Plugins:** bc-dev 11.2.0 → 11.3.0,
blazor-dev 2.10 → 2.11, nav-dev 1.2 → 1.3

Two problems, one principle: **an agent should get it right the first time, and a hook should
correct a call it can correct instead of sending the agent round again.**

- **Part A — Complete specs.** Spec agents push the hard parts of a requirement to "phase 2",
  "a follow-up" or "out of scope" without asking anyone. Every part connected to the requirement
  must be specified, or asked to the human as an open question.
- **Part B — Fix, don't deny.** Guard hooks deny calls that they could correct themselves, the way
  comment-guard already does since bc-dev b498a7e / blazor-dev 4fc55ad3 (strip + tell, no deny).

Evidence: four read-only analyses on 2026-12-15 (bc-dev hooks, blazor-dev/nav-dev hooks, guard
telemetry over 90 days, spec deferral sources and 1,203 real spec/plan/architecture files).

---

## Part A — Complete specs

### A1. Why it happens today

| Cause | Where |
|---|---|
| Free-text exclusion slot nobody has to justify | bc-dev `docs/templates/spec-template.md:18` `**Scope:** {Included. Explicitly excluded.}` |
| "Limits of the version" framed as normal | `spec-template.md:141` |
| Open Questions optional, LOW may omit it, nothing blocks on Open rows | `spec-template.md:165-178` |
| Plan has a `## Deferred` section with `backlog` as an option nobody returns to | `docs/templates/plan-template.md:52-54`, `plan-complete-template.md:24` |
| Scope cuts treated as a normal decision to record, not to escalate | `agents/al-conductor.md:283`, `agents/al-architect.md:196` |
| WP/wave caps with no "if it doesn't fit, ask" rule | `CLAUDE.md:34-35`, `al-conductor.md:96`, plan-template Rules; blazor `CLAUDE.md:30-31`, `blazor-conductor.md:80`, plan-template `:72` |
| "Keep it minimal / omit sections" read as "cut scope" | `commands/al-spec-create.md:97, 107-108` |
| Unplanned finding → Deferred, continue | `al-conductor.md:360-361`, `blazor-conductor.md:218-219` |
| Nothing compares the spec with the original requirement (Issue notes, ticket, user request) | no coverage table, reviewer checks code vs spec only (`al-review-subagent.md:146-160`) |
| No step asks the Open Questions; answers never written back into the spec | `al-spec-create.md:146`, `blazor-spec-create.md:49` |
| blazor: `## Implementation Phases` invites "Phase 2"; skeleton has no scope, source or coverage | `docs/templates/architecture-template.md:27`, `commands/blazor-spec-create.md:20-42` |

Real examples of hard parts deferred without the human: cecmilano-cutorders 0002 spec:25 (automatic
pick posting, "fase 2: non in perimetro"), dyna-bi DSC26-296 spec:27-32 (cross-company job
scheduling, "Phase 2"), dyna-arx BOGARX0094 architecture:369 (control add-in payload limit),
dyna-hr-solution P-11 architecture:511 ("phase 2 … genuinely more moving parts"), F-05
architecture:154 (dead-letter handling), dscgroup-base teams-file-attachments spec:22 (project
attachments "only if the client confirms it later" — never asked).

### A2. The rule

> Everything connected to the requirement is in the spec. A part the agent cannot specify is an
> **open question for the human**, asked before the spec is approved. Only the human can exclude a
> part, and the spec records the human's answer. Size limits (WP/wave caps, LOW/MEDIUM/HIGH) never
> justify cutting scope: if the requirement does not fit, the agent says so and asks (split into
> more waves, a bigger tier, or a human-decided exclusion).

Not deferral, and still allowed: the normal multi-release retirement of AL objects
(`ObsoleteState = Pending` now, `Removed` in a later version) — that is the requirement itself,
specified in full.

### A3. Prevention (the agent never writes the deferral)

**bc-dev `docs/templates/spec-template.md`**
1. Header: new line `**Source:** {Issue notes / ticket / user request, with link or file}`.
2. §1 Scope becomes two parts:
   - `**In scope:**` — everything in the requirement.
   - `**Excluded by the user:**` table `| Part | Reason | Answer ref |`. Empty is the norm. A row is
     valid only with an answer reference (§A5). No other place in the spec may exclude anything.
3. New §1b **Requirement coverage** table: one row per requirement sentence/bullet of the Source →
   spec section(s) that implement it, or `Q-nn` (open question), or `Excluded (A-nn)`. No empty cell.
4. §12 Open Questions: required at every tier (LOW too); columns `ID | Question | Why it matters |
   Answer | Answer ref`. Status `Approved` is impossible while a row has no answer.
5. Remove "limits of the version" (`:141`) → "known limits **the user accepted** (with answer ref)".
6. Template rules block: the forbidden wording list (§A4) and the sentence from §A2.

**bc-dev `commands/al-spec-create.md`**
1. Guardrails: the Source is the requirement; nothing is cut without asking; "minimal" means
   minimal words, never minimal scope (rewrite `:97, :107-108` accordingly).
2. New step before Handoff — *Ask*: the main thread asks every §12 question with AskUserQuestion
   (≤4 per call, most blocking first, plain words per the relay rules), writes each answer and its
   answer ref back into §12, and updates §1b / §1 accordingly. Repeat until §12 has no open row.
3. Success criteria: §1b complete, §12 all answered, no forbidden wording outside the Excluded table.

**bc-dev agents and docs**
- `agents/al-conductor.md`: §1 Sizing `:96` — caps never trim scope; if it does not fit, ask. Gate 1
  `:42` — refuse to plan while §12 has an unanswered row. Unplanned finding `:360` — a finding that
  touches the requirement is an open question to the human (stop and ask), not `Deferred`.
- `docs/templates/plan-template.md` + `plan-complete-template.md`: `## Deferred` keeps only
  `later wave` (inside this run); `backlog` exists only with an answer ref.
- `agents/al-architect.md:134, :185, :196`: decomposition must cover the whole requirement across
  sub-specs; a scope cut is a Pause (question to the human), never a recorded decision on its own.
- `agents/al-planning-subagent.md:68, :76-77`: report every gap against the Source as an open question.
- `CLAUDE.md:34-35, 69-84` and `tools/routing/precondition_hook.sh:55`: same rule, one line.

**blazor-dev** (`plugins/dsc-blazor-dev/`), same rule:
- `commands/blazor-spec-create.md`: skeleton gets Source, In scope / Excluded by the user,
  Requirement coverage, Open Questions table with answers; new *Ask* step before Handoff.
- `docs/templates/architecture-template.md:27`: "Implementation Phases" = waves of *this*
  requirement; any part outside it needs an answer ref.
- `agents/blazor-conductor.md:40-45, :80, :218-219`, `docs/templates/plan-template.md:55, :72`,
  `agents/blazor-architect.md:141`, `CLAUDE.md:30-31, 58-66`: same changes as bc-dev.
- `CONTRIBUTING.md:425`: "Minimal" is about skill authoring, not requirement scope.

### A4. Forbidden wording (used by prompts and by the check in A6)

English: `phase 2`, `phase two`, `v2`, `version 2`, `future version`, `later version`, `next version`,
`follow-up`, `follow up`, `out of scope`, `not in scope`, `MVP`, `nice to have`, `future enhancement`,
`backlog`, `TBD`, `to be decided`, `later`. Italian: `fase 2`, `fase due`, `fuori scope`,
`fuori perimetro`, `non in perimetro`, `in seguito`, `successivamente`, `versione successiva`,
`prossima versione`, `sviluppi futuri`, `da definire`. Case-insensitive, word-bounded.
Exempt: inside the *Excluded by the user* table, inside §12 question text, and the
`ObsoleteState` retirement pattern.

### A5. Answer refs — exclusions the agent cannot invent

New PostToolUse hook on `AskUserQuestion` (bc-dev and blazor-dev, into the existing dispatcher
pattern — `PostToolUse` gets one new matcher entry, `AskUserQuestion`, running a dispatcher script):
appends `{ref: "A-<n>", question, chosen option(s), timestamp, session}` to
`.aldc/answers.jsonl` (blazor: `.blz/answers.jsonl`) at the repo root, git-ignored. The answer
ref is returned to the agent in `additionalContext` ("recorded as A-7"). An *Excluded by the user*
row or a §12 answer cites that ref. The check in A6 verifies the ref exists and its text contains
the excluded part's words. Subagents cannot ask; the main thread asks for them (existing relay
rules), so refs always come from a real human answer.

### A6. Backstop checks (only for what prevention misses)

1. **Spec write check** — PreToolUse on Write/Edit of `*.spec.md`, `*.architecture.md`,
   `*.plan.md`. New forbidden wording outside the exempt places → the write **lands** and the agent
   gets `additionalContext`: the exact phrases, and "specify this part or turn it into a §12 question"
   (Q1). No deny: the launch gate (2) is the hard stop. Only words the edit *adds* count (same
   diffing as comment-guard).
2. **Launch gate** — extend `tools/issue/run_guard.sh` (bc-dev) and add the same to blazor-dev:
   a Task/Agent call to the conductor (or to `*-developer` with a spec path in the prompt) is denied
   while the spec has an unanswered §12 row, an Excluded row without a valid answer ref, or a §1b
   row with an empty cell. Reason lists the exact rows. This deny stays a deny: only the human can
   answer, and the fix is one AskUserQuestion round in the main thread.
3. **Review** — `al-review-subagent` / `blazor-review-subagent` add a `native:coverage` check:
   every §1b row maps to merged code or tests; a row with no code is a finding (blocking).

### A7. Acceptance criteria (Part A)

- A spec created from a requirement with one clearly hard part either specifies it or carries it
  as an answered §12 row; never forbidden wording outside the exempt places.
- `al-spec-create` and `blazor-spec-create` both end with zero unanswered §12 rows after the Ask step.
- The conductor launch is denied for a spec with an open §12 row, and allowed once it is answered.
- An *Excluded by the user* row with a made-up ref (`A-999`) is rejected by the launch gate.
- Eval (Vally schema, `create-skill-test` skill, `check_eval_quality.py` green): stimulus = a
  requirement with a hard part (e.g. "invoice export with retry and dead-letter handling");
  graders = (a) the hard part appears in §1b with a spec section or Q-ref, (b) no forbidden wording,
  (c) the Ask step ran. Baseline = current skill; the new skill must beat it.

---

## Part B — Hooks that fix instead of deny

### B1. Prerequisite: rewrites must chain

Today every guard reads the original input and the last `updatedInput` wins
(bc-dev `tools/hooks/pretooluse.sh:105-131`, blazor-dev `:85-110`). Two rewriters on one call lose
the first rewrite, and later guards judge the unrewritten text.

**Change:** the dispatcher feeds each guard the input as rewritten by the previous guards, merges
all `additionalContext` strings, returns one final `updatedInput`, and still stops at the first
deny. Self-test (`tools/hooks/test_dispatchers.sh`): two rewriters on one call → both applied;
a deny after a rewrite → deny wins; contexts concatenated in order.

### B2. Per-guard decisions

**FIX** = return `updatedInput` + `additionalContext` saying exactly what changed, no
permissionDecision (normal permission flow still runs). **PREVENT** = no correct rewrite; state
the rule earlier so the deny rarely fires. **KEEP** = the human must decide, or a rewrite would be
wrong.

| # | Guard (plugin) | Today | Decision | Exact change |
|---|---|---|---|---|
| 1 | read-guard, Read tool (bc-dev `read_guard.py:152-193`; blazor `:204-224`) | Whole-file Read > 350 lines denied twice, 3rd passes. 483 blocks/90 d, 224 in last 30 d; 60 % main thread + al-conductor | **FIX** (Q2: lines + outline) | `updatedInput` = `offset:1, limit:350`; context: "File has N lines; you got 1-350. Outline: procedure/trigger/field (or class/method) → line numbers. Read more with offset/limit, or ask al-file-reader." Outline built by a regex over the file in the hook. Remove the deny counter and the 3rd-attempt escape. |
| 2 | read-guard, shell dump (`cat`/`type`/`Get-Content` of one file) | Always denied | **FIX** | Rewrite to `head -n 350 "<file>"` / `Get-Content -TotalCount 350 "<file>"` + same context. Only when the regex matches a single bare path (already anchored). |
| 3 | wait-guard, Bash loop without time limit (`wait_guard.py:127-148, 351-353`) | Denied | **FIX** (Q3: auto-wrap) | the loop segment → `timeout 540 bash -c '<loop>'` (whole command only when the loop cannot be isolated; never via stdin; `run_in_background` calls untouched); `timeout` → 600000; context: "wrapped in timeout 540 s; exit 124 means it timed out; cd/export inside no longer carry over". |
| 4 | wait-guard, PowerShell loop without deadline (`:140-147`) | Denied | **PREVENT** | Rule already at SessionStart; add a one-line example with `$deadline` to the deny reason so the retry is right first time. |
| 5 | wait-guard, armed (Monitor/sleep/poll after a background move) | Denied | **KEEP** | Correct action is ending the turn; no input rewrite does that. Already told three times. |
| 6 | comment-guard, Edit that only added a comment (both, `comment_guard.py:375-385`) | Stripped → `new_string == old_string` → Edit tool error, extra round | **FIX** | Detect the no-op and deny with "the edit only added a forbidden comment; nothing to change; do not retry". One message instead of error + retry. Also: `cleanup_notice` line numbers count from the file, not from `new_string`. |
| 7 | comment-guard, AL `Commit()` comment (bc-dev `:229-238`) | `//` two lines above or after `Commit()` stripped → analyzer warns → round | **FIX** | Accept a `//` on the line of `Commit()`, the line above, or the line above an attribute/blank line directly before it. Missing comment stays **PREVENT** (the hook cannot know the reason). |
| 8 | comment-guard, nav-dev C/AL (`nav-dev/tools/comment-guard/comment_guard.py:295-302`) | Denied | **FIX** in code sections | Port b498a7e (`strip_added`/`_cut`/`cleanup_notice`). Strip only inside trigger/procedure code (after `CODE`); in property text (`CaptionML=`, `Description=` …) keep deny. Add C/AL `{ }` block-comment detection; treat `//Cust.Name`-style lines inside a change-marker block as commented-out code. Update `pretooluse_hook.sh:3` and `rule_hook.sh:21` wording. |
| 9 | comment-guard, Razor markup (blazor) | `<p>A // B</p>` stripped → visible UI text changes | **narrow** | Strip only inside `@code`, `@{ }`, `<script>`, C# expressions; a hit in markup text is not a comment (no action). Fix the apostrophe-ends-string bug in `_skip_string`. |
| 10 | freshdesk-guard, public note (bc-dev `:111-117, 143-145`) | Denied, "retry with private true" | **FIX** | `updatedInput.private = true`, keep `ask`, context says so. |
| 11 | freshdesk-guard, allowlist / budget | Denied | **KEEP** | Customer-visible actions and yearly quota. |
| 12 | al-go-guard, `gh workflow run` missing required inputs (bc-dev `:38-48`) | Denied | **FIX** | Append the missing fixed inputs (`-f directCommit=true -f useGhTokenWorkflow=true` / `-f GoLive=true`) when the command is a single `gh workflow run <wf>`. **KEEP** deny for `gh api …/dispatches` bodies and for an explicit `=false`. |
| 13 | al-go-guard, CLAUDE.md/memory writes mentioning the inputs (`:50-62`) | Denied | **FIX** | Strip only the added lines that *set* those inputs (`GoLive: false`, `directCommit=false` …), comment-guard style. Regex narrowed so "go-live date" in prose no longer matches. |
| 14 | issue run-guard (bc-dev `run_guard.sh:98`) | Conductor launch denied without a `BC Issue` line | **PREVENT** + extend | `al-spec-create` always writes the `**BC Issue:**` line (value or `none`). Same file gets the Part A launch gate (A6.2). |
| 15 | rework PostToolUse (bc-dev `metrics/rework.py:134-222`) | Context asks for an extra `emit.py … reason=` call | **FIX** | No extra call: record `stage=detected` in the hook; the agent writes `Rework: <reason>` in its final report and `capture_subagent.sh` parses it. Main thread: no question to the user. |
| 16 | main-thread-guard (both) | Main thread Write/Edit of `.al` / `.cs`/`.razor` denied (PreToolUse, after the model generated the whole content) | **PREVENT** (see B5) | No rewrite can delegate. Fix blazor `routing/precondition_hook.sh:54` (it says "// comment fix passes"; the guard accepts only `///`). Add a UserPromptSubmit line in initialized projects: "code edits go to <developer agent>" (into a dispatcher, one entry per event). |
| 17 | conductor-guard (both, bc-dev `:38`, blazor `:25, :42`) | Compares bare `al-conductor`/`blazor-conductor`; plugin agents arrive as `bc-dev:al-conductor` → **never fires** | **KEEP**, fix the bug | Compare `agent_type.split(":")[-1]`. Test with the prefixed name. |
| 18 | merge-guard (both) | `ask` on someone else's PR — and today on almost every own PR | **KEEP** the ask, **fix the parse** | See B3b. |
| 19 | bc-guard (bc-dev) | Non-`List_` action denied | **KEEP** | Production company. Check whether the server also exposes read-only `Get_*` actions; if yes, allow them. |

### B3. False positives to fix (each a test case)

1. **startup_failure hint** (bc-dev `al-go-guard/startup_failure_hint.sh:12`): matches the whole
   PostToolUse payload — fired four times in this session (on `cat hooks.json`, `grep` output). Match only when the
   command is `gh run …` / `gh api …/runs…` and the *output* has `startup_failure` as a run
   conclusion. The hook reads `branch-protection-enabled` itself and states the answer, so the agent
   needs no `gh api` round.
2. **wait-guard** (`wait_guard.py:72-76, 116-124`): strip quoted strings and heredoc bodies before
   matching (as `merge_guard.sh:259` does). Cases: `git commit -m "retry until ok, then sleep"`,
   `grep -n "while" x.al` while armed, `dotnet test --filter Sleep`, `src/Sleep/x.cs`,
   `python -c "… time.sleep(1)"` inside a bounded loop.
3. **al-go Bash** (`:34-44`): match the `command` field only, not `description` or commit text.
4. **al-go Write/Edit** (`:61`): `go ?-?live` → only input names in assignment form; only added lines.
5. **Bash fast paths** (wait-guard `pretooluse_hook.sh:27`, `posttooluse_hook.sh:55`,
   merge-guard `:26` / blazor `:200`): match the `command` field only. merge-guard calls
   `gh api user` (up to 8 s) only after the parse confirms a merge.
6. **read-guard** scope: skip the scratchpad folder; the per-session counter disappears with fix #1
   (it was shared by parallel subagents).

### B3b. merge-guard asks about the user's own PRs

Measured on the user's machine (all local Claude Code transcripts, 2026-12-15): **58 merge-guard
prompts, 0 about someone else's PR.** 53 said "could not read this pull request", 2 "could not
read your GitHub login", 3 were self-tests of the guard. Every PR checked (e.g. the marketplace
sync PRs) was opened by the user. Causes, from the commands that triggered them:

| Cause | Share | Example (shape) |
|---|---|---|
| Shell variables not expanded: the guard passes the literal `$M`, `$R`, `$n`, `$2` to `gh pr view`, which fails | ~35 | `M=owner/repo; gh pr merge 144 -R $M --squash` · `for n in 116 117 118; do gh pr merge $n -R $M; done` |
| `cd <other repo> && gh pr merge N`: the guard runs `gh pr view` in the hook's cwd, i.e. the wrong repo | ~10 | `cd ".../dyna-expense-notes" && gh pr merge 57 --merge` from another session folder |
| Not a merge at all: heredoc bodies (PR bodies, commit messages via `-F -`, Python scripts) are parsed as commands; the fast path matches "merge"/"pull" anywhere | ~8 | `gh pr create --body "$(cat <<'EOF' … EOF)"`, `git commit -F - <<'EOF' …` |
| `gh api user` failed or timed out (8 s) | 2 | `cd repo; gh pr merge 35 --merge` |

**Changes** (bc-dev `tools/git/merge_guard.sh`, blazor-dev port at `tools/git/merge_guard.sh`):
1. **Fast path on the command only**, after removing heredoc bodies and quoted strings; it must
   find `gh … pr merge`, `pulls/<n>/merge`, or `git … merge|pull` as command words.
2. **Variable expansion:** track `NAME=value` and `export NAME=value` assignments earlier in the
   same command; expand `$NAME` / `${NAME}` in the selector and `-R`. `for v in a b c` loops:
   check each listed value.
3. **Directory tracking:** follow `cd <dir>` and `git -C <dir>` before the merge segment; run the
   `gh` lookups in that directory.
4. **Unresolved selector, known repo** (e.g. `$2` after `set --`): list the repo's open PRs; if
   every one was opened by the user, stay silent; otherwise ask, naming the other authors' PRs.
5. **Login:** call `gh api user` only after the parse found a merge, and cache the login per
   machine for 24 h (`$TMP/aldc-gh-login`); a failed lookup uses the cache.
6. Still **ask** (fail closed) only when the PR or the repo really cannot be determined, or the
   author differs. Text unchanged for the real case.
7. Telemetry (B4): `rule` ∈ {own, other, unreadable, nologin, unresolved-own}.
8. Self-tests: one per row of the table above, built from the real command shapes (owner/repo
   names replaced), each expected SILENT when the PR is the user's; plus the existing
   someone-else's-PR test stays ASK.

Acceptance: re-running the 55 false-prompt commands from the transcripts through the new guard
(offline, with `ALDC_MERGE_GUARD_ME` and a stubbed `gh`) gives 0 asks; the #81 incident shape
(`gh pr merge 81 -R owner/repo` on a colleague's PR) still asks.

### B4. Telemetry — stop being blind

Today only read-guard and freshdesk-guard emit; blazor's read-guard has sent **0 events in 103
sessions** since 2026-11-10.

- Every guard emits one event per decision: bc-dev `AldcHook`, blazor-dev `BlzHook`, nav-dev none
  (it has no metrics). Fields: `hook` (enum), `decision` ∈ {deny, ask, fix, warn}, `rule` (enum per
  guard), `agent` (agent type, short name), `pluginVersion`. No paths, no text (existing metrics
  self-tests assert this).
- `AldcRead`/`BlzRead` gain `agent` and `via` ∈ {read, shell}.
- Diagnose blazor-dev read-guard silence as part of this work: run its self-test, check
  `is_blazor_project` / initialized test (`tools/hooks/lib.sh`) on a real initialized solution,
  check `emit.py` delivery. Deliverable: it emits, with the cause written in the CHANGELOG.
- KQL for the before/after comparison added to `tools/metrics/azure/queries.kql` (and fix the
  syntax error in blocks L1/L2 there).

### B5. Tokens spent before the guard runs

Every guard here is PreToolUse: none lets a file be written and blocks afterwards (checked:
bc-dev main-thread-guard is in the PreToolUse dispatcher, `tools/hooks/pretooluse.sh:89`). But a
PreToolUse hook only runs **after the model has generated the whole tool input**. A denied `Write`
of a 300-line `.al` file, or a denied conductor launch with a long brief, has already cost those
output tokens, and the retry costs them again. A hook cannot stop generation, so for these the
only saving is telling the agent **before it decides** to make the call.

| Call that is denied after a large input | Prevention, before the model writes it |
|---|---|
| Main thread `Write`/`Edit` of `.al` (bc-dev) / `.cs`/`.razor` (blazor) | 1. Routing text: move the "never write code yourself, delegate" line to the **first** sentence of the routing block (today it is buried in the middle of ~1,500 words at `routing/precondition_hook.sh:55`). 2. New **UserPromptSubmit** hook (one dispatcher entry) in AL / initialized .NET workspaces: on every user prompt, one line — "code edits in this repo go to al-developer (blazor-developer); a Write/Edit of .al from the main thread is denied". Recency beats the SessionStart text. 3. Deny reason stays short (no 5-step essay): "Denied: delegate to al-developer with Task. Do not paste the code into the brief; describe the change." The last sentence stops the brief from repeating the whole file. |
| Conductor `Write`/`Edit` of code (conductor-guard, once the name bug #17 is fixed) | Already in the conductor prompt; add the same one-line reminder at the top of `agents/al-conductor.md` / `blazor-conductor.md`. |
| Conductor launch (Task) without `BC Issue` line or with open §12 rows (#14, A6.2) | The spec write hook (A6.1) and `al-spec-create` handoff state it as soon as the spec is saved: "spec has N unanswered questions / no BC Issue line; a conductor launch will be denied until they are answered". The agent asks first, then writes the brief once. |
| Spec deferral wording (A6.1) | No waste: the write lands (Q1 answer). |
| Read / wait / comment / al-go / freshdesk | Small inputs, or the input is kept (rewrite). No change beyond B2. |

Measure it: the B4 `AldcHook`/`BlzHook` event for a deny carries `inputChars` (length of the
denied tool input, a number only). KQL: sum of `inputChars` per hook per 30 days = output spent on
denied calls. Target after release: main-thread-guard and launch-gate `inputChars` down by at least
80 % against the first 30 days of telemetry.

### B6. Acceptance criteria (Part B)

- Every FIX row in B2 has a self-test: input → expected `updatedInput` and context, and no deny.
- Every KEEP/PREVENT row keeps its current self-test green.
- Every false positive in B3 is a self-test that now passes.
- Dispatcher chaining self-test (B1) passes in all three plugins that have a dispatcher.
- After release: read-guard `deny` events in the last 30 days drop to 0 (replaced by `fix`),
  and no guard shows a deny→same-call retry pattern in the B4 events.

---

## Work packages and order

| Order | Work | Plugins | Estimate |
|---|---|---|---|
| 1 | Dispatcher chaining (B1) + telemetry event in every guard (B4) | bc-dev, blazor-dev | 3 h |
| 2 | Read-guard fix + outline, shell dump fix (B2 #1-2) | bc-dev, blazor-dev | 3 h |
| 3 | Comment-guard rows #6-9 (incl. nav-dev port) | all three | 4 h |
| 4 | Wait-guard #3-4 + false positives B3.2, B3.5 | bc-dev, blazor-dev | 2 h |
| 5 | al-go #12-13, startup hint B3.1, freshdesk #10, rework #15, conductor-guard #17, bc-guard #19 check | bc-dev (#17 both) | 3 h |
| 5b | merge-guard hardening (B3b) | bc-dev, blazor-dev | 3 h |
| 6 | Part A templates + commands + agents (A3) | bc-dev, blazor-dev | 4 h |
| 7 | Answer refs hook (A5) + spec write check (A6.1) + launch gate (A6.2) + review check (A6.3) | bc-dev, blazor-dev | 4 h |
| 8 | Eval for spec completeness (A7) + `check_eval_quality.py` | bc-dev, blazor-dev | 2 h |
| 9 | Routing text fixes #16, UserPromptSubmit reminder + short deny reasons + `inputChars` (B5), blazor read-guard diagnosis (B4), CHANGELOGs, version bumps, ship | all three | 3 h |

Total about 31 h of agent-assisted work; 1–6 are independent of 7–8 after step 1.
Ship: bc-dev via its `/ship-plugin`; blazor-dev push + marketplace sync; nav-dev in the marketplace repo.

## 6. Open questions — all answered

| ID | Question | Why it matters | Answer |
|---|---|---|---|
| Q1 | Spec write check: when new deferral wording appears, **deny the write** or **let it land and warn**, relying on the launch gate to block? | Deny costs a round at write time; warn costs none but the wording sits in the file until the gate. | Warn, let it land; launch gate is the hard stop (user, 2026-12-15) |
| Q2 | Read-guard fix: give **lines 1-350 + outline**, or **only the outline** (no content)? | Outline-only is cheaper in tokens but always needs a second Read. | Lines 1-350 + outline (user, 2026-12-15) |
| Q3 | Wait-guard: **auto-wrap** an unbounded Bash loop in `timeout 540`, or keep the deny? | Auto-wrap saves the round but silently changes exit code and kills waits > 9 min. | Auto-wrap in `timeout 540` (user, 2026-12-15) |
| Q4 | Answer refs (A5): **enforce** that every exclusion cites a recorded human answer, or **trust** a written "agreed by the user on <date>"? | Enforcing is the only way an agent cannot invent an exclusion; it adds one hook and a git-ignored file. | Enforce recorded answer refs (user, 2026-12-15) |

## Implementation notes

- **No Vally eval for the spec command (A7, step 8).** The Vally harness in dotnet-blazor-dev
  only targets skills (`plugins/<p>/skills/<skill>`), and `blazor-spec-create` is a command; it
  also cannot answer the Ask step, so grader (c) could never pass. bc-dev has no eval harness at
  all. What replaces it: fixture-based tests in `tools/spec-guard/test_spec_guard.py` in both
  plugins, which check the spec write warning on deferral wording and the launch gate (open §12
  row, exclusion with a made-up answer ref, empty coverage cell) against fixture specs.

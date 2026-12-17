# Validation-Report contract (scope `validate`, 6.0.0)

The validation checks that what was delivered matches **what the requester asked for**, not only what the spec says. The review checks the code against the spec; the validation checks the spec, the criteria and the code against the original request. The rules were adapted from an eval on 28 Nov 2026, in which this check found a requirement point with no criterion and a delivered name that contradicted the request. Neither the review nor `trace.js` had found them.

## Inputs (paths come in the brief)
- **The original request:** the issue text saved as `<plans.root>/<req>/request.md`, the DRF, or the requirement document. It is the source of truth. If the brief names none, use the documents that the *Source* column of the spec's Requirement points cites.
- **The spec's Requirement points table:** each `REQ-NN`, what was asked, its source and the acceptance criteria that should prove it.
- **`tickets/criteria.md`:** the text of each criterion.
- **`<req>-review-final.json`:** `review.criteria` (met, unmet, not-evaluated).
- **`traceability.md`,** when present.
- **The code under the app and test folders.**

## What to check, for every REQ-NN
1. **Fidelity of the point.** Does the row say everything the source says, with the same limits, defaults, values, names and error cases? Quote the source.
2. **Coverage.** Read the text of each criterion the point names. Does that set test every part of the point? A criterion that tests only part of the point leaves it **partial**: name the part that no criterion checks.
3. **Evidence.** For each part, name what proves it: a test, the review verdict, or only a manual check. Then check that the part exists in the code, and cite the file and the object.
4. **Contradictions.** Flag every place where the spec, a criterion or the code differs from the source. That includes exact names the request fixes, such as object, permission set, field and caption names.

Then check the reverse direction once: is there anything in the source that no REQ row captures?

Facts come from the files, never from assumption. If you cannot tell, write `unknown` and say why. You are read-only: never edit a file and use only the read and search tools permitted by the host.

## Verdict per REQ
- `covered`: every part has a criterion, and the review or a test checks it.
- `partial`: some part has no criterion, or its criterion does not test it.
- `contradicted`: the spec, a criterion or the code disagrees with the source. Give the file and the line to change.
- `not covered`: no criterion checks the point.
- `manual only`: the only proof is a manual check that has not been run.

## Three-way evidence

Read each source obligation before comparing it with the approved rows. Follow inputs through setup, entry points, conversions, filters, persistence and visible results. Test the reasoning against another user or record. A declaration cannot prove that a value is ever initialized. Include negative cases, exact limits, metadata and delivery obligations. Exclusions without an approved disposition remain visible.

Return one fenced block under `### Validation-Report (JSON)`. Provide exactly one row per REQ. Each part needs an exact original quote and the linked criterion IDs. Provide exact AL snippets and project-relative paths for evidence. Mark absent evidence explicitly. Use the statuses met, missing, contradicted or manual only. Include every unassigned source obligation in uncaptured, even when the specification excludes it.

```json
{
  "requirements": [
    {"req":"REQ-01","verdict":"covered","parts":[
      {"part":"Rating length","quote":"up to 100 characters","criteria":["AC-01"],"status":"met","evidence":"The persisted field permits 100 characters.","code":[{"file":"App/src/Rating.Table.al","snippet":"field(2; Note; Text[100])"}]}
    ],"missing":null,"fix":null}
  ],
  "uncaptured": [],
  "summary":{"covered":1,"partial":0,"contradicted":0,"not covered":0,"manual only":0}
}
```

Only an unambiguous in-scope contradiction in code may carry a fix with kind "code", file and change. For missing design decisions use null. Never rewrite approved inputs to satisfy a finding.

## Closure

Persist the validation verbatim. Each traceable REQ must be covered by reviewed criteria and matching evidence. Missing, partial, manual-only, contradicted, unlinked or uncaptured obligations block completion. A local code correction requires a fresh build, review, matrix and validation. Keep manual acceptance and runtime execution separate. The runner records the decision in `<req>-coherence.json`.

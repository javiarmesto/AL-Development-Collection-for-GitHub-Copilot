# CRONUS-042 · Three specifications from one request

**English** · [Español](cronus-042-regenerado-es.md)

17 December 2026 · ALDC 6.0.16 development build · [6.1.1 preview and limitations](preview-6-1.md)

All three clients passed the [pre-approval check](control-previo-especificacion.md), integrated two tickets and compiled. **None reached final acceptance.** Each implementation connected the session to the user filter and excluded Resolved, Closed and Cancelled. Runtime behavior remains unverified.

| Measure | Claude Code | GitHub Copilot CLI | Codex CLI |
| --- | --- | --- | --- |
| Model | Sonnet 5.5 | Sonnet 5.5 | GPT-6.1 Sol |
| P2 findings on the historical spec | 12 | 14 | 16 |
| Findings on first reviewable draft | 0 | 2 | 3 |
| P2 runs through approval | 1 | 7 | 2 |
| P2 reviewer responses | 1 | 13 | 2 |
| Classified lines | 62/62 | 62/62 | 62/62 |
| Acceptance criteria | 10 | 10 | 9 |
| Factory time after P2 | 39 min 36 s | 20 min 15 s | 41 min 23 s |
| CodeCop errors / warnings | 0 / 1 | 0 / 0 | 0 / 2 |
| Articles accounted for on final commit | 60/60 | 60/60 | 60/60 |
| Applied / inapplicable / dismissed with reason | 24 / 35 / 1 | 18 / 40 / 2 | 23 / 37 / 0 |
| Code review | Recommendations | Recommendations, partial coverage | Changes requested |
| Stopping point | Delivery check | Delivery check | Second review |
| Barista lab commit | `404316f` | `a0e749d` | `db60b8b` |

## Method

Three isolated checkouts started from Barista `a1bbe1885ab30982786529810f38646d98d418b9` without an existing specification. The request SHA-256 was `397805ad2e52a19338a4c39d2485b4a5c346cc6748bacca12aa6dbf93bc86e54`. The lab used real factory adapters, pre-authorized work after P2 and retained the final checks. Nothing was deployed.

Each client made two design queries to BCQuality 1.9.0. All six responses and the initial ten-object audit were partial. P2 consulted BCQuality separately. Article counts refer to the integrated code review and do not imply certification. The baseline had one AA0137 warning. Timings include resumptions after P2 and exclude design, P2 retries and separate diagnostics. One concurrent run per client with different models cannot establish a speed ranking.

## Why the runs stopped

- **Claude Code.** The ticket plan omitted a shared permission file. A reviewed BRI-ADMIN edit was integrated and the review repeated. Unlinked criteria, documentary evidence and FactBox refresh still needed attention. The empty-user fallback `<NO USER>` needs a collision test.
- **GitHub Copilot CLI.** The seven runs included format errors, reclassification and restoration of a lost audit criterion. The last run isolated local instructions and raised reasoning effort. All three requirements remained partial, including long IDs, session tests and ZIP inspection. The ZIP was later checked independently.
- **Codex CLI.** A shorter draft fit P2. The implementation checked user length and refreshed the FactBox directly. Grouping repeated paths reduced 108 references from 9,494 to 5,156 characters. Audit identity and observed manual results remained unresolved. The second review stopped the factory before validation.

## What still needs testing

On first access, `OnOpenPage` may insert a missing BRI Incident Cue record while BRI-USER only grants read access. This risk existed in the baseline and all three implementations. Test first access, separate users, unmatched and overlong IDs, five open and three resolved incidents, list membership, note permissions, cancellation, persistence and immediate refresh.

The team compared 1,286 BCQuality files and checked all three lab archives independently. That work did not change the recorded outcomes. [Delivery checks](control-coherencia.md) still need evidence appropriate to each obligation, including document hashes and observed runtime results.

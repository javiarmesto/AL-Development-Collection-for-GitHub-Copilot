---
hide:
  - navigation
  - toc
title: From request to delivery review
---

<div class="fd" data-factory-demo lang="en" hidden>
<div class="fd-top"><span>ALDC 6.1.0 / Interactive demo</span><a data-language-link href="../factory-demo-es/" hreflang="es">Español ↗</a></div>
<h1>From request to delivery review</h1>
<p class="fd-note">A simulated Business Central extension. No model calls, AL compilation or live data.</p>
<div class="fd-player">
<nav aria-label="Demo stages">
<button type="button" data-jump="0"><b>01</b>Request</button>
<button type="button" data-jump="1"><b>02</b>Check spec</button>
<button type="button" data-jump="3"><b>03</b>Approve</button>
<button type="button" data-jump="4"><b>04</b>Build</button>
<button type="button" data-jump="5"><b>05</b>Test</button>
<button type="button" data-jump="7"><b>06</b>Review</button>
</nav>
<progress data-progress aria-label="Demo progress"></progress>
<div class="fd-sr" data-live role="status" aria-live="polite" aria-atomic="true"></div>
<section data-scene="1" data-action="Check the draft" hidden>
<div class="fd-text">
<span class="fd-kicker">Requester + architect</span>
<h2>“Show me <em>my</em> open tickets.”</h2>
<p>Four tickets, two owners. Switch users to see which ticket each person expects. The architect confirms that ownership follows the signed-in user.</p>
<span class="fd-file">request.md</span>
</div>
<div class="fd-board"><div class="fd-users" role="group" aria-label="Signed-in user"><span>Signed in as</span><button type="button" data-user="Ana">Ana</button><button type="button" data-user="Leo">Leo</button></div><div class="fd-tickets"><div data-ticket="101"><span>#101</span><strong>Ana</strong><span>Open</span></div><div data-ticket="102"><span>#102</span><strong>Ana</strong><span>Closed</span></div><div data-ticket="103"><span>#103</span><strong>Leo</strong><span>Open</span></div><div data-ticket="104"><span>#104</span><strong>Leo</strong><span>Closed</span></div></div><div class="fd-row fd-emphasis"><span>Expected list</span><strong><span data-expected></span></strong></div></div>
</section>
<section data-scene="2" data-action="Add the missing rule" hidden>
<div class="fd-text">
<span class="fd-kicker">Spec agent + independent reviewer</span>
<h2>The draft lost one word.</h2>
<p>The draft catches closed tickets but still lets Ana see Leo’s work. The pre-approval check (P2) flags the missing rule before anyone writes AL.</p>
<span class="fd-file">demo-preflight.json</span>
</div>
<div class="fd-board"><div class="fd-quote">“Show me <em>my</em> open tickets.”</div><div class="fd-row "><span>AC-01</span><strong>List all open tickets.</strong></div><div class="fd-row fd-error"><span>AC-02</span><strong>Missing owner filter</strong></div><div class="fd-flag fd-bad">× Blocked before approval</div></div>
</section>
<section data-scene="2" data-action="Review the scope" hidden>
<div class="fd-text">
<span class="fd-kicker">Spec agent + independent reviewer</span>
<h2>Both conditions are testable.</h2>
<p>The spec agent adds an ownership check. P2 compares both acceptance criteria with the unchanged request. The draft can now go to the owner.</p>
<span class="fd-file">demo-preflight.json</span>
</div>
<div class="fd-board"><div class="fd-quote">“Show me <em>my</em> open tickets.”</div><div class="fd-row "><span>AC-01</span><strong>Exclude closed tickets.</strong></div><div class="fd-row fd-ok"><span>AC-02</span><strong>Only tickets assigned to the signed-in user.</strong></div><div class="fd-flag">✓ Ready for approval</div></div>
</section>
<section data-scene="3" data-action="Approve demo spec" data-decision hidden>
<div class="fd-text">
<span class="fd-kicker">Human decision</span>
<h2>Would you approve this test?</h2>
<p>Each user owns one open ticket and one closed ticket. Review the expected lists. Approval freezes this scope for the build.</p>
<span class="fd-file">demo.spec.md</span>
</div>
<div class="fd-board"><div class="fd-caption">Acceptance test · two sessions</div><div class="fd-row fd-emphasis"><span>Ana</span><strong>#101 only</strong></div><div class="fd-row fd-emphasis"><span>Leo</span><strong>#103 only</strong></div><div class="fd-row "><span>Never shown</span><strong>#102 · #104</strong></div></div>
</section>
<section data-scene="4" data-action="Run the two-user test" hidden>
<div class="fd-text">
<span class="fd-kicker">Conductor + implementers</span>
<h2>Two tickets, one branch.</h2>
<p>The conductor splits the approved work. Each implementer uses a separate Git worktree. The integrator combines the changes. A recorded compiler error would stop integration.</p>
<span class="fd-file">factory-run.json</span>
</div>
<div class="fd-board"><div class="fd-graph"><div class="fd-node">demo.spec.md</div>
<div class="fd-split"><div><b>T-01</b>Filter the list</div><div><b>T-02</b>Test two sessions</div></div>
<div class="fd-node">aldc/demo</div></div><div class="fd-flag">✓ Simulated build passed</div></div>
</section>
<section data-scene="5" data-action="Fix and retest" data-bug hidden>
<div class="fd-text">
<span class="fd-kicker">Integrator + reviewer</span>
<h2>It compiles. The test fails.</h2>
<p>The AL code filters by status alone. Both users see both open tickets. The reviewer sends the change back with a failing example.</p>
<span class="fd-file">blocked.md</span>
</div>
<div class="fd-board"><div class="fd-users" role="group" aria-label="Signed-in user"><span>Signed in as</span><button type="button" data-user="Ana">Ana</button><button type="button" data-user="Leo">Leo</button></div><div class="fd-code"><small>AL / Illustrative excerpt</small><pre>Ticket.SetRange(Status, Ticket.Status::Open);</pre></div><div class="fd-row "><span>Expected</span><strong><span data-expected></span></strong></div><div class="fd-row fd-error"><span>Actual</span><strong><span data-result></span></strong></div><div class="fd-flag fd-bad">× AC-02 fails · delivery blocked</div></div>
</section>
<section data-scene="5" data-action="Review delivery"  hidden>
<div class="fd-text">
<span class="fd-kicker">Integrator + reviewer</span>
<h2>Each user sees one ticket.</h2>
<p>The implementer adds the owner filter. The integrator rebuilds and reruns the tests. Switch users to check the corrected list against AC-02.</p>
<span class="fd-file">traceability.md</span>
</div>
<div class="fd-board"><div class="fd-users" role="group" aria-label="Signed-in user"><span>Signed in as</span><button type="button" data-user="Ana">Ana</button><button type="button" data-user="Leo">Leo</button></div><div class="fd-code"><small>AL / Illustrative excerpt</small><pre>Ticket.SetRange(Status, Ticket.Status::Open);
<span>Ticket.SetRange("Assigned User ID", UserId());</span></pre></div><div class="fd-row "><span>Expected</span><strong><span data-expected></span></strong></div><div class="fd-row fd-ok"><span>Actual</span><strong><span data-result></span></strong></div><div class="fd-flag">✓ AC-01 and AC-02 pass</div></div>
</section>
<section data-scene="6" data-action="Accept demo branch" data-decision hidden>
<div class="fd-text">
<span class="fd-kicker">Validator + branch owner</span>
<h2>Do the results match the request?</h2>
<p>The validator compares the original request, approved criteria and integrated code. Check the sample evidence and decide whether to accept the branch or send it back.</p>
<span class="fd-file">demo-coherence.json</span>
</div>
<div class="fd-board"><div class="fd-caption">Delivery review · simulated</div><div class="fd-row fd-ok"><span>AC-01</span><strong>Closed tickets excluded</strong></div><div class="fd-row fd-ok"><span>AC-02</span><strong>Ana → #101 · Leo → #103</strong></div><div class="fd-row "><span>Code review</span><strong>Owner and status checked</strong></div><div class="fd-row "><span>BCQuality</span><strong>Not run in this demo</strong></div><button type="button" data-return>Send back for changes ↩</button></div>
</section>
<section data-scene="6" data-action="Restart demo" hidden>
<div class="fd-text">
<span class="fd-kicker">Human decision</span>
<h2>You accepted the example branch.</h2>
<p>The demo ends here. In a real project, inspect the report and outstanding manual checks before merging. No repository or Business Central environment was changed.</p>
<span class="fd-file">demo-complete.md</span>
</div>
<div class="fd-board"><div class="fd-quote">“Show me <em>my</em> open tickets.”</div><div class="fd-row fd-emphasis"><span>Ana</span><strong>#101</strong></div><div class="fd-row fd-emphasis"><span>Leo</span><strong>#103</strong></div><div class="fd-flag">✓ Demo complete · no deployment</div></div>
</section>
<div class="fd-controls">
<button type="button" data-play="▶ Play" data-pause="Ⅱ Pause"></button>
<span data-count></span>
<button type="button" data-back>← Back</button>
<button type="button" data-next></button>
</div>
</div>
<p class="fd-note">Playback pauses for your decisions. Select a stage to explore it directly. <b>Claude Code · GitHub Copilot CLI · Codex CLI</b></p>
</div>

## Step-by-step guide

**English** · [Español](factory-demo-es.md) · [Install ALDC 6.1.0](preview-6-1.md)

Claude Code, GitHub Copilot CLI and Codex CLI share this workflow. The example uses fictional data. A simulated result provides no evidence of a test in Business Central.

1. **Request.** “Show me my open tickets.” Save the original in `.claude/plans/demo/request.md`. Ana owns tickets 101 and 102. Leo owns 103 and 104. Tickets 102 and 104 are closed.
2. **Check the draft.** “List all open tickets” drops ownership. [P2](control-previo-especificacion.md) blocks approval. Add AC-01 (open status) and AC-02 (assigned to the signed-in user) to `demo.spec.md` and rerun the check.
3. **Approval.** Confirm that Ana should see only 101 and Leo only 103. The owner approves the scope. BCQuality can supply design references when needed.
4. **Parallel work.** The conductor coordinates research and splits the work. T-01 changes the list and T-02 prepares the tests. Agents use separate Git worktrees. The integrator brings the changes together on `aldc/demo`. A failed build blocks integration until a successful rebuild.
5. **Test and repair.** Filtering by status alone shows 101 and 103 in both sessions. The reviewer flags the failed AC-02. An implementer fixes the filter, then the team rebuilds, retests and repeats the review.
6. **[Delivery review](control-coherencia.md).** Compare the request, spec, code and results in `traceability.md` and `demo-coherence.json`. If the run stops, inspect `blocked.md`. Review outstanding checks before accepting the branch. The factory does not deploy automatically.

This example assumes the assigned ID matches the session user ID. In your extension, verify identity mapping, permissions and actual test results. A list filter alone does not enforce data access.

[Read the real CRONUS-042 results from ALDC 6.0.16](cronus-042-regenerado.md)

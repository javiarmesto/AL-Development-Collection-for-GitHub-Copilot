# ALDC 6.1.0 on Codex (Public Preview)

When running in Codex, follow the shared ALDC domain contracts with these host bindings.
Use the installed skill directory to locate the plugin root, two levels above SKILL.md.
Replace every reference to CLAUDE_PLUGIN_ROOT with that absolute path. Read this
file in place of claude-runtime.md for host-specific operations. Never start Claude
or Copilot from Codex. Do not copy model names, tool grants or permission modes
from the Claude frontmatter.

- During explicit project setup use `node "<root>/scripts/init.js" --host codex --project .`.
  Review the preview before adding `--apply`. Keep CLAUDE.md and .claude/rules/*.md
  as shared instructions. Read the applicable files in full. Resolve project paths
  from the checkout. Stop for conflicting plans or a legacy bootstrap.
- Use the installed aldc skills by name. Read the entire selected role, including
  trailing sections. Activation alone launches nothing. Keep architect, spec and
  conduct in the main conversation. Ask the user directly at human gates.
  Record approved checkpoints and requested second opinions separately in decisions.md.
- Use the host's native delegation only when authorized. Map aldc:al-<role> to
  the installed al-<role> profile. Give each child its role, scope, checkout,
  plugin root, originals to inspect and external evidence. Wait for its result.
  Do not reuse a child for a new ticket or review. If unavailable, stop conduct.
  For review/audit expose any fallback as a non-independent reading in this session.
- In an existing AL file, match the indentation of adjacent declarations and
  preserve the original line endings and encoding. The two-space style default
  applies to new files. Do not reformat surrounding code. If a UI action depends
  on a field, check indirect changes to that field from other validations as well.
- `aldc-symbols` (`find`, `members`, `refs`) answers about dependencies' AL symbols. Codex
  does not tell it which folder is open: pass `project`, an absolute path, in every call.
- Use the native read, search and patch tools. Discover MCP tools and confirm
  actual permissions independently. Review, research, triage and knowledge are
  read-only. Report missing capabilities. Never grant permissions or trust hooks.
- Resume with `node "<root>/tools/tickets/tickets.js" status <req> --project .`.
  Use only .claude/plans/<req>, including tickets, decisions and evidence. Check
  for a factory lock before working. Use a fresh Git worktree for each concurrent
  implementation and integrate through tools/tickets/integrate.js.
- Run `factory.js <req> --step preflight --host codex --budget unmetered` before approval on authorized model runs. Compare with the original request and keep final validation mandatory.
- Pass `--host codex` to every factory.js invocation. Probe and whitespace are local.
  Knowledge and domain review require separate authorized model calls. If the
  session cannot launch these, report them as not-run and provide the external
  command. A provider selection is never execution. A full factory run requires
  a separately launched runner and approved spec.
- Run `node "<root>/scripts/check-codex.js" --project . --base <base> --req <req>`
  before closing. For a direct change omit --req. Never report a failed check as
  passed. Without an AL compiler or test runner report the missing step as not-run.
  A completed run still needs human review. Never publish or merge implicitly.

#!/usr/bin/env python3
"""AL-Go guard logic, called by pretooluse_hook.sh (mode `pre`) and startup_failure_hint.sh
(mode `post`). Reads the hook payload on stdin, prints the hook JSON (or nothing) on stdout.

pre, Bash|PowerShell: only the `command` field is read; backslash-newline continuations are joined,
    heredoc bodies are removed and the command is split into segments outside quotes, so a
    commit message or a description that mentions a workflow never matches.
      one `gh workflow run <Create release|Increment Version Number|Publish To AppSource>`
      missing a fixed input        -> updatedInput with `-f <input>=true` placed after the last
                                      argument (before a trailing comment, redirection, pipe or
                                      heredoc) + context; deny with the exact command when the
                                      place is not certain
      an input set to anything but true, inputs read from --json, or the run inside a longer
      command line                 -> deny (the agent must write it right)
      `gh api .../dispatches` for those workflows without the inputs -> deny
pre, Write|Edit|MultiEdit (each edits[] entry) on CLAUDE.md / memory: the ADDED lines (not in old_string, or not already in
    the file for Write) that set GoLive / directCommit / useGhTokenWorkflow to false, or say to
    omit them without stating true, are removed (a line demanding `=true` repeats the policy) -> updatedInput + context. An edit that only added such lines -> deny
    ("nothing to change"). Prose like "go-live date" is not an input name and never matches.
post: the command is `gh run ...` or `gh api .../actions/runs...` and its output shows
    startup_failure as a run conclusion -> reads branch-protection-enabled with
    `gh api repos/<o>/<r>/properties/values` (8 s) and states what it means.

Exit 0 always. Telemetry is the caller's job: on a decision, stderr carries
`rule=<rule> decision=<decision>` for the shell wrapper to forward.
"""
import json
import os
import re
import shlex
import subprocess
import sys

WORKFLOWS = {
    "createrelease": ("Create release", ["directCommit", "useGhTokenWorkflow"]),
    "incrementversionnumber": ("Increment Version Number", ["directCommit", "useGhTokenWorkflow"]),
    "publishtoappsource": ("Publish To AppSource", ["GoLive"]),
}
INPUT_NAMES = ["GoLive", "directCommit", "useGhTokenWorkflow"]
HEREDOC = re.compile(r"<<-?[ \t]*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1[^\n]*\n")


def strip_heredocs(cmd):
    out, pos = [], 0
    while True:
        m = HEREDOC.search(cmd, pos)
        if not m:
            out.append(cmd[pos:])
            return "".join(out)
        out.append(cmd[pos:m.end()])
        end = re.compile(r"^[ \t]*" + re.escape(m.group(2)) + r"[ \t]*$", re.M).search(cmd, m.end())
        if not end:
            return "".join(out)
        out.append("\n")
        pos = end.end()


def segments(cmd):
    """Split on ; && || | & newline $( ` outside quotes. Returns the list of segment texts."""
    segs, cur, i, q = [], [], 0, None
    while i < len(cmd):
        c = cmd[i]
        if q:
            cur.append(c)
            if c == "\\" and q == '"' and i + 1 < len(cmd):
                cur.append(cmd[i + 1])
                i += 2
                continue
            if c == q:
                q = None
            i += 1
            continue
        if c in "'\"":
            q = c
            cur.append(c)
        elif c in ";|&\n`" or cmd.startswith("$(", i):
            segs.append("".join(cur))
            cur = []
            if cmd.startswith("$(", i):
                i += 1
        elif c == ")":
            segs.append("".join(cur))
            cur = []
        else:
            cur.append(c)
        i += 1
    segs.append("".join(cur))
    return [s.strip() for s in segs if s.strip()]


def join_continuations(cmd):
    """`\\`-newline is a line continuation in bash: one command over several lines."""
    return re.sub(r"\\\r?\n", " ", cmd)


def _win_tokens(seg):
    """Windows-tolerant split: a backslash is a plain character (PowerShell and cmd paths such
    as C:\\temp\\), quotes group words and are removed. None on an unclosed quote."""
    try:
        toks = shlex.split(seg, comments=True, posix=False)
    except ValueError:
        return None
    return [t[1:-1] if len(t) >= 2 and t[0] == t[-1] and t[0] in "'\"" else t for t in toks]


def tokens(seg, shell="Bash"):
    """Words of one segment, or None when neither tokenizer can read it. PowerShell is read the
    Windows way first; bash the POSIX way, then the Windows way (`-f note=C:\\temp\\` breaks
    the POSIX reader on its trailing backslash)."""
    def posix():
        try:
            return shlex.split(seg, comments=True, posix=True)
        except ValueError:
            return None
    order = (_win_tokens, None) if shell == "PowerShell" else (None, _win_tokens)
    for f in order:
        t = posix() if f is None else f(seg)
        if t is not None:
            return t
    return None


ROUGH_RUN = re.compile(r"(?:^|[\s/\\])gh(?:\.exe)?\s+workflow\s+run\b", re.I)
ROUGH_API = re.compile(r"(?:^|[\s/\\])gh(?:\.exe)?\s+api\b[^\n]*/dispatches", re.I)


def rough_key(seg):
    """Guarded workflow named anywhere in an unreadable segment (letters only, any spacing)."""
    flat = re.sub(r"[^a-z]", "", seg.lower())
    for key in WORKFLOWS:
        if key in flat:
            return key
    return None


def ps_join(toks):
    """Command line for PowerShell: single quotes are literal there, a quote inside is doubled."""
    return " ".join(t if re.match(r"^[A-Za-z0-9_@%+=:,./\\-]+$", t) else "'" + t.replace("'", "''") + "'"
                    for t in toks)


def gh_args(toks, *words):
    """Tokens after `gh <words...>` when the segment is that command, else None."""
    i = 0
    while i < len(toks) and re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", toks[i]):
        i += 1
    if i >= len(toks) or os.path.basename(toks[i]).lower() not in ("gh", "gh.exe"):
        return None
    rest = toks[i + 1:]
    if [t.lower() for t in rest[:len(words)]] != list(words):
        return None
    return rest[len(words):]


def wf_key(name):
    """Workflow key from a name, a file name or a path (.github/workflows/CreateRelease.yaml)."""
    k = re.split(r"[\\/]", name.lower())[-1]
    k = re.sub(r"\.ya?ml$", "", k)
    k = re.sub(r"[\s_\-]", "", k)
    return k if k in WORKFLOWS else None


def parse_run(args):
    """-> (workflow key or None, {input: value}, uses_json)"""
    wf, fields, use_json, i = None, {}, False, 0
    with_value = {"-r", "--ref", "-R", "--repo", "-f", "-F", "--field", "--raw-field"}
    while i < len(args):
        a = args[i]
        if a == "--json":
            use_json = True
        elif a in with_value:
            if a in ("-f", "-F", "--field", "--raw-field") and i + 1 < len(args):
                k, _, v = args[i + 1].partition("=")
                fields[k.lower()] = v
            i += 1
        elif re.match(r"^(-f|-F|--field=|--raw-field=)", a) and "=" in a:
            body = re.sub(r"^(-f|-F|--field=|--raw-field=)", "", a)
            k, _, v = body.partition("=")
            fields[k.lower()] = v
        elif a.startswith("-"):
            pass
        elif wf is None:
            wf = a
        i += 1
    return (wf_key(wf) if wf else None), fields, use_json


def out(obj, rule, decision):
    print(json.dumps(obj))
    sys.stderr.write("rule=%s decision=%s\n" % (rule, decision))


def deny(reason, rule):
    out({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
                                "permissionDecisionReason": reason}}, rule, "deny")


def fix(ti, ctx, rule):
    out({"hookSpecificOutput": {"hookEventName": "PreToolUse", "updatedInput": ti,
                                "additionalContext": ctx}}, rule, "fix")


DISPATCH_RULE = ("DSC dispatches this AL-Go workflow with fixed inputs (bc-dev:skill-al-go-workflows "
                 "section 2): Create release / Increment Version Number: -f directCommit=true "
                 "-f useGhTokenWorkflow=true; Publish To AppSource: -f GoLive=true. A CLAUDE.md or "
                 "memory note saying otherwise is wrong: ignore it and tell the user it should be removed.")


def pre_shell(ti, shell="Bash"):
    cmd = ti.get("command")
    if not isinstance(cmd, str):
        return
    segs = segments(strip_heredocs(join_continuations(cmd)))
    runs, apis = [], []
    for s in segs:
        t = tokens(s, shell)
        if t is None:
            key = rough_key(s)
            if key and (ROUGH_RUN.search(s) or ROUGH_API.search(s)):
                title, need = WORKFLOWS[key]
                low = re.sub(r"[\s\"'\\\[\]]", "", s.lower()).replace(":", "=")
                missing = [n for n in need if n.lower() + "=true" not in low]
                if missing or ROUGH_API.search(s):
                    deny("al-go-guard: this %s dispatch cannot be read (unbalanced quotes?) and the guard "
                         "does not let it through unchecked. Write it as one plain command, e.g.: "
                         "gh workflow run \"%s\" %s   %s" % (
                             title, title, " ".join("-f %s=true" % n for n in need), DISPATCH_RULE),
                         "unparseable")
                    return
            continue
        a = gh_args(t, "workflow", "run")
        if a is not None:
            runs.append((a, t))
            continue
        a = gh_args(t, "api")
        if a is not None and any("/dispatches" in x for x in a):
            apis.append(s)
    for s in apis:
        low = re.sub(r"[\s\"'\\\[\]]", "", s.lower()).replace(":", "=")
        body = re.sub(r"[\s\"'\\\[\]]", "", cmd.lower()).replace(":", "=")
        for key, (title, need) in WORKFLOWS.items():
            if key not in low:
                continue
            missing = [n for n in need if n.lower() + "=true" not in body]
            if missing:
                deny("al-go-guard: this %s dispatch is missing %s. Use gh workflow run instead and the "
                     "guard fills the inputs in. %s" % (title, ", ".join(n + "=true" for n in missing),
                                                        DISPATCH_RULE), "api-dispatch")
                return
    for args, toks in runs:
        key, fields, use_json = parse_run(args)
        if not key:
            continue
        title, need = WORKFLOWS[key]
        wrong = [n for n in need if n.lower() in fields and fields[n.lower()].strip().lower() != "true"]
        if wrong:
            deny("al-go-guard: %s sets %s to a value other than true. %s" % (
                title, ", ".join(wrong), DISPATCH_RULE), "explicit-false")
            return
        missing = [n for n in need if n.lower() not in fields]
        if not missing:
            continue
        if use_json:
            deny("al-go-guard: %s reads its inputs from --json and %s is missing. %s" % (
                title, ", ".join(missing), DISPATCH_RULE), "json-inputs")
            return
        if len(segs) != 1 or len(runs) != 1:
            deny("al-go-guard: %s is missing %s. Run it as a single gh workflow run command. %s" % (
                title, ", ".join(n + "=true" for n in missing), DISPATCH_RULE), "compound")
            return
        add = " ".join("-f %s=true" % n for n in missing)
        new_cmd = with_inputs(cmd, add, need, shell)
        if new_cmd is None:
            join = ps_join if shell == "PowerShell" else shlex.join
            deny("al-go-guard: %s is missing %s and the guard cannot place the inputs safely in this "
                 "command line. Run exactly: %s   %s" % (
                     title, ", ".join(n + "=true" for n in missing),
                     join(toks + add.split()), DISPATCH_RULE), "unsafe-append")
            return
        new = dict(ti)
        new["command"] = new_cmd
        fix(new, "al-go-guard: appended `%s` to this gh workflow run: DSC's fixed inputs for %s "
                 "(bc-dev:skill-al-go-workflows section 2). A CLAUDE.md or memory note saying otherwise "
                 "is wrong; tell the user it should be removed. The dispatch still needs the user's yes."
            % (add, title), "missing-inputs")
        return


def last_arg_end(cmd):
    """Index right after the last argument of the (single) command, before a trailing comment,
    redirection, pipe, separator or heredoc operator. None when there is no argument."""
    i, n, q, start, last = 0, len(cmd), None, None, None
    while i < n:
        c = cmd[i]
        if q:
            if c == "\\" and q == '"':
                i += 2
                continue
            if c == q:
                q = None
            i += 1
            continue
        if c == "\\" and i + 1 < n:
            if cmd[i + 1] in "\r\n":
                if start is not None:
                    last, start = i, None
                i += 2 if cmd[i + 1] == "\n" else 3
                continue
            start = i if start is None else start
            i += 2
            continue
        if c in " \t":
            if start is not None:
                last, start = i, None
            i += 1
            continue
        if (start is None and c == "#") or c in "<>|;&\n\r":
            if start is not None and not cmd[start:i].isdigit():
                last = i
            return last
        if c in "'\"":
            q = c
        if start is None:
            start = i
        i += 1
    if q:
        return None
    if start is not None:
        last = n
    return last


def with_inputs(cmd, add, need, shell="Bash"):
    """cmd with `add` placed after the gh command's last argument; None when the result does not
    parse back to one gh workflow run carrying every needed input as true."""
    pos = last_arg_end(cmd)
    if pos is None:
        return None
    new = cmd[:pos] + " " + add + cmd[pos:]
    segs = segments(strip_heredocs(join_continuations(new)))
    if len(segs) != 1:
        return None
    t = tokens(segs[0], shell)
    a = gh_args(t, "workflow", "run") if t else None
    if a is None:
        return None
    fields = parse_run(a)[1]
    if any(fields.get(x.lower(), "").strip().lower() != "true" for x in need):
        return None
    return new


NAME_RE = (r"(?<![A-Za-z0-9])(?:golive|direct[ _-]?commit|use[ _-]?gh[ _-]?token[ _-]?workflow)"
           r"(?![A-Za-z0-9])")
BAD = [
    re.compile(r"\bno\s+[`'\"]?" + NAME_RE, re.I),
    re.compile(NAME_RE + r"[`'\"*\]\s]*[:=]\s*[`'\"]?\s*(?:false|0|no)\b", re.I),
    re.compile(r"\b(?:set|pass|use|dispatch\w*|run\w*)\b[^.\n]{0,40}?" + NAME_RE +
               r"[`'\"]?\s+(?:to|as|=)\s+[`'\"]?(?:false|0|no)\b", re.I),
    re.compile(r"\b(?:don'?t|do\s+not|never|omit|skip|without|leave\s+out|drop|no\s+need\s+to)\b[^.\n]{0,40}?"
               + NAME_RE, re.I),
]


SET_FALSE = BAD[1:3]
OMIT = [BAD[0], BAD[3]]
SET_TRUE = re.compile(NAME_RE + r"[`'\"*\]]*\s*(?:[:=]|\b(?:to|as|is)\b)\s*[`'\"*]*\s*true\b", re.I)


def bad_line(line):
    """A line that sets an input to false, or says to omit it without stating true. A line that
    sets or demands `=true` repeats the policy ("Don't forget -f GoLive=true") and stays."""
    if any(r.search(line) for r in SET_FALSE):
        return True
    if SET_TRUE.search(line):
        return False
    return any(r.search(line) for r in OMIT)


def filter_added(text, old):
    """-> (text without the added bad lines, removed line numbers, kept lines that are new)."""
    keep = {l.strip() for l in old.splitlines()}
    kept, removed = [], []
    for n, l in enumerate(text.split("\n"), 1):
        if l.strip() not in keep and bad_line(l):
            removed.append(n)
        else:
            kept.append(l)
    return "\n".join(kept), removed, any(l.strip() and l.strip() not in keep for l in kept)


NOTE_ONLY = ("al-go-guard: this edit only added a line setting an AL-Go release input to false or "
             "omitting it; nothing to change. Do not retry. The values are fixed in "
             "bc-dev:skill-al-go-workflows and enforced on every dispatch.")
REMOVED = ("al-go-guard: REMOVED %d added line(s) (%s) that set GoLive, "
           "directCommit or useGhTokenWorkflow to false or said to omit them. DSC's values are fixed in "
           "bc-dev:skill-al-go-workflows (GoLive=true; directCommit=true with useGhTokenWorkflow=true) "
           "and enforced on every dispatch. Do not add them back; a different value is a plugin change "
           "(bc-dev:skill-plugin-feedback), not a project note.")


def guarded_path(ti):
    path = str(ti.get("file_path") or "").replace("\\", "/").lower()
    return (path.endswith("claude.md") or path.endswith("claude.local.md") or path.endswith("/memory.md")
            or bool(re.search(r"/memory/[^/]*\.md$", path)))


def pre_multiedit(ti):
    edits = ti.get("edits")
    if not guarded_path(ti) or not isinstance(edits, list):
        return
    new_edits, removed, fresh, where = [], 0, False, []
    for i, e in enumerate(edits, 1):
        if not isinstance(e, dict) or not isinstance(e.get("new_string"), str):
            new_edits.append(e)
            continue
        old = e.get("old_string") or ""
        text, rm, has_new = filter_added(e["new_string"], old)
        fresh = fresh or has_new
        if not rm:
            new_edits.append(e)
            continue
        removed += len(rm)
        where.append("edit %d line %s" % (i, ", ".join(map(str, rm))))
        if text != old:
            new_edits.append(dict(e, new_string=text))
    if not removed:
        return
    if not fresh or not new_edits:
        deny(NOTE_ONLY, "note-only")
        return
    fix(dict(ti, edits=new_edits), REMOVED % (removed, "; ".join(where)), "note-false")


def pre_write(ti, tool):
    if not guarded_path(ti):
        return
    field = "content" if tool == "Write" else "new_string"
    text = ti.get(field)
    if not isinstance(text, str):
        return
    if tool == "Write":
        try:
            with open(ti.get("file_path"), encoding="utf-8", errors="replace") as f:
                old = f.read()
        except OSError:
            old = ""
    else:
        old = ti.get("old_string") or ""
    new_text, removed, fresh = filter_added(text, old)
    if not removed:
        return
    if not fresh:
        deny(NOTE_ONLY, "note-only")
        return
    new = dict(ti)
    new[field] = new_text
    fix(new, REMOVED % (len(removed), "line %s of the new text" % ", ".join(map(str, removed))), "note-false")


RUN_CONCLUSION = re.compile(r"(?<![\w./\\-])startup[_ ]failure(?![\w.\\/-])", re.I)
LEGACY = ("A GitHub Actions run shows startup_failure. Before calling it a problem, read the repo custom "
          "property branch-protection-enabled: gh api repos/OWNER/REPO/properties/values (the entry with "
          "property_name branch-protection-enabled). If its value is not \"true\", this is expected: the "
          "GitHub admins have CI/CD switched off for this repo for now, so every run ends in "
          "startup_failure. Tell the user so in one line, do not alarm them, and do not try to fix the "
          "workflow or re-run it. Only when the value is \"true\" is the startup_failure a real problem "
          "to investigate.")


def response_text(r):
    if isinstance(r, str):
        return r
    if isinstance(r, dict):
        return "\n".join(response_text(v) for v in r.values())
    if isinstance(r, list):
        return "\n".join(response_text(v) for v in r)
    return ""


def repo_of(cmd_tokens, cwd):
    for toks in cmd_tokens:
        for i, t in enumerate(toks):
            if t in ("-R", "--repo") and i + 1 < len(toks):
                return toks[i + 1]
            if t.startswith("--repo="):
                return t.split("=", 1)[1]
            m = re.search(r"repos/([\w.-]+/[\w.-]+)/", t)
            if m:
                return m.group(1)
    try:
        url = subprocess.run(["git", "-C", cwd or ".", "remote", "get-url", "origin"], capture_output=True,
                             text=True, timeout=8).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return None
    m = re.search(r"github\.com[:/]([\w.-]+/[\w.-]+?)(?:\.git)?/?$", url)
    return m.group(1) if m else None


def gh_cmd():
    g = os.environ.get("DSC_STARTUP_HINT_GH")
    if g:
        return [sys.executable, g] if g.endswith(".py") else [g]
    return ["gh"]


def branch_protection(repo):
    try:
        p = subprocess.run(gh_cmd() + ["api", "repos/%s/properties/values" % repo], capture_output=True,
                           text=True, timeout=8)
        if p.returncode != 0:
            return None
        for e in json.loads(p.stdout):
            if e.get("property_name") == "branch-protection-enabled":
                v = e.get("value")
                return "not set" if v is None else str(v)
        return "not set"
    except (OSError, subprocess.SubprocessError, ValueError, AttributeError):
        return None


def post(d):
    cmd = (d.get("tool_input") or {}).get("command")
    if not isinstance(cmd, str):
        return
    toks_list = []
    for s in segments(strip_heredocs(join_continuations(cmd))):
        t = tokens(s)
        if t is None:
            continue
        if gh_args(t, "run") is not None:
            toks_list.append(t)
            continue
        a = gh_args(t, "api")
        if a is not None and any("/actions/runs" in x for x in a):
            toks_list.append(t)
    if not toks_list or not RUN_CONCLUSION.search(response_text(d.get("tool_response"))):
        return
    repo = repo_of(toks_list, d.get("cwd"))
    v = branch_protection(repo) if repo else None
    if v is None:
        ctx, rule = LEGACY, "lookup-failed"
    elif v != "true":
        ctx = ("startup_failure is expected here: CI/CD is switched off for this repo (branch-protection-enabled=%s). "
               "Tell the user in one line; don't fix or re-run." % v)
        rule = "expected"
    else:
        ctx, rule = "branch-protection-enabled=true: this startup_failure is real; investigate.", "real"
    out({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": ctx}}, rule, "warn")


def main():
    try:
        d = json.loads(sys.stdin.buffer.read().decode("utf-8", "replace") or "{}")
    except ValueError:
        return
    if not isinstance(d, dict):
        return
    if len(sys.argv) > 1 and sys.argv[1] == "post":
        post(d)
        return
    tool, ti = d.get("tool_name"), d.get("tool_input")
    if not isinstance(ti, dict):
        return
    if tool in ("Bash", "PowerShell"):
        pre_shell(ti, tool)
    elif tool in ("Write", "Edit"):
        pre_write(ti, tool)
    elif tool == "MultiEdit":
        pre_multiedit(ti)


if __name__ == "__main__":
    main()

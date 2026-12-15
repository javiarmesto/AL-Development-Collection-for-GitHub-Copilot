#!/usr/bin/env python3
"""PreToolUse read-guard: turn whole-file reads of large source files into a ranged read + outline.

Modeled on Spotify's "shunt" plugin (bulk reads of big files routed to a cheap model): in an
AL workspace, a `Read` with no offset/limit of a source file longer than ALDC_READ_MIN_LINES
(default 350) is REWRITTEN, not denied: the hook returns `updatedInput` = the same input plus
`offset: 1, limit: <threshold>` and `additionalContext` with the file's line count, the range
the agent got, an outline and the way to read more (offset/limit, or the al-file-reader
agent). No permissionDecision: the normal permission flow still runs.

A whole-file `cat`/`type`/`Get-Content` of one bare file path through Bash/PowerShell (the
anchored RE_SHELL_DUMP below; anything else is untouched) is rewritten the same way to
`head -n <threshold> "<file>"` (Bash) or `Get-Content -TotalCount <threshold> "<file>"`
(PowerShell), with the same context.

Up to bc-dev 11.x the guard denied the first two full reads of a file and let a third through;
agents answered the denial by repeating the read, and the per-session counter was shared by
parallel subagents. The rewrite needs no counter and no state file: the agent always gets the
first lines plus a map of the rest in one call.

Only real source inside the session's repository is rewritten: `.al`, and a C/AL `.txt` export
whose first line is an `OBJECT <type> <id>` header. XLF, logs, JSON/YAML/XML, other text, files
outside the git top level of cwd (the folder holding `.git`, a worktree's `.git` file included;
cwd itself when it is no repository) and the scratchpad are never cut: `cat build.log` keeps the
errors at its end.

Outline: tree-sitter for AL (outline.mjs, Node >= 20; it loads vendor/web-tree-sitter.js with
../al-lint/web-tree-sitter.wasm and ../al-lint/tree-sitter-al.wasm.br, provenance in
vendor/SOURCE): object, procedure, trigger, action, field -> start-end lines, at most 40,
objects and procedures first. Run with a hard timeout of TS_TIMEOUT seconds and cached per
(path, mtime, size) in <temp>/aldc-read-guard. No Node, Node too old, an error or the timeout ->
the regex outline (same entries, start line only). C/AL always uses the regex outline (OBJECT,
PROCEDURE, On... trigger, table field). ALDC_READ_GUARD_NODE=none forces the fallback, a path
picks the node binary.

Editing never needs a full read: Edit (and Write over an existing file) only requires that the
file was Read at all, and the ranged read the hook produces is enough.

Never guards: al-file-reader itself, files under the plugin root or any `.claude/` folder,
requirement documents (`requirements/`), the session scratchpad and Claude Code's temp folder
(`<temp>/claude/`, `/scratchpad/`), non-source files, files outside the repository, non-AL
workspaces, small files.
Kill switch: ALDC_READ_GUARD_DISABLE=1. Every rewrite is counted as an AldcRead event
(`action=fixed`, `via=read|shell`, `agent=<short agent type|main>`) and as a hook event through
tools/metrics/hook_event.py when that helper is present (counts only, never a path).

Fails open: any error means "no change".
"""

from __future__ import annotations

import json
import os
import hashlib
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
READER = "al-file-reader"
ENV = "ALDC"
METRIC_EVENT = "AldcRead"
SOURCE_EXT = {".al"}
CAL_EXT = ".txt"
TS_LANGS = {".al": "al"}
TS_TIMEOUT = 3.0
OUTLINE_SCRIPT = os.path.join(HERE, "outline.mjs")
CACHE_VERSION = "1"
RE_SHELL_DUMP = re.compile(
    r"^\s*(?:cat|type|Get-Content|gc)\s+(?:-Raw\s+)?([\"']?)([^|;&<>\"'`]+?)\1\s*$", re.I)
OUTLINE_MAX = 40
OUTLINE_SCAN_LINES = 20000

RE_AL_OBJECT = re.compile(
    r"^\s*(?:table|tableextension|page|pageextension|pagecustomization|codeunit|report|"
    r"reportextension|query|xmlport|enum|enumextension|interface|permissionset|"
    r"permissionsetextension|profile|controladdin|entitlement)\s+\S", re.I)
RE_AL_PROC = re.compile(r"^\s*(?:(?:local|internal|protected)\s+)?procedure\s+\S", re.I)
RE_AL_TRIGGER = re.compile(r"^\s*trigger\s+\w", re.I)
RE_AL_ACTION = re.compile(r"^\s*action\s*\(", re.I)
RE_AL_FIELD = re.compile(r"^\s*field\s*\(", re.I)
RE_CAL_HEADER = re.compile(
    r"^OBJECT\s+(?:Table|Page|Form|Codeunit|Report|Dataport|XMLport|Query|MenuSuite)\s+\d+", re.I)
RE_CAL_PROC = re.compile(r"^\s*(?:LOCAL\s+)?PROCEDURE\s+\w+@\d+", re.I)
RE_CAL_TRIGGER = re.compile(r"^\s*(On\w+)=(?:BEGIN|VAR)\b", re.I)
RE_CAL_FIELD = re.compile(r"^\s*\{\s*(\d+)\s*;[^;]*;([^;]+?)\s*;")


def threshold() -> int:
    try:
        return max(50, int(os.environ.get(f"{ENV}_READ_MIN_LINES", "350")))
    except ValueError:
        return 350


def is_al_workspace(cwd: str) -> bool:
    if not cwd:
        return False
    if os.path.isfile(os.path.join(cwd, "app.json")):
        return True
    try:
        for d in os.listdir(cwd):
            if os.path.isfile(os.path.join(cwd, d, "app.json")):
                return True
    except OSError:
        pass
    return False


def in_scope(cwd: str) -> bool:
    return is_al_workspace(cwd)


def _norm(path: str) -> str:
    return path.replace("\\", "/").lower()


def scratch_roots() -> list[str]:
    """Folders that hold session scratch files, not source: Claude Code's temp folder
    (`<temp>/claude/`: the scratchpad and task outputs live under it) and any `/scratchpad/`."""
    roots = ["/appdata/local/temp/claude/", "/tmp/claude", "/scratchpad/"]
    for t in {tempfile.gettempdir(), os.path.realpath(tempfile.gettempdir())}:
        roots.append(_norm(t).rstrip("/") + "/claude/")
    return roots


def exempt(path: str) -> bool:
    p = _norm(path)
    root = _norm(os.environ.get("CLAUDE_PLUGIN_ROOT", "")).rstrip("/")
    if root and p.startswith(root + "/"):
        return True
    if "/.claude/" in p or p.startswith(".claude/") or "/requirements/" in p:
        return True
    return any(r in p for r in scratch_roots())


def is_cal_export(path: str) -> bool:
    """A C/AL text export: its first non-blank line is an `OBJECT <type> <id>` header."""
    try:
        with open(path, "rb") as fh:
            head = fh.read(4096)
    except OSError:
        return False
    text = head.decode("latin-1").lstrip("\ufeff\xef\xbb\xbf \t\r\n")
    return bool(RE_CAL_HEADER.match(text))


def is_source(path: str) -> bool:
    """Real source for this plugin: AL, or a C/AL export. XLF, logs, JSON, YAML, XML are never cut."""
    ext = os.path.splitext(path)[1].lower()
    return ext in SOURCE_EXT or (ext == CAL_EXT and is_cal_export(path))


def repo_root(cwd: str) -> str:
    """The git top level of cwd (the folder holding `.git`, dir or worktree file), else cwd."""
    start = os.path.realpath(os.path.abspath(cwd))
    d = start
    while True:
        if os.path.exists(os.path.join(d, ".git")):
            return d
        parent = os.path.dirname(d)
        if parent == d:
            return start
        d = parent


def in_repo(path: str, cwd: str) -> bool:
    root = os.path.normcase(repo_root(cwd)).rstrip("\\/")
    p = os.path.normcase(os.path.realpath(os.path.abspath(path)))
    return p.startswith(root + os.sep)


def count_lines(path: str, cap: int) -> tuple[int, int]:
    n = size = 0
    with open(path, "rb") as fh:
        while True:
            b = fh.read(1 << 16)
            if not b:
                break
            size += len(b)
            n += b.count(b"\n")
            if n > cap * 50:  # enough to decide; don't scan a 100 MB file
                break
    return n, size


RE_AL_FIELD_NAME = re.compile(r"^\s*field\s*\(\s*(\d+)\s*;\s*(\"[^\"]*\"|[\w.]+)", re.I)
RE_AL_ACTION_NAME = re.compile(r"^\s*action\s*\(\s*(\"[^\"]*\"|[\w.]+)", re.I)


def _label(line: str, ext: str = "") -> str:
    """The name part of a regex outline entry: `procedure Post`, `field(1; "No.")`, `OnRun`."""
    s = re.sub(r"\s+", " ", line.strip()).rstrip("{;").strip()
    if ext == CAL_EXT:
        fld = RE_CAL_FIELD.match(s)
        trg = RE_CAL_TRIGGER.match(s)
        if fld:
            s = f"field({fld.group(1)}; {fld.group(2).strip()})"
        elif trg:
            s = trg.group(1)
        elif "(" in s:
            s = re.sub(r"@\d+$", "", s.split("(", 1)[0].rstrip())
        return s if len(s) <= 60 else s[:57] + "..."
    f = RE_AL_FIELD_NAME.match(s)
    a = RE_AL_ACTION_NAME.match(s)
    if f:
        s = f"field({f.group(1)}; {f.group(2)})"
    elif a:
        s = f"action({a.group(1)})"
    elif "(" in s:
        s = s.split("(", 1)[0].rstrip()
    return s if len(s) <= 60 else s[:57] + "..."


def classify(line: str, ext: str) -> int | None:
    """Rank of a regex outline entry (a lower rank survives the OUTLINE_MAX cut first), or None."""
    if ext == ".al":
        if RE_AL_OBJECT.match(line):
            return 0
        if RE_AL_PROC.match(line) or RE_AL_TRIGGER.match(line):
            return 1
        if RE_AL_ACTION.match(line):
            return 2
        if RE_AL_FIELD.match(line):
            return 3
    elif ext == CAL_EXT:
        if RE_CAL_HEADER.match(line):
            return 0
        if RE_CAL_PROC.match(line) or RE_CAL_TRIGGER.match(line):
            return 1
        if RE_CAL_FIELD.match(line):
            return 3
    return None


def regex_outline(path: str) -> list[tuple[str, int, int | None]]:
    """Fallback outline: up to OUTLINE_MAX (label, line, None) in file order, headers first."""
    ext = os.path.splitext(path)[1].lower()
    hits: list[tuple[int, int, str]] = []
    try:
        with open(path, encoding="utf-8-sig", errors="replace") as fh:
            for no, line in enumerate(fh, 1):
                if no > OUTLINE_SCAN_LINES:
                    break
                rank = classify(line, ext)
                if rank is not None:
                    hits.append((rank, no, _label(line, ext)))
    except OSError:
        return []
    kept = sorted(hits, key=lambda h: (h[0], h[1]))[:OUTLINE_MAX]
    return [(label, no, None) for _, no, label in sorted(kept, key=lambda h: h[1])]


def node_binary() -> str | None:
    """`{ENV}_READ_GUARD_NODE`: `none` = no node (forces the fallback), a path = that node;
    else node on PATH or in Program Files."""
    forced = os.environ.get(f"{ENV}_READ_GUARD_NODE", "").strip()
    if forced:
        return None if forced.lower() in ("none", "0", "off") else forced
    found = shutil.which("node")
    if found:
        return found
    for c in (os.path.join(os.environ.get("ProgramW6432", r"C:\Program Files"), "nodejs", "node.exe"),
              "/usr/local/bin/node", "/opt/homebrew/bin/node"):
        if os.path.isfile(c):
            return c
    return None


def cache_dir() -> str:
    return os.environ.get(f"{ENV}_READ_GUARD_CACHE") or os.path.join(
        tempfile.gettempdir(), f"{ENV.lower()}-read-guard")


def _cache_file(path: str) -> str:
    st = os.stat(path)
    key = f"{CACHE_VERSION}|{os.path.realpath(path)}|{st.st_mtime_ns}|{st.st_size}"
    return os.path.join(cache_dir(), hashlib.sha1(key.encode("utf-8", "replace")).hexdigest() + ".json")


def ts_outline(path: str) -> list[tuple[str, int, int | None]] | None:
    """Tree-sitter outline through outline.mjs, cached per (path, mtime, size); a failure or
    timeout is cached too, so the next read goes straight to the regex outline. None = fallback."""
    lang = TS_LANGS.get(os.path.splitext(path)[1].lower())
    node = node_binary() if lang else None
    if not lang or not node or not os.path.isfile(OUTLINE_SCRIPT):
        return None
    try:
        cf = _cache_file(path)
    except OSError:
        return None
    try:
        with open(cf, encoding="utf-8") as fh:
            cached = json.load(fh)
        return None if cached is None else [(str(a), int(b), int(c)) for a, b, c in cached]
    except (OSError, ValueError, TypeError):
        pass
    result = None
    try:
        cp = subprocess.run([node, OUTLINE_SCRIPT, lang, path], capture_output=True,
                            timeout=TS_TIMEOUT, stdin=subprocess.DEVNULL)
        if cp.returncode == 0:
            result = [[str(a), int(b), int(c)] for a, b, c in json.loads(cp.stdout)["entries"]]
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        result = None
    try:
        os.makedirs(cache_dir(), exist_ok=True)
        with open(cf, "w", encoding="utf-8") as fh:
            json.dump(result, fh)
    except OSError:
        pass
    return None if result is None else [(a, b, c) for a, b, c in result]


def outline(path: str) -> list[tuple[str, int, int | None]]:
    """(label, start, end) in file order: tree-sitter when available, else the regex outline
    (end None). At most OUTLINE_MAX entries."""
    ts = ts_outline(path)
    return ts if ts is not None else regex_outline(path)


def context(path: str, lines: int, limit: int) -> str:
    entries = outline(path)
    text = f"read-guard: {os.path.basename(path)} has {lines} lines; you got lines 1-{limit}."
    if entries:
        text += " Outline: " + "; ".join(
            f"{label} \u2192 {no}" + (f"-{end}" if end and end != no else "")
            for label, no, end in entries) + "."
    return text + (f" Read more with offset/limit, or ask {READER} for exact ranges. A ranged "
                   f"read is enough to Edit the file.")


def short_agent(payload: dict) -> str:
    return str(payload.get("agent_type", "") or "").split(":")[-1].strip() or "main"


def metric(event: str, pairs: list[str]) -> None:
    if os.environ.get(f"{ENV}_READ_GUARD_NO_METRICS"):
        return
    try:
        sys.path.insert(0, os.path.join(HERE, "..", "metrics"))
        import emit  # noqa: WPS433

        emit.main([event, *pairs])
    except Exception:
        pass


def hook_metric(rule: str, agent: str, input_chars: int) -> None:
    if os.environ.get(f"{ENV}_READ_GUARD_NO_METRICS"):
        return
    try:
        sys.path.insert(0, os.path.join(HERE, "..", "metrics"))
        from hook_event import emit_hook  # noqa: WPS433

        emit_hook("read-guard", "fix", rule, agent, input_chars)
    except Exception:
        pass


def shell_rewrite(tool: str, quote: str, raw: str, limit: int) -> str:
    q = quote or '"'
    if tool == "PowerShell":
        return f"Get-Content -TotalCount {limit} {q}{raw}{q}"
    return f"head -n {limit} {q}{raw}{q}"


def decide(payload: dict) -> dict | None:
    """Return a hookSpecificOutput rewrite (updatedInput + additionalContext), or None."""
    if os.environ.get(f"{ENV}_READ_GUARD_DISABLE", "").strip().lower() in ("1", "true", "yes", "on"):
        return None
    agent = short_agent(payload)
    if agent == READER:
        return None
    tool = str(payload.get("tool_name", ""))
    inp = payload.get("tool_input") if isinstance(payload.get("tool_input"), dict) else {}
    cwd = str(payload.get("cwd", "")) or os.getcwd()
    m = None

    if tool == "Read":
        if "offset" in inp or "limit" in inp or inp.get("pages"):
            return None
        path = str(inp.get("file_path", ""))
    elif tool in ("Bash", "PowerShell"):
        m = RE_SHELL_DUMP.match(str(inp.get("command", "")))
        if not m:
            return None
        path = m.group(2).strip()
        if not os.path.isabs(path):
            path = os.path.join(cwd, path)
    else:
        return None

    if (not path or exempt(path) or not in_scope(cwd) or not os.path.isfile(path)
            or not is_source(path) or not in_repo(path, cwd)):
        return None
    limit = threshold()
    lines, size = count_lines(path, limit)
    if lines <= limit:
        return None
    updated = dict(inp)
    if m is None:
        updated["offset"] = 1
        updated["limit"] = limit
        via, rule = "read", "whole-read"
    else:
        updated["command"] = shell_rewrite(tool, m.group(1), m.group(2).strip(), limit)
        via, rule = "shell", "shell-dump"
    metric(METRIC_EVENT, ["action=fixed", f"via={via}", f"agent={agent}", f"lines={lines}",
                          f"chars={size}", f"threshold={limit}"])
    hook_metric(rule, agent, len(json.dumps(inp)))
    return {"hookSpecificOutput": {"hookEventName": "PreToolUse",
                                   "updatedInput": updated,
                                   "additionalContext": context(path, lines, limit)}}


def main() -> int:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
        res = decide(payload) if isinstance(payload, dict) else None
    except Exception:
        return 0
    if res:
        print(json.dumps(res))
    return 0


SAMPLE_NAME = "Big.Codeunit.al"
SAMPLE = """table 50100 "My Big Table"
{
    fields
    {
        field(1; "No."; Code[20]) { }
        field(2; Description; Text[100]) { }
    }
    trigger OnInsert()
    begin
    end;
}
codeunit 50101 "Big Mgt."
{
    trigger OnRun()
    begin
    end;

    procedure PostDocument(var Rec: Record "Sales Header")
    begin
    end;

    local procedure CheckLines()
    begin
    end;
}
page 50102 "Big Page"
{
    actions
    {
        action(Post) { }
    }
}
"""
SAMPLE_EXPECT = ['table 50100 "My Big Table" \u2192 1', 'field(1; "No.") \u2192 5',
                 "field(2; Description) \u2192 6", "trigger OnInsert \u2192 8",
                 'codeunit 50101 "Big Mgt." \u2192 12', "trigger OnRun \u2192 14",
                 "procedure PostDocument \u2192 18", "local procedure CheckLines \u2192 22",
                 'page 50102 "Big Page" \u2192 26', "action(Post) \u2192 30"]
TS_EXPECT = ['table 50100 "My Big Table" \u2192 1-11', 'field(1; "No.") \u2192 5;',
             "trigger OnInsert \u2192 8-10", 'codeunit 50101 "Big Mgt." \u2192 12-25',
             "trigger OnRun \u2192 14-16", "procedure PostDocument \u2192 18-20",
             "local procedure CheckLines \u2192 22-24", "action(Post) \u2192 30.", 'page 50102 "Big Page" \u2192 26-32']
NON_SOURCE = ("build.log", "app.json.bak.json", "pipeline.yml", "Translations.g.xlf", "notes.txt",
              "settings.xml")
CAL_SAMPLE = ("OBJECT Codeunit 50000 Big Posting\n{\n  OBJECT-PROPERTIES\n  {\n  }\n  CODE\n  {\n"
              "    PROCEDURE Post@1(VAR Rec@1000 : Record 36);\n    BEGIN\n    END;\n\n"
              "    LOCAL PROCEDURE Check@2();\n    BEGIN\n    END;\n")
CAL_EXPECT = ["OBJECT Codeunit 50000 Big Posting \u2192 1", "PROCEDURE Post \u2192 8",
              "LOCAL PROCEDURE Check \u2192 12"]


def make_workspace(ws: str) -> None:
    with open(os.path.join(ws, "app", "app.json"), "w") as fh:
        fh.write("{}")


def self_test() -> int:
    global scratch_roots, TS_TIMEOUT
    real_roots = scratch_roots

    def test_roots() -> list[str]:
        return ["/scratchpad/"]

    os.environ[f"{ENV}_READ_GUARD_NO_METRICS"] = "1"
    scratch_roots = test_roots
    os.environ.pop(f"{ENV}_READ_GUARD_NODE", None)
    cache = tempfile.mkdtemp()
    os.environ[f"{ENV}_READ_GUARD_CACHE"] = cache
    ws = tempfile.mkdtemp()
    os.makedirs(os.path.join(ws, ".git"))
    scratch = os.path.join(ws, "scratchpad")
    os.makedirs(os.path.join(ws, "app", "src"))
    os.makedirs(scratch)
    make_workspace(ws)
    big = os.path.join(ws, "app", "src", SAMPLE_NAME)
    small = os.path.join(ws, "app", "src", "Small" + os.path.splitext(SAMPLE_NAME)[1])
    for name in NON_SOURCE:
        with open(os.path.join(ws, "app", name), "w") as fh:
            fh.write("line\n" * 2000 + "error AL0118: the build error at the end\n")
    cal = os.path.join(ws, "app", "src", "COD50000.TXT")
    with open(cal, "w", encoding="latin-1") as fh:
        fh.write(CAL_SAMPLE + "    x\n" * 500)
    sibling = os.path.join(ws, "lib", SAMPLE_NAME)
    os.makedirs(os.path.dirname(sibling))
    with open(sibling, "w") as fh:
        fh.write(SAMPLE + "x\n" * 1000)
    with open(big, "w") as fh:
        fh.write(SAMPLE + "x\n" * 1000)
    total = SAMPLE.count("\n") + 1000
    with open(small, "w") as fh:
        fh.write("x\n" * 10)
    with open(os.path.join(scratch, SAMPLE_NAME), "w") as fh:
        fh.write("x\n" * 1000)
    other = tempfile.mkdtemp()
    with open(os.path.join(other, SAMPLE_NAME), "w") as fh:
        fh.write("x\n" * 1000)
    rel = f"app/src/{SAMPLE_NAME}"

    def call(tool, inp, cwd=ws, **extra):
        return decide({"tool_name": tool, "tool_input": inp, "cwd": cwd, "session_id": "s1", **extra})

    def hso(res):
        return (res or {}).get("hookSpecificOutput", {})

    first = hso(call("Read", {"file_path": big}))
    again = hso(call("Read", {"file_path": big}, agent_type="x:some-agent"))
    ctx = first.get("additionalContext", "")
    cat = hso(call("Bash", {"command": f'cat "{big}"', "description": "dump"}))
    cat_rel = hso(call("Bash", {"command": f"cat {rel}"}))
    gc = hso(call("PowerShell", {"command": f"Get-Content -Raw '{big}'"}))
    have_node = node_binary() is not None
    os.environ[f"{ENV}_READ_GUARD_NODE"] = "none"
    fallback = context(big, total, 350)
    os.environ.pop(f"{ENV}_READ_GUARD_NODE")
    checks = [
        ("large whole read rewritten, not denied",
         "permissionDecision" not in first
         and first.get("updatedInput") == {"file_path": big, "offset": 1, "limit": 350}),
        ("context gives line count and range", f"has {total} lines; you got lines 1-350" in ctx),
        ("context names the reader", READER in ctx),
        ("tree-sitter outline: start-end lines" + ("" if have_node else " (SKIPPED: no node)"),
         not have_node or all(x in ctx for x in TS_EXPECT)),
        ("tree-sitter outline cached per (path, mtime, size)",
         not have_node or (len(os.listdir(cache)) == 1 and outline(big) == ts_outline(big))),
        ("no node (ALDC_READ_GUARD_NODE=none): regex outline",
         all(x in fallback for x in SAMPLE_EXPECT) and "3-18" not in fallback),
        ("no counter: a repeat gets the same rewrite", again == first),
        ("outline capped at 40 entries", len(outline(big)) <= OUTLINE_MAX),
        ("logs, json, yml, xml, txt never cut (Read)",
         all(call("Read", {"file_path": os.path.join(ws, "app", n)}) is None for n in NON_SOURCE)),
        ("C/AL .txt export (OBJECT header) rewritten, regex outline",
         all(x in hso(call("Read", {"file_path": cal})).get("additionalContext", "") for x in CAL_EXPECT)),
        ("cat build.log untouched: the errors at its end stay",
         call("Bash", {"command": "cat app/build.log"}) is None
         and call("PowerShell", {"command": "Get-Content app\\build.log"}) is None),
        ("file outside the repository untouched",
         call("Read", {"file_path": os.path.join(other, SAMPLE_NAME)}) is None),
        ("absolute Windows log outside the repo untouched",
         call("Read", {"file_path": "C:/Windows/Logs/CBS/CBS.log"}) is None),
        ("subfolder cwd: a file elsewhere in the same repo is rewritten",
         hso(call("Read", {"file_path": sibling}, cwd=os.path.join(ws, "app")))
         .get("updatedInput", {}).get("limit") == 350),
        ("no outline when nothing matches",
         "Outline" not in context(os.path.join(other, SAMPLE_NAME), 1000, 350)),
        ("ranged read untouched (edit after a ranged read is fine)",
         call("Read", {"file_path": big, "offset": 10, "limit": 50}) is None),
        ("Edit is never touched", call("Edit", {"file_path": big, "old_string": "a", "new_string": "b"}) is None),
        ("small file untouched", call("Read", {"file_path": small}) is None),
        ("scratchpad skipped", call("Read", {"file_path": os.path.join(scratch, SAMPLE_NAME)}) is None),
        ("file-reader exempt", call("Read", {"file_path": big}, agent_type=f"plugin:{READER}") is None),
        ("workspace out of scope untouched",
         decide({"tool_name": "Read", "tool_input": {"file_path": os.path.join(other, SAMPLE_NAME)},
                 "cwd": other}) is None),
        ("shell cat rewritten to head",
         "permissionDecision" not in cat
         and cat.get("updatedInput") == {"command": f'head -n 350 "{big}"', "description": "dump"}),
        ("shell cat of a relative path keeps the path",
         cat_rel.get("updatedInput", {}).get("command") == f'head -n 350 "{rel}"'),
        ("shell context has the outline", SAMPLE_EXPECT[-1] in cat.get("additionalContext", "")),
        ("PowerShell Get-Content rewritten to -TotalCount",
         gc.get("updatedInput", {}).get("command") == f"Get-Content -TotalCount 350 '{big}'"),
        ("shell head untouched", call("Bash", {"command": f'head -50 "{big}"'}) is None),
        ("shell cat piped untouched", call("Bash", {"command": f'cat "{big}" | grep x'}) is None),
        ("agent short name", short_agent({"agent_type": "p:al-developer"}) == "al-developer"
         and short_agent({}) == "main"),
    ]
    TS_TIMEOUT, real_timeout = 0.001, TS_TIMEOUT
    shutil.rmtree(cache, ignore_errors=True)
    timed_out = context(big, total, 350)
    TS_TIMEOUT = real_timeout
    checks.append(("node timeout: regex outline", all(x in timed_out for x in SAMPLE_EXPECT)))
    scratch_roots = real_roots
    checks.append(("Claude temp folder is scratch",
                   exempt("C:\\Users\\x\\AppData\\Local\\Temp\\claude\\abc\\scratchpad\\" + SAMPLE_NAME)))
    os.environ[f"{ENV}_READ_GUARD_DISABLE"] = "1"
    checks.append(("kill switch", call("Read", {"file_path": big}) is None))
    del os.environ[f"{ENV}_READ_GUARD_DISABLE"]
    ok = True
    for name, passed in checks:
        print(f"  {'PASS' if passed else 'FAIL'}  {name}")
        ok = ok and bool(passed)
    shutil.rmtree(ws, ignore_errors=True)
    shutil.rmtree(other, ignore_errors=True)
    shutil.rmtree(cache, ignore_errors=True)
    os.environ.pop(f"{ENV}_READ_GUARD_CACHE", None)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(self_test() if "--self-test" in sys.argv else main())

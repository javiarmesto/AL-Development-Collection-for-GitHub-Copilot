"""Build the three-client ALDC plugin ZIP locally. Never publish or package credentials."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = "6.3.0"
NAME = f"aldc-{VERSION}"
PACKAGES = {"aldc": "claude-plugin", "aldc-extras": "claude-plugin-extras"}


def load(file):
    return json.loads((ROOT / file).read_text(encoding="utf-8"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def entry(catalog, name):
    matches = [p for p in catalog["plugins"] if p["name"] == name]
    require(len(matches) == 1, f"Expected one catalog entry for {name}")
    return matches[0]


def verify_payload(folder):
    subprocess.run(["node", "-e", "require('./scripts/package-provenance').verify(process.argv[1])",
                    str(folder)], cwd=ROOT, check=True)


def check_extracted(archive):
    """Check the actual download without using a developer's BCQuality installation."""
    with tempfile.TemporaryDirectory() as temp:
        archive.extractall(temp)
        base = Path(temp) / NAME
        # The installed README and the guides shipped in the ZIP must work offline.
        guides = [base / 'README.md', base / 'claude-plugin/README.md', *(base / 'docs').rglob('*.md')]
        for guide in guides:
            for link in re.findall(r'\]\(([^)#?\s]+)', guide.read_text(encoding="utf-8")):
                if link.startswith(("https:", "http:", "mailto:")):
                    continue
                target = (guide.parent / link).resolve()
                require(target.is_relative_to(base.resolve()) and target.exists(), f"Broken ZIP link in {guide.name}: {link}")
        for folder in PACKAGES.values():
            verify_payload(base / folder)
        factory = base / PACKAGES["aldc"] / "tools/factory/factory.js"
        env = dict(os.environ, BCQUALITY_HOME=str(base / "absent-provider"),
                   ALDC_VERIFY_ROOT=str(base / "absent-verify"))
        project = Path(temp) / "project"
        project.mkdir()
        (project / "app.json").write_text(json.dumps({
            "name": "Preview", "application": "29.0.0.0", "idRanges": [{"from": 50000, "to": 50002}]
        }), encoding="utf-8")
        request = project / "proposal.md"
        request.write_text("Evaluate a pending proposal.", encoding="utf-8")
        for client in ("claude", "copilot", "codex"):
            run = subprocess.run(["node", str(factory), "preview", "--step", "probe", "--host",
                                  client, "--project", temp], cwd=temp, env=env, check=True,
                                 capture_output=True, encoding="utf-8", timeout=60)
            result = json.loads(run.stdout)
            require(result["step"] == "probe" and result["result"] == "not-available", client)
            run = subprocess.run(["node", str(factory), "preview", "--step", "proposal", "--host",
                                  client, "--project", str(project), "--request", str(request),
                                  "--out", str(Path(temp) / client), "--through", "environment"],
                                 cwd=temp, env=env, check=True, capture_output=True, encoding="utf-8", timeout=60)
            result = json.loads(run.stdout)
            require(result["completed"] == ["environment"] and result["outcome"] == "paused", client)
            require(not load(result["manifest"])["calls"], f"Unexpected model call for {client}")


def build(output):
    catalog = load(".claude-plugin/marketplace.json")
    copilot = load(".github/plugin/marketplace.json")
    files = {}

    def add(rel):
        source = ROOT / rel
        require(source.resolve().is_relative_to(ROOT) and not source.is_symlink(), rel)
        data = source.read_bytes()
        require(b"\x00" not in data, f"Unexpected binary payload: {rel}")
        files[rel] = data.replace(b"\r\n", b"\n")

    require(catalog["name"] == copilot["name"] == "aldc-marketplace", "Catalog name")
    for name, folder in PACKAGES.items():
        plugin = load(folder + "/.claude-plugin/plugin.json")
        item = entry(catalog, name)
        require(item["source"] == "./" + folder and plugin["name"] == name, name)
        require(plugin["version"] == item["version"] == VERSION, "Version mismatch")
        # Only files covered by the maintained package integrity record can ship.
        verify_payload(ROOT / folder)
        lock = folder + "/provenance.json"
        add(lock)
        for rel in load(lock)["outputs"]:
            add(folder + "/" + rel)
    for client in ("claude", "copilot", "codex"):
        require(f"claude-plugin/tools/factory/hosts/{client}.js" in files, client)
    core = entry(copilot, "aldc")
    require(core["source"] == "./claude-plugin" and core["version"] == VERSION, "Copilot catalog")
    # The repository catalog also serves a standalone legacy package outside this ZIP.
    copilot["plugins"] = [core]
    files[".github/plugin/marketplace.json"] = (json.dumps(copilot, indent=2, ensure_ascii=False) + "\n").encode()
    for rel in [".claude-plugin/marketplace.json", "LICENSE", "CHANGELOG.md", "CHANGELOG-es.md", "docs/aldc-6-3.md",
                "docs/aldc-6-3-es.md", "docs/preview-6-2.md", "docs/preview-6-2-es.md",
                "docs/codex-6-es.md", "docs/cronus-042-regenerado-es.md",
                "docs/control-previo-especificacion-es.md", "docs/control-coherencia-es.md",
                "docs/proposal-assessment.md", "docs/proposal-assessment-es.md",
                "docs/codex-6.md", "docs/two-hosts.md", "docs/migrate-from-5.3.md", "docs/cronus-042-regenerado.md",
                "docs/cronus-042-p2.md", "docs/cronus-042-articulos.md", "docs/evidencia-articulos.md",
                "docs/paridad-cronus-042.md", "docs/coherencia-cronus-042.md", "docs/doctor.md", "docs/doctor-es.md",
                "docs/bcquality.md", "docs/templates/bcquality-provider-contract.md",
                "docs/templates/bcquality-task-context.md",
                "docs/control-previo-especificacion.md", "docs/control-coherencia.md",
                "docs/assets/images/aldc-6-1-es.svg", "docs/assets/images/aldc-editions.svg",
                "docs/assets/images/aldc-6-1-1-proposal.svg", "docs/assets/images/aldc-6-1-1-proposal-es.svg",
                "docs/assets/images/claude-code-install-en.svg", "docs/assets/images/claude-code-install-es.svg",
                "docs/assets/images/aldc-two-hosts.svg", "docs/assets/images/aldc-factory-flow.svg"]:
        add(rel)
    files["README.md"] = (
        f"# ALDC {VERSION}\n\n"
        "[English](docs/aldc-6-3.md) · [Español](docs/aldc-6-3-es.md)\n\n"
        "Claude Code · GitHub Copilot CLI · Codex CLI\n\n"
        "Extract the full archive, including hidden directories. Keep this folder in place. "
        f"Confirm {VERSION} in the selected client before running the factory.\n\n"
        "[Assess a proposal](docs/proposal-assessment.md) · "
        "[Evaluar una propuesta](docs/proposal-assessment-es.md)\n"
    ).encode()
    output.mkdir(parents=True, exist_ok=True)
    target = output / (NAME + ".zip")
    with zipfile.ZipFile(target, "w") as archive:
        for rel, data in sorted(files.items()):
            info = zipfile.ZipInfo(NAME + "/" + rel, (2026, 12, 17, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (0o100755 if rel.endswith(".sh") else 0o100644) << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(target) as archive:
        require(len(archive.namelist()) == len(files) and not archive.testzip(), "ZIP integrity")
        for rel, data in files.items():
            require(archive.read(NAME + "/" + rel) == data, rel)
        check_extracted(archive)
    sha = hashlib.sha256(target.read_bytes()).hexdigest()
    target.with_suffix(".zip.sha256").write_text(f"{sha}  {target.name}\n", encoding="ascii")
    print(f"{target}  {len(files)} files  {sha}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    build(parser.parse_args().out)

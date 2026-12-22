"""MkDocs hook: publish docs/course as it is and pack it for download.

The course is a standalone page. MkDocs would turn its Markdown files into site pages, but the
page and AI agents need the raw text, so mkdocs.yml excludes the folder and this hook copies it.
"""
import os
import shutil
import zipfile
from pathlib import Path


def on_post_build(config, **_):
    source = Path(config["docs_dir"]) / "course"
    target = Path(config["site_dir"]) / "course"
    shutil.copytree(source, target, dirs_exist_ok=True)
    files = sorted(p for p in source.rglob("*") if p.is_file())
    with zipfile.ZipFile(target / "aldc-curso.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for file in files:
            archive.write(file, os.path.join("aldc-curso", file.relative_to(source)))


def on_serve(server, config, **_):
    server.watch(str(Path(config["docs_dir"]) / "course"))
    return server

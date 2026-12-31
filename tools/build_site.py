#!/usr/bin/env python3
"""Build the unified GitHub Pages site:

site/         <- Browser-local Living & Renting Workbench (workbench/)
site/notes/   <- Practical Notes Archive built by MkDocs from book/
site/<slug>/  <- Lightweight redirects from /NN-slug/ to /notes/NN-slug/
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOK_DIR = ROOT / "book"
WORKBENCH_DIR = ROOT / "workbench"
SITE_DIR = ROOT / "site"


def _write_redirects(site_dir: Path) -> int:
    count = 0
    for md in sorted(BOOK_DIR.glob("[0-9][0-9]-*.md")):
        slug = md.stem
        dest = site_dir / slug
        dest.mkdir(parents=True, exist_ok=True)
        target_rel = f"../notes/{slug}/"
        html = (
            "<!doctype html>\n"
            '<html lang="zh-CN">\n'
            "<head>\n"
            '  <meta charset="utf-8">\n'
            f'  <meta http-equiv="refresh" content="0; url={target_rel}">\n'
            f'  <link rel="canonical" href="{target_rel}">\n'
            "  <title>正在跳转到公开笔记…</title>\n"
            "</head>\n"
            "<body>\n"
            f'  <p>页面位于 <a href="{target_rel}">公开笔记</a>。</p>\n'
            "</body>\n"
            "</html>\n"
        )
        (dest / "index.html").write_text(html, encoding="utf-8")
        count += 1
    return count


def _verify_built_site(site_dir: Path) -> None:
    """Fail build if key workbench/notes links or PWA assets are broken."""
    required = [
        site_dir / "index.html",
        site_dir / "calc_core.js",
        site_dir / "app.js",
        site_dir / "app.css",
        site_dir / "manifest.json",
        site_dir / "sw.js",
        site_dir / "notes" / "index.html",
    ]
    missing = [str(p.relative_to(site_dir)) for p in required if not p.exists()]
    if missing:
        raise RuntimeError(f"built site missing required files: {missing}")

    notes_index = (site_dir / "notes" / "index.html").read_text(encoding="utf-8")
    broken_root = (
        'href="https://github.com/zyaochen/programmer-living-guide/tree/main/."'
    )
    if broken_root in notes_index:
        raise RuntimeError(
            "notes/index.html workbench link was rewritten to GitHub repo root"
        )
    if 'href="../"' not in notes_index:
        raise RuntimeError(
            "notes/index.html missing relative link back to workbench ../"
        )


def build_site(site_dir: Path = SITE_DIR) -> None:
    if site_dir.exists():
        shutil.rmtree(site_dir)
    site_dir.mkdir(parents=True, exist_ok=True)

    notes_dir = site_dir / "notes"
    env = os.environ.copy()
    env["NO_MKDOCS_2_WARNING"] = "1"
    subprocess.run(
        [sys.executable, "-m", "mkdocs", "build", "--strict", "-d", str(notes_dir)],
        cwd=ROOT,
        env=env,
        check=True,
    )

    for item in sorted(WORKBENCH_DIR.iterdir()):
        if item.name.startswith("test_"):
            continue
        if item.is_file():
            shutil.copy2(item, site_dir / item.name)
        elif item.is_dir():
            shutil.copytree(item, site_dir / item.name)

    n_redir = _write_redirects(site_dir)
    _verify_built_site(site_dir)
    print(f"BUILT {site_dir} (workbench at /, notes at /notes/, {n_redir} redirects)")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site-dir", type=Path, default=SITE_DIR)
    args = parser.parse_args(argv)
    build_site(args.site_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

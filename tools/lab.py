#!/usr/bin/env python3
"""Run pure-stdlib verification scripts in calc/."""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CALC_DIR = ROOT / "calc"


def available_scripts() -> list[Path]:
    return sorted(CALC_DIR.glob("[0-9][0-9].py"))


def run_script(path: Path, quiet: bool = False) -> tuple[int, str]:
    proc = subprocess.run(
        [sys.executable, str(path)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    out = proc.stdout + proc.stderr
    if not quiet:
        sys.stdout.write(out)
    return proc.returncode, out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--all",
        dest="run_all",
        action="store_true",
        help="run all chapter verification scripts",
    )
    parser.add_argument("targets", nargs="*", help="'list', 'all', or chapter numbers")
    args = parser.parse_args(argv)

    scripts = available_scripts()
    if not args.run_all and (not args.targets or args.targets == ["list"]):
        for p in scripts:
            first_doc = ""
            for line in p.read_text(encoding="utf-8").splitlines()[:5]:
                s = line.strip().strip('"').strip("'")
                if s and not s.startswith("#"):
                    first_doc = s
                    break
            print(f"  {p.stem}  {p.relative_to(ROOT)}  {first_doc}")
        return 0

    selected = (
        scripts
        if args.run_all or args.targets == ["all"]
        else [CALC_DIR / f"{int(t):02d}.py" for t in args.targets]
    )
    rc_all = 0
    for path in selected:
        if not path.exists():
            print(f"MISSING {path}", file=sys.stderr)
            return 1
        print(f"=== {path.relative_to(ROOT)} ===")
        rc, _ = run_script(path)
        if rc != 0:
            rc_all = rc
    return rc_all


if __name__ == "__main__":
    raise SystemExit(main())

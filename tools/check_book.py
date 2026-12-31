#!/usr/bin/env python3
"""Linter for the programmer-living-guide knowledge archive.

Enforces factual archive discipline:
- Heading format `# PREFIX-NN｜Stage｜Title` aligned with book.json
- No AI boilerplate / preachy tone / exclamation marks / local paths
- Inline math written as $`...`$ for KaTeX hook compatibility
- Bidirectional citation reconciliation between body [N] and reference list
- Valid relative links across book/
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOK_DIR = ROOT / "book"
CONFIG_PATH = ROOT / "book.json"

BANNED_PHRASES = (
    "🎯",
    "| 章节 | 回答的核心问题",
    "阅读路径与实证说明",
    "小结：",
    "回到主线",
    "综上所述",
    "显而易见",
    "毋庸置疑",
    "非常重要",
    "切记",
    "一定要记住",
    "千万不要忘记",
    "不难看出",
    "众所周知",
    "遥遥领先",
)

HOME_PATH_RE = re.compile(r"(?:/Users/|/home/|C:\\Users\\)")
BARE_INLINE_MATH_RE = re.compile(r"(?<!\$)\$(?!\$)(?!`)([^$\n]+?)(?<!`)\$(?!\$)")
BODY_CITE_RE = re.compile(r"\[\[(\d+)\]\]|\[\^?(\d+)\](?!\()")
REF_DEF_RE = re.compile(r"^\s*(?:-\s*)?\[(\d+)\]\s+")
MD_LINK_RE = re.compile(r"\[[^\]]*\]\(([^)]+)\)")


def load_config(path: Path = CONFIG_PATH) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def strip_fenced_code(lines: list[str]) -> list[tuple[int, str]]:
    """Return (1-based line_no, text) outside fenced code blocks."""
    out: list[tuple[int, str]] = []
    in_fence = False
    in_math_block = False
    for idx, line in enumerate(lines, 1):
        stripped = line.strip()
        if stripped.startswith("```"):
            in_fence = not in_fence
            continue
        if not in_fence and stripped == "$$":
            in_math_block = not in_math_block
            continue
        if not in_fence and not in_math_block:
            out.append((idx, line))
    return out


def strip_inline_code(line: str) -> str:
    return re.sub(r"`[^`]*`", "", line)


def check_file(path: Path, config: dict) -> list[str]:
    errors: list[str] = []
    text = path.read_text(encoding="utf-8")
    lines = text.splitlines()
    if not lines:
        return ["empty file"]

    prefix = config["prefix"]
    stages = set(config["stages"])
    is_index = path.name == "README.md"

    # 1. H1 check
    h1 = lines[0].strip()
    if is_index:
        expected_h1 = f"# {prefix}-00｜索引｜"
        if not h1.startswith(expected_h1):
            errors.append(f"line 1: index H1 must start with {expected_h1!r}")
    else:
        m_num = re.match(r"^(\d{2})-", path.name)
        if not m_num:
            errors.append(f"filename must start with NN-: {path.name}")
        else:
            num = m_num.group(1)
            m_h1 = re.match(rf"^# {re.escape(prefix)}-(\d{{2}})｜([^｜]+)｜(.+)$", h1)
            if not m_h1:
                errors.append(f"line 1: invalid H1 format {h1!r}")
            else:
                if m_h1.group(1) != num:
                    errors.append(
                        f"line 1: H1 number {m_h1.group(1)} != file number {num}"
                    )
                if m_h1.group(2) not in stages:
                    errors.append(
                        f"line 1: unknown stage {m_h1.group(2)!r}, expected one of {sorted(stages)}"
                    )

    # 2. Content checks outside code blocks
    prose_lines = strip_fenced_code(lines)
    for lineno, raw in prose_lines:
        if HOME_PATH_RE.search(raw):
            errors.append(f"line {lineno}: local home path leaked")
        cleaned = strip_inline_code(raw)
        for phrase in BANNED_PHRASES:
            if phrase in cleaned:
                errors.append(f"line {lineno}: banned AI/preachy phrase {phrase!r}")
        if "！" in cleaned:
            errors.append(f"line {lineno}: avoid full-width exclamation mark '！'")
        # Check inline math written as $...$ instead of $`...`$
        # First mask valid $`...`$ spans before checking bare $...$
        masked = re.sub(r"\$`[^`\n]+`\$", "", raw)
        masked = strip_inline_code(masked)
        if BARE_INLINE_MATH_RE.search(masked):
            errors.append(f"line {lineno}: inline math must be written $`...`$")

        # Check relative markdown links
        for lm in MD_LINK_RE.finditer(raw):
            target = lm.group(1).strip().split("#")[0].split("?")[0]
            if not target or target.startswith(("http://", "https://", "mailto:")):
                continue
            resolved = (path.parent / target).resolve()
            if not resolved.exists():
                errors.append(f"line {lineno}: broken relative link {target!r}")

    if is_index:
        return errors

    # 3. Minimum substantive length
    if len(text) < config.get("min_chars", 2500):
        errors.append(
            f"article too thin ({len(text)} chars < {config.get('min_chars', 2500)})"
        )

    # 4. References reconciliation
    ref_heading_idx = None
    for idx, line in enumerate(lines):
        if re.match(r"^##\s+(?:参考资料|参考文献|参考标准与资料)", line.strip()):
            ref_heading_idx = idx
            break

    if ref_heading_idx is None:
        errors.append("missing '## 参考资料' section")
    else:
        body_lines = strip_fenced_code(lines[:ref_heading_idx])
        ref_lines = lines[ref_heading_idx + 1 :]
        body_cites: set[int] = set()
        for _, bl in body_lines:
            cleaned = strip_inline_code(bl)
            for m in re.finditer(r"\[(\d+)\](?!\()", cleaned):
                body_cites.add(int(m.group(1)))
            for m in re.finditer(r"\[\[(\d+)\]\]\(", cleaned):
                body_cites.add(int(m.group(1)))

        ref_defs: set[int] = set()
        for rl in ref_lines:
            m = REF_DEF_RE.match(rl)
            if m:
                ref_defs.add(int(m.group(1)))

        min_refs = config.get("min_references", 4)
        if len(ref_defs) < min_refs:
            errors.append(f"too few references ({len(ref_defs)} < {min_refs})")
        missing_defs = sorted(body_cites - ref_defs)
        if missing_defs:
            errors.append(f"cited but undefined references: {missing_defs}")
        uncited = sorted(ref_defs - body_cites)
        if uncited:
            errors.append(f"defined but uncited references: {uncited}")

    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="*", type=Path)
    parser.add_argument("--all", action="store_true", help="check all book chapters")
    args = parser.parse_args(argv)

    config = load_config()
    if args.all:
        targets = sorted(BOOK_DIR.glob("[0-9][0-9]-*.md"))
        readme = BOOK_DIR / "README.md"
        if readme.exists():
            targets.append(readme)
        expected = config.get("expected_articles")
        actual = sum(1 for p in targets if p.name != "README.md")
        if expected is not None and actual != expected:
            print(f"FAIL expected {expected} articles, found {actual}", file=sys.stderr)
            return 1
    else:
        targets = args.files

    passed = 0
    for path in targets:
        errs = check_file(path, config)
        rel = path.relative_to(ROOT) if path.is_absolute() else path
        if errs:
            print(f"FAIL {rel}")
            for e in errs:
                print(f"  ERROR {e}")
        else:
            print(f"OK   {rel}")
            passed += 1

    print(f"{passed}/{len(targets)} files pass")
    return 0 if passed == len(targets) else 1


if __name__ == "__main__":
    raise SystemExit(main())

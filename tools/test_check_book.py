"""Unit tests for tools/check_book.py."""

import tempfile
import unittest
from pathlib import Path

import check_book

SAMPLE_CONFIG = {
    "prefix": "LIVE",
    "stages": ["看房合租与租约底线"],
    "expected_articles": 1,
    "min_chars": 80,
    "min_references": 1,
}


class CheckBookTests(unittest.TestCase):
    def _write(self, name: str, content: str) -> Path:
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        p = Path(td.name) / name
        p.write_text(content, encoding="utf-8")
        return p

    def test_valid_article_passes(self):
        md = (
            "# LIVE-01｜看房合租与租约底线｜测试标题\n\n"
            "这是客观陈述的正文内容，包含行内公式 $`P = U \\cdot I`$ 与引用 [1]。"
            "补充足够字数以达到最小长度校验门槛，确保归档内容具备明确定义与边界条件。\n\n"
            "## 参考资料\n\n"
            "- [1] GB 50034-2024.\n"
        )
        p = self._write("01-test.md", md)
        self.assertEqual(check_book.check_file(p, SAMPLE_CONFIG), [])

    def test_banned_phrase_and_bare_math_fail(self):
        md = (
            "# LIVE-01｜看房合租与租约底线｜测试标题\n\n"
            "切记，行内公式 $x+1$ 显而易见！引用 [1]。"
            "补充足够字数以通过长度测试并触发禁用词与公式检查。\n\n"
            "## 参考资料\n\n"
            "- [1] Ref.\n"
        )
        p = self._write("01-test.md", md)
        errs = "\n".join(check_book.check_file(p, SAMPLE_CONFIG))
        self.assertIn("banned AI/preachy phrase", errs)
        self.assertIn("inline math must be written", errs)
        self.assertIn("exclamation mark", errs)

    def test_citation_mismatch_fails(self):
        md = (
            "# LIVE-01｜看房合租与租约底线｜测试标题\n\n"
            "正文引用了不存在的编号 [2]，而文末定义的第一条从未在正文中出现，同时补足字数通过长度检查。\n\n"
            "## 参考资料\n\n"
            "- [1] Unused ref.\n"
        )
        p = self._write("01-test.md", md)
        errs = "\n".join(check_book.check_file(p, SAMPLE_CONFIG))
        self.assertIn("cited but undefined", errs)
        self.assertIn("defined but uncited", errs)


if __name__ == "__main__":
    unittest.main()

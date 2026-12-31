"""Unit tests for calc/ scripts and tools/lab.py."""

import ast
import sys
import unittest

import lab

STDLIB = getattr(sys, "stdlib_module_names", None)
FALLBACK_ALLOWED = {
    "__future__",
    "argparse",
    "base64",
    "collections",
    "dataclasses",
    "datetime",
    "fractions",
    "hashlib",
    "hmac",
    "html",
    "http",
    "io",
    "ipaddress",
    "json",
    "math",
    "os",
    "pathlib",
    "pickle",
    "pickletools",
    "random",
    "re",
    "secrets",
    "shlex",
    "sqlite3",
    "statistics",
    "string",
    "struct",
    "subprocess",
    "sys",
    "tempfile",
    "time",
    "typing",
    "urllib",
    "zlib",
}
ALLOWED_IMPORTS = STDLIB if STDLIB is not None else FALLBACK_ALLOWED


class LabTests(unittest.TestCase):
    def test_all_12_calc_scripts_exist_stdlib_only_and_pass(self):
        scripts = lab.available_scripts()
        self.assertEqual(len(scripts), 12, "expected 12 chapter calc scripts")
        self.assertEqual([p.stem for p in scripts], [f"{i:02d}" for i in range(1, 13)])
        for p in scripts:
            tree = ast.parse(p.read_text(encoding="utf-8"), filename=str(p))
            for node in ast.walk(tree):
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        top = alias.name.split(".")[0]
                        self.assertIn(
                            top, ALLOWED_IMPORTS, f"{p.name} imports non-stdlib {top!r}"
                        )
                elif (
                    isinstance(node, ast.ImportFrom) and node.module and node.level == 0
                ):
                    top = node.module.split(".")[0]
                    self.assertIn(
                        top, ALLOWED_IMPORTS, f"{p.name} imports non-stdlib {top!r}"
                    )
            rc, out = lab.run_script(p, quiet=True)
            self.assertEqual(rc, 0, f"{p.name} failed:\n{out}")

    def test_lab_cli_accepts_dash_all_flag(self):
        self.assertEqual(lab.main(["list"]), 0)
        self.assertEqual(lab.main(["--all"]), 0)


if __name__ == "__main__":
    unittest.main()

#!/usr/bin/env python3
"""Check that a Worker's vendored kit files match one exact release.

A Worker that vendors worker-meta-kit copies files such as auth.js into its
own src/. This script compares those copies with the SHA-256 values in a
release manifest, so "which version is this Worker on" is a fact and not a
habit.

    python3 verify_vendored.py --manifest worker-meta-kit-2.0.0.release-manifest.json \
        --dir src --file auth.js --file cors.js

Exit 0 when every named file is byte-identical to the release, 1 otherwise.
Files are matched by base name against the manifest's src/ entries.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path


def load_expected(manifest_path: Path) -> tuple[str, dict[str, str]]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    expected = {
        Path(entry["path"]).name: entry["sha256"]
        for entry in manifest["files"]
        if entry["path"].startswith("src/")
    }
    return manifest["version"], expected


def verify(manifest_path: Path, directory: Path, names: list[str]) -> list[str]:
    version, expected = load_expected(manifest_path)
    problems = []
    for name in names:
        if name not in expected:
            problems.append(f"{name}: not part of release {version}")
            continue
        target = directory / name
        if not target.is_file():
            problems.append(f"{name}: missing from {directory}")
            continue
        actual = hashlib.sha256(target.read_bytes()).hexdigest()
        if actual != expected[name]:
            problems.append(f"{name}: differs from release {version}")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--dir", type=Path, required=True)
    parser.add_argument("--file", action="append", required=True, dest="files")
    args = parser.parse_args()

    problems = verify(args.manifest, args.dir, args.files)
    for line in problems:
        print(line, file=sys.stderr)
    if not problems:
        version, _ = load_expected(args.manifest)
        print(f"ok: {len(args.files)} file(s) match worker-meta-kit {version}")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())

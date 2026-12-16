#!/usr/bin/env python3
"""Build unpacked Firefox and Chrome extensions from shared src/ and manifests/."""

import argparse
import json
import shutil
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT_DIR / "src"
MANIFESTS_DIR = ROOT_DIR / "manifests"
DIST_DIR = ROOT_DIR / "dist"
TARGETS = ("firefox", "chrome")


def verify_manifest_paths(out_dir: Path, manifest: dict) -> None:
    """Verify all local file paths declared in manifest exist in out_dir."""
    paths = []

    for icon_path in manifest.get("icons", {}).values():
        paths.append(icon_path)

    for action_key in ("browser_action", "action"):
        action = manifest.get(action_key, {})
        if "default_popup" in action:
            paths.append(action["default_popup"])
        default_icon = action.get("default_icon")
        if isinstance(default_icon, str):
            paths.append(default_icon)
        elif isinstance(default_icon, dict):
            paths.extend(default_icon.values())

    for cs in manifest.get("content_scripts", []):
        paths.extend(cs.get("css", []))
        paths.extend(cs.get("js", []))

    for rel_path in paths:
        target = (out_dir / rel_path).resolve()
        if not target.is_relative_to(out_dir.resolve()):
            raise ValueError(f"Manifest path escapes extension root: {rel_path}")
        if not target.exists():
            raise FileNotFoundError(f"Missing manifest asset: {target}")


def build_target(target: str) -> Path:
    """Assemble an unpacked extension directory for the given browser target."""
    manifest_src = MANIFESTS_DIR / f"{target}.manifest.json"
    if not manifest_src.exists():
        raise FileNotFoundError(f"Missing manifest: {manifest_src}")

    manifest_data = json.loads(manifest_src.read_text(encoding="utf-8"))
    out_dir = DIST_DIR / target

    if out_dir.exists():
        shutil.rmtree(out_dir)

    shutil.copytree(SRC_DIR, out_dir)
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest_data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    verify_manifest_paths(out_dir, manifest_data)
    return out_dir


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Shopee Radar extensions.")
    parser.add_argument(
        "--target",
        choices=("all", *TARGETS),
        default="all",
        help="Target browser to build (default: all).",
    )
    args = parser.parse_args()

    selected = TARGETS if args.target == "all" else (args.target,)
    for target in selected:
        out_dir = build_target(target)
        print(f"Built {target}: {out_dir}")


if __name__ == "__main__":
    main()

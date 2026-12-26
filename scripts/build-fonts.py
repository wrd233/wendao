#!/usr/bin/env python3
"""Build subsetted mobile-game WOFF2 fonts for 《问鼎长生录》.

Generates three compact static WOFF2 faces from Noto Sans SC / Noto Serif SC variable fonts:
- wendao-ui-medium.woff2 (Noto Sans SC @ wght=530): plump dark-mode mobile UI body face
- wendao-ui-bold.woff2   (Noto Sans SC @ wght=730): crisp buttons, numbers, and emphasis
- wendao-display-bold.woff2 (Noto Serif SC @ wght=820): bold xianxia plaques, realms, seals

Usage:
  FONT_SRC_DIR=/path/to/raw/ttfs python3 scripts/build-fonts.py
"""
from __future__ import annotations

import os
import pathlib
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.subset import Subsetter, Options

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src" / "assets" / "fonts"
SRC_DIR = pathlib.Path(
    os.environ.get(
        "FONT_SRC_DIR",
        "/Users/wangrundong/.gemini/antigravity/brain/f9f1f8d4-97c0-4a92-a309-8a7c28d12bc7/scratch/fonts",
    )
)

EXTRA_SYMBOLS = (
    "·—…「」『』【】《》（）、，。！？：；“”‘’×÷±−→←↑↓★☆◈◇✧◉❖•°%‰"
    "①②③④⑤⑥⑦⑧⑨⑩ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ"
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
    " !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"
)


def collect_repo_chars() -> set[str]:
    chars = set(EXTRA_SYMBOLS)
    paths = [ROOT / "index.html"]
    for folder in (ROOT / "src",):
        for ext in ("*.ts", "*.tsx", "*.css", "*.json"):
            paths.extend(folder.rglob(ext))
    for path in paths:
        if "packet.ts" in path.name or ".test." in path.name:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        chars.update(text)
    return chars


def gb2312_level1_chars() -> set[str]:
    """Return the 3,755 standard GB2312 Level-1 Simplified Chinese characters."""
    out: set[str] = set()
    for high in range(0xB0, 0xD8):
        for low in range(0xA1, 0xFF):
            if high == 0xD7 and low > 0xF9:
                continue
            try:
                ch = bytes([high, low]).decode("gb2312")
                out.add(ch)
            except UnicodeDecodeError:
                pass
    return out


def build_face(src_ttf: pathlib.Path, out_woff2: pathlib.Path, weight: int, charset: set[str]) -> None:
    font = TTFont(str(src_ttf))
    instancer.instantiateVariableFont(font, {"wght": weight}, inplace=True)
    opts = Options()
    opts.flavor = "woff2"
    opts.layout_features = ["tnum", "lnum", "kern", "locl", "ccmp"]
    opts.drop_tables += ["vhea", "vmtx", "VORG"]
    opts.hinting = False
    opts.desubroutinize = False
    subsetter = Subsetter(options=opts)
    subsetter.populate(unicodes=[ord(c) for c in charset if ord(c) >= 0x20])
    subsetter.subset(font)
    out_woff2.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(out_woff2))
    kb = out_woff2.stat().st_size / 1024
    print(f"Built {out_woff2.relative_to(ROOT)} (wght={weight}, {len(charset)} chars) -> {kb:.1f} KB")


def main() -> int:
    sans_ttf = SRC_DIR / "NotoSansSC-VF.ttf"
    serif_ttf = SRC_DIR / "NotoSerifSC-VF.ttf"
    if not sans_ttf.exists() or not serif_ttf.exists():
        print(f"Missing raw TTFs in {SRC_DIR}", file=sys.stderr)
        return 1

    repo_chars = collect_repo_chars()
    # Keep UI fonts crisp and fast: 100% of every character in the game plus punctuation/ASCII.
    # Any rare custom user-entered character cleanly falls back to system PingFang/YaHei sans.
    ui_chars = repo_chars
    display_chars = repo_chars

    print(f"Repo unique chars: {len(repo_chars)}, UI subset: {len(ui_chars)}, Display subset: {len(display_chars)}")
    build_face(sans_ttf, OUT_DIR / "wendao-ui-medium.woff2", 530, ui_chars)
    build_face(sans_ttf, OUT_DIR / "wendao-ui-bold.woff2", 730, ui_chars)
    build_face(serif_ttf, OUT_DIR / "wendao-display-bold.woff2", 820, display_chars)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

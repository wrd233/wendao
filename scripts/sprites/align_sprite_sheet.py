#!/usr/bin/env python3
"""
《问鼎长生录》2×2 四格动作精灵表 & 单帧透明小图 自动抠图与脚底对齐脚本

功能：
1. 自动识别单色幕布背景（支持纯绿 #00FF00、品红 #FF00FF、纯白或自动采样四角）；
2. 外圈 BFS 漫水填充 + 内部纯色镂空清理 + 边缘半透明羽化 + 去溢色（Despill），在深青宣纸底(#092023)下零绿边/零紫边；
3. 自动剥离 AI 偶尔绘制的细分隔线与角落杂点/编号；
4. 对 2×2 四格动作图按统一比例缩放，将脚底锚点精准锁死在每格 y = 92%、下身重心水平居中，彻底消除切帧抖动；
5. 导出高压缩透明通道 WebP，并支持生成深青底色 QA 质检拼版图。

用法示例：
  # 处理单张 2×2 动作表（输出 512×512，每格 256×256）
  python3 scripts/sprites/align_sprite_sheet.py raw.png public/art/enemies/sprites/wolf_stalker.webp --grid 2x2 --cell 256 --chroma magenta

  # 处理单张静态透明物件（1×1，输出 256×256）
  python3 scripts/sprites/align_sprite_sheet.py raw_pillar.png public/art/props/ink_pillar.webp --grid 1x1 --cell 256 --chroma magenta

  # 生成一批输出图的深青底质检预览图
  python3 scripts/sprites/align_sprite_sheet.py --contact-sheet /tmp/qa.png public/art/enemies/sprites/*.webp
"""

from __future__ import annotations

import argparse
import collections
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Literal

import numpy as np
from PIL import Image, ImageDraw

ChromaMode = Literal["auto", "green", "magenta", "white"]


def sample_border_bg(rgb: np.ndarray) -> np.ndarray:
    """采样图像四边外框的中位数 RGB，抗局部边缘污染。"""
    h, w, _ = rgb.shape
    band = max(2, min(8, min(h, w) // 40))
    samples = np.concatenate([
        rgb[:band, :, :].reshape(-1, 3),
        rgb[-band:, :, :].reshape(-1, 3),
        rgb[:, :band, :].reshape(-1, 3),
        rgb[:, -band:, :].reshape(-1, 3),
    ], axis=0)
    return np.median(samples, axis=0).astype(np.float32)


def detect_chroma_mode(bg: np.ndarray, requested: ChromaMode) -> Literal["green", "magenta", "white", "generic"]:
    if requested != "auto":
        return requested
    r, g, b = float(bg[0]), float(bg[1]), float(bg[2])
    if g > 140 and g - max(r, b) > 55:
        return "green"
    if r > 140 and b > 140 and min(r, b) - g > 55:
        return "magenta"
    if r > 225 and g > 225 and b > 225:
        return "white"
    return "generic"


def strip_border_dividers(cell: np.ndarray, bg: np.ndarray, tol: float) -> np.ndarray:
    """清除 AI 偶尔在四格边缘画出的细黑线或灰色分隔框。"""
    out = cell.copy()
    h, w, _ = out.shape
    dist = np.linalg.norm(out.astype(np.float32) - bg, axis=2)
    fg = dist > tol
    margin_y = max(4, int(h * 0.055))
    margin_x = max(4, int(w * 0.055))

    for y in range(margin_y):
        if fg[y].mean() > 0.65:
            out[y, :] = bg.astype(np.uint8)
    for y in range(h - margin_y, h):
        if fg[y].mean() > 0.65:
            out[y, :] = bg.astype(np.uint8)
    for x in range(margin_x):
        if fg[:, x].mean() > 0.65:
            out[:, x] = bg.astype(np.uint8)
    for x in range(w - margin_x, w):
        if fg[:, x].mean() > 0.65:
            out[:, x] = bg.astype(np.uint8)
    return out


def remove_chroma_bg(
    cell_rgb: np.ndarray,
    chroma: ChromaMode = "auto",
    tol: float = 64.0,
    feather: float = 34.0,
) -> np.ndarray:
    """将单格 RGB 转为带干净 Alpha 通道的 RGBA 数组（含去绿/紫溢色与噪点清理）。"""
    bg = sample_border_bg(cell_rgb)
    mode = detect_chroma_mode(bg, chroma)
    cleaned = strip_border_dividers(cell_rgb, bg, tol=min(48.0, tol * 0.75))

    h, w, _ = cleaned.shape
    arr = cleaned.astype(np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # 计算到背景色的综合距离
    euclid = np.linalg.norm(arr - bg, axis=2)
    if mode == "green":
        # 绿幕特征值：绿色远高于红蓝
        dominance = g - np.maximum(r, b)
        is_bg_seed = (euclid <= tol) | ((dominance > 52.0) & (g > 130.0))
        is_interior_key = (dominance > 60.0) & (g > 135.0) & (euclid <= tol + 42.0)
    elif mode == "magenta":
        dominance = np.minimum(r, b) - g
        is_bg_seed = (euclid <= tol) | ((dominance > 52.0) & (r > 130.0) & (b > 130.0))
        is_interior_key = (dominance > 60.0) & (r > 135.0) & (b > 135.0) & (euclid <= tol + 42.0)
    elif mode == "white":
        sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
        is_bg_seed = (euclid <= tol * 0.78) & (sat < 26.0)
        is_interior_key = (euclid <= tol * 0.5) & (sat < 14.0) & (np.minimum(np.minimum(r, g), b) > 238.0)
    else:
        is_bg_seed = euclid <= tol
        is_interior_key = euclid <= tol * 0.6

    # 1) 从四边外框做 BFS 漫水填充，精准标记外部背景
    visited = np.zeros((h, w), dtype=bool)
    queue: collections.deque[tuple[int, int]] = collections.deque()

    for x in range(w):
        if is_bg_seed[0, x] and not visited[0, x]:
            visited[0, x] = True
            queue.append((0, x))
        if is_bg_seed[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            queue.append((h - 1, x))
    for y in range(1, h - 1):
        if is_bg_seed[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            queue.append((y, 0))
        if is_bg_seed[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            queue.append((y, w - 1))

    while queue:
        cy, cx = queue.popleft()
        if cy > 0 and not visited[cy - 1, cx] and is_bg_seed[cy - 1, cx]:
            visited[cy - 1, cx] = True
            queue.append((cy - 1, cx))
        if cy + 1 < h and not visited[cy + 1, cx] and is_bg_seed[cy + 1, cx]:
            visited[cy + 1, cx] = True
            queue.append((cy + 1, cx))
        if cx > 0 and not visited[cy, cx - 1] and is_bg_seed[cy, cx - 1]:
            visited[cy, cx - 1] = True
            queue.append((cy, cx - 1))
        if cx + 1 < w and not visited[cy, cx + 1] and is_bg_seed[cy, cx + 1]:
            visited[cy, cx + 1] = True
            queue.append((cy, cx + 1))

    # 2) 合并内部纯幕布镂空（如两腿之间、弓弦内侧的封闭纯幕布孔洞）
    bg_mask = visited | is_interior_key

    # 3) 计算边缘 3px 过渡带做柔和抗锯齿羽化与去溢色（清除 JPG 压缩导致的 3px 幕布微溢色）
    def dilate_once(m: np.ndarray) -> np.ndarray:
        d = m.copy()
        d[1:, :] |= m[:-1, :]
        d[:-1, :] |= m[1:, :]
        d[:, 1:] |= m[:, :-1]
        d[:, :-1] |= m[:, 1:]
        return d

    dilated1 = dilate_once(bg_mask)
    dilated2 = dilate_once(dilated1)
    dilated3 = dilate_once(dilated2)

    fringe = dilated2 & (~bg_mask)
    despill_zone = dilated3 & (~bg_mask)

    alpha = np.where(bg_mask, 0.0, 1.0).astype(np.float32)

    # 在 2px 边缘带上基于色距平滑过渡 Alpha
    if mode == "green":
        edge_metric = np.maximum(0.0, (tol + feather - euclid) / max(1.0, feather))
        spill_ratio = np.clip((g - np.maximum(r, b)) / 95.0, 0.0, 1.0)
        soft_cut = np.maximum(edge_metric, spill_ratio * 0.92)
    elif mode == "magenta":
        edge_metric = np.maximum(0.0, (tol + feather - euclid) / max(1.0, feather))
        spill_ratio = np.clip((np.minimum(r, b) - g) / 95.0, 0.0, 1.0)
        soft_cut = np.maximum(edge_metric, spill_ratio * 0.92)
    else:
        soft_cut = np.clip((tol + feather - euclid) / max(1.0, feather), 0.0, 1.0)

    alpha = np.where(fringe, np.clip(1.0 - soft_cut, 0.0, 1.0), alpha)

    # 4) 边缘色彩反混（Color Unmixing）+ 3px 溢色钳制（Despill），彻底消灭深色底绿边/紫边
    out_rgb = arr.copy()
    if mode == "green":
        cap_g = np.maximum(out_rgb[:, :, 0], out_rgb[:, :, 2]) + 3.0
        out_rgb[:, :, 1] = np.where(despill_zone, np.minimum(out_rgb[:, :, 1], cap_g), out_rgb[:, :, 1])
    elif mode == "magenta":
        max_rb = np.minimum(out_rgb[:, :, 0], out_rgb[:, :, 2])
        excess = np.maximum(0.0, max_rb - out_rgb[:, :, 1] - 6.0)
        out_rgb[:, :, 0] = np.where(despill_zone, np.maximum(0.0, out_rgb[:, :, 0] - excess * 0.92), out_rgb[:, :, 0])
        out_rgb[:, :, 2] = np.where(despill_zone, np.maximum(0.0, out_rgb[:, :, 2] - excess * 0.92), out_rgb[:, :, 2])
        # 同时清理远离主体但残留纯品红高饱和度的孤立细丝像素（例如 JPG 压缩毛边）
        strong_mag = (max_rb - out_rgb[:, :, 1] > 38.0) & (max_rb > 95.0)
        ex_m = np.maximum(0.0, max_rb - out_rgb[:, :, 1])
        out_rgb[:, :, 0] = np.where(strong_mag, np.maximum(0.0, out_rgb[:, :, 0] - ex_m * 0.85), out_rgb[:, :, 0])
        out_rgb[:, :, 2] = np.where(strong_mag, np.maximum(0.0, out_rgb[:, :, 2] - ex_m * 0.85), out_rgb[:, :, 2])

    # 对半透明像素再做一次前景颜色反混，避免幕布色混入边缘
    semi = fringe & (alpha > 0.04) & (alpha < 0.96)
    safe_a = np.maximum(alpha, 0.32)[:, :, None]
    unmixed = np.clip((out_rgb - (1.0 - alpha[:, :, None]) * bg[None, None, :]) / safe_a, 0.0, 255.0)
    out_rgb = np.where(semi[:, :, None], unmixed, out_rgb)

    # 透明像素置黑（防止 WebP/双线性缩放采样到背景色）
    out_rgb = np.where((alpha <= 0.03)[:, :, None], 0.0, out_rgb)
    alpha = np.where(alpha <= 0.03, 0.0, alpha)

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(np.round(out_rgb), 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(np.round(alpha * 255.0), 0, 255).astype(np.uint8)

    # 5) 连通域清理：过滤零散微尘及 AI 偶尔画在角落的数字/文字标注
    rgba = despeckle_rgba(rgba)
    return rgba


def despeckle_rgba(rgba: np.ndarray) -> np.ndarray:
    """保留主体及其附近浮空武器/特效，剔除角落孤立杂点或极小文字标签。"""
    h, w, _ = rgba.shape
    mask = rgba[:, :, 3] > 28
    if not mask.any():
        return rgba

    labels = np.zeros((h, w), dtype=np.int32)
    comps: list[tuple[int, int, int, int, int, int]] = []  # (label, area, y0, x0, y1, x1)
    cur = 0
    # 降采样 2x 找连通域加速（对 512px 格极快）
    for y in range(h):
        row = mask[y]
        if not row.any():
            continue
        for x in range(w):
            if not row[x] or labels[y, x] != 0:
                continue
            cur += 1
            q = collections.deque([(y, x)])
            labels[y, x] = cur
            area = 0
            y0 = y1 = y
            x0 = x1 = x
            while q:
                cy, cx = q.popleft()
                area += 1
                if cy < y0: y0 = cy
                if cy > y1: y1 = cy
                if cx < x0: x0 = cx
                if cx > x1: x1 = cx
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and labels[ny, nx] == 0:
                        labels[ny, nx] = cur
                        q.append((ny, nx))
            comps.append((cur, area, y0, x0, y1, x1))

    if not comps:
        return rgba

    comps.sort(key=lambda item: item[1], reverse=True)
    main_lbl, main_area, my0, mx0, my1, mx1 = comps[0]
    pad = max(18, int(min(h, w) * 0.08))
    keep = {main_lbl}

    for lbl, area, y0, x0, y1, x1 in comps[1:]:
        # 丢弃极小噪声点
        if area < max(24, int(main_area * 0.002)):
            continue
        # 保留足够大的部件（如悬浮法宝/双刃/分体光环），或靠近主体的部件
        near_main = not (x1 < mx0 - pad or x0 > mx1 + pad or y1 < my0 - pad or y0 > my1 + pad)
        if area >= main_area * 0.035 or near_main:
            # 额外排除贴在极角落的小字（例如 "1", "2", "IDLE"）
            in_corner = (y1 < h * 0.14 and (x1 < w * 0.22 or x0 > w * 0.78)) or (y0 > h * 0.88 and area < main_area * 0.05)
            if not in_corner:
                keep.add(lbl)

    if len(keep) == len(comps):
        return rgba

    out = rgba.copy()
    keep_mask = np.isin(labels, list(keep))
    # 仅清除非保留区域的像素（保留边缘半透明抗锯齿贴着保留区）
    dil = keep_mask.copy()
    dil[1:, :] |= keep_mask[:-1, :]
    dil[:-1, :] |= keep_mask[1:, :]
    dil[:, 1:] |= keep_mask[:, :-1]
    dil[:, :-1] |= keep_mask[:, 1:]
    out[~dil] = 0
    return out


def alpha_bbox(rgba: np.ndarray, threshold: int = 24) -> tuple[int, int, int, int] | None:
    ys, xs = np.where(rgba[:, :, 3] >= threshold)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def lower_body_center_x(cropped: np.ndarray) -> float:
    """以底部 35% 区域（脚部/下摆）的透明权重重心作为水平锚点，确保出剑横劈时脚仍踩在原地。"""
    h, w, _ = cropped.shape
    start_y = int(h * 0.62)
    alpha_band = cropped[start_y:, :, 3].astype(np.float32)
    total = float(alpha_band.sum())
    if total < 10.0:
        alpha_all = cropped[:, :, 3].astype(np.float32)
        total = float(alpha_all.sum())
        if total < 1.0:
            return w * 0.5
        xs = np.arange(w, dtype=np.float32)[None, :]
        return float((alpha_all * xs).sum() / total)
    xs = np.arange(w, dtype=np.float32)[None, :]
    return float((alpha_band * xs).sum() / total)


def save_webp(img: Image.Image, out_path: Path, quality: int = 90) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cwebp = shutil.which("cwebp")
    if cwebp:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = Path(tmp.name)
        try:
            img.save(tmp_path, format="PNG")
            subprocess.run(
                [cwebp, "-quiet", "-q", str(quality), "-alpha_q", "96", "-m", "6", str(tmp_path), "-o", str(out_path)],
                check=True,
            )
            return
        finally:
            if tmp_path.exists():
                tmp_path.unlink()
    img.save(out_path, format="WEBP", quality=quality, method=6)


def process_sheet(
    input_path: Path,
    output_path: Path,
    cols: int,
    rows: int,
    cell_size: int,
    chroma: ChromaMode,
    tol: float,
    feather: float,
    foot_ratio: float,
    trim: float,
    flip_x: bool,
    quality: int,
) -> dict[str, object]:
    src = Image.open(input_path).convert("RGB")
    sw, sh = src.size
    src_arr = np.array(src)

    raw_cells: list[tuple[np.ndarray, tuple[int, int, int, int]]] = []
    cell_w_in = sw / cols
    cell_h_in = sh / rows

    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * cell_w_in))
            x1 = int(round((c + 1) * cell_w_in))
            y0 = int(round(r * cell_h_in))
            y1 = int(round((r + 1) * cell_h_in))
            inset_x = int(round((x1 - x0) * trim))
            inset_y = int(round((y1 - y0) * trim))
            sub = src_arr[y0 + inset_y : y1 - inset_y, x0 + inset_x : x1 - inset_x]
            rgba = remove_chroma_bg(sub, chroma=chroma, tol=tol, feather=feather)
            if flip_x:
                rgba = rgba[:, ::-1, :]
            box = alpha_bbox(rgba)
            if box is None:
                raise RuntimeError(f"单元格 ({c},{r}) 抠图后为空白: {input_path}")
            bx0, by0, bx1, by1 = box
            cropped = rgba[by0:by1, bx0:bx1]
            raw_cells.append((cropped, (bx1 - bx0, by1 - by0, bx0, by0)))

    # 统一四格比例尺，防止 AI 每格轻微大小偏差导致播放抖动
    heights = np.array([item[1][1] for item in raw_cells], dtype=np.float32)
    widths = np.array([item[1][0] for item in raw_cells], dtype=np.float32)
    median_h = float(np.median(heights))
    max_h = float(heights.max())
    max_w = float(widths.max())

    target_max_h = cell_size * 0.83
    target_max_w = cell_size * 0.88
    shared_scale = min(target_max_h / max(1.0, max_h), target_max_w / max(1.0, max_w))

    sheet = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))
    frame_stats = []

    for idx, (cropped, (cw, ch, _, _)) in enumerate(raw_cells):
        col = idx % cols
        row = idx // cols
        # 严格保持四格统一比例尺；仅当某一格明显偏小（AI 画小了 >22%）时温和放大纠偏，绝不把自带特效的格反向放大
        scale = shared_scale
        if rows * cols > 1 and ch < median_h * 0.78:
            boost = min(1.22, (median_h * 0.88) / max(1.0, ch))
            scale = min(shared_scale * boost, target_max_h / max(1.0, ch), target_max_w / max(1.0, cw))

        new_w = max(1, int(round(cw * scale)))
        new_h = max(1, int(round(ch * scale)))
        # 确保绝对不溢出格子边界
        if new_w > cell_size - 8 or new_h > int(cell_size * (foot_ratio - 0.04)):
            clamp_s = min((cell_size - 8) / new_w, int(cell_size * (foot_ratio - 0.04)) / new_h)
            new_w = max(1, int(round(new_w * clamp_s)))
            new_h = max(1, int(round(new_h * clamp_s)))

        pil_crop = Image.fromarray(cropped).resize((new_w, new_h), Image.Resampling.LANCZOS)
        resized_arr = np.array(pil_crop)
        foot_cx = lower_body_center_x(resized_arr)

        paste_x = int(round(cell_size * 0.5 - foot_cx))
        paste_x = max(4, min(cell_size - new_w - 4, paste_x))
        paste_y = int(round(cell_size * foot_ratio - new_h))
        paste_y = max(4, min(cell_size - new_h - 2, paste_y))

        sheet.alpha_composite(pil_crop, (col * cell_size + paste_x, row * cell_size + paste_y))
        frame_stats.append((new_w, new_h))

    save_webp(sheet, output_path, quality=quality)
    kb = output_path.stat().st_size / 1024.0
    return {
        "out": str(output_path),
        "size": f"{sheet.width}x{sheet.height}",
        "kb": round(kb, 1),
        "frames": frame_stats,
    }


def build_contact_sheet(paths: list[Path], out_path: Path, bg_hex: str = "#092023") -> None:
    """把多张已导出的透明 WebP 铺在深青宣纸底上生成质检拼版图（含 y=92% 脚底基线）。"""
    if not paths:
        raise RuntimeError("未传入用于质检拼版的图片路径")
    tile = 260
    pad = 14
    label_h = 24
    cols = min(5, max(1, len(paths)))
    rows = math.ceil(len(paths) / cols)
    w = cols * (tile + pad) + pad
    h = rows * (tile + label_h + pad) + pad

    bg_rgb = tuple(int(bg_hex.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
    canvas = Image.new("RGBA", (w, h), (*bg_rgb, 255))
    draw = ImageDraw.Draw(canvas)

    for idx, p in enumerate(paths):
        col = idx % cols
        row = idx // cols
        x0 = pad + col * (tile + pad)
        y0 = pad + row * (tile + label_h + pad)
        draw.rectangle([x0, y0, x0 + tile, y0 + tile], fill=(*bg_rgb, 255), outline=(90, 130, 128, 255), width=1)
        im = Image.open(p).convert("RGBA")
        im_fit = im.resize((tile, tile), Image.Resampling.LANCZOS)
        canvas.alpha_composite(im_fit, (x0, y0))
        # 画 2x2 中线及脚底 y=92% 参考线
        if im.width == im.height and im.width >= 480:
            half = tile // 2
            draw.line([(x0 + half, y0), (x0 + half, y0 + tile)], fill=(229, 185, 92, 95), width=1)
            draw.line([(x0, y0 + half), (x0 + tile, y0 + half)], fill=(229, 185, 92, 95), width=1)
            for ry in (0, half):
                fy = y0 + ry + int(half * 0.92)
                draw.line([(x0, fy), (x0 + tile, fy)], fill=(242, 106, 91, 135), width=1)
        else:
            fy = y0 + int(tile * 0.92)
            draw.line([(x0, fy), (x0 + tile, fy)], fill=(242, 106, 91, 135), width=1)
        draw.text((x0 + 4, y0 + tile + 5), f"{p.stem} ({p.stat().st_size // 1024}KB)", fill=(240, 232, 208, 255))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out_path, format="PNG")
    print(f"[QA] contact sheet saved -> {out_path} ({len(paths)} items)")


def split_atlas_to_files(
    input_path: Path,
    out_dir: Path,
    names: list[str],
    cols: int,
    rows: int,
    cell_size: int,
    chroma: ChromaMode,
    tol: float,
    feather: float,
    anchor: Literal["center", "foot"],
    foot_ratio: float,
    trim: float,
    flip_x: bool,
    quality: int,
) -> list[dict[str, object]]:
    """将多素材合图（如 2x2 斩击、3x3 弹幕、2x3 道具图标）按网格自动抠图并切分为多个独立透明 WebP。"""
    src = Image.open(input_path).convert("RGB")
    sw, sh = src.size
    src_arr = np.array(src)
    cell_w_in = sw / cols
    cell_h_in = sh / rows
    out_dir.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, object]] = []

    for idx, name in enumerate(names):
        if idx >= cols * rows:
            break
        clean_name = name.strip()
        if not clean_name or clean_name == "_":
            continue
        col = idx % cols
        row = idx // cols
        x0 = int(round(col * cell_w_in))
        x1 = int(round((col + 1) * cell_w_in))
        y0 = int(round(row * cell_h_in))
        y1 = int(round((row + 1) * cell_h_in))
        inset_x = int(round((x1 - x0) * trim))
        inset_y = int(round((y1 - y0) * trim))
        sub = src_arr[y0 + inset_y : y1 - inset_y, x0 + inset_x : x1 - inset_x]
        rgba = remove_chroma_bg(sub, chroma=chroma, tol=tol, feather=feather)
        if flip_x:
            rgba = rgba[:, ::-1, :]
        box = alpha_bbox(rgba)
        if box is None:
            raise RuntimeError(f"合图第 {idx + 1} 格 ({clean_name}) 抠图后为空白: {input_path}")
        bx0, by0, bx1, by1 = box
        cropped = rgba[by0:by1, bx0:bx1]
        cw, ch = bx1 - bx0, by1 - by0
        pad_ratio = 0.86 if anchor == "center" else 0.84
        scale = min((cell_size * pad_ratio) / max(1.0, cw), (cell_size * pad_ratio) / max(1.0, ch))
        new_w = max(1, int(round(cw * scale)))
        new_h = max(1, int(round(ch * scale)))
        pil_crop = Image.fromarray(cropped).resize((new_w, new_h), Image.Resampling.LANCZOS)

        tile = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        if anchor == "foot":
            foot_cx = lower_body_center_x(np.array(pil_crop))
            px = max(4, min(cell_size - new_w - 4, int(round(cell_size * 0.5 - foot_cx))))
            py = max(4, min(cell_size - new_h - 2, int(round(cell_size * foot_ratio - new_h))))
        else:
            px = (cell_size - new_w) // 2
            py = (cell_size - new_h) // 2
        tile.alpha_composite(pil_crop, (px, py))

        out_path = out_dir / (clean_name if clean_name.endswith(".webp") else f"{clean_name}.webp")
        save_webp(tile, out_path, quality=quality)
        results.append({"out": str(out_path), "size": f"{cell_size}x{cell_size}", "kb": round(out_path.stat().st_size / 1024.0, 1)})
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="2x2 四格动作精灵表自动抠图与脚底对齐工具")
    parser.add_argument("inputs", nargs="*", help="输入路径与输出路径（单图模式为 IN OUT；--contact-sheet 模式为多张 WebP）")
    parser.add_argument("--grid", default="2x2", help="网格尺寸，如 2x2 或 1x1（默认 2x2）")
    parser.add_argument("--cell", type=int, default=256, help="输出每格像素尺寸（默认 256 -> 2x2 为 512x512）")
    parser.add_argument("--chroma", default="auto", choices=["auto", "green", "magenta", "white"], help="幕布抠图模式")
    parser.add_argument("--tol", type=float, default=64.0, help="背景色容差（默认 64）")
    parser.add_argument("--feather", type=float, default=34.0, help="边缘羽化带宽（默认 34）")
    parser.add_argument("--foot", type=float, default=0.92, help="脚底锚点垂直比例（默认 0.92）")
    parser.add_argument("--trim", type=float, default=0.022, help="每格内缩裁边比例，过滤网格细线（默认 0.022）")
    parser.add_argument("--flip-x", action="store_true", help="水平镜像翻转（若生图朝左可一键转为朝右）")
    parser.add_argument("--quality", type=int, default=90, help="WebP 输出质量（默认 90）")
    parser.add_argument("--contact-sheet", type=str, default="", help="将传入的图片拼成深青底质检图并保存到指定路径")
    parser.add_argument("--batch", action="store_true", help="批量模式：输入 <in_dir> <out_dir>，自动处理目录内全部 PNG/JPG 为同名 WebP")
    parser.add_argument("--split-names", type=str, default="", help="多素材合图切分模式：逗号分隔各格输出文件名（用 _ 跳过空格），配合 <in_atlas> <out_dir>")
    parser.add_argument("--anchor", default="foot", choices=["foot", "center"], help="合图切分对齐锚点：人物/物件用 foot，特效/图标/武器用 center")
    args = parser.parse_args()

    if args.contact_sheet:
        build_contact_sheet([Path(p) for p in args.inputs], Path(args.contact_sheet))
        return 0

    if len(args.inputs) != 2:
        parser.error("需要两个位置参数：<input_image> <output_webp>（或 --batch / --split-names 模式下的 <in> <out_dir>）")

    cols_s, rows_s = args.grid.lower().split("x")
    cols, rows = int(cols_s), int(rows_s)

    if args.split_names:
        names = [n.strip() for n in args.split_names.split(",") if n.strip()]
        results = split_atlas_to_files(
            input_path=Path(args.inputs[0]),
            out_dir=Path(args.inputs[1]),
            names=names,
            cols=cols,
            rows=rows,
            cell_size=args.cell,
            chroma=args.chroma,
            tol=args.tol,
            feather=args.feather,
            anchor=args.anchor,
            foot_ratio=args.foot,
            trim=args.trim,
            flip_x=args.flip_x,
            quality=args.quality,
        )
        for res in results:
            print(f"[SPLIT OK] {res['out']} | {res['size']} | {res['kb']} KB")
        return 0

    if args.batch:
        in_dir, out_dir = Path(args.inputs[0]), Path(args.inputs[1])
        files = sorted(p for p in in_dir.iterdir() if p.is_file() and p.suffix.lower() in {".png", ".jpg", ".jpeg"})
        if not files:
            raise RuntimeError(f"批量输入目录中未找到 PNG/JPG: {in_dir}")
        for f in files:
            out_file = out_dir / f"{f.stem}.webp"
            res = process_sheet(
                input_path=f,
                output_path=out_file,
                cols=cols,
                rows=rows,
                cell_size=args.cell,
                chroma=args.chroma,
                tol=args.tol,
                feather=args.feather,
                foot_ratio=args.foot,
                trim=args.trim,
                flip_x=args.flip_x,
                quality=args.quality,
            )
            print(f"[OK] {res['out']} | {res['size']} | {res['kb']} KB | frames={res['frames']}")
        return 0

    res = process_sheet(
        input_path=Path(args.inputs[0]),
        output_path=Path(args.inputs[1]),
        cols=cols,
        rows=rows,
        cell_size=args.cell,
        chroma=args.chroma,
        tol=args.tol,
        feather=args.feather,
        foot_ratio=args.foot,
        trim=args.trim,
        flip_x=args.flip_x,
        quality=args.quality,
    )
    print(f"[OK] {res['out']} | {res['size']} | {res['kb']} KB | frames={res['frames']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

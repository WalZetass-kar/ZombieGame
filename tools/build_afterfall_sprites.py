#!/usr/bin/env python3
"""
AFTERFALL Advanced Multi-Directional & Multi-State Sprite Atlas Builder
Driven by aldegad/sprite-gen v4.4.0 CLI (`cutout`, `prepare`, `extract`, `breathe`, `compose-atlas`, `inspect`, `recolor`).

Produces compact, crisp, zero-halo RGBA sprite sheets + canonical `manifest.json` + deterministic recolor variants
covering:
  - Survivors (Male & Female): idle, walk, run, up_idle (rear North view w/ backpack!), up_walk (rear 6f stride!),
    attack (machete cleave), shoot (aim + muzzle flash), dodge (tuck roll dash), interact (craft/build/hammer/loot),
    hurt (knockback stagger), death (full ground collapse).
  - Zombies (Walker, Sprinter, Tanker) & 4 Unique Bosses (Brute, Abomination, Screamer, Stalker):
    idle, walk, run, up_walk (rear North view!), attack (archetype-unique strike VFX!), hurt (stagger/hit reaction),
    death (full topple), plus crawl (ground crawl for injured Walker!).
"""

from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path("/home/walzetass-kar/Documents/ProjectIhwal/ZombieGame")
ART_DIR = Path("/home/walzetass-kar/.gemini/antigravity-cli/brain/07dcbc02-58ba-422e-97e9-ce107a2d0a9b")
RUNS_DIR = ROOT / "tools" / "sprite-gen-runs"
PUBLIC_SPRITES_DIR = ROOT / "public" / "assets" / "sprites"
SPRITE_GEN_BIN = Path.home() / ".agents" / "skills" / "sprite-gen" / ".venv" / "bin" / "sprite-gen"


CHARACTERS = [
    {
        "id": "survivor_male",
        "kind": "survivor",
        "base_src": ART_DIR / "survivor_male_base_raw_1795707322977.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 72,
        "attack_vfx": "machete",
        "walk_style": "human",
        "recolor_targets": ["ranger", "swat", "scavenger", "medic"],
    },
    {
        "id": "survivor_female",
        "kind": "survivor",
        "base_src": ART_DIR / "survivor_female_base_raw_1795707328799.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 72,
        "attack_vfx": "machete",
        "walk_style": "human",
        "recolor_targets": ["ranger", "swat", "scavenger"],
    },
    {
        "id": "zombie_walker",
        "kind": "walker",
        "base_src": ART_DIR / "zombie_walker_base_raw_1795707379482.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 72,
        "attack_vfx": "claw",
        "walk_style": "shamble",
        "recolor_targets": ["toxic", "screamer", "civilian"],
    },
    {
        "id": "zombie_sprinter",
        "kind": "zombie",
        "base_src": ART_DIR / "zombie_sprinter_base_raw_1795707332808.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 72,
        "attack_vfx": "claw_fast",
        "walk_style": "sprint",
        "recolor_targets": [],
    },
    {
        "id": "zombie_tanker",
        "kind": "zombie",
        "base_src": ART_DIR / "zombie_tanker_base_raw_1795707338988.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 88,
        "attack_vfx": "slam",
        "walk_style": "stomp",
        "recolor_targets": ["boss_brute"],
    },
    {
        "id": "boss_abomination",
        "kind": "boss",
        "base_src": ART_DIR / "boss_abomination_base_raw_v2_1795707363317.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 96,
        "attack_vfx": "acid",
        "walk_style": "stomp",
        "recolor_targets": [],
    },
    {
        "id": "boss_screamer",
        "kind": "boss",
        "base_src": ART_DIR / "boss_screamer_base_raw_v2_1795707366331.jpg",
        "chroma_hex": "#00FF00",
        "chroma_rgb": (0, 255, 0),
        "chroma_name": "green",
        "cell_size": 96,
        "attack_vfx": "sonic",
        "walk_style": "hover",
        "recolor_targets": [],
    },
    {
        "id": "boss_stalker",
        "kind": "boss",
        "base_src": ART_DIR / "boss_stalker_base_raw_v2_1795707391085.jpg",
        "chroma_hex": "#FF00FF",
        "chroma_rgb": (255, 0, 255),
        "chroma_name": "magenta",
        "cell_size": 96,
        "attack_vfx": "scythe",
        "walk_style": "stalk",
        "recolor_targets": [],
    },
]


def run_cmd(cmd: list[str], cwd: Path | None = None) -> str:
    proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    return proc.stdout


def tight_crop_rgba(img: Image.Image, max_height: int | None = None) -> Image.Image:
    arr = np.asarray(img.convert("RGBA")).copy()
    alpha = arr[:, :, 3]
    arr[alpha < 48, 3] = 0
    ys, xs = np.where(arr[:, :, 3] > 0)
    if len(xs) == 0:
        return img.convert("RGBA")
    pad = 4
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(arr.shape[1], int(xs.max()) + pad + 1)
    y1 = min(arr.shape[0], int(ys.max()) + pad + 1)
    cropped = Image.fromarray(arr[y0:y1, x0:x1], "RGBA")
    if max_height is not None and cropped.height > max_height:
        new_w = max(8, int(round(cropped.width * (max_height / cropped.height))))
        cropped = cropped.resize((new_w, max_height), resample=Image.Resampling.NEAREST)
    return cropped


def tint_rgba(img: Image.Image, factor: float) -> Image.Image:
    if abs(factor - 1.0) < 0.01:
        return img
    arr = np.asarray(img.convert("RGBA")).astype(np.float32)
    arr[:, :, :3] = np.clip(arr[:, :, :3] * factor, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def extract_survivor_machete_and_clean_legs(
    base_rgba: Image.Image,
) -> tuple[Image.Image, Image.Image, np.ndarray]:
    """
    Separates the diagonal metallic machete blade cleanly from the leg zone on Survivors,
    and inpaints the pants pixels behind the blade so:
      1. The machete NEVER gets sliced in half at the hip during walking/running.
      2. Both legs have 100% clean, unbroken cargo pants behind the swinging weapon.
      3. Rear views can cleanly hide the front-crossing blade.
    Returns (machete_overlay_rgba, clean_legs_base_rgba, blade_mask_bool).
    """
    arr = np.asarray(base_rgba.convert("RGBA")).copy()
    h, w = arr.shape[:2]
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    a = arr[:, :, 3]

    # Diagonal band covering the machete from right hand (0.20w, 0.56h) to blade tip (0.94w, 0.75h)
    yy, xx = np.mgrid[0:h, 0:w]
    t = np.clip((xx - 0.22 * w) / max(1.0, 0.72 * w), 0.0, 1.0)
    line_y = (0.585 + 0.145 * t) * h
    in_band = (
        (yy >= int(h * 0.53))
        & (yy <= int(h * 0.78))
        & (xx >= int(w * 0.18))
        & (np.abs(yy - line_y) <= max(10.0, h * 0.068))
    )

    chroma_diff = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    luma = (r + g + b) / 3.0
    # Metallic gray blade: low chroma difference & brighter than dark slate pants / black boots
    steel_core = in_band & (a > 120) & (chroma_diff <= 24) & (luma >= 92) & (luma <= 235)
    # Also grab protruding blade tip past the leg right edge
    lower_leg_a = a[int(h * 0.76):int(h * 0.90), :] > 100
    leg_xs = np.where(lower_leg_a.any(axis=0))[0]
    right_leg_edge = int(leg_xs.max()) if len(leg_xs) > 0 else int(w * 0.76)
    tip_extra = in_band & (a > 120) & (xx > right_leg_edge + 1)

    seed = (steel_core | tip_extra).astype(np.uint8) * 255
    # Dilate by 2px inside band to capture crisp dark pixel outline around the blade
    dil_img = Image.fromarray(seed, "L").filter(ImageFilter.MaxFilter(5))
    blade_mask = (np.asarray(dil_img) > 128) & in_band & (a > 80)

    # Do NOT erase the character's right hand (warm brown skin at x < 0.34w)
    is_skin = (r > g + 16) & (g > b + 8) & (r > 95)
    blade_mask = blade_mask & (~is_skin)

    # Build machete-only overlay
    machete_arr = np.zeros_like(arr)
    machete_arr[blade_mask] = arr[blade_mask]

    # Build clean base with blade pixels removed & inpainted vertically from surrounding pants
    clean_arr = arr.copy()
    ys_b, xs_b = np.where(blade_mask)
    # Clear blade first
    clean_arr[blade_mask] = 0
    for col in np.unique(xs_b):
        # Only inpaint columns that have pants pixels BOTH above and below the blade
        col_ys = ys_b[xs_b == col]
        y_top = int(col_ys.min())
        y_bot = int(col_ys.max())
        above_y = None
        for sy in range(y_top - 1, max(int(h * 0.48), y_top - 18), -1):
            if clean_arr[sy, col, 3] > 140:
                above_y = sy
                break
        below_y = None
        for sy in range(y_bot + 1, min(h - 1, y_bot + 18)):
            if clean_arr[sy, col, 3] > 140:
                below_y = sy
                break
        if above_y is not None and below_y is not None:
            p_top = clean_arr[above_y, col].astype(np.float32)
            p_bot = clean_arr[below_y, col].astype(np.float32)
            span = max(1, below_y - above_y)
            for sy in col_ys:
                frac = (sy - above_y) / span
                clean_arr[sy, col] = np.clip(p_top * (1.0 - frac) + p_bot * frac, 0, 255).astype(np.uint8)
                clean_arr[sy, col, 3] = 255

    return Image.fromarray(machete_arr, "RGBA"), Image.fromarray(clean_arr, "RGBA"), blade_mask


def synthesize_rear_view_base(base_rgba: Image.Image, kind: str) -> Image.Image:
    """
    Constructs an authentic North/NE/NW rear-facing isometric sprite from the locked base:
      - Samples the character's REAL hair color to cover facial features strictly inside head silhouette alpha.
      - Replaces the front open chest/shirt stripe with the character's REAL jacket back fabric.
      - Removes the front-crossing machete blade so it does not float across the back.
      - Renders a multi-tone pixel-art survival backpack using the character's sampled khaki/tan palette.
    """
    if kind == "survivor":
        _, clean_base, _ = extract_survivor_machete_and_clean_legs(base_rgba)
        out = clean_base.copy()
    else:
        out = base_rgba.copy()

    arr = np.asarray(out).copy()
    h, w = arr.shape[:2]

    ys, xs = np.where(arr[:, :, 3] > 60)
    if len(xs) == 0:
        return out
    y_min, y_max = int(ys.min()), int(ys.max())
    body_h = max(1, y_max - y_min)

    # 1. Head Rear View — sample real hair color & cover ONLY warm face skin pixels inside head silhouette!
    head_y0 = y_min
    head_y1 = y_min + int(body_h * 0.25)
    crown_slice = arr[y_min + 3:y_min + int(body_h * 0.12), :, :]
    crown_mask = (crown_slice[:, :, 3] > 180) & (crown_slice[:, :, :3].mean(axis=2) > 30)
    if crown_mask.any():
        hair_rgb = np.median(crown_slice[crown_mask, :3], axis=0).astype(np.uint8)
    else:
        hair_rgb = np.array([46, 38, 34], dtype=np.uint8)
    # Ensure rear hair stays visibly shaded dark-brown/charcoal (never crushed pure black blob)
    hair_rgb = np.clip(np.maximum(hair_rgb.astype(np.float32), np.array([38, 32, 30])), 0, 255).astype(np.uint8)

    head_region = arr[head_y0:head_y1, :, :].copy()
    hr = head_region[:, :, 0].astype(np.int16)
    hg = head_region[:, :, 1].astype(np.int16)
    hb = head_region[:, :, 2].astype(np.int16)
    ha = head_region[:, :, 3]
    if kind == "survivor":
        # Replace face skin, eyes (white), and facial highlights inside the existing head outline
        is_face = (ha > 140) & (
            ((hr > hg + 10) & (hg > hb + 4) & (hr > 85))
            | ((hr > 190) & (hg > 190) & (hb > 180))
        )
        # Keep bottom neck nape as warm skin (18% bottom of head), cover upper 82% with shaded rear hair
        face_cut = int(head_region.shape[0] * 0.80)
        is_face[face_cut:, :] = False
        f_dil = np.asarray(Image.fromarray((is_face.astype(np.uint8) * 255), "L").filter(ImageFilter.MaxFilter(5))) > 128
        f_dil = f_dil & (ha > 140) & (head_region[:, :, :3].mean(axis=2) > 20)
        f_dil[face_cut:, :] = False
        head_region[f_dil, 0] = hair_rgb[0]
        head_region[f_dil, 1] = hair_rgb[1]
        head_region[f_dil, 2] = hair_rgb[2]
        # Crisp multi-tone pixel hair highlight band across rear crown & gentle midtone shading
        ry, rx = np.where(f_dil)
        if len(rx) > 0:
            y_lo, y_hi = int(ry.min()), int(ry.max())
            span_h = max(1, y_hi - y_lo)
            row_idx = np.arange(head_region.shape[0])[:, None]
            hi_band = f_dil & (row_idx >= y_lo + int(span_h * 0.12)) & (row_idx <= y_lo + int(span_h * 0.36))
            mid_band = f_dil & (row_idx > y_lo + int(span_h * 0.36)) & (row_idx <= y_lo + int(span_h * 0.72))
            head_region[hi_band, :3] = np.clip(hair_rgb.astype(np.float32) * 1.55 + 14, 0, 255).astype(np.uint8)
            head_region[mid_band, :3] = np.clip(hair_rgb.astype(np.float32) * 1.18 + 6, 0, 255).astype(np.uint8)
        arr[head_y0:head_y1, :, :] = head_region
    else:
        # Zombies/Bosses: darken facial eyes/mouth inside head alpha only
        z_eye = (ha > 140) & (head_region[:, :, :3].mean(axis=2) > 95)
        head_region[z_eye, :3] = (head_region[z_eye, :3].astype(np.float32) * 0.58).astype(np.uint8)
        arr[head_y0:head_y1, :, :] = head_region

    out = Image.fromarray(arr, "RGBA")

    # 2. Rear Jacket Back + Shaded Pixel-Art Backpack for Survivors
    if kind == "survivor":
        torso_y0 = y_min + int(body_h * 0.27)
        torso_y1 = y_min + int(body_h * 0.57)
        torso_slice = arr[torso_y0:torso_y1, :, :]
        # Sample real jacket reddish-brown & real backpack tan colors
        tr = torso_slice[:, :, 0].astype(np.int16)
        tg = torso_slice[:, :, 1].astype(np.int16)
        tb = torso_slice[:, :, 2].astype(np.int16)
        ta = torso_slice[:, :, 3]
        jacket_m = (ta > 180) & (tr > tg + 22) & (tr > 85) & (tr < 200)
        j_col = tuple(int(v) for v in np.median(torso_slice[jacket_m, :3], axis=0)) if jacket_m.any() else (126, 48, 36)
        j_sh = tuple(max(12, int(v * 0.72)) for v in j_col)

        pack_m = (ta > 180) & (tr > 105) & (tg > 85) & (tb < 95) & (np.abs(tr - tg) < 42)
        p_mid = tuple(int(v) for v in np.median(torso_slice[pack_m, :3], axis=0)) if pack_m.any() else (142, 118, 76)
        p_hi = tuple(min(240, int(v * 1.22)) for v in p_mid)
        p_sh = tuple(max(16, int(v * 0.70)) for v in p_mid)

        torso_xs = np.where(ta > 80)[1]
        if len(torso_xs) > 10:
            tx0, tx1 = int(torso_xs.min()), int(torso_xs.max())
            tcx = (tx0 + tx1) // 2
            tw = tx1 - tx0
            overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            odraw = ImageDraw.Draw(overlay, "RGBA")
            ow = max(2, w // 56)

            # Cover front dark t-shirt opening with jacket back fabric + center seam
            jb_w = int(tw * 0.42)
            odraw.rectangle([tcx - jb_w // 2, torso_y0, tcx + jb_w // 2, torso_y1], fill=(*j_col, 255))
            odraw.line([(tcx, torso_y0), (tcx, torso_y1)], fill=(*j_sh, 255), width=max(1, ow // 2))

            # Clipped cleanly inside existing torso silhouette
            ov_arr = np.asarray(overlay).copy()
            ov_arr[:, :, 3] = np.minimum(ov_arr[:, :, 3], arr[:, :, 3])
            out.alpha_composite(Image.fromarray(ov_arr, "RGBA"))

            # Crisp multi-tone pixel-art backpack across upper-mid back
            draw = ImageDraw.Draw(out, "RGBA")
            pw = max(14, int(tw * 0.48))
            ph = int((torso_y1 - torso_y0) * 0.82)
            px0 = tcx - pw // 2
            px1 = tcx + pw // 2
            py0 = torso_y0 + int((torso_y1 - torso_y0) * 0.04)
            py1 = py0 + ph

            # Shoulder straps curving over jacket shoulders
            for sx in (px0 + ow, px1 - ow * 3):
                draw.rectangle([sx, torso_y0 - ow * 2, sx + ow * 2, py0 + ow * 2], fill=(*p_sh, 255), outline=(14, 14, 14, 255), width=1)

            # Main backpack body with shaded lower half & crisp pixel outline
            draw.rounded_rectangle([px0, py0, px1, py1], radius=max(4, pw // 5), fill=(*p_mid, 255), outline=(14, 14, 14, 255), width=ow)
            draw.rectangle([px0 + ow, py0 + int(ph * 0.52), px1 - ow, py1 - ow], fill=(*p_sh, 255))
            # Top lid flap (lit highlight)
            flap_y = py0 + int(ph * 0.34)
            draw.rounded_rectangle([px0, py0, px1, flap_y], radius=max(3, pw // 6), fill=(*p_hi, 255), outline=(14, 14, 14, 255), width=ow)
            # Twin strap lines & dark buckles
            for sx in (px0 + int(pw * 0.25), px1 - int(pw * 0.33)):
                draw.rectangle([sx, py0 + ow, sx + max(2, ow + 1), py1 - ow], fill=(*p_sh, 255))
                draw.rectangle([sx - 1, flap_y - ow, sx + max(3, ow + 2), flap_y + max(3, ow * 2)], fill=(36, 32, 28, 255))

    return tint_rgba(out, 0.94)


def rotate_about_pivot(
    part: Image.Image,
    pivot_x: float,
    pivot_y: float,
    angle_deg: float,
) -> tuple[Image.Image, int, int]:
    pw, ph = part.size
    side = int(max(pw, ph) * 2.8) + 24
    cx = side // 2
    cy = side // 2
    box = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    px0 = int(round(cx - pivot_x))
    py0 = int(round(cy - pivot_y))
    box.alpha_composite(part, (px0, py0))
    if abs(angle_deg) > 0.1:
        box = box.rotate(-angle_deg, resample=Image.Resampling.NEAREST, expand=False)
    return box, cx, cy


def build_rig_layers(base_rgba: Image.Image, kind: str, hip_ratio: float = 0.63) -> dict:
    """
    Pre-segments a character cutout into clean anatomical layers:
      - upper_torso: head + torso + arms (with machete kept 100% intact for survivors!)
      - left_thigh, left_shin: 2-joint articulated left leg split cleanly at the knee
      - right_thigh, right_shin: 2-joint articulated right leg split cleanly at the knee
      - front_arm_machete: optional clean machete+hand overlay that swings intact with torso/shoulder
    """
    bw, bh = base_rgba.size
    hip_y = int(bh * hip_ratio)
    upper_overlap = max(8, int(bh * 0.056))
    leg_top_overlap = max(10, int(bh * 0.068))
    leg_y0 = max(0, hip_y - leg_top_overlap)

    if kind == "survivor":
        machete_rgba, clean_base, _ = extract_survivor_machete_and_clean_legs(base_rgba)
        # Upper body keeps torso + full intact machete overlay (never cut off at hip_y!)
        upper_torso = clean_base.crop((0, 0, bw, min(bh, hip_y + upper_overlap)))
        legs_source = clean_base
    else:
        machete_rgba = None
        upper_torso = base_rgba.crop((0, 0, bw, min(bh, hip_y + upper_overlap)))
        legs_source = base_rgba

    legs_crop = legs_source.crop((0, leg_y0, bw, bh))
    legs_arr = np.asarray(legs_crop)
    lh_full = legs_arr.shape[0]
    lower_slice = legs_arr[int(lh_full * 0.42):, :, 3]
    col_mass = (lower_slice > 40).sum(axis=0)
    nz_cols = np.where(col_mass > 0)[0]
    if len(nz_cols) > 6:
        c0, c1 = int(nz_cols[0]), int(nz_cols[-1])
        mid_lo = c0 + int((c1 - c0) * 0.30)
        mid_hi = c0 + int((c1 - c0) * 0.70)
        split_x = (mid_lo + int(np.argmin(col_mass[mid_lo:mid_hi]))) if mid_hi > mid_lo else (c0 + c1) // 2
    else:
        split_x = bw // 2

    left_leg_arr = legs_arr.copy()
    left_leg_arr[:, min(bw, split_x + 2):, :] = 0
    right_leg_arr = legs_arr.copy()
    right_leg_arr[:, :max(0, split_x - 2), :] = 0

    l_nz = np.where(left_leg_arr[:max(8, leg_top_overlap * 2), :, 3] > 40)[1]
    r_nz = np.where(right_leg_arr[:max(8, leg_top_overlap * 2), :, 3] > 40)[1]
    left_hip_x = float(np.median(l_nz)) if len(l_nz) > 0 else bw * 0.42
    right_hip_x = float(np.median(r_nz)) if len(r_nz) > 0 else bw * 0.58

    # Split each leg at the anatomical knee (46% down from hip pivot to boot sole)
    hip_local_y = float(leg_top_overlap)
    knee_local_y = int(round(hip_local_y + (lh_full - hip_local_y) * 0.46))
    knee_pad = max(5, int(lh_full * 0.085))
    thigh_len = max(6.0, float(knee_local_y - hip_local_y))

    def split_thigh_shin(leg_arr: np.ndarray, default_x: float) -> dict:
        thigh_end = min(lh_full, knee_local_y + knee_pad)
        shin_start = max(0, knee_local_y - knee_pad)
        thigh_img = Image.fromarray(leg_arr[:thigh_end, :, :], "RGBA")
        shin_img = Image.fromarray(leg_arr[shin_start:, :, :], "RGBA")
        knee_band = leg_arr[max(0, knee_local_y - 3):min(lh_full, knee_local_y + 4), :, 3]
        kxs = np.where(knee_band > 40)[1]
        knee_x = float(np.median(kxs)) if len(kxs) > 0 else default_x
        # Sample pants tone at knee for seamless joint fill when knee bends deeply
        k_rgb_band = leg_arr[max(0, knee_local_y - 4):min(lh_full, knee_local_y + 4), :, :]
        k_valid = (k_rgb_band[:, :, 3] > 160) & (k_rgb_band[:, :, :3].mean(axis=2) > 25)
        knee_col = tuple(int(v) for v in np.median(k_rgb_band[k_valid, :3], axis=0)) if k_valid.any() else (58, 66, 56)
        return {
            "full": Image.fromarray(leg_arr, "RGBA"),
            "thigh": thigh_img,
            "shin": shin_img,
            "hip_x": default_x,
            "knee_x": knee_x,
            "shin_pivot_y": float(knee_local_y - shin_start),
            "knee_col": knee_col,
        }

    return {
        "bw": bw,
        "bh": bh,
        "hip_y": hip_y,
        "upper_overlap": upper_overlap,
        "hip_local_y": hip_local_y,
        "thigh_len": thigh_len,
        "upper_torso": upper_torso,
        "machete_rgba": machete_rgba,
        "left": split_thigh_shin(left_leg_arr, left_hip_x),
        "right": split_thigh_shin(right_leg_arr, right_hip_x),
    }


def render_2joint_pose(
    rig: dict,
    *,
    upper_rot_deg: float = 0.0,
    upper_dx: float = 0.0,
    upper_dy: float = 0.0,
    left_thigh_deg: float = 0.0,
    left_knee_bend: float = 0.0,
    left_hip_dx: float = 0.0,
    left_hip_dy: float = 0.0,
    right_thigh_deg: float = 0.0,
    right_knee_bend: float = 0.0,
    right_hip_dx: float = 0.0,
    right_hip_dy: float = 0.0,
    front_leg_is_right: bool = True,
    weapon_swing_deg: float = 0.0,
    squash_x: float = 1.0,
    squash_y: float = 1.0,
    whole_rot_deg: float = 0.0,
    lock_to_ground: bool = True,
    ground_offset_y: float = 0.0,
) -> Image.Image:
    """
    Renders a crisp 2-joint articulated pixel-art pose:
      - Thigh rotates around hip; Shin+Boot attaches at exact rotated knee and bends BACKWARD (knee_bend >= 0).
      - Machete overlay pivots smoothly at the front shoulder (ZERO blade slicing!).
      - Optional exact stance-foot grounding aligns the lowest boot sole cleanly onto `base_bottom_y`.
    """
    bw, bh = rig["bw"], rig["bh"]
    hip_y = rig["hip_y"]
    upper_overlap = rig["upper_overlap"]
    hip_local_y = rig["hip_local_y"]
    thigh_len = rig["thigh_len"]

    canvas_w = int(bw * 2.15)
    canvas_h = int(bh * 1.75)
    canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    ox = (canvas_w - bw) // 2
    base_bottom_y = int(canvas_h * 0.86)
    oy = base_bottom_y - bh

    def draw_leg(leg: dict, thigh_deg: float, knee_bend: float, dx_h: float, dy_h: float, shade: float) -> None:
        hx = leg["hip_x"]
        kx = leg["knee_x"]
        # 1. Compute exact knee position after thigh rotation around hip
        rad_t = math.radians(thigh_deg)
        rel_kx = kx - hx
        rel_ky = thigh_len
        # Pillow rotate(-thigh_deg): x' = x*cos - y*sin, y' = x*sin + y*cos
        rot_kx = rel_kx * math.cos(rad_t) - rel_ky * math.sin(rad_t)
        rot_ky = rel_kx * math.sin(rad_t) + rel_ky * math.cos(rad_t)
        hip_cx = ox + hx + dx_h
        hip_cy = oy + hip_y + dy_h
        knee_cx = hip_cx + rot_kx
        knee_cy = hip_cy + rot_ky

        # 2. Render Shin+Boot rotated by (thigh_deg + knee_bend) attached to exact knee joint
        shin_deg = thigh_deg + max(0.0, knee_bend)
        shin_shaded = tint_rgba(leg["shin"], shade)
        s_box, scx, scy = rotate_about_pivot(shin_shaded, kx, leg["shin_pivot_y"], shin_deg)
        canvas.alpha_composite(s_box, (int(round(knee_cx)) - scx, int(round(knee_cy)) - scy))

        # 3. Seamless rounded knee joint patch when bent > 14 deg so outer knee stays crisp
        if knee_bend > 14.0:
            kr = max(4, int(bw * 0.055))
            kdraw = ImageDraw.Draw(canvas, "RGBA")
            kc = tuple(max(8, int(c * shade)) for c in leg["knee_col"])
            kdraw.ellipse(
                [int(round(knee_cx - kr)), int(round(knee_cy - kr)), int(round(knee_cx + kr)), int(round(knee_cy + kr))],
                fill=(*kc, 255),
            )

        # 4. Render Thigh rotated around hip pivot on top of upper shin overlap
        thigh_shaded = tint_rgba(leg["thigh"], shade)
        t_box, tcx, tcy = rotate_about_pivot(thigh_shaded, hx, hip_local_y, thigh_deg)
        canvas.alpha_composite(t_box, (int(round(hip_cx)) - tcx, int(round(hip_cy)) - tcy))

    if front_leg_is_right:
        draw_leg(rig["left"], left_thigh_deg, left_knee_bend, left_hip_dx, left_hip_dy, 0.84)
        draw_leg(rig["right"], right_thigh_deg, right_knee_bend, right_hip_dx, right_hip_dy, 1.03)
    else:
        draw_leg(rig["right"], right_thigh_deg, right_knee_bend, right_hip_dx, right_hip_dy, 0.84)
        draw_leg(rig["left"], left_thigh_deg, left_knee_bend, left_hip_dx, left_hip_dy, 1.03)

    # Render Upper Torso (head + jacket + arms)
    upper_crop = rig["upper_torso"]
    uw, uh = upper_crop.size
    sw = max(8, int(round(uw * squash_x)))
    sh = max(8, int(round(uh * squash_y)))
    upper_scaled = upper_crop.resize((sw, sh), resample=Image.Resampling.NEAREST)

    if abs(upper_rot_deg) > 0.1:
        rot_box, rcx, rcy = rotate_about_pivot(upper_scaled, sw * 0.5, sh - upper_overlap * squash_y, upper_rot_deg)
        tx = ox + bw // 2 + int(round(upper_dx)) - rcx
        ty = oy + hip_y + int(round(upper_dy)) - rcy
        canvas.alpha_composite(rot_box, (tx, ty))
    else:
        ux = ox + (bw - sw) // 2 + int(round(upper_dx))
        uy = oy + (hip_y + upper_overlap - sh) + int(round(upper_dy))
        canvas.alpha_composite(upper_scaled, (ux, uy))

    # Render intact Machete overlay swinging cleanly with front shoulder (ZERO sliced blade!)
    if rig["machete_rgba"] is not None:
        m_img = rig["machete_rgba"]
        sh_x = bw * 0.30
        sh_y = bh * 0.44
        m_rot = upper_rot_deg + weapon_swing_deg
        m_box, mcx, mcy = rotate_about_pivot(m_img, sh_x, sh_y, m_rot)
        mx = ox + int(round(sh_x + upper_dx)) - mcx
        my = oy + int(round(sh_y + upper_dy)) - mcy
        canvas.alpha_composite(m_box, (mx, my))

    if abs(whole_rot_deg) > 0.1:
        rot_box, rcx, rcy = rotate_about_pivot(canvas, canvas_w * 0.5, base_bottom_y, whole_rot_deg)
        cropped = tight_crop_rgba(rot_box)
        out = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        cw, ch = cropped.size
        out.alpha_composite(cropped, ((canvas_w - cw) // 2, max(8, base_bottom_y - ch)))
        return out

    # EXACT STANCE-FOOT GROUNDING:
    # Locks the lowest planted boot pixel onto `base_bottom_y` so feet NEVER hover/float during walking!
    if lock_to_ground:
        c_arr = np.asarray(canvas)
        ys_c = np.where(c_arr[:, :, 3] > 60)[0]
        if len(ys_c) > 0:
            cur_bottom = int(ys_c.max())
            shift_y = int(round((base_bottom_y - cur_bottom) + ground_offset_y))
            if shift_y != 0:
                grounded = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
                grounded.alpha_composite(canvas, (0, shift_y))
                return grounded

    return canvas


def warp_articulated_pose(
    base_rgba: Image.Image,
    *,
    kind: str = "other",
    upper_rot_deg: float = 0.0,
    upper_dx: float = 0.0,
    upper_dy: float = 0.0,
    left_leg_rot: float = 0.0,
    left_leg_dx: float = 0.0,
    left_leg_dy: float = 0.0,
    left_leg_scale_y: float = 1.0,
    right_leg_rot: float = 0.0,
    right_leg_dx: float = 0.0,
    right_leg_dy: float = 0.0,
    right_leg_scale_y: float = 1.0,
    front_leg_is_right: bool = True,
    arm_swing_dx: float = 0.0,
    arm_swing_dy: float = 0.0,
    squash_x: float = 1.0,
    squash_y: float = 1.0,
    whole_rot_deg: float = 0.0,
    hip_ratio: float = 0.63,
) -> Image.Image:
    rig = build_rig_layers(base_rgba, kind=kind, hip_ratio=hip_ratio)
    return render_2joint_pose(
        rig,
        upper_rot_deg=upper_rot_deg,
        upper_dx=upper_dx,
        upper_dy=upper_dy,
        left_thigh_deg=left_leg_rot,
        left_knee_bend=max(0.0, (1.0 - left_leg_scale_y) * 90.0),
        left_hip_dx=left_leg_dx,
        left_hip_dy=left_leg_dy,
        right_thigh_deg=right_leg_rot,
        right_knee_bend=max(0.0, (1.0 - right_leg_scale_y) * 90.0),
        right_hip_dx=right_leg_dx,
        right_hip_dy=right_leg_dy,
        front_leg_is_right=front_leg_is_right,
        weapon_swing_deg=arm_swing_dx * 0.4,
        squash_x=squash_x,
        squash_y=squash_y,
        whole_rot_deg=whole_rot_deg,
        lock_to_ground=True,
    )


def draw_attack_vfx(frame: Image.Image, vfx_kind: str, phase: int) -> Image.Image:
    if phase not in (1, 2, 3):
        return frame
    out = frame.copy()
    w, h = out.size
    draw = ImageDraw.Draw(out, "RGBA")
    cx = int(w * 0.66)
    cy = int(h * 0.50)
    r = int(min(w, h) * 0.24)
    thick = max(6, int(min(w, h) * 0.032))

    if vfx_kind == "machete":
        mcx = int(w * 0.70)
        mcy = int(h * 0.66)
        mr = int(min(w, h) * 0.21)
        if phase == 1:
            draw.arc([mcx - mr, mcy - mr, mcx + mr, mcy + mr], start=285, end=25, fill=(226, 232, 240, 235), width=thick)
        elif phase == 2:
            draw.arc([mcx - mr, mcy - mr, mcx + mr, mcy + mr], start=295, end=65, fill=(255, 255, 255, 255), width=int(thick * 1.35))
            draw.arc([mcx - mr + thick, mcy - mr + thick, mcx + mr - thick, mcy + mr - thick], start=305, end=55, fill=(253, 224, 71, 245), width=max(4, thick // 2))
        elif phase == 3:
            draw.arc([mcx - mr, mcy - mr, mcx + mr, mcy + mr], start=10, end=75, fill=(148, 163, 184, 200), width=max(4, thick // 2))
    elif vfx_kind == "shoot":
        gx = int(w * 0.68)
        gy = int(h * 0.48)
        # Pixel rifle/pistol barrel & muzzle flash
        draw.rectangle([gx - 18, gy - 4, gx + 14, gy + 4], fill=(51, 65, 85, 255), outline=(12, 14, 16, 255), width=2)
        if phase == 1:
            # Bright golden-white muzzle flash star!
            draw.polygon([(gx + 14, gy), (gx + 34, gy - 12), (gx + 26, gy), (gx + 38, gy), (gx + 26, gy + 4), (gx + 32, gy + 14), (gx + 14, gy + 3)], fill=(253, 224, 71, 255))
            draw.ellipse([gx + 14, gy - 5, gx + 26, gy + 5], fill=(255, 255, 255, 255))
        elif phase == 2:
            draw.ellipse([gx + 16, gy - 6, gx + 30, gy + 6], fill=(251, 146, 60, 220))
    elif vfx_kind == "interact":
        # Hammer / tool work spark at hands height
        tx = int(w * 0.66)
        ty = int(h * 0.56)
        draw.line([(tx - 16, ty + 6), (tx + 8, ty - 12)], fill=(146, 64, 14, 255), width=max(4, thick // 2))
        draw.rectangle([tx + 2, ty - 18, tx + 16, ty - 6], fill=(148, 163, 184, 255), outline=(12, 14, 16, 255), width=2)
        if phase == 2:
            for sx, sy in [(18, -14), (24, -4), (16, 4), (10, -22)]:
                draw.rectangle([tx + sx - 3, ty + sy - 3, tx + sx + 3, ty + sy + 3], fill=(253, 224, 71, 255))
    elif vfx_kind in ("claw", "claw_fast", "scythe"):
        col = (220, 38, 38, 250) if vfx_kind != "scythe" else (56, 189, 248, 245)
        core = (254, 202, 202, 255) if vfx_kind != "scythe" else (224, 242, 254, 255)
        if phase in (1, 2):
            for offset in (-thick * 1.4, 0, thick * 1.4):
                ox = int(offset)
                draw.arc([cx - r + ox, cy - r, cx + r + ox, cy + r], start=300, end=55, fill=col, width=max(5, int(thick * 0.75)))
            if phase == 2:
                draw.arc([cx - r, cy - r, cx + r, cy + r], start=310, end=45, fill=core, width=max(3, thick // 3))
    elif vfx_kind == "slam":
        if phase == 2:
            gy = int(h * 0.85)
            draw.ellipse([cx - r, gy - int(r * 0.28), cx + r, gy + int(r * 0.28)], outline=(249, 115, 22, 255), width=thick)
            draw.ellipse([cx - int(r * 0.65), gy - int(r * 0.16), cx + int(r * 0.65), gy + int(r * 0.16)], outline=(254, 240, 138, 255), width=max(4, thick // 2))
        elif phase == 3:
            gy = int(h * 0.85)
            draw.ellipse([cx - int(r * 1.15), gy - int(r * 0.32), cx + int(r * 1.15), gy + int(r * 0.32)], outline=(217, 119, 6, 210), width=max(4, thick // 2))
    elif vfx_kind == "acid":
        if phase in (1, 2):
            for dx, dy, rad in [(0.12, -0.05, 0.055), (0.20, 0.04, 0.045), (0.16, 0.14, 0.038), (0.25, -0.08, 0.032)]:
                px = int(cx + dx * w * (1.0 if phase == 2 else 0.65))
                py = int(cy + dy * h)
                rr = max(6, int(rad * min(w, h)))
                draw.ellipse([px - rr, py - rr, px + rr, py + rr], fill=(132, 204, 22, 245), outline=(20, 83, 45, 255), width=max(3, thick // 3))
    elif vfx_kind == "sonic":
        if phase in (1, 2, 3):
            scale = 0.65 + phase * 0.25
            rx = int(r * 0.8 * scale)
            ry = int(r * 0.8 * scale)
            sx = int(w * 0.62)
            sy = int(h * 0.36)
            draw.arc([sx - rx, sy - ry, sx + rx, sy + ry], start=310, end=50, fill=(192, 132, 252, 245), width=max(5, int(thick * 0.85)))
            draw.arc([sx - int(rx * 0.65), sy - int(ry * 0.65), sx + int(rx * 0.65), sy + int(ry * 0.65)], start=315, end=45, fill=(240, 171, 252, 240), width=max(4, thick // 2))

    return out


def compose_chroma_strip(frames: list[Image.Image], chroma_rgb: tuple[int, int, int]) -> Image.Image:
    fw, fh = frames[0].size
    gap = max(80, int(fw * 0.30))
    margin = max(60, int(fw * 0.20))
    total_w = margin * 2 + fw * len(frames) + gap * (len(frames) - 1)
    total_h = fh + margin * 2
    strip = Image.new("RGB", (total_w, total_h), chroma_rgb)
    for idx, fr in enumerate(frames):
        arr = np.asarray(fr.convert("RGBA")).copy()
        mask = Image.fromarray((arr[:, :, 3] >= 128).astype(np.uint8) * 255, "L")
        rgb = Image.fromarray(arr[:, :, :3], "RGB")
        x = margin + idx * (fw + gap)
        y = margin
        strip.paste(rgb, (x, y), mask)
    return strip


def build_walk_frames(base: Image.Image, style: str, is_run: bool = False, kind: str = "other") -> list[Image.Image]:
    """
    Builds a silky-smooth 8-frame Richard Williams anatomical walk/run cycle:
      Contact R -> Down R -> Passing R -> Up R -> Contact L -> Down L -> Passing L -> Up L
    Uses true 2-joint hip + backward-bending knee kinematics, intact machete swing,
    and exact stance-foot grounding (ZERO flamingo kicks, ZERO sliced weapons, ZERO floating feet!).
    """
    rig = build_rig_layers(base, kind=kind)
    bw, bh = rig["bw"], rig["bh"]

    if style == "hover":
        hover_specs = [
            (-3.0, -0.005, -8, 10, 10, 8),
            (-0.5, -0.030, -4, 14, 14, 10),
            (2.5,  -0.055,  4, 16, -6, 12),
            (4.5,  -0.045, 10, 14, -12, 14),
            (3.0,  -0.020, 12, 12, -10, 12),
            (0.5,   0.000,  6, 10, -4, 10),
            (-2.0,  0.010, -2, 8,   4, 8),
            (-3.5,  0.000, -6, 10,  8, 8),
        ]
        return [
            render_2joint_pose(
                rig,
                upper_rot_deg=u_rot,
                upper_dy=u_dy * bh,
                left_thigh_deg=lt,
                left_knee_bend=lk,
                right_thigh_deg=rt,
                right_knee_bend=rk,
                lock_to_ground=False,
            )
            for (u_rot, u_dy, lt, lk, rt, rk) in hover_specs
        ]

    # Style tuning: RAZOR-SHARP stationary head & upper torso (0 deg torso rotation -> ZERO pixel blur/wobble!)
    # ONLY the 2-joint legs (thigh + backward-bending knee + boot) & weapon hand move smoothly!
    if is_run:
        stride_scale = 1.0 if style == "human" else 0.85 if style == "stomp" else 0.92
        # (r_thigh, r_knee, l_thigh, l_knee, upper_dy_frac, wep_deg, r_front)
        cycle = [
            (-26,  6,  24, 24,  0.006,   6.0, True),   # F0: Contact R
            (-14, 16,  14, 46,  0.014,   8.0, True),   # F1: Down R (rear heel tucks behind!)
            ( -1,  4,  -8, 44,  0.000,   1.0, False),  # F2: Passing R
            ( 16, 14, -26, 14, -0.006,  -6.0, False),  # F3: Up R
            ( 26, 24, -32,  6,  0.006,  -9.0, False),  # F4: Contact L (symmetrical!)
            ( 16, 46, -18, 16,  0.014, -10.0, False),  # F5: Down L
            ( -4, 44,  -3,  4,  0.000,  -1.0, True),   # F6: Passing L
            (-20, 14,  15, 14, -0.006,   4.0, True),   # F7: Up L
        ]
    else:
        stride_scale = 1.0 if style == "human" else 0.82 if style == "stomp" else 0.88 if style == "shamble" else 0.95
        # Ultra-clean 8-frame walk: torso stays 100% upright & crisp (zero wobble/blur!), ONLY legs & boots stride smoothly!
        cycle = [
            (-20,  4,  18, 16,  0.004,   4.0, True),   # F0: Contact R
            (-10, 11,  10, 32,  0.010,   5.0, True),   # F1: Down R
            ( -1,  2,  -7, 30,  0.000,   0.0, False),  # F2: Passing R
            ( 12,  9, -22, 10, -0.004,  -4.0, False),  # F3: Up R
            ( 22, 16, -26,  4,  0.004,  -6.0, False),  # F4: Contact L
            ( 12, 32, -14, 11,  0.010,  -7.0, False),  # F5: Down L
            ( -3, 30,  -2,  2,  0.000,   0.0, True),   # F6: Passing L
            (-16, 10,  11,  9, -0.004,   3.0, True),   # F7: Up L
        ]

    # Center BOTH hip pivots onto the shared pelvis centerline `pelvis_cx` so Left & Right steps are 100% symmetrical!
    l_hx = rig["left"]["hip_x"]
    r_hx = rig["right"]["hip_x"]
    pelvis_cx = (l_hx + r_hx) * 0.5
    depth_sep = max(1.5, min(3.5, abs(r_hx - l_hx) * 0.16))

    frames: list[Image.Image] = []
    for (rt, rk, lt, lk, dy_f, wep_deg, r_front) in cycle:
        r_target_x = pelvis_cx + (depth_sep if rt < lt else -depth_sep)
        l_target_x = pelvis_cx + (depth_sep if lt < rt else -depth_sep)
        r_dx = r_target_x - r_hx
        l_dx = l_target_x - l_hx
        frames.append(
            render_2joint_pose(
                rig,
                upper_rot_deg=0.0,
                upper_dy=dy_f * bh,
                left_thigh_deg=lt * stride_scale,
                left_knee_bend=lk * stride_scale,
                left_hip_dx=l_dx,
                right_thigh_deg=rt * stride_scale,
                right_knee_bend=rk * stride_scale,
                right_hip_dx=r_dx,
                front_leg_is_right=r_front,
                weapon_swing_deg=wep_deg,
                squash_x=1.0,
                squash_y=1.0,
                lock_to_ground=True,
            )
        )
    return frames


def build_attack_frames(base: Image.Image, vfx_kind: str, kind: str = "other") -> list[Image.Image]:
    """
    Crisp Attack Animation: body & legs stay firmly planted & upright (ZERO wild forward/back body wobble!),
    ONLY the weapon arm / machete slashes decisively across the strike arc!
    """
    rig = build_rig_layers(base, kind=kind)
    bw = rig["bw"]
    if kind == "survivor":
        # Pure weapon-arm swing (-52° windup -> +6° strike -> +54° follow-through -> +10° recovery) with steady torso!
        raw_frames = [
            render_2joint_pose(rig, upper_rot_deg=0.0, weapon_swing_deg=-52.0, right_thigh_deg=-6, left_thigh_deg=6, lock_to_ground=True),
            render_2joint_pose(rig, upper_rot_deg=0.0, weapon_swing_deg=8.0, right_thigh_deg=-10, left_thigh_deg=8, lock_to_ground=True),
            render_2joint_pose(rig, upper_rot_deg=0.0, weapon_swing_deg=54.0, right_thigh_deg=-12, left_thigh_deg=10, lock_to_ground=True),
            render_2joint_pose(rig, upper_rot_deg=0.0, weapon_swing_deg=14.0, right_thigh_deg=-5, left_thigh_deg=5, lock_to_ground=True),
        ]
    else:
        # Zombies/Bosses: steady planted stance with crisp claw/slam reach (no violent rocking!)
        raw_frames = [
            render_2joint_pose(rig, upper_rot_deg=-2.5, upper_dx=-bw * 0.015, right_thigh_deg=-4, left_thigh_deg=4, lock_to_ground=True),
            render_2joint_pose(rig, upper_rot_deg=3.5, upper_dx=bw * 0.03, right_thigh_deg=-10, left_thigh_deg=8, lock_to_ground=True),
            render_2joint_pose(rig, upper_rot_deg=5.0, upper_dx=bw * 0.04, right_thigh_deg=-12, left_thigh_deg=10, lock_to_ground=True),
            render_2joint_pose(rig, upper_rot_deg=1.5, upper_dx=bw * 0.01, right_thigh_deg=-4, left_thigh_deg=4, lock_to_ground=True),
        ]
    return [draw_attack_vfx(f, vfx_kind, idx) for idx, f in enumerate(raw_frames)]


def build_shoot_frames(base: Image.Image, kind: str = "other") -> list[Image.Image]:
    bw, bh = base.size
    raw = [
        warp_articulated_pose(base, kind=kind, upper_rot_deg=3.0, right_leg_dx=bw * 0.04, left_leg_dx=-bw * 0.04, squash_y=0.96),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-6.0, upper_dx=-bw * 0.04, right_leg_dx=bw * 0.05, left_leg_dx=-bw * 0.04, squash_y=0.95),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-2.0, upper_dx=-bw * 0.02, right_leg_dx=bw * 0.04, left_leg_dx=-bw * 0.03, squash_y=0.97),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=2.0, right_leg_dx=bw * 0.03, left_leg_dx=-bw * 0.03),
    ]
    return [draw_attack_vfx(f, "shoot", idx) for idx, f in enumerate(raw)]


def build_dodge_frames(base: Image.Image, kind: str = "other") -> list[Image.Image]:
    bw, bh = base.size
    return [
        warp_articulated_pose(base, kind=kind, upper_rot_deg=22.0, upper_dy=bh * 0.08, squash_x=1.08, squash_y=0.84, right_leg_rot=-25, left_leg_rot=25),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=36.0, upper_dy=bh * 0.14, squash_x=1.12, squash_y=0.76, whole_rot_deg=28.0),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=26.0, upper_dy=bh * 0.10, squash_x=1.08, squash_y=0.82, whole_rot_deg=14.0),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=8.0, upper_dy=bh * 0.03, squash_y=0.94, right_leg_rot=-14, left_leg_rot=14),
    ]


def build_interact_frames(base: Image.Image, kind: str = "other") -> list[Image.Image]:
    bw, bh = base.size
    raw = [
        warp_articulated_pose(base, kind=kind, upper_rot_deg=8.0, upper_dy=bh * 0.05, squash_y=0.93),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-6.0, upper_dy=bh * 0.04, arm_swing_dx=-28.0, squash_y=0.94),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=14.0, upper_dx=bw * 0.04, upper_dy=bh * 0.08, arm_swing_dx=35.0, squash_y=0.90),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=6.0, upper_dy=bh * 0.03, squash_y=0.96),
    ]
    return [draw_attack_vfx(f, "interact", idx) for idx, f in enumerate(raw)]


def build_hurt_frames(base: Image.Image, kind: str = "other") -> list[Image.Image]:
    bw, bh = base.size
    return [
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-18.0, upper_dx=-bw * 0.07, upper_dy=-bh * 0.02, right_leg_rot=12, left_leg_rot=18, squash_x=0.94),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-11.0, upper_dx=-bw * 0.04, upper_dy=bh * 0.02, squash_y=0.94),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-3.0, upper_dx=-bw * 0.01),
    ]


def build_crawl_frames(base: Image.Image) -> list[Image.Image]:
    bw, bh = base.size
    return [
        warp_articulated_pose(base, upper_rot_deg=12.0, squash_y=0.84, whole_rot_deg=62.0),
        warp_articulated_pose(base, upper_rot_deg=20.0, upper_dx=bw * 0.06, squash_y=0.82, whole_rot_deg=66.0),
        warp_articulated_pose(base, upper_rot_deg=8.0, squash_y=0.85, whole_rot_deg=60.0),
        warp_articulated_pose(base, upper_rot_deg=18.0, upper_dx=bw * 0.05, squash_y=0.82, whole_rot_deg=65.0),
    ]


def build_death_frames(base: Image.Image, kind: str = "other") -> list[Image.Image]:
    bw, bh = base.size
    return [
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-14.0, upper_dx=-bw * 0.05, whole_rot_deg=-8.0),
        warp_articulated_pose(base, kind=kind, upper_rot_deg=-22.0, squash_y=0.90, whole_rot_deg=-32.0),
        warp_articulated_pose(base, kind=kind, squash_y=0.88, whole_rot_deg=-62.0),
        warp_articulated_pose(base, kind=kind, squash_y=0.86, whole_rot_deg=-86.0),
    ]


def rgb_to_hsv_deg(r: int, g: int, b: int) -> tuple[float, float, float]:
    rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
    mx, mn = max(rf, gf, bf), min(rf, gf, bf)
    df = mx - mn
    if df == 0:
        h = 0.0
    elif mx == rf:
        h = (60 * ((gf - bf) / df) + 360) % 360
    elif mx == gf:
        h = (60 * ((bf - rf) / df) + 120) % 360
    else:
        h = (60 * ((rf - gf) / df) + 240) % 360
    s = 0.0 if mx == 0 else df / mx
    return h, s, mx


def hsv_to_hex(h: float, s: float, v: float) -> str:
    h = h % 360.0
    s = max(0.0, min(1.0, s))
    v = max(0.0, min(1.0, v))
    c = v * s
    x = c * (1 - abs(((h / 60.0) % 2) - 1))
    m = v - c
    if h < 60:
        rp, gp, bp = c, x, 0.0
    elif h < 120:
        rp, gp, bp = x, c, 0.0
    elif h < 180:
        rp, gp, bp = 0.0, c, x
    elif h < 240:
        rp, gp, bp = 0.0, x, c
    elif h < 300:
        rp, gp, bp = x, 0.0, c
    else:
        rp, gp, bp = c, 0.0, x
    return f"#{int(round((rp + m) * 255)):02x}{int(round((gp + m) * 255)):02x}{int(round((bp + m) * 255)):02x}"


def build_recolor_spec(palette_json: dict, char_id: str, targets: list[str]) -> dict:
    colors = palette_json.get("colors", [])
    variants = []

    for variant_name in targets:
        cmap: dict[str, str] = {}
        for item in colors:
            hex_col = item["hex"].lower()
            r = int(hex_col[1:3], 16)
            g = int(hex_col[3:5], 16)
            b = int(hex_col[5:7], 16)
            h, s, v = rgb_to_hsv_deg(r, g, b)
            if v < 0.14:
                continue

            if char_id in ("survivor_male", "survivor_female"):
                is_jacket = (h <= 14 or h >= 344) and r >= int(g * 1.50) and s >= 0.42 and v <= 0.72
                if not is_jacket:
                    continue
                if variant_name == "ranger":
                    cmap[hex_col] = hsv_to_hex(114, min(0.48, s * 0.72), v * 0.92)
                elif variant_name == "swat":
                    cmap[hex_col] = hsv_to_hex(216, min(0.56, s * 0.80), v * 0.88)
                elif variant_name == "scavenger":
                    cmap[hex_col] = hsv_to_hex(38, min(0.72, s * 0.96), min(0.82, v * 1.12))
                elif variant_name == "medic":
                    cmap[hex_col] = hsv_to_hex(184, 0.16, min(0.92, v * 1.42))

            elif char_id == "zombie_walker":
                is_skin = 45 <= h <= 130 and s >= 0.16
                is_shirt = (180 <= h <= 250 or s < 0.22) and v >= 0.24
                if variant_name == "toxic":
                    if is_skin:
                        cmap[hex_col] = hsv_to_hex(98, min(0.88, s * 1.8), min(0.88, v * 1.25))
                    elif is_shirt:
                        cmap[hex_col] = hsv_to_hex(50, 0.68, min(0.76, v * 1.15))
                elif variant_name == "screamer":
                    if is_skin:
                        cmap[hex_col] = hsv_to_hex(265, 0.18, min(0.82, v * 1.15))
                    elif is_shirt:
                        cmap[hex_col] = hsv_to_hex(282, 0.55, v * 0.72)
                elif variant_name == "civilian":
                    if is_shirt:
                        cmap[hex_col] = hsv_to_hex(208, 0.48, min(0.72, v * 1.12))

            elif char_id == "zombie_tanker" and variant_name == "boss_brute":
                is_rust = 10 <= h <= 45 and s >= 0.30
                is_skin = 65 <= h <= 145 and s >= 0.15
                if is_rust:
                    cmap[hex_col] = hsv_to_hex(2, min(0.86, s * 1.35), min(0.72, v * 0.98))
                elif is_skin:
                    cmap[hex_col] = hsv_to_hex(88, min(0.32, s * 1.1), v * 0.80)

        if cmap:
            variants.append({"name": variant_name, "map": cmap})

    return {
        "version": 1,
        "kind": "sprite-gen-recolor",
        "match": "exact",
        "tolerance": 0,
        "variants": variants,
    }


def build_character(spec: dict) -> dict:
    cid = spec["id"]
    kind = spec["kind"]
    run_dir = RUNS_DIR / cid
    run_dir.mkdir(parents=True, exist_ok=True)
    pub_dir = PUBLIC_SPRITES_DIR / cid
    pub_dir.mkdir(parents=True, exist_ok=True)

    # 1. Normalize base & run REAL `sprite-gen cutout`
    base_img = Image.open(spec["base_src"]).convert("RGB")
    if base_img.height > 440:
        nw = max(64, int(round(base_img.width * (440 / base_img.height))))
        base_img = base_img.resize((nw, 440), resample=Image.Resampling.NEAREST)
    base_png = run_dir / "base-source-input.png"
    base_img.save(base_png, "PNG")
    base_cutout_path = run_dir / "base-cutout.png"
    run_cmd([
        str(SPRITE_GEN_BIN),
        "cutout",
        str(base_png),
        "--out",
        str(base_cutout_path),
        "--key",
        spec["chroma_name"],
    ])
    work_h = 330 if spec["cell_size"] >= 88 else 250
    base_rgba = tight_crop_rgba(Image.open(base_cutout_path), max_height=work_h)
    rear_rgba = synthesize_rear_view_base(base_rgba, kind)

    # 2. Define canonical multi-state + directional rows (8-frame smooth walk/run/up_walk!)
    cell = spec["cell_size"]
    safe_margin = max(4, round(cell * 0.085))
    states: dict[str, dict] = {
        "idle": {"frames": 4, "fps": 5, "loop": True, "description": "breathing idle stance"},
        "walk": {"frames": 8, "fps": 10, "loop": True, "description": "8-frame 2-joint anatomical walk cycle"},
        "run": {"frames": 8, "fps": 13, "loop": True, "description": "8-frame 2-joint sprint/chase run cycle"},
        "up_walk": {"frames": 8, "fps": 10, "loop": True, "description": "8-frame North rear-facing walk cycle"},
        "attack": {"frames": 4, "fps": 11, "loop": False, "description": "primary combat attack"},
        "hurt": {"frames": 3, "fps": 11, "loop": False, "description": "hit reaction knockback recoil"},
        "death": {"frames": 4, "fps": 7, "loop": False, "description": "defeat collapse onto ground"},
    }
    if kind == "survivor":
        states["up_idle"] = {"frames": 4, "fps": 5, "loop": True, "description": "North rear-facing idle w/ backpack"}
        states["shoot"] = {"frames": 4, "fps": 13, "loop": False, "description": "firearm aim and muzzle flash"}
        states["dodge"] = {"frames": 4, "fps": 14, "loop": False, "description": "tactical dodge dash roll"}
        states["interact"] = {"frames": 4, "fps": 9, "loop": True, "description": "crafting building hammering looting"}
    elif kind == "walker":
        states["crawl"] = {"frames": 4, "fps": 6, "loop": True, "description": "injured ground crawl"}

    request_payload = {
        "character": {
            "id": cid,
            "description": f"AFTERFALL 32-bit isometric pixel art {cid}",
        },
        "cell": {
            "width": cell,
            "height": cell,
            "safe_margin_x": safe_margin,
            "safe_margin_y": safe_margin,
        },
        "chroma_key": spec["chroma_hex"],
        "fit": {
            "resample": "kcentroid",
            "align_x": "foot-centroid",
            "align_y": "bottom",
            "ground_frames": True,
        },
        "states": states,
    }
    req_path = run_dir / "input-request.json"
    req_path.write_text(json.dumps(request_payload, indent=2) + "\n")

    run_cmd([
        str(SPRITE_GEN_BIN),
        "prepare",
        "--out-dir",
        str(run_dir),
        "--character-id",
        cid,
        "--base-image",
        str(base_png),
        "--chroma-key",
        spec["chroma_hex"],
        "--request",
        str(req_path),
        "--force",
    ])

    # 3. Generate high-res chroma strips for every declared state
    raw_dir = run_dir / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)
    idle_base = warp_articulated_pose(base_rgba, kind=kind)
    compose_chroma_strip([idle_base] * 4, spec["chroma_rgb"]).save(raw_dir / "idle.png", "PNG")
    compose_chroma_strip(build_walk_frames(base_rgba, spec["walk_style"], is_run=False, kind=kind), spec["chroma_rgb"]).save(raw_dir / "walk.png", "PNG")
    compose_chroma_strip(build_walk_frames(base_rgba, spec["walk_style"], is_run=True, kind=kind), spec["chroma_rgb"]).save(raw_dir / "run.png", "PNG")
    compose_chroma_strip(build_walk_frames(rear_rgba, spec["walk_style"], is_run=False, kind="other"), spec["chroma_rgb"]).save(raw_dir / "up_walk.png", "PNG")
    compose_chroma_strip(build_attack_frames(base_rgba, spec["attack_vfx"], kind=kind), spec["chroma_rgb"]).save(raw_dir / "attack.png", "PNG")
    compose_chroma_strip(build_hurt_frames(base_rgba, kind=kind), spec["chroma_rgb"]).save(raw_dir / "hurt.png", "PNG")
    compose_chroma_strip(build_death_frames(base_rgba, kind=kind), spec["chroma_rgb"]).save(raw_dir / "death.png", "PNG")

    if kind == "survivor":
        up_idle_base = warp_articulated_pose(rear_rgba, kind="other")
        compose_chroma_strip([up_idle_base] * 4, spec["chroma_rgb"]).save(raw_dir / "up_idle.png", "PNG")
        compose_chroma_strip(build_shoot_frames(base_rgba, kind=kind), spec["chroma_rgb"]).save(raw_dir / "shoot.png", "PNG")
        compose_chroma_strip(build_dodge_frames(base_rgba, kind=kind), spec["chroma_rgb"]).save(raw_dir / "dodge.png", "PNG")
        compose_chroma_strip(build_interact_frames(base_rgba, kind=kind), spec["chroma_rgb"]).save(raw_dir / "interact.png", "PNG")
    elif kind == "walker":
        compose_chroma_strip(build_crawl_frames(base_rgba), spec["chroma_rgb"]).save(raw_dir / "crawl.png", "PNG")

    # 4. Run REAL `sprite-gen extract`
    run_cmd([
        str(SPRITE_GEN_BIN),
        "extract",
        "--run-dir",
        str(run_dir),
        "--allow-slot-fallback",
    ])

    # 5. Apply REAL `sprite-gen breathe` to idle (and up_idle) frames!
    (run_dir / "curation.json").unlink(missing_ok=True)
    breathe_applied = False
    for b_state in (["idle", "up_idle"] if kind == "survivor" else ["idle"]):
        fdir = run_dir / "frames" / b_state
        btmp = run_dir / f"frames_{b_state}_breathed"
        if btmp.exists():
            shutil.rmtree(btmp)
        try:
            run_cmd([
                str(SPRITE_GEN_BIN),
                "breathe",
                str(fdir),
                str(btmp),
                "--mode",
                "smooth",
                "--depth",
                "0.028",
                "--depth-x",
                "0.024",
                "--breaths",
                "1",
            ])
            for png in sorted(btmp.glob("frame-*.png")):
                shutil.copy2(png, fdir / png.name)
            shutil.rmtree(btmp, ignore_errors=True)
            if b_state == "idle":
                breathe_applied = True
        except RuntimeError:
            shutil.rmtree(btmp, ignore_errors=True)

    # 6. Run REAL `sprite-gen compose-atlas` & `sprite-gen inspect`
    run_cmd([str(SPRITE_GEN_BIN), "compose-atlas", "--run-dir", str(run_dir)])
    inspect_out = run_cmd([str(SPRITE_GEN_BIN), "inspect", "--run-dir", str(run_dir)])

    shutil.copy2(run_dir / "sprite-sheet-alpha.png", pub_dir / "sprite-sheet-alpha.png")
    shutil.copy2(run_dir / "manifest.json", pub_dir / "manifest.json")

    # 7. Run REAL `sprite-gen recolor-palette` + `sprite-gen recolor`
    published_variants: list[str] = []
    if spec["recolor_targets"]:
        palette_path = run_dir / "palette-draft.json"
        run_cmd([
            str(SPRITE_GEN_BIN),
            "recolor-palette",
            "--base",
            str(run_dir / "sprite-sheet-alpha.png"),
            "--out",
            str(palette_path),
        ])
        palette_data = json.loads(palette_path.read_text())
        recolor_spec = build_recolor_spec(palette_data, cid, spec["recolor_targets"])
        if recolor_spec["variants"]:
            spec_path = run_dir / "recolor-spec.json"
            spec_path.write_text(json.dumps(recolor_spec, indent=2) + "\n")
            run_cmd([
                str(SPRITE_GEN_BIN),
                "recolor",
                "--run-dir",
                str(run_dir),
                "--spec",
                str(spec_path),
            ])
            pub_variants = pub_dir / "variants"
            pub_variants.mkdir(parents=True, exist_ok=True)
            for v in recolor_spec["variants"]:
                vname = v["name"]
                src_png = run_dir / "variants" / f"{vname}.png"
                src_man = run_dir / "variants" / f"{vname}.manifest.json"
                if src_png.is_file():
                    shutil.copy2(src_png, pub_variants / f"{vname}.png")
                if src_man.is_file():
                    shutil.copy2(src_man, pub_variants / f"{vname}.manifest.json")
                published_variants.append(vname)

    atlas_img = Image.open(pub_dir / "sprite-sheet-alpha.png").convert("RGBA")
    atlas_arr = np.asarray(atlas_img)
    opaque_frac = float((atlas_arr[:, :, 3] > 20).mean())
    if opaque_frac > 0.65:
        raise RuntimeError(f"Chroma leakage detected in {cid}: opaque_frac={opaque_frac:.2%}")

    return {
        "id": cid,
        "states": len(states),
        "atlasSize": f"{atlas_img.width}x{atlas_img.height}",
        "cellSize": cell,
        "breathe": breathe_applied,
        "opaquePct": round(opaque_frac * 100, 1),
        "variants": published_variants,
        "inspect": inspect_out.strip().splitlines()[-1] if inspect_out.strip() else "ok",
    }


def main() -> int:
    only = set(sys.argv[1:])
    targets = [c for c in CHARACTERS if not only or c["id"] in only]
    print(f"Building {len(targets)} multi-directional multi-state sprite-gen atlases (4 workers)...", flush=True)
    results = []
    with ProcessPoolExecutor(max_workers=4) as pool:
        for res in pool.map(build_character, targets):
            print("  OK:", json.dumps(res), flush=True)
            results.append(res)
    print("\nALL_ADVANCED_SPRITE_GEN_ATLASES_BUILT:", json.dumps(results, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""
didactic.py — arquetipo Didatico / Comparativo (design de informacao).

3 ESTILOS visualmente distintos (variacao interna anti-saturacao):
  - dark_columns : duas colunas X/check sobre fundo escuro
  - dark_stacked : dois paineis empilhados (achismo em cima dim / numero embaixo gold)
  - light_check  : checklist sobre fundo CLARO (cream), texto escuro
O factory escolhe um estilo diferente por peca do mesmo arquetipo.
"""
from __future__ import annotations
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import alib

FONTS = alib.ROOT / "fonts"
ASSETS = alib.OUT_DIR / "brand_assets"
GOLD = (201, 178, 152)
GOLD_DEEP = (141, 117, 86)
CREAM = (237, 235, 230)
INK = (26, 23, 18)
DIM = (150, 144, 134)
DIM_L = (120, 112, 98)
REDX = (150, 120, 110)
STYLES = ["dark_columns", "dark_stacked", "light_check"]


def _font(p, s, w=None):
    f = ImageFont.truetype(str(FONTS / p), s)
    if w is not None:
        try: f.set_variation_by_axes([w])
        except Exception: pass
    return f


def _bg(W, H, light=False):
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = W * 0.5, H * 0.42
    r = np.sqrt(((xx - cx) / W) ** 2 + ((yy - cy) / H) ** 2)
    if light:
        base = np.clip(243 - r * 26, 214, 246)
        arr = base.astype(np.uint8)
        rgb = np.stack([arr, (arr * 0.995).astype(np.uint8), (arr * 0.96).astype(np.uint8)], 2)
    else:
        base = np.clip(20 - r * 26, 7, 22)
        grain = np.random.default_rng(7).standard_normal((H, W)) * 2.0
        arr = np.clip(base + grain, 4, 26).astype(np.uint8)
        rgb = np.stack([arr, arr, (arr * 0.97).astype(np.uint8)], 2)
    return Image.fromarray(rgb, "RGB")


def _logo(img, W, H, light=False):
    icon = ASSETS / ("logo_icon-light.png" if light else "logo_icon-cream.png")
    if icon.exists():
        ic = Image.open(icon).convert("RGBA")
        s = int(W * 0.06); ic = ic.resize((s, int(ic.height * s / ic.width)), Image.LANCZOS)
        img.paste(ic, (W - s - 50, H - ic.height - 50), ic)


def _title(d, MX, y, copy, ink, accent, fh, femph):
    d.text((MX, y), copy.get("title_left", "Achismo"), font=fh, fill=ink)
    x = MX + d.textlength(copy.get("title_left", "Achismo"), font=fh)
    d.text((x, y), copy.get("title_mid", " ou "), font=fh, fill=DIM)
    x += d.textlength(copy.get("title_mid", " ou "), font=fh)
    d.text((x, y - 10), copy.get("title_right", "número?"), font=femph, fill=accent)


def _x_mark(d, x, y, col):
    d.ellipse([x, y + 6, x + 26, y + 32], outline=col, width=3)
    d.line([(x + 7, y + 13), (x + 19, y + 25)], fill=col, width=3)
    d.line([(x + 19, y + 13), (x + 7, y + 25)], fill=col, width=3)


def _check(d, x, y, col):
    d.ellipse([x, y + 6, x + 26, y + 32], outline=col, width=3)
    d.line([(x + 7, y + 19), (x + 13, y + 26)], fill=col, width=3)
    d.line([(x + 13, y + 26), (x + 22, y + 12)], fill=col, width=3)


def render_compare(copy: dict, out_path: str, *, H: int = 1350, style: str = "dark_columns") -> str:
    W = 1080
    light = style == "light_check"
    img = _bg(W, H, light)
    d = ImageDraw.Draw(img, "RGBA")
    MX = 72
    ink = INK if light else CREAM
    accent = GOLD_DEEP if light else GOLD
    sub_ink = DIM_L if light else DIM
    f_eye = _font("JetBrainsMono.ttf", 22, 500)
    f_h = _font("InterTight.ttf", 78, 700)
    f_emph = _font("InstrumentSerif-Italic.ttf", 96)
    f_col = _font("JetBrainsMono.ttf", 26, 600)
    f_item = _font("InterTight.ttf", 33, 500)
    f_cta = _font("InterTight.ttf", 27, 600)
    left, right = copy.get("left", []), copy.get("right", [])
    n = max(len(left), len(right))

    if style == "dark_stacked":
        # dois paineis empilhados: ACHISMO (dim) em cima, NUMERO (gold) embaixo
        content_h = 54 + 150 + 2 * (50 + n * 70) + 40 + 64
        y = max(80, (H - content_h) // 2)
        d.text((MX, y), copy.get("eyebrow", "").upper(), font=f_eye, fill=accent); y += 54
        _title(d, MX, y, copy, ink, accent, f_h, f_emph); y += 150
        # painel achismo
        d.rounded_rectangle([MX - 20, y - 16, W - MX + 20, y + 40 + len(left) * 70],
                            radius=18, fill=(255, 255, 255, 12))
        d.text((MX, y), copy.get("title_left", "ACHISMO").upper(), font=f_col, fill=REDX); iy = y + 50
        for it in left:
            _x_mark(d, MX, iy, REDX); d.text((MX + 40, iy + 2), it, font=f_item, fill=sub_ink); iy += 70
        y = iy + 28
        d.rounded_rectangle([MX - 20, y - 16, W - MX + 20, y + 40 + len(right) * 70],
                            radius=18, outline=(201, 178, 152, 70), width=2)
        d.text((MX, y), copy.get("title_right", "NÚMERO").upper().rstrip("?"), font=f_col, fill=GOLD); iy = y + 50
        for it in right:
            _check(d, MX, iy, GOLD); d.text((MX + 40, iy + 2), it, font=f_item, fill=ink); iy += 70
        cy = iy + 36
    else:
        # colunas (dark ou light)
        content_h = 54 + 150 + 56 + n * 92 + 50 + 64
        y = max(96, (H - content_h) // 2)
        d.text((MX, y), copy.get("eyebrow", "").upper(), font=f_eye, fill=accent); y += 54
        _title(d, MX, y, copy, ink, accent, f_h, f_emph); y += 150
        colW = (W - 2 * MX - 36) / 2
        xL, xR = MX, MX + colW + 36
        d.text((xL, y), copy.get("title_left", "ACHISMO").upper(), font=f_col, fill=REDX)
        d.text((xR, y), copy.get("title_right", "NÚMERO").upper().rstrip("?"), font=f_col, fill=accent)
        line_col = (0, 0, 0, 40) if light else (255, 255, 255, 30)
        d.line([(xR - 18, y - 6), (xR - 18, y + 6 + n * 92)], fill=line_col, width=2)
        iy = y + 56
        for it in left:
            _x_mark(d, xL, iy, REDX); d.text((xL + 40, iy + 2), it, font=f_item, fill=sub_ink); iy += 92
        iy = y + 56
        for it in right:
            _check(d, xR, iy, accent); d.text((xR + 40, iy + 2), it, font=f_item, fill=ink); iy += 92
        cy = iy + 50

    cta = copy.get("cta", "")
    if cta:
        tw = d.textlength(cta, font=f_cta)
        d.rounded_rectangle([MX, cy, MX + tw + 60, cy + 64], radius=32, outline=ink, width=2)
        d.text((MX + 30, cy + 16), cta, font=f_cta, fill=ink)
    _logo(img, W, H, light)
    img.convert("RGB").save(out_path, "PNG")
    return out_path


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(); ap.add_argument("--style", default="dark_columns")
    ap.add_argument("-o", "--out", default="out/archetype-test/didactic_demo.png")
    a = ap.parse_args()
    copy = {"eyebrow": "MARKETING DE RECEITA COM IA", "title_left": "Achismo",
            "title_mid": " ou ", "title_right": "número?",
            "left": ["Você acha que dá lucro", "Não sabe seu CAC", "Decide no escuro"],
            "right": ["Você sabe se dá lucro", "Lê CAC, ROAS e LTV", "Decide com dado"],
            "cta": "Quero aprender a ler"}
    print(render_compare(copy, a.out, style=a.style))

"""
alib.py — biblioteca compartilhada do ads-creative-factory.

Contrato central usado por todos os scripts:
  - load_brand(brand_id)            -> dict (brand-pack)
  - asset_path(brand, key)          -> str  (resolve caminho de asset)
  - codex_image(prompt, out, refs)  -> dict {ok, path, log}
  - cor: hex_to_rgb, luminance, contrast_ratio
  - imagem: gold_coverage_pct(img), dominant_is_dark(img)
  - recolor_asset(src, hex, dst)    via ImageMagick

Sem dependencias externas alem de Pillow + numpy + PyYAML (todas verificadas).
Geracao de imagem via Codex CLI image_gen tool (auth da sessao, sem OPENAI_API_KEY).
"""
from __future__ import annotations
import os, sys, subprocess, tempfile, shutil, json, time
from pathlib import Path

import yaml
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = ROOT / "brand"
DATA_DIR = ROOT / "data"
CODEX_TIMEOUT = int(os.environ.get("ACF_CODEX_TIMEOUT", "600"))
CODEX_RETRY_BASE_SECONDS = 5


def _codex_retries() -> int:
    try:
        return max(0, int(os.environ.get("ACF_CODEX_RETRIES", "2")))
    except (TypeError, ValueError):
        return 2


def _image_written(out_path: str) -> bool:
    p = Path(out_path)
    return p.exists() and p.stat().st_size > 0


def _resolve_repo_root() -> str:
    """Resolve a raiz do repositório sem depender de uma árvore Sinkra."""
    env = os.environ.get("CLAUDE_PROJECT_DIR")
    if env and Path(env).is_dir():
        return env
    try:
        r = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=str(ROOT),
                           capture_output=True, text=True)
        if r.returncode == 0 and Path(r.stdout.strip()).is_dir():
            return r.stdout.strip()
    except Exception:
        pass
    return str(ROOT)


REPO_ROOT = _resolve_repo_root()


def _resolve_out_dir(require_explicit: bool = False) -> Path:
    """Destino explícito de campanhas; nunca escreve em um default implícito."""
    override = os.environ.get("ACF_OUT_DIR")
    if not override and require_explicit:
        raise RuntimeError("ACF_OUT_DIR e obrigatorio para executar a Creative Factory")
    if override:
        return Path(override).expanduser().resolve()
    return Path(REPO_ROOT) / "outputs" / "design-ops" / "ads-creative-factory"


OUT_DIR = _resolve_out_dir()


def resolve_path(p) -> str:
    """Resolve path portável: (1) absoluto-existente, (2) skill-local (sob ROOT —
    ex: personas/, fonts/), (3) repo-relativo (sob REPO_ROOT — ex: workspace/...).
    Permite o mesmo código rodar standalone e como skill no Hub."""
    p = str(p)
    if os.path.isabs(p) and os.path.exists(p):
        return p
    local = os.path.join(str(ROOT), p)
    if os.path.exists(local):
        return local
    return os.path.join(REPO_ROOT, p)


# --------------------------------------------------------------------------- #
# Brand pack + assets
# --------------------------------------------------------------------------- #
# Chaves minimas que qualquer brand pack precisa expor para o pipeline nao quebrar.
REQUIRED_BRAND_KEYS = ("name", "formats")


def _brand_pack_override() -> Path | None:
    """Path explicito do brand pack do batch, definido pelo runner via env sanitizada
    (ACF_BRAND_PACK). E a marca por projeto: o runner resolve a identidade (DESIGN.md
    ou fallback Academia) e nos so carregamos EXPLICITAMENTE o pack que ele confirmou."""
    override = os.environ.get("ACF_BRAND_PACK")
    if not override:
        return None
    path = Path(override).expanduser()
    if not path.is_file():
        raise RuntimeError("ACF_BRAND_PACK aponta para um brand pack inexistente")
    return path


def _read_brand_pack(path: Path) -> dict:
    with open(path) as f:
        brand = yaml.safe_load(f)
    if not isinstance(brand, dict):
        raise ValueError("brand pack invalido: a raiz precisa ser um mapa YAML")
    missing = [k for k in REQUIRED_BRAND_KEYS if k not in brand]
    if missing:
        raise ValueError(f"brand pack incompleto: faltam as chaves {', '.join(missing)}")
    return brand


def load_brand(brand_id: str = "academia-lendaria") -> dict:
    """Carrega o brand pack do batch (ACF_BRAND_PACK) quando presente; caso contrario,
    o pack empacotado {brand_id}.yaml. So a Academia Lendaria tem pack empacotado, entao
    outras marcas sem ACF_BRAND_PACK falham fechado ao tentar abrir um arquivo inexistente."""
    override = _brand_pack_override()
    if override is not None:
        return _read_brand_pack(override)
    path = BRAND_DIR / f"{brand_id}.yaml"
    with open(path) as f:
        return yaml.safe_load(f)


def load_hooks() -> dict:
    with open(DATA_DIR / "hooks-library.yaml") as f:
        return yaml.safe_load(f)


def asset_path(brand: dict, rel_key: str) -> Path:
    """rel_key ex: 'logo_full_src'. Resolve sob assets.source_dir (portável)."""
    src_dir = Path(resolve_path(brand["assets"]["source_dir"]))
    return src_dir / brand["assets"][rel_key]


def has_logo_assets(brand: dict) -> bool:
    """True somente quando o pack declara uma origem de logo utilizavel."""
    assets = brand.get("assets") or {}
    return bool(assets.get("source_dir") and (assets.get("logo_icon_src") or assets.get("logo_full_src")))


# --------------------------------------------------------------------------- #
# Cor / contraste (WCAG)
# --------------------------------------------------------------------------- #
def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _lin(c: float) -> float:
    c = c / 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def luminance(rgb) -> float:
    r, g, b = rgb
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)


def contrast_ratio(rgb1, rgb2) -> float:
    l1, l2 = luminance(rgb1), luminance(rgb2)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


# --------------------------------------------------------------------------- #
# Analise de imagem (gate programatico)
# --------------------------------------------------------------------------- #
def load_rgb_array(img_path) -> np.ndarray:
    im = Image.open(img_path).convert("RGB")
    return np.asarray(im, dtype=np.float32)


def _load_rgb(img_path) -> np.ndarray:
    return load_rgb_array(img_path)


def hsv_components(arr_rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    arr = arr_rgb / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = np.max(arr, axis=2)
    mn = np.min(arr, axis=2)
    diff = mx - mn

    value = mx
    sat = np.where(mx > 0, diff / np.where(mx == 0, 1.0, mx), 0.0)

    hue = np.zeros_like(mx)
    nz = diff > 1e-6
    mask_r = nz & (mx == r)
    hue[mask_r] = (60.0 * ((g[mask_r] - b[mask_r]) / diff[mask_r]) + 360.0) % 360.0
    mask_g = nz & (mx == g) & ~mask_r
    hue[mask_g] = 60.0 * ((b[mask_g] - r[mask_g]) / diff[mask_g]) + 120.0
    mask_b = nz & (mx == b) & ~mask_r & ~mask_g
    hue[mask_b] = 60.0 * ((r[mask_b] - g[mask_b]) / diff[mask_b]) + 240.0
    return hue, sat, value


def gold_coverage_from_rgb(arr_rgb: np.ndarray) -> float:
    """% de pixels da familia dourada da marca (HSV), versao array-based."""
    hue, sat, value = hsv_components(arr_rgb)
    gold_mask = (hue >= 28) & (hue <= 62) & (sat >= 0.18) & (value >= 0.12)
    return float(gold_mask.mean() * 100.0)


def gold_coverage_pct(img_path, gold_hex="#c9b298", tol=42.0) -> float:
    """Wrapper path-based — delega a gold_coverage_from_rgb."""
    return gold_coverage_from_rgb(_load_rgb(img_path))


def dark_pixel_pct_from_rgb(arr_rgb: np.ndarray, thr: int = 40) -> float:
    lum = arr_rgb.mean(axis=2)
    return float((lum < thr).mean() * 100.0)


def dark_pixel_pct(img_path, thr=40) -> float:
    return dark_pixel_pct_from_rgb(_load_rgb(img_path), thr=thr)


def edge_variance_from_rgb(arr_rgb: np.ndarray) -> float:
    arr = arr_rgb.mean(axis=2)
    gy, gx = np.gradient(arr)
    return float(np.sqrt(gx ** 2 + gy ** 2).mean())


def edge_variance(img_path) -> float:
    """proxy de 'riqueza' vs flatness — usado como sinal anti-template."""
    return edge_variance_from_rgb(_load_rgb(img_path))


# --------------------------------------------------------------------------- #
# ImageMagick helpers
# --------------------------------------------------------------------------- #
def _magick(*args) -> subprocess.CompletedProcess:
    return subprocess.run(["magick", *map(str, args)],
                          capture_output=True, text=True)


def recolor_asset(src, hex_color: str, dst) -> bool:
    """Recolore um PNG (preto+alpha) para hex_color preservando alpha/forma.
    NAO altera forma, fonte nem icone — apenas a cor para a superficie."""
    r = _magick(src, "-channel", "RGB", "-fill", hex_color,
                "-colorize", "100", "+channel", dst)
    return r.returncode == 0 and Path(dst).exists()


def identify_wh(path) -> tuple[int, int]:
    r = _magick("identify", "-format", "%w %h", path)
    w, h = r.stdout.split()
    return int(w), int(h)


# --------------------------------------------------------------------------- #
# Geracao via Codex image_gen
# --------------------------------------------------------------------------- #
def codex_image(prompt: str, out_path, refs: list | None = None,
                timeout: int | None = None) -> dict:
    """Gera 1 imagem via Codex image_gen tool e salva em out_path.
    refs: lista de caminhos de imagem passados como -i (style anchors / likeness).
    Retorna {ok, path, returncode, log_tail, attempts}.
    """
    out_path = str(out_path)
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    timeout = timeout or CODEX_TIMEOUT
    refs = refs or []
    full = (
        f"Generate ONE advertising image using the image_gen tool, then save the "
        f"PNG to {out_path} and print only the absolute saved path.\n\n{prompt}"
    )
    # NOTA: --image (-i) e variadico (<FILE>...). Se o prompt for posicional apos
    # -i, o parser o engole como imagem. Solucao: prompt via STDIN, imagens num
    # unico -i. Funciona com e sem refs.
    cmd = ["codex", "exec", "--ephemeral", "--sandbox", "workspace-write",
           "--skip-git-repo-check", "--cd", str(Path(out_path).parent),
           "-o", out_path + ".last"]
    if refs:
        cmd += ["-i", *[str(r) for r in refs]]
    max_attempts = 1 + _codex_retries()
    last = {"ok": False, "path": out_path, "returncode": -1,
            "log_tail": "", "attempts": 0}
    for attempt in range(1, max_attempts + 1):
        try:
            child_env = os.environ.copy()
            for secret in ("OPENAI_API_KEY", "CODEX_API_KEY", "ANTHROPIC_API_KEY"):
                child_env.pop(secret, None)
            p = subprocess.run(cmd, input=full, capture_output=True, text=True,
                               timeout=timeout, env=child_env)
            log = (p.stdout or "") + "\n" + (p.stderr or "")
            ok = p.returncode == 0 and _image_written(out_path)
            last = {"ok": ok, "path": out_path, "returncode": p.returncode,
                    "log_tail": log[-1500:], "attempts": attempt}
        except subprocess.TimeoutExpired:
            last = {"ok": False, "path": out_path, "returncode": -1,
                    "log_tail": "TIMEOUT", "attempts": attempt}

        if last["ok"]:
            return last
        if attempt < max_attempts:
            time.sleep(CODEX_RETRY_BASE_SECONDS * (2 ** (attempt - 1)))
    return last


def fill_aspect(template: str, brand: dict, fmt: str) -> str:
    aspect = brand["formats"][fmt]["aspect"]
    return template.replace("{aspect}", aspect)


if __name__ == "__main__":
    # smoke check
    b = load_brand()
    print("brand:", b["name"])
    print("gold:", b["palette"]["gold"], "rule<=", b["rules"]["gold_max_coverage_pct"], "%")
    print("contrast cream/bg:",
          round(contrast_ratio(hex_to_rgb(b["palette"]["text"]),
                               hex_to_rgb(b["palette"]["surface"])), 1))
    print("hooks:", len(load_hooks()["mechanisms"]))

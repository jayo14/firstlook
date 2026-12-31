import io
import uuid
import warnings
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = ("JPEG", "PNG", "WEBP")
MAX_PIXELS = 50_000_000
WIDTHS = (640, 1600)


class BadImageError(ValueError):
    pass


@dataclass(frozen=True)
class RenderedImage:
    width: int
    height: int
    variants: dict[int, bytes]


def original_key(photo_id: uuid.UUID) -> str:
    return f"originals/{photo_id}"


def variant_key(photo_id: uuid.UUID, width: int) -> str:
    return f"photos/{photo_id}/{width}.webp"


def all_keys(photo_id: uuid.UUID) -> list[str]:
    return [original_key(photo_id), *(variant_key(photo_id, width) for width in WIDTHS)]


def logo_key(logo_id: uuid.UUID) -> str:
    return f"logos/{logo_id}.png"


def _open(data: bytes) -> Image.Image:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(io.BytesIO(data), formats=ALLOWED_FORMATS)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise BadImageError("Use a JPG, PNG or WebP photo.") from exc
    if image.width * image.height > MAX_PIXELS:
        raise BadImageError("This photo is too large. Use one under 50 megapixels.")
    return image


def check_image(data: bytes) -> None:
    """Read only the header, so a hostile file is refused before it is decoded."""
    _open(data).close()


def render_variants(data: bytes) -> RenderedImage:
    """Decode, rotate upright and re-encode. The new files carry no location or camera data."""
    image = _open(data)
    try:
        upright = ImageOps.exif_transpose(image).convert("RGB")
    except (OSError, ValueError, SyntaxError) as exc:
        raise BadImageError("This photo is damaged.") from exc

    variants: dict[int, bytes] = {}
    for width in WIDTHS:
        copy = upright.copy()
        copy.thumbnail((width, width * 2), Image.Resampling.LANCZOS)
        clean = Image.new("RGB", copy.size)
        clean.paste(copy)
        buffer = io.BytesIO()
        clean.save(buffer, format="WEBP", quality=80, method=4)
        variants[width] = buffer.getvalue()
    return RenderedImage(width=upright.width, height=upright.height, variants=variants)


def render_logo(data: bytes) -> bytes:
    """Re-encode a logo as a small PNG and keep its transparency."""
    image = _open(data)
    try:
        logo = ImageOps.exif_transpose(image).convert("RGBA")
    except (OSError, ValueError, SyntaxError) as exc:
        raise BadImageError("This image is damaged.") from exc
    logo.thumbnail((480, 480), Image.Resampling.LANCZOS)
    clean = Image.new("RGBA", logo.size)
    clean.paste(logo)
    buffer = io.BytesIO()
    clean.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()

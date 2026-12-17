"""Render project-drawn site icon assets (Pillow needed only for regeneration)."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
# A six-point lightning bolt, defined here as geometry, not a font/emoji glyph.
BOLT = [(61, 13), (31, 56), (48, 56), (42, 87), (72, 43), (55, 43)]


def icon(size: int, maskable: bool = False) -> Image.Image:
    samples = size * 4
    image = Image.new("RGBA", (samples, samples), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    navy = "#14264c"
    if maskable:
        draw.rectangle((0, 0, samples, samples), fill=navy)
    else:
        draw.rounded_rectangle((0, 0, samples - 1, samples - 1), radius=int(samples * 0.22), fill=navy)
    scale = 0.82 if maskable else 1.0
    points = [
        (round((50 + (x - 50) * scale) * samples / 100), round((50 + (y - 50) * scale) * samples / 100))
        for x, y in BOLT
    ]
    draw.polygon(points, fill="#ffd34e")
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main():
    for size in (192, 512):
        icon(size).save(ROOT / "icons" / f"app-{size}.png", optimize=True)
    icon(512, maskable=True).convert("RGB").save(ROOT / "icons" / "app-maskable-512.png", optimize=True)
    icon(64).save(ROOT / "favicon.ico", sizes=[(16, 16), (32, 32), (64, 64)])


if __name__ == "__main__":
    main()

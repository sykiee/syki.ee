from pathlib import Path
from PIL import Image, ImageOps

gallery = Path("images/gallery")
thumbnails = gallery / "thumbnails"

size = 200
quality = 30

extensions = {".jpg", ".jpeg", ".png", ".webp"}

thumbnails.mkdir(parents=True, exist_ok=True)

for file in gallery.iterdir():
    if not file.is_file() or file.suffix.lower() not in extensions:
        continue

    with Image.open(file) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")

        thumbnail = ImageOps.fit(
            image,
            (size, size),
            method=Image.Resampling.LANCZOS
        )

        output = thumbnails / f"{file.name}.webp"

        thumbnail.save(
            output,
            "WEBP",
            quality=quality,
            method=6
        )

        print(f"generated: {output}")

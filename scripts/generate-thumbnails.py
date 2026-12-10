from pathlib import Path
from PIL import Image, ImageOps

scrapbook_folder = Path("images/scrapbook")
thumbnails_folder = scrapbook_folder / "thumbnails"

thumbnail_size = 200
thumbnail_quality = 30

image_extensions = {".jpg", ".jpeg", ".png", ".webp"}

thumbnails_folder.mkdir(parents=True, exist_ok=True)

for image_file in scrapbook_folder.iterdir():
    if not image_file.is_file() or image_file.suffix.lower() not in image_extensions:
        continue

    with Image.open(image_file) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")

        thumbnail = ImageOps.fit(
            image,
            (thumbnail_size, thumbnail_size),
            method=Image.Resampling.LANCZOS
        )

        output_file = thumbnails_folder / f"{image_file.name}.webp"

        thumbnail.save(
            output_file,
            "WEBP",
            quality=thumbnail_quality,
            method=6
        )

        print(f"generated: {output_file}")
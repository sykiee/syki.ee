"""Generate and cache WebP thumbnails for journal images."""

from pathlib import Path
import hashlib
import json
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
journal_folder = root / "images" / "journal"
thumbnails_folder = journal_folder / "thumbnails"

thumbnail_size = 400
thumbnail_quality = 45
image_extensions = {".jpg", ".jpeg", ".png", ".webp"}
manifest_path = thumbnails_folder / ".manifest.json"

thumbnails_folder.mkdir(parents=True, exist_ok=True)

try:
    previous = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(previous, dict):
        previous = {}
except (OSError, ValueError):
    previous = {}

manifest = {}

for image_file in sorted(journal_folder.rglob("*")):
    if (not image_file.is_file() or image_file.suffix.lower() not in image_extensions
            or thumbnails_folder in image_file.parents):
        continue

    relative = image_file.relative_to(journal_folder)
    output_file = thumbnails_folder / relative.parent / f"{relative.name}.webp"
    key = relative.as_posix()

    with image_file.open("rb") as source:
        fingerprint = hashlib.file_digest(source, "sha256").hexdigest()

    signature = f"{thumbnail_size}:{thumbnail_quality}:{fingerprint}"
    manifest[key] = signature

    if previous.get(key) == signature and output_file.is_file():
        print(f"unchanged: {relative}")
        continue

    try:
        with Image.open(image_file) as image:
            image = ImageOps.exif_transpose(image).convert("RGB")
            thumbnail = ImageOps.fit(
                image,
                (thumbnail_size, thumbnail_size),
                method=Image.Resampling.LANCZOS
            )

            output_file.parent.mkdir(parents=True, exist_ok=True)
            thumbnail.save(output_file, "WEBP", quality=thumbnail_quality, method=6)
            print(f"generated: {output_file.relative_to(root)}")
    except (OSError, ValueError) as error:
        manifest.pop(key, None)
        output_file.unlink(missing_ok=True)
        print(f"warning: couldn't generate thumbnail for {relative}: {error}")

for key in previous.keys() - manifest.keys():
    relative = Path(key)
    if relative.is_absolute() or ".." in relative.parts:
        continue
    output = thumbnails_folder / relative.parent / f"{relative.name}.webp"
    output.unlink(missing_ok=True)

manifest_path.write_text(json.dumps(manifest, indent=4) + "\n", encoding="utf-8")

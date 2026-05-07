from pathlib import Path

from PIL import Image, ImageEnhance

from app.config import settings


class ImageProcessor:
    def __init__(self, job_id: str):
        self.job_id = job_id
        self.tile_size = settings.tile_size
        self.overlap = settings.tile_overlap
        self.output_dir = Path(settings.processed_dir) / job_id
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def process(self, image_path: str) -> list[dict]:
        image = self._load_and_normalize(image_path)
        return self._tile(image)

    def _load_and_normalize(self, path: str) -> Image.Image:
        img = Image.open(path).convert("RGB")

        if img.width < 1200:
            scale = 1200 / img.width
            new_width = 1200
            new_height = int(img.height * scale)
            img = img.resize((new_width, new_height), Image.Resampling.LANCZOS)

        img = ImageEnhance.Contrast(img).enhance(1.3)
        img = ImageEnhance.Sharpness(img).enhance(1.5)

        return img

    def _tile(self, img: Image.Image) -> list[dict]:
        tiles: list[dict] = []
        step = self.tile_size - self.overlap

        row = 0
        for y in range(0, img.height, step):
            col = 0
            for x in range(0, img.width, step):
                x2 = min(x + self.tile_size, img.width)
                y2 = min(y + self.tile_size, img.height)

                tile = img.crop((x, y, x2, y2))
                tile_id = f"{self.job_id}_tile_{row}_{col}"
                tile_path = self.output_dir / f"{tile_id}.png"
                tile.save(tile_path, format="PNG")

                tiles.append(
                    {
                        "tile_id": tile_id,
                        "path": str(tile_path),
                        "row": row,
                        "col": col,
                        "x": x,
                        "y": y,
                        "width": x2 - x,
                        "height": y2 - y,
                    }
                )
                col += 1
            row += 1

        return tiles

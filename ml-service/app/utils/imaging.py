import base64
import io
from typing import Optional, Tuple

from PIL import Image


def image_to_base64_png(image: Image.Image, max_size: Optional[Tuple[int, int]] = None) -> str:
    img = image.copy()
    if max_size:
        img.thumbnail(max_size, Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()

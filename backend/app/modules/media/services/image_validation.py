"""Validate the exact staged object off the event loop before publication."""
import asyncio
from io import BytesIO
from threading import BoundedSemaphore

from botocore.exceptions import BotoCoreError
from PIL import Image

from app.integrations.storage import is_image, unavailable
from app.modules.catalog.services.catalog import fail

FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP", "image/avif": "AVIF"}
MAX_PIXELS = 16_000_000
decoder = BoundedSemaphore(1)


def decodable(data: bytes, content_type: str) -> bool:
    if not is_image(data[:32], content_type):
        return False
    try:
        with decoder, Image.open(BytesIO(data), formats=[FORMATS[content_type]]) as image:
            if image.width * image.height > MAX_PIXELS or getattr(image, "n_frames", 1) != 1:
                return False
            image.load()
            return True
    except (Image.DecompressionBombError, OSError, ValueError, SyntaxError, OverflowError, EOFError):
        return False


def read_object(stream, size):
    try:
        return stream.read(size + 1)
    except (BotoCoreError, OSError):
        raise unavailable() from None
    finally:
        stream.close()


async def validate_upload(stream, media):
    data = await asyncio.to_thread(read_object, stream, media.size)
    if len(data) != media.size or not await asyncio.to_thread(decodable, data, media.content_type):
        fail("INVALID_IMAGE", "Upload a valid single image of at most 16 megapixels.", field="file")

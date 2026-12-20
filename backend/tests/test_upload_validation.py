from io import BytesIO
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from PIL import Image

from app.core.errors import AppError
from app.modules.media.services import image_validation, media


def encoded(format):
    buffer = BytesIO()
    Image.new("RGB", (8, 8)).save(buffer, format=format)
    return buffer.getvalue()


@pytest.mark.parametrize("format", ["PNG", "JPEG", "WEBP", "AVIF"])
def test_real_image_decoding_and_type(format, monkeypatch):
    data = encoded(format)
    mime = "image/" + format.lower()
    assert image_validation.decodable(data, mime)
    assert not image_validation.decodable(data[:32], mime)
    monkeypatch.setattr(image_validation, "MAX_PIXELS", 63)
    assert not image_validation.decodable(data, mime)


async def test_owner_and_full_validation_before_immutable_copy(monkeypatch):
    staged = SimpleNamespace(kind="product", owner_id="staff", id="image", object_key="product/image.png",
                             complete=False, content_type="image/png")
    db = SimpleNamespace(scalar=AsyncMock(return_value=staged), commit=AsyncMock())
    rights = frozenset({"products.edit"})
    storage = AsyncMock()
    monkeypatch.setattr(media, "storage_call", storage)
    assert not staged.complete
    with pytest.raises(AppError) as denied:
        await media.complete_upload(db, "image", rights, "different")
    assert denied.value.status_code == 403
    storage.assert_not_awaited()

    for data in (b"\x89PNG\r\n\x1a\n" + b"x" * 40, encoded("PNG")):
        staged.size = len(data)
        stream = BytesIO(data)
        storage.reset_mock()
        storage.side_effect = [{"ContentLength": staged.size, "ContentType": "image/png", "ETag": "abc"},
                               {"Body": stream}, {}, {}]
        if data.endswith(b"x" * 40):
            with pytest.raises(AppError) as invalid:
                await media.complete_upload(db, "image", rights, "staff")
            assert invalid.value.code == "INVALID_IMAGE"
            assert not staged.complete and storage.await_count == 2
            db.commit.assert_not_awaited()
        else:
            await media.complete_upload(db, "image", rights, "staff")
            assert staged.complete and storage.await_args_list[2].kwargs["CopySourceIfMatch"] == "abc"
            db.commit.assert_awaited_once()
        assert stream.closed and storage.await_args_list[1].kwargs["IfMatch"] == "abc"

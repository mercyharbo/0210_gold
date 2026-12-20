import asyncio
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.modules.catalog.models.content import SkuCounter
from app.modules.catalog.services.sku import allocate_sku
from gold_harness import Adapter


def test_concurrent_family_allocation_has_no_duplicates_and_keeps_namespaces(tmp_path):
    # SQLite establishes allocation semantics locally; PostgreSQL concurrency remains a separate checkpoint.
    engine = create_engine(f"sqlite:///{tmp_path / 'sku.sqlite'}", connect_args={"timeout": 20})
    SkuCounter.__table__.create(engine)

    def allocate(index):
        with Session(engine) as db:
            result = asyncio.run(allocate_sku(Adapter(db), "BR"))
            db.commit()
            return result

    try:
        with ThreadPoolExecutor(max_workers=8) as workers:
            codes = list(workers.map(allocate, range(24)))
        assert len(set(codes)) == 24
        assert set(codes) == {f"0210-BR-{index:04d}" for index in range(1, 25)}
        with Session(engine) as db:
            assert asyncio.run(allocate_sku(Adapter(db), "NC")) == "0210-NC-0001"
            db.commit()
            db.get(SkuCounter, "BR").last_value = 9999
            db.commit()
            assert asyncio.run(allocate_sku(Adapter(db), "BR")) == "0210-BR-10000"
            db.rollback()
            assert db.get(SkuCounter, "BR").last_value == 9999
    finally:
        engine.dispose()

import json
from functools import lru_cache
from pathlib import Path


@lru_cache
def nigeria_locations() -> dict[str, list[str]]:
    return json.loads((Path(__file__).parents[1] / "data" / "nigeria_locations.json").read_text(encoding="utf-8"))


def validate_nigerian_state(value: str) -> str:
    if value not in nigeria_locations():
        raise ValueError("Choose a valid Nigerian state or FCT.")
    return value


def state_options() -> list[dict[str, str]]:
    return [{"label": state, "value": state} for state in sorted(nigeria_locations(), key=str.casefold)]


def local_area_options(state: str) -> list[dict[str, str]]:
    return [{"label": area, "value": area} for area in sorted(nigeria_locations()[state], key=str.casefold)]

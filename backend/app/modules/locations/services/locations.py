import json
from functools import lru_cache
from importlib.resources import files


@lru_cache
def nigeria_locations() -> dict[str, list[str]]:
    resource = files("app.modules.locations").joinpath("data/nigeria_locations.json")
    return json.loads(resource.read_text(encoding="utf-8"))


def validate_nigerian_state(value: str) -> str:
    if value not in nigeria_locations():
        raise ValueError("Choose a valid Nigerian state or FCT.")
    return value


def state_options() -> list[dict[str, str]]:
    return [{"label": state, "value": state} for state in sorted(nigeria_locations(), key=str.casefold)]


def local_area_options(state: str) -> list[dict[str, str]]:
    return [{"label": area, "value": area} for area in sorted(nigeria_locations()[state], key=str.casefold)]

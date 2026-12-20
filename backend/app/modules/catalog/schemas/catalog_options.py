from typing import Annotated, Literal

from pydantic import Field

CategoryType = Literal["Fashion", "Gold", "Accessories", "Bags", "Footwear", "Modest Wear"]
ProductLabel = Literal["best seller", "new in", "featured"]
ProductSize = Literal["one size", "xs", "s", "m", "l", "xl", "xxl"] | Annotated[
    str, Field(pattern=r"^[1-9][0-9]?(\.5)?$", description="Numeric size, including half sizes such as 7.5.")]
ProductColor = Literal["gold", "black", "cream", "ivory", "white", "brown", "neutral", "sage", "blush", "rose", "taupe", "lavender", "slate"]
ProductStatus = Literal["draft", "active", "archived"]
ProductPricing = Literal["fixed", "starting_from"]

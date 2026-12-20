from typing import Annotated

from fastapi import APIRouter, Query

from app.schemas.envelope import ApiFailure, ApiSuccess
from app.modules.locations.schemas.locations import LocalAreaQuery, LocationOption
from app.modules.locations.services.locations import local_area_options, state_options

router = APIRouter(prefix="/locations", tags=["locations"], responses={
    500: {"model": ApiFailure, "description": "Unexpected error; a sanitized error envelope is returned.",
        "content": {"application/json": {"example": {"success": False, "status": 500,
            "error": {"code": "INTERNAL_SERVER_ERROR", "message": "The request could not be completed."}}}}},
})


@router.get("/states", response_model=ApiSuccess[list[LocationOption]], operation_id="listNigerianStates",
    summary="List Nigerian states and FCT",
    description="Public GET; no authentication or CSRF token. Alphabetically ordered options from the bundled Nigerian dataset. "
        "Use value unchanged in address.state. Country stays Nigeria; no external location service is called.",
    responses={200: {"description": "State/FCT options.", "content": {"application/json": {"example": {
        "success": True, "status": 200, "message": "States retrieved successfully.",
        "data": [{"label": "Lagos", "value": "Lagos"}],
    }}}}})
async def states():
    return ApiSuccess(status=200, message="States retrieved successfully.", data=state_options())


@router.get("/local-areas", response_model=ApiSuccess[list[LocationOption]], operation_id="listNigerianLocalAreas",
    summary="List a state's local government areas",
    description="Public GET; no authentication or CSRF token. Required state query is case-sensitive and must match "
        "a value from /v1/locations/states. Alphabetically ordered LGAs, not cities or towns. Use value in address.local_area; "
        "address.locality is separate optional free text. Missing, empty or unknown state returns 422 with query.state field errors.",
    responses={
        200: {"description": "Local government area options.", "content": {"application/json": {"example": {
            "success": True, "status": 200, "message": "Local government areas retrieved successfully.",
            "data": [{"label": "Ikeja", "value": "Ikeja"}],
        }}}},
        422: {"model": ApiFailure, "description": "Missing or invalid state query.", "content": {"application/json": {"example": {
            "success": False, "status": 422, "error": {"code": "VALIDATION_ERROR",
                "message": "The request contains invalid fields.",
                "fieldErrors": {"query.state": ["Value error, Choose a valid Nigerian state or FCT."]}},
        }}}},
    })
async def local_areas(query: Annotated[LocalAreaQuery, Query()]):
    return ApiSuccess(status=200, message="Local government areas retrieved successfully.", data=local_area_options(query.state))

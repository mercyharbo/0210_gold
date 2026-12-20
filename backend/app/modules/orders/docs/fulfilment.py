from app.schemas.envelope import ApiFailure

CONFLICT = {"model": ApiFailure, "description": "Payment, acceptance or delivery state conflicts with this transition.",
    "content": {"application/json": {"examples": {
        code: {"value": {"success": False, "status": 409, "error": {"code": code, "message": message}}}
        for code, message in (
            ("ORDER_NOT_PAID", "Only confirmed paid orders can be fulfilled."),
            ("ORDER_NOT_ACCEPTED", "Accept this paid order before starting fulfilment."),
            ("PROCUREMENT_INCOMPLETE", "Inspect and package all supplier pieces before dispatch."),
            ("INVALID_FULFILMENT_TRANSITION", "Fulfilment must move forward one step at a time."),
            ("TRACKING_CONFLICT", "The repeated shipping transition has different tracking details."),
        )
    }}}}

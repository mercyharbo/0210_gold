from copy import deepcopy
from app.modules.checkout.docs.commerce_docs import RESPONSES as COMMERCE_RESPONSES
from app.modules.checkout.docs.commerce_examples import ORDER, ID
from app.schemas.envelope import ApiFailure

DESCRIPTION = (
    "Admin/super_admin with orders.manage_delivery. Cookie or bearer authentication; cookie mutations require "
    "trusted Origin and X-CSRF-Token. UUID order identifier; JSON decision and required private note. "
    "Only verified paid, unfulfilled orders awaiting acceptance can be decided. All new orders require a decision; "
    "pre-migration orders retain not_required. Confirm the complete supplier selection before accepting; no supplier "
    "API call or procurement payment is made. A final whole-order decision is serialized under an order lock. "
    "Repeating the same decision and note returns the existing order without a second audit or notification; "
    "changed replays or legacy/in-progress orders return 409 ACCEPTANCE_CONFLICT. No reversal or partial decision. "
    "Decline leaves payment paid, blocks delivery and sets refund_required=true for customer follow-up. "
    "It does not refund, cancel payment, restock, create store credit or notify guests by email. "
    "Account holders receive an in-app notification. Declines also alert staff. Optional email includes guests. Response includes private decision actor/note/timestamp; "
    "owned order responses expose only acceptance_status and refund_required, with no supplier notes. "
    "Amounts remain immutable NGN snapshots. Times are UTC ISO 8601."
)
BODY = {"decision": "accepted", "note": "Supplier confirmed the ordered design, purity and weight."}
DATA = {**deepcopy(ORDER), "status": "paid", "acceptance_status": "accepted", "refund_required": False,
        "customer_id": "identity_example", "customer_email": "ada@example.com", "audit": [],
        "acceptance": {**BODY, "id": ID, "actor_id": "admin_example", "created_at": "2026-11-13T12:10:00Z"}}
DATA["payment_attempts"][0]["status"] = "succeeded"
RESPONSES = {key: deepcopy(COMMERCE_RESPONSES[key]) for key in (401, 403, 404, 422, 500, 503)}
RESPONSES[200] = {"description": "Decision recorded or identical decision replayed.", "content": {
    "application/json": {"example": {"success": True, "status": 200,
        "message": "Order acceptance decision recorded.", "data": DATA}}}}
RESPONSES[409] = {"model": ApiFailure, "description": "Payment or acceptance state prevents this decision.",
    "content": {"application/json": {"examples": {
        code: {"value": {"success": False, "status": 409, "error": {"code": code, "message": message}}}
        for code, message in (
            ("ORDER_NOT_PAID", "Only confirmed paid orders can be accepted or declined."),
            ("ACCEPTANCE_CONFLICT", "This order already has a different acceptance decision."),
        )
    }}}}

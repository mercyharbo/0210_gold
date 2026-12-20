from app.modules.checkout.docs.commerce_docs import RESPONSES

ACCESS = ("Verified admin or super_admin with orders.manage_procurement, via bearer or session cookie. "
          "UUID order identifier. Private supplier lines and chronological history with UTC timestamps. "
          "Saved variant ID, SKU, size and colour are included when present. Inspect against these details "
          "when recording design_matches. Owned stock lines excluded. No supplier API calls or money movement. ")
WRITE = ("Cookie writes require trusted Origin and X-CSRF-Token. Send JSON and Idempotency-Key. "
         "Identical retries return current progress. Changed payloads conflict. Paid accepted orders only. "
         "Record ordered, supplier_paid (external payment evidence only), in_transit to Nigeria, received, "
         "inspect and packaged. Include every supplier position once. Record each piece against saved grams "
         "and karat, omitting both for non-gold items. Quantity, design, weight or purity discrepancies "
         "produce 200 on_hold and block shipping until a complete reinspection passes. "
         "On hold the message is 'Inspection recorded. Dispatch is on hold.' "
         "Inspection holds alert staff. Packaging notifies account holders and permits shipping after processing. Optional email includes guests. "
         "409 IDEMPOTENCY_CONFLICT for changed retries, PROCUREMENT_LOCKED for ineligible orders, "
         "INVALID_PROCUREMENT_STEP for skipped or reversed steps. 422 INVALID_INSPECTION_LINES includes "
         "fieldErrors.lines for duplicate, missing or unrelated line positions.")
EXAMPLES = {action: {"value": {"action": action, **fields}} for action, fields in {
    "ordered": {"supplier_reference": "PO-012"},
    "supplier_paid": {"payment_reference": "TX-012", "amount": "1200.00", "currency": "AED"},
    "in_transit": {"shipment_reference": "AWB-012"},
    "received": {"receipt_reference": "LAG-012"},
    "inspect": {"lines": [{"position": 0, "pieces": [{"design_matches": True, "karat": "18k",
                                                      "weight_grams": "2.125"}]}], "note": "Scale and purity checked."},
    "packaged": {"package_reference": "PKG-012"},
}.items()}
DATA = {"order_id": "00000000-0000-4000-8000-000000000001", "status": "ordered",
        "lines": [{"position": 0, "name": "Gold bracelet", "quantity": 1, "karat": "18k", "weight_grams": "2.125"}],
        "history": [{"actor_id": "staff_example", "created_at": "2026-12-20T12:00:00Z", "sequence": 1,
                     "status": "ordered", "details": EXAMPLES["ordered"]["value"]}]}


def responses(message):
    docs = {code: RESPONSES[code] for code in (401, 403, 500, 503)}
    docs[200] = {"content": {"application/json": {"example": {
        "success": True, "status": 200, "message": message, "data": DATA}}}}
    for status, code, text in (
        (404, "ORDER_NOT_FOUND", "Order was not found."),
        (409, "PROCUREMENT_NOT_REQUIRED", "This order has no supplier workflow."),
        (422, "VALIDATION_ERROR", "The request contains invalid fields."),
    ):
        error = {"code": code, "message": text}
        if status == 422:
            error["fieldErrors"] = {"path.identifier": ["Input should be a valid UUID."]}
        docs[status] = {**RESPONSES[status], "description": text, "content": {"application/json": {
            "example": {"success": False, "status": status, "error": error}}}}
    return docs

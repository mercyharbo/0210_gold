from app.modules.checkout.docs.commerce_docs import RESPONSES

ACCESS = ("Verified admin or super_admin using bearer or cookie. NGN amounts, UTC timestamps. "
          "Use only non-sensitive business references and notes. ")
WRITE = ("JSON and a unique Idempotency-Key per operation. Cookie writes require trusted Origin and X-CSRF-Token. "
         "Same staff, key and payload return current sale or original adjustment. Changed retries conflict. "
         "No online payment confirmation, refund or transfer. ")
READ = "Requires inventory.view. Newest first, one-based pages, exact filters combined. No changes."
PRODUCT = "00000000-0000-4000-8000-000000000001"
ID = "00000000-0000-4000-8000-000000000002"
CREATE = dict(item=dict(product_id=PRODUCT, quantity=1), reference="IG-021", channel="instagram",
              availability_mode="owned_stock", unit_price="150000.00", amount="75000.00", receipt="RC-001")
SECOND = "00000000-0000-4000-8000-000000000003"
BATCH = dict(
    reference="IG-022", channel="instagram", receipt="RC-003", amount="75000.00",
    customer=dict(name="Example buyer", email="buyer@example.test"),
    items=[
        dict(item=CREATE["item"], availability_mode="owned_stock", unit_price="150000.00"),
        dict(item=dict(product_id=SECOND, quantity=2), availability_mode="supplier", unit_price="20000.00"),
    ],
)
COLLECT = dict(receipt="RC-002", amount="75000.00", expected_collected="75000.00")
CLOSE = dict(action="cancelled", restock=True, reason="Piece released after cancellation.", expected_collected="75000.00")
REVISION = ("Send expected_collected from the reviewed sale. A concurrent payment causes 409 SALE_CHANGED. "
            "A confirmed retry with the original key and payload returns the current sale without repeating the action. ")
ADJUST = dict(product_id=PRODUCT, kind="receipt", change=3, expected_stock=3, reason_code="received", reason="Incoming stock checked.")
SALE = dict(id=ID, reference="IG-021", channel="instagram", product_id=PRODUCT, quantity=1,
            snapshot=dict(name="Stud earrings", sku="0210-ER-0001", availability_mode="owned_stock",
                          unit_price="150000.00"), status="deposit", total="150000.00", collected="75000.00",
            balance_due="75000.00", created_at="2026-12-20T12:00:00Z")
SALE["lines"] = [dict(product_id=PRODUCT, snapshot=SALE["snapshot"], quantity=1, line_total=SALE["total"])]
DETAIL = dict(sale=dict(SALE, status="cancelled", balance_due="0.00"),
              payments=dict(page=1, page_size=20, total=1, items=[dict(
    id=SECOND, kind="sale", receipt=CREATE["receipt"], amount=SALE["collected"],
    actor_id="staff_example", actor_name="Example staff", created_at=SALE["created_at"],
)]), closure=dict(action="cancelled", reason=CLOSE["reason"], restored_quantity=1,
                  actor_id="staff_example", actor_name="Example staff", created_at="2026-12-21T12:00:00Z"))
DETAIL_READ = ACCESS + (
    "Requires inventory.view. Customer contact also requires inventory.record_sales. Read-only. "
    "GET /v1/admin/inventory/sales/{identifier}?page=1&page_size=20 returns every product and one page of "
    "payments, newest first, one entry per receipt. Closure shows the reason, actor and owned pieces restored. "
    "Payments are historical receipts even after cancellation or return. No refund is issued or verified."
)
BATCH_RESULT = dict(
    SALE, reference=BATCH["reference"], total="190000.00", balance_due="115000.00", customer=BATCH["customer"],
    lines=[*SALE["lines"], dict(product_id=SECOND, quantity=2, line_total="40000.00", snapshot=dict(
        name="Chain bracelet", sku="0210-BR-0002", availability_mode="supplier", unit_price="20000.00",
    ))],
)
SALES_READ = ACCESS + (
    "Requires inventory.view. Contact details also require inventory.record_sales. Read-only, newest first. "
    "Combine filters, for example GET /v1/admin/inventory/sales?q=BR-0002&outstanding_only=true&page=1. "
    "Matching any line returns the whole sale once. Dates filter sale creation in Africa/Lagos. "
    "Summary covers all matching deposits and completed sales, with current collections including later payments. "
    "Cancelled and returned sales appear in history and the row count only. An inverted date range returns "
    "422 INVALID_DATE_RANGE with a query.date_to field error."
)
SALES_PAGE = dict(page=1, page_size=20, total=1, items=[BATCH_RESULT], summary=dict(
    total="190000.00", collected="75000.00", balance_due="115000.00", open_deposits=1,
))
ENTRY = dict(id=ID, product_id=PRODUCT, actor_id="staff_example", stock_before=3, stock_after=6,
             kind="receipt", amount="0.00", reason=ADJUST["reason"], reason_code="received", created_at=SALE["created_at"])
HISTORY = dict(page=1, page_size=20, total=1, pieces_in=3, pieces_out=0, items=[
    dict(**ENTRY, product_name="Beaded bracelet", sku="0210-BR-0001", variant_sku=None, karat=None,
         weight_grams=None, max_weight_grams=None, actor_name="Example staff", sale_reference=None)])
CHANNELS = [dict(channel=name, basis="bachs_verified" if name == "website" else "staff_recorded",
                 gross_collected="75000.00" if name == "instagram" else "0.00", receipts=int(name == "instagram"))
            for name in ("website", "instagram", "whatsapp", "offline")]


def responses(message, data, *, write=False, sale=False, field="query.page"):
    docs = {500: RESPONSES[500]}
    docs[200] = {"content": {"application/json": {"example": {
        "success": True, "status": 200, "message": message, "data": data}}}}
    errors = [
        (401, "UNAUTHENTICATED", "Sign in to continue."),
        (403, "FORBIDDEN", "You do not have permission to do this."),
        (409, "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue."),
        (422, "VALIDATION_ERROR", "The request contains invalid fields."),
        (503, "DATABASE_UNAVAILABLE", "This service is temporarily unavailable. Please try again."),
    ]
    if sale and not write:
        errors.append((404, "SALE_NOT_FOUND", "External sale was not found."))
    if write:
        errors.append((409, "IDEMPOTENCY_CONFLICT", "This inventory key was already used for a different request."))
        errors.append((404, "SALE_NOT_FOUND", "External sale was not found.") if sale else
                      (404, "PRODUCT_NOT_FOUND", "Product was not found."))
    if write and field == "change":
        errors.append((409, "STOCK_CHANGED", "Stock changed. Refresh inventory and review the new counts before saving."))
    for status, code, text in errors:
        error = {"code": code, "message": text}
        if status == 422:
            error["fieldErrors"] = {field: ["Field required" if write or field == "query.date_from"
                                           else "Input should be greater than or equal to 1"]}
        docs[status] = {**RESPONSES[status], "description": text, "content": {"application/json": {
            "example": {"success": False, "status": status, "error": error}}}}
    return docs

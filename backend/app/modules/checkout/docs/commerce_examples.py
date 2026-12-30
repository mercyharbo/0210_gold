from copy import deepcopy
from app.modules.payments.schemas.payment_events import PaymentEvent

ID = "00000000-0000-4000-8000-000000000001"
SHIPPING = {"name": "Ada James", "phone": "+2348012345678", "address": "12 Example Street", "country": "Nigeria", "state": "Lagos", "local_area": "Ikeja"}
QUOTE_BODY = {"items": [{"product_id": ID, "quantity": 1}], "shipping": SHIPPING}
LINE = {"product_id": ID, "sku": "0210-PD-0001", "name": "Gold pendant", "slug": "gold-pendant", "quantity": 1,
        "size": None, "color": None, "karat": None, "unit_price": "120000.00", "line_total": "120000.00"}
TOTALS = {"items": [LINE], "shipping": SHIPPING, "subtotal": "120000.00", "delivery": "5000.00", "total": "125000.00", "currency": "NGN"}
ATTEMPT = {"id": ID, "status": "pending", "checkout_id": "chk_example", "checkout_url": "https://checkout.bachs.io/c/example", "expires_at": "2026-11-13T12:30:00Z"}
ORDER = {**TOTALS, "id": ID, "checkout_type": "signed_in", "status": "awaiting_payment", "acceptance_status": "pending", "refund_required": False, "review_reason": None,
         "expires_at": "2026-11-13T12:30:00Z", "created_at": "2026-11-13T12:00:00Z", "payment_attempts": [ATTEMPT],
         "fulfilment_status": "unfulfilled", "carrier": None, "tracking_reference": None, "fulfilment_history": []}
EVENT = {"id": "evt_example", "type": "collection.succeeded", "organization_id": "acct_example", "created_at": "2026-11-13T12:05:00Z", "environment": "sandbox", "data": {
    "checkout_id": "chk_example", "reference": ID, "charge_id": "ch_example", "amount": "125000.00", "currency": "NGN", "status": "SUCCEEDED", "fee_bearer": "merchant"}}

MESSAGES = {
    "receiveBachsWebhook": "Bachs event received.",
    "getAdminOrder": "Order details loaded.",
    "reconcileBachsPayment": "Payment status checked.",
    "listAdminOrders": "Orders loaded.",
    "priceShoppingCart": "Bag prices updated.",
    "startGuestCheckout": "Guest checkout is ready.",
    "createCheckoutQuote": "Checkout quote is ready. Review the total before paying.",
    "createOrder": "Order created. Complete sandbox payment before the reservation expires.",
    "getOwnedOrder": "Order details loaded.",
    "cancelOwnedOrder": "Order cancellation processed.",
    "initiateOrderPayment": "Sandbox payment is ready.",
    "verifyOwnedPayment": "Payment status checked.",
}


def add_commerce_examples(schema):
    event_schema = PaymentEvent.model_json_schema(ref_template="#/components/schemas/{model}")
    definitions = event_schema.pop("$defs", {})
    schema["components"]["schemas"].update(definitions)
    schema["components"]["schemas"]["PaymentEvent"] = event_schema
    for path, methods in schema["paths"].items():
        if not path.startswith(("/v1/orders", "/v1/cart/", "/v1/checkout/", "/v1/admin/orders", "/v1/admin/payment-attempts/", "/v1/webhooks/")):
            continue
        for method, operation in methods.items():
            if operation.get("operationId") == "decideOrderAcceptance":
                # Reattach after FastAPI encoding so required nullable fields remain explicit.
                from app.modules.orders.docs.acceptance import DATA
                operation["responses"]["200"]["content"]["application/json"]["example"] = {
                    "success": True, "status": 200, "message": "Order acceptance decision recorded.", "data": deepcopy(DATA)}
                continue
            if path in ("/v1/cart/quote", "/v1/checkout/quote"):
                operation["description"] += (
                    " Stock conflicts identify all rows sharing the affected stock pool in error.fieldErrors "
                    "using zero-based items.N.quantity keys. Supplier unavailability returns 409 SUPPLIER_UNAVAILABLE "
                    "on items.N.product_id or items.N.variant_id.")
                conflict = operation["responses"]["409"]["content"]["application/json"]
                conflict.pop("example", None)
                conflict["examples"] = {
                    code: {"value": {"success": False, "status": 409, "error": {
                        "code": code, "message": message, "fieldErrors": {field: [message] for field in fields}}}}
                    for code, message, fields in (
                        ("INSUFFICIENT_STOCK", "Reduce the combined quantity of these selections.",
                         ["items.0.quantity", "items.1.quantity"]),
                        ("SUPPLIER_UNAVAILABLE", "This selection is currently unavailable.", ["items.0.product_id"]),
                    )
                }
            body = None
            data = deepcopy(ORDER)
            status = "200"
            if path == "/v1/checkout/guest-session":
                data = {"expires_at": "2026-12-31T12:00:00Z"}
            elif path == "/v1/cart/quote":
                body = {"items": QUOTE_BODY["items"]}
                data = {"items": [LINE], "subtotal": "120000.00", "currency": "NGN", "delivery": None, "total": None}
            elif path.endswith("/quote"):
                body = QUOTE_BODY
                data = {**TOTALS, "checkout_type": "signed_in", "id": ID, "expires_at": "2026-11-13T12:05:00Z"}
            elif path == "/v1/orders" and method == "post":
                body, status = {"quote_id": ID}, "201"
            elif path.endswith("/cancel"):
                data["status"] = "cancelled"
                data["payment_attempts"] = []
            elif path.endswith("/payment-attempts"):
                data = ATTEMPT
            elif path.startswith("/v1/admin/"):
                data.update(customer_id="identity_example", customer_email="ada@example.com", audit=[])
                data["items"] = [{**line, "image_url": "https://images.example.com/catalog/gold-pendant.webp",
                                  "image_alt": "Gold pendant on a neutral background"} for line in data["items"]]
                if path == "/v1/admin/orders":
                    data = {"items": [data], "total": 1, "page": 1, "page_size": 24}
            elif path.endswith("/bachs"):
                operation["description"] += (
                    " Signed refund.created, refund.paid and refund.failed require data.refund_id, charge_id and "
                    "reference (local attempt UUID). Missing identifiers return 400. Unmatched events are recorded "
                    "without changing orders. Matching events retrieve Bachs evidence before updating the case. "
                    "Conflicting evidence returns 409 and provider unavailability returns 503 for redelivery.")
                operation["x-refund-example"] = {**EVENT, "type": "refund.paid", "data": {
                    "refund_id": "rfnd_example", "reference": ID, "charge_id": "ch_example", "status": "success"}}
                body, data = EVENT, {"received": True, "outcome": "applied"}
            if body is not None:
                operation["requestBody"]["content"]["application/json"]["example"] = body
            operation["responses"][status]["content"]["application/json"]["example"] = {
                "success": True, "status": int(status), "data": data, "message": MESSAGES.get(operation.get("operationId"))}
    return schema

from copy import deepcopy
from app.modules.checkout.docs.commerce_examples import ID, ORDER
from app.modules.customers.docs.account_docs import PROFILE_UPDATE_EXAMPLE, ACCOUNT_MESSAGES, WISHLIST_ERRORS
from app.modules.customers.docs.address_docs import ADDRESS_MESSAGES
from app.modules.reviews.docs.review_docs import REVIEW_MESSAGES

PROFILE = {"id": "identity_example", "email": "ada@example.com", "name": "Ada James", "first_name": "Ada",
    "last_name": "James", "phone": "+2348012345678", "role": "customer",
    "created_at": "2026-11-18T12:00:00Z", "updated_at": "2026-11-18T12:00:00Z"}
ADDRESS_BODY = {"label": "Home", "recipient_name": "Ada James", "phone": "+2348012345678",
    "address_line_1": "12 Example Street", "address_line_2": None, "country": "Nigeria", "state": "Lagos",
    "local_area": "Ikeja", "locality": None, "postal_code": None, "delivery_notes": None}
ADDRESS = {**ADDRESS_BODY, "id": ID, "is_default": True, "created_at": "2026-11-18T12:00:00Z"}
REVIEW_BODY = {"rating": 5, "comment": "The pendant matches the description and arrived safely."}
REVIEW = {**REVIEW_BODY, "id": ID, "product_id": ID, "status": "pending", "verified_purchase": True,
    "created_at": "2026-11-18T12:00:00Z", "updated_at": "2026-11-18T12:00:00Z"}
OWNED_REVIEW = {**REVIEW, "product": {"name": "Gold pendant", "slug": "gold-pendant"}}
ADMIN_REVIEW = {**REVIEW, "customer_id": "identity_example", "moderation_note": None, "moderated_by": None,
    "customer": {"id": PROFILE["id"], "name": PROFILE["name"], "email": PROFILE["email"]},
    "product": {"id": ID, "name": "Gold pendant", "slug": "gold-pendant", "image_url": None, "image_alt": None}}
NOTIFICATION = {"id": ID, "kind": "payment", "message": "Payment confirmed for your order.", "resource_id": ID,
    "is_read": False, "created_at": "2026-11-18T12:00:00Z"}
CUSTOMER = {"profile": PROFILE, "order_count": 1, "paid_order_count": 1, "paid_total": "125000.00",
            "purchase_count": 1, "purchase_total": "125000.00"}


def page(item):
    return {"items": [item], "total": 1, "page": 1, "page_size": 24}


def add_account_examples(schema):
    order = deepcopy(ORDER)
    order.update(fulfilment_status="unfulfilled", carrier=None, tracking_reference=None, fulfilment_history=[])
    admin_order = {**order, "customer_id": PROFILE["id"], "customer_email": PROFILE["email"], "audit": []}
    admin_order["items"] = [{**line, "image_url": "https://images.example.com/catalog/gold-pendant.webp",
                             "image_alt": "Gold pendant on a neutral background"} for line in order["items"]]
    examples = {
        "getAccountProfile": (None, PROFILE), "patchAccountProfile": ({"first_name": "Ada", "phone": None}, PROFILE),
        "getCategoryPreferences": (None, {"category_ids": [ID]}),
        "replaceCategoryPreferences": ({"category_ids": [ID]}, {"category_ids": [ID]}),
        "listOwnedAddresses": (None, [ADDRESS]), "createOwnedAddress": ({**ADDRESS_BODY, "is_default": False}, ADDRESS),
        "patchOwnedAddress": ({"address_line_1": "14 Example Street"}, {**ADDRESS, "address_line_1": "14 Example Street"}),
        "deleteOwnedAddress": (None, {"deleted": True}), "setDefaultAddress": (None, ADDRESS),
        "listOwnedWishlist": (None, page({"product_id": ID, "name": "Gold pendant", "slug": "gold-pendant",
            "listed": True, "availability_mode": "owned_stock", "starting_from": False, "available_variants": 0,
            "display_price": {"amount": 120000, "currency": "NGN", "available": True, "reason": None, "karat": None},
            "image_url": None, "image_alt": None, "available": True, "created_at": "2026-11-18T12:00:00Z"})),
        "addWishlistProduct": (None, {"changed": 1}), "removeWishlistProduct": (None, {"changed": 1}),
        "getProductReviewEligibility": (None, {"account_id": PROFILE["id"], "product_id": ID,
                                               "eligible": True, "review": REVIEW}),
        "listOwnedReviews": (None, page(OWNED_REVIEW)), "writePurchasedProductReview": (REVIEW_BODY, REVIEW),
        "deleteOwnedProductReview": (None, {"deleted": True}),
        "listApprovedProductReviews": (None, {**page({**REVIEW_BODY, "id": ID, "author_name": "Ada",
            "verified_purchase": True, "created_at": "2026-11-18T12:00:00Z"}), "average_rating": "5.00", "rating_count": 1}),
        "listModerationReviews": (None, page(ADMIN_REVIEW)),
        "moderateProductReview": ({"status": "approved", "moderation_note": None},
            {**ADMIN_REVIEW, "status": "approved", "moderated_by": "admin_example"}),
        "bulkModerateProductReviews": ({"review_ids": [ID], "status": "approved"},
            [{**ADMIN_REVIEW, "status": "approved", "moderated_by": "admin_example"}]),
        "listOwnedOrderHistory": (None, page(order)), "listAdminCustomers": (None, page(CUSTOMER)),
        "getAdminCustomerMetrics": (None, {"total_customers": 128, "new_customers": 12,
                                           "paying_customers": 68, "repeat_buyers": 24}),
        "getAdminCustomer": (None, CUSTOMER),
        "transitionOrderFulfilment": ({"status": "processing"}, {**admin_order, "status": "paid", "acceptance_status": "accepted", "fulfilment_status": "processing",
            "fulfilment_history": [{"status": "processing", "carrier": None, "tracking_reference": None,
                                    "created_at": "2026-12-04T12:00:00Z", "actor_id": "admin_example"}]}),
        "bulkTransitionOrderFulfilment": ({"order_ids": [ID], "status": "processing"},
            [{**admin_order, "status": "paid", "acceptance_status": "accepted", "fulfilment_status": "processing"}]),
    }
    examples["listCustomerNotifications"] = (None, {**page(NOTIFICATION), "account_id": PROFILE["id"], "unread_count": 1})
    examples["readCustomerNotification"] = ({"is_read": True}, {"changed": 1})
    examples["readAllCustomerNotifications"] = (None, {"changed": 1})
    for methods in schema["paths"].values():
        for operation in methods.values():
            identifier = operation.get("operationId")
            if identifier not in examples:
                continue
            if identifier in {"transitionOrderFulfilment", "bulkTransitionOrderFulfilment"}:
                operation["description"] += (
                    " Shipping requires packaged status on every supplier order. "
                    "409 PROCUREMENT_INCOMPLETE blocks the entire batch if any supplier order is unready.")
            body, data = examples[identifier]
            if body is not None:
                operation["requestBody"]["content"]["application/json"]["example"] = deepcopy(body)
            status = "201" if identifier == "createOwnedAddress" else "200"
            operation["responses"][status]["content"]["application/json"]["example"] = {
                "success": True, "status": int(status),
                "message": REVIEW_MESSAGES.get(identifier, ACCOUNT_MESSAGES.get(identifier, ADDRESS_MESSAGES.get(identifier))),
                "data": deepcopy(data)}
            if identifier in {"readCustomerNotification", "readAllCustomerNotifications",
                              "addWishlistProduct", "removeWishlistProduct", "writePurchasedProductReview",
                              "deleteOwnedProductReview", "moderateProductReview", "bulkModerateProductReviews"} and not any(
                parameter["name"] == "X-CSRF-Token" for parameter in operation.get("parameters", [])
            ):
                operation.setdefault("parameters", []).extend([
                    {"name": "Origin", "in": "header", "required": False, "schema": {"type": "string"},
                     "description": "Required trusted origin with cookie authentication."},
                    {"name": "X-CSRF-Token", "in": "header", "required": False, "schema": {"type": "string"},
                     "description": "Required with cookie authentication; supplied automatically by useApiRequest."},
                ])
            if identifier in {"listOwnedWishlist", "addWishlistProduct", "removeWishlistProduct"}:
                for code, error in WISHLIST_ERRORS.items():
                    if code == 404 and identifier != 'addWishlistProduct':
                        continue
                    response = operation["responses"][str(code)]
                    response["description"] = error["description"]
                    response["content"]["application/json"]["example"] = deepcopy(error["content"]["application/json"]["example"])
                if identifier != "addWishlistProduct":
                    operation["responses"].pop("404", None)
                if identifier == "listOwnedWishlist":
                    operation["responses"]["422"]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
                        "query.page": ["Input should be greater than or equal to 1"]}
            if identifier == "replaceCategoryPreferences":
                operation["responses"]["422"]["content"]["application/json"] = {"examples": {
                    "required": {"value": {"success": False, "status": 422, "error": {
                        "code": "VALIDATION_ERROR", "message": "The request contains invalid fields.",
                        "fieldErrors": {"category_ids": ["Field required"]}}}},
                    "inactive": {"value": {"success": False, "status": 422, "error": {
                        "code": "INVALID_CATEGORY", "message": "Choose active, existing categories.",
                        "fieldErrors": {"category_ids": ["Choose active, existing categories."]}}}},
                }}
                operation.setdefault("parameters", []).extend([
                    {"name": "Origin", "in": "header", "required": False, "schema": {"type": "string"},
                     "description": "Required trusted application origin for cookie-authenticated writes."},
                    {"name": "X-CSRF-Token", "in": "header", "required": False, "schema": {"type": "string"},
                     "description": "Required with cookie authentication; useApiRequest obtains and attaches it automatically."},
                ])
            if identifier in ADDRESS_MESSAGES and identifier != "listOwnedAddresses":
                operation.setdefault("parameters", []).extend([
                    {"name": "Origin", "in": "header", "required": False, "schema": {"type": "string"},
                     "description": "Required trusted application origin for cookie-authenticated mutations; forwarded by the frontend proxy."},
                    {"name": "X-CSRF-Token", "in": "header", "required": False, "schema": {"type": "string"},
                     "description": "Required with cookie authentication: token from GET /v1/auth/csrf and its cookie. useApiRequest supplies it."},
                ])
            if identifier == "patchAccountProfile":
                operation["responses"][status]["content"]["application/json"]["example"] = deepcopy(PROFILE_UPDATE_EXAMPLE)
    return schema

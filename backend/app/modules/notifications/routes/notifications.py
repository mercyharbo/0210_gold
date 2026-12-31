from uuid import UUID
from fastapi import APIRouter, Body, Query, Response
from app.modules.customers.docs.account_docs import DIRECTORY_ERRORS, DIRECTORY_VALIDATION, directory_error
from app.modules.customers.docs.account_docs import Admin, Customer, Session, ACCOUNT_MESSAGES, PRIVATE, ADMIN, PageNumber, PageSize
from app.modules.customers.schemas.account import Page
from app.schemas.envelope import ApiSuccess
from app.modules.fulfilment.schemas.operations import ChangedData, CustomerInbox, NotificationData, ReadBody
from app.modules.notifications.services import notifications

router = APIRouter(tags=["in-app notifications"])


CUSTOMER_ERRORS = {
    **DIRECTORY_ERRORS,
    403: directory_error(403, "EMAIL_NOT_VERIFIED", "Verify your email before continuing."),
    409: directory_error(409, "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue."),
}
CUSTOMER_WRITE = PRIVATE + "Session or bearer token. Cookie writes require trusted Origin and X-CSRF-Token. "


@router.get("/account/notifications", response_model=ApiSuccess[CustomerInbox], operation_id="listCustomerNotifications",
    responses={**CUSTOMER_ERRORS, 422: DIRECTORY_VALIDATION}, summary="Read your customer inbox",
    description=PRIVATE + "Session or bearer token. Newest first by UTC creation time, then ID. Total counts filtered "
    "messages before pagination. Excludes staff messages. Reading leaves unread status unchanged. Order, payment, "
    "refund and fulfilment resource IDs identify orders. Review IDs identify reviews. Private, no-store.")
async def customer_list(session: Session, customer: Customer, response: Response, page: PageNumber = 1,
                        page_size: PageSize = 24, unread_only: bool = Query(False, description="Only unread messages.")):
    response.headers["Cache-Control"] = "private, no-store"
    data = await notifications.listing(session, customer.id, "customer", page, page_size, unread_only)
    return ApiSuccess(status=200, message=ACCOUNT_MESSAGES["listCustomerNotifications"], data=data)


@router.patch("/account/notifications/{identifier}", response_model=ApiSuccess[ChangedData],
    operation_id="readCustomerNotification", summary="Mark your notification read",
    responses={**CUSTOMER_ERRORS, 404: directory_error(404, "NOTIFICATION_NOT_FOUND", "Notification was not found."),
               422: directory_error(422, "VALIDATION_ERROR", "The request contains invalid fields.",
                                    fieldErrors={"is_read": ["Input should be True"]})},
    description=CUSTOMER_WRITE + "Notification UUID. JSON is_read defaults to true and cannot be false. Idempotent. "
    "Changed is 0 or 1. Missing, staff and other recipients' notifications return 404.")
async def customer_read(identifier: UUID, body: ReadBody, session: Session, customer: Customer):
    data = await notifications.mark_read(session, customer.id, "customer", str(identifier))
    return ApiSuccess(status=200, message=ACCOUNT_MESSAGES["readCustomerNotification"], data=data)


@router.post("/account/notifications/read-all", response_model=ApiSuccess[ChangedData],
    operation_id="readAllCustomerNotifications", responses=CUSTOMER_ERRORS, summary="Mark your customer inbox read",
    description=CUSTOMER_WRITE + "No body. Idempotent. Returns the number of unread customer messages changed "
    "across all pages, including zero. Staff notifications remain unchanged.")
async def customer_read_all(session: Session, customer: Customer):
    data = await notifications.mark_read(session, customer.id, "customer")
    return ApiSuccess(status=200, message=ACCOUNT_MESSAGES["readAllCustomerNotifications"], data=data)


EXAMPLE = {
    "id": "00000000-0000-4000-8000-000000000001", "kind": "order",
    "message": "A paid order needs acceptance.", "resource_id": "00000000-0000-4000-8000-000000000002",
    "is_read": False, "created_at": "2026-12-30T09:00:00Z",
}
LOADED = "Notifications loaded."
READ = "Notification marked as read."
ALL_READ = "All notifications marked as read."
WRITE = " Cookie writes require a trusted Origin and X-CSRF-Token. Only your staff inbox changes. Idempotent."


def responses(message, data):
    example = {"success": True, "status": 200, "message": message, "data": data}
    return {**DIRECTORY_ERRORS, 200: {"content": {"application/json": {"example": example}}}}


@router.get("/admin/notifications", response_model=ApiSuccess[Page[NotificationData]],
    operation_id="listAdminNotifications", summary="Read your staff inbox",
    responses={**responses(LOADED, {"items": [EXAMPLE], "page": 1, "page_size": 24, "total": 1}),
               422: DIRECTORY_VALIDATION},
    description=ADMIN + "Newest first, ID breaks ties. Only your staff messages. Times are UTC. "
    "Total counts matching messages before pagination. Reading this list never changes read status.")
async def admin_list(session: Session, admin: Admin, page: PageNumber = 1, page_size: PageSize = 24,
                     unread_only: bool = Query(False, description="Only unread staff messages.")):
    data = await notifications.listing(session, admin.id, "admin", page, page_size, unread_only)
    return ApiSuccess(status=200, message=LOADED, data=data)


@router.patch("/admin/notifications/{identifier}", response_model=ApiSuccess[ChangedData],
    operation_id="readAdminNotification", summary="Mark one staff notification as read",
    responses={**responses(READ, {"changed": 1}),
               404: directory_error(404, "NOTIFICATION_NOT_FOUND", "Notification was not found."),
               422: directory_error(422, "VALIDATION_ERROR", "The request contains invalid fields.",
                                    fieldErrors={"is_read": ["Input should be True"]})},
    description=ADMIN + WRITE + " Notification UUID. JSON is_read defaults to true and cannot be false. "
    "Changed is 0 or 1. Unknown and other recipients' IDs return 404.")
async def admin_read(identifier: UUID, session: Session, admin: Admin,
                     body: ReadBody = Body(examples=[{"is_read": True}])):
    data = await notifications.mark_read(session, admin.id, "admin", str(identifier))
    return ApiSuccess(status=200, message=READ, data=data)


@router.post("/admin/notifications/read-all", response_model=ApiSuccess[ChangedData],
    operation_id="readAllAdminNotifications", summary="Mark your entire staff inbox as read",
    responses=responses(ALL_READ, {"changed": 2}),
    description=ADMIN + WRITE + " No body. Returns the number changed across all pages, including zero.")
async def admin_read_all(session: Session, admin: Admin):
    data = await notifications.mark_read(session, admin.id, "admin")
    return ApiSuccess(status=200, message=ALL_READ, data=data)

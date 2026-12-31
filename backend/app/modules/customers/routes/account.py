from uuid import UUID
from fastapi import APIRouter, Query
from app.modules.customers.docs.account_docs import Customer, Session, ERRORS, PRIVATE, PageNumber, PageSize, PROFILE_UPDATE_EXAMPLE, ACCOUNT_MESSAGES
from app.modules.customers.schemas.account import AddressCreate, AddressData, AddressPatch, Page, PreferencesBody, ProfilePatch, WishlistData
from app.modules.identity.schemas.auth import ProfileData
from app.modules.catalog.schemas.catalog import Deleted
from app.schemas.envelope import ApiSuccess
from app.modules.fulfilment.schemas.operations import ChangedData
from app.modules.customers.services import account
from app.modules.customers.services import addresses
from app.modules.customers.services import wishlist
from app.modules.customers.docs.address_docs import ADDRESS_ERRORS, ADDRESS_MESSAGES, ADDRESS_PRIVATE

router = APIRouter(prefix="/account", tags=["customer account"], responses=ERRORS)


@router.get("/profile", response_model=ApiSuccess[ProfileData], operation_id="getAccountProfile",
    summary="Read your application profile", description=PRIVATE + "Email and role are server-owned; no body.")
async def profile(customer: Customer):
    return ApiSuccess(status=200, data=ProfileData.model_validate(customer))


@router.patch("/profile", response_model=ApiSuccess[ProfileData], operation_id="patchAccountProfile",
    summary="Update your contact profile", description=PRIVATE +
    "Partial JSON update of first_name, last_name and phone. Null clears an optional value; omitted fields are unchanged. "
    "Identity name, email, role and verification are forbidden. Cookie-authenticated requests require a trusted Origin "
    "and X-CSRF-Token from GET /v1/auth/csrf. Returns the saved profile and a human-readable success message.",
    responses={200: {"description": "Contact details saved; identity fields remain unchanged.",
        "content": {"application/json": {"example": PROFILE_UPDATE_EXAMPLE}}}})
async def update_profile(body: ProfilePatch, session: Session, customer: Customer):
    return ApiSuccess(status=200, data=await account.patch_profile(session, customer, body),
        message="Profile updated successfully.")


@router.get("/category-preferences", response_model=ApiSuccess[PreferencesBody], operation_id="getCategoryPreferences",
    summary="Read preferred categories", description=PRIVATE +
        "Returns only active selected category UUIDs, sorted by ID. Match category_ids against GET /v1/catalog/categories "
        "for names, slugs, descriptions, types, images and ordering. Inactive selections remain stored but hidden; "
        "reactivation makes them visible again if membership was not replaced. This GET never deletes preferences.")
async def preferences(session: Session, customer: Customer):
    return ApiSuccess(status=200, data=await account.preferences(session, customer.id),
        message=ACCOUNT_MESSAGES["getCategoryPreferences"])


@router.put("/category-preferences", response_model=ApiSuccess[PreferencesBody], operation_id="replaceCategoryPreferences",
    summary="Replace preferred categories", description=PRIVATE +
        "Complete, atomic replacement. category_ids is required: up to 100 unique active category UUIDs. "
        "An explicit empty list clears all saved selections, including hidden inactive memberships; omitted or null "
        "category_ids is rejected. Cookie requests require trusted Origin and X-CSRF-Token, supplied by useApiRequest. "
        "Returns active selected IDs; use GET /v1/catalog/categories for the full available category records.")
async def update_preferences(body: PreferencesBody, session: Session, customer: Customer):
    return ApiSuccess(status=200, data=await account.replace_preferences(session, customer.id, body),
        message=ACCOUNT_MESSAGES["replaceCategoryPreferences"])


@router.get("/addresses", response_model=ApiSuccess[list[AddressData]], operation_id="listOwnedAddresses",
    summary="List your saved addresses", responses=ADDRESS_ERRORS,
    description=ADDRESS_PRIVATE + "No body; not paginated. Default first, then oldest creation timestamp and ID. An empty account returns data=[].")
async def address_list(session: Session, customer: Customer):
    return ApiSuccess(status=200, message=ADDRESS_MESSAGES["listOwnedAddresses"], data=await addresses.listing(session, customer.id))


@router.post("/addresses", status_code=201, response_model=ApiSuccess[AddressData], operation_id="createOwnedAddress",
    summary="Save a Nigerian delivery address", responses=ADDRESS_ERRORS,
    description=ADDRESS_PRIVATE + "JSON address fields use /v1/locations/states and /v1/locations/local-areas values. "
        "First address becomes default automatically. is_default=true atomically replaces the current default. Saved addresses do not alter placed orders.")
async def address_create(body: AddressCreate, session: Session, customer: Customer):
    return ApiSuccess(status=201, message=ADDRESS_MESSAGES["createOwnedAddress"], data=await addresses.create(session, customer.id, body))


@router.patch("/addresses/{identifier}", response_model=ApiSuccess[AddressData], operation_id="patchOwnedAddress",
    summary="Edit your saved address", responses=ADDRESS_ERRORS,
    description=ADDRESS_PRIVATE + "Partial JSON update; omitted fields stay unchanged and merged address is validated. "
        "Send state and its local_area together when changing state. country and is_default are forbidden; use the separate default endpoint.")
async def address_patch(identifier: UUID, body: AddressPatch, session: Session, customer: Customer):
    return ApiSuccess(status=200, message=ADDRESS_MESSAGES["patchOwnedAddress"], data=await addresses.patch(session, customer.id, str(identifier), body))


@router.delete("/addresses/{identifier}", response_model=ApiSuccess[Deleted], operation_id="deleteOwnedAddress",
    summary="Delete your saved address", responses=ADDRESS_ERRORS,
    description=ADDRESS_PRIVATE + "No body. If default, selects the oldest remaining address with ID as tie-breaker; otherwise leaves default unchanged. Existing order snapshots are preserved.")
async def address_delete(identifier: UUID, session: Session, customer: Customer):
    return ApiSuccess(status=200, message=ADDRESS_MESSAGES["deleteOwnedAddress"], data=await addresses.remove(session, customer.id, str(identifier)))


@router.put("/addresses/{identifier}/default", response_model=ApiSuccess[AddressData], operation_id="setDefaultAddress",
    summary="Choose your default address", responses=ADDRESS_ERRORS,
    description=ADDRESS_PRIVATE + "No body. Idempotent and serialized per customer; at most one address is default, including concurrent calls.")
async def address_default(identifier: UUID, session: Session, customer: Customer):
    return ApiSuccess(status=200, message=ADDRESS_MESSAGES["setDefaultAddress"], data=await addresses.set_default(session, customer.id, str(identifier)))


@router.get("/wishlist", response_model=ApiSuccess[Page[WishlistData]], operation_id="listOwnedWishlist",
    summary="Read your wishlist", description=PRIVATE +
    "Newest first. Saves a product, not a selected option or a reservation. Current prices are whole NGN. "
    "Variants and gold options use the lowest available selection. Active holds reduce owned stock. "
    "Unlisted items remain removable with no product link, price or image. Deleted items disappear.")
async def wishlist_list(session: Session, customer: Customer, page: PageNumber = 1, page_size: PageSize = 24,
                        product_id: list[UUID] | None = Query(None, max_length=100,
                            description="Repeat product_id to restrict membership to up to 100 visible product UUIDs. Only saved matches are returned.")):
    data = await wishlist.listing(session, customer.id, page, page_size, product_id)
    return ApiSuccess(status=200, data=data, message=ACCOUNT_MESSAGES["listOwnedWishlist"])


@router.put("/wishlist/{product_id}", response_model=ApiSuccess[ChangedData], operation_id="addWishlistProduct",
    summary="Save a product", description=PRIVATE + "No body. Product UUID must be publicly active. Idempotent unique customer/product membership; changed is 1 only when inserted.")
async def wishlist_add(product_id: UUID, session: Session, customer: Customer):
    return ApiSuccess(status=200, message=ACCOUNT_MESSAGES["addWishlistProduct"],
        data=await wishlist.membership(session, customer.id, str(product_id), True))


@router.delete("/wishlist/{product_id}", response_model=ApiSuccess[ChangedData], operation_id="removeWishlistProduct",
    summary="Remove a saved product", description=PRIVATE + "No body. Idempotent even when absent; changed is the number removed.")
async def wishlist_remove(product_id: UUID, session: Session, customer: Customer):
    return ApiSuccess(status=200, message=ACCOUNT_MESSAGES["removeWishlistProduct"],
        data=await wishlist.membership(session, customer.id, str(product_id), False))

# 0210 Gold branding update

The display name is **0210 Gold**. The large footer wordmark uses **0210 GOLD**. Storefront/auth copy, metadata, structured data, analytics item branding and backend defaults use the new name.

This is a display-name change, not a new identity system or deployment. Product IDs, browser-storage keys, cookie names, Bachs payment references/idempotency keys, domains and credentials stay unchanged so existing sessions, consent choices, carts and payment retries continue to work.

## Existing store settings

Alembic revision `0007_store_brand` changes only the singleton store settings record when its current `store_name` is exactly `FM LUXE`. It preserves all other values, custom store names, missing settings and other rows. It locks the target row during the update and is safe to rerun.

Run the normal migration command from `backend/` during your separately authorized database/deployment update:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

The migration is prepared and tested against an isolated in-memory database; it is not applied to the remote Neon database in this task. Until applied, a stored old name may still appear in settings-driven output such as the footer copyright. No records are deleted. Downgrade deliberately leaves the display name in place rather than overwrite a later administrator choice; restoring an earlier business name is an explicit settings change.

## External settings to update separately

- If Render or a local environment explicitly sets `APP_NAME`, change that value to `0210 Gold API` and restart/redeploy when authorized. Environment overrides take precedence over the new source default.
- In the Neon branch matching `NEON_AUTH_BASE_URL`, update the Better Auth application name to `0210 Gold` so authentication emails use the new brand. Code changes do not change this provider-owned setting.
- Do not rename branches, databases, buckets, domains, Google OAuth clients or Bachs accounts just to change the display name. Any provider business-name change is a separate operation.

The footer newsletter action still opens the existing popup for both guests and signed-in customers. Only its label changes to **Join the newsletter**; subscription delivery is not implemented by this rename.

The footer brand remains ordinary **0210 GOLD** text in the original inherited font and weight, not SVG or an image. It uses the footer content width for responsive sizing and alignment. The forced viewport height and extra wordmark padding were removed, with tighter spacing between footer groups.

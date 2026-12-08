# Proposed saved organization contract (v1)

Frontend only. Records: id, name, category, website, country, city, industry, favorite, source=user_provided. Maximum 100 local records. HTTPS syntax validation is not verification. No automatic fetching.

Proposed authenticated endpoints: GET/POST /api/v1/saved-organizations, PATCH/DELETE /api/v1/saved-organizations/{id}. Backend must enforce ownership, validation, quotas, duplicate policy and deletion. No transport enabled; no automatic migration or sync. Local storage is browser-wide, not account-isolated. Do not store confidential information. Future migration requires explicit consent.

STEP 06C: optional notes string (max 2000 characters), default empty for legacy records. Proposed PATCH supports editable profile fields and notes; backend must enforce ownership and validation. Notes remain browser-wide and are not confidential storage. Empty notes clears the field. No API transport enabled.

# My Opportunities — proposed backend contract

Frontend only. Existing opportunities, organizations, contacts and message drafts use separate versioned browser-local stores. They are not account-private or synchronized. Analysis history is unavailable in production; application tracking is implemented locally; see OPPORTUNITY-APPLICATIONS-API.md.

Proposed authenticated endpoints (not implemented): GET/POST /api/v1/saved-opportunities; PATCH/DELETE /api/v1/saved-opportunities/{id}. Reuse existing organization, contact and networking contracts. A future counts endpoint must distinguish unavailable collections from confirmed zero counts.

Opportunity fields: id, title, organization, country, city, category, url, deadline, notes, favorite. Validate category against the 12 supported IDs, HTTPS URL, actual calendar date, field bounds and duplicate normalized URLs. Current local limits: 100 records, 1 million serialized characters, 2000 characters for notes, 2048 for URL, 160 for other text fields. Server must enforce authenticated ownership, quotas, pagination, revision-based concurrency and deletion. Local snapshot checks are not atomic across tabs. Migration requires explicit consent; do not silently upload browser data. No remote URL fetching or verified listing claims. Backend team must approve schemas and transport before activation.

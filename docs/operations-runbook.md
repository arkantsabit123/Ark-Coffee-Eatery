# Operations Runbook v2.0 — Ark Coffee & Eatery

**Status:** UPDATED PROCEDURES; GitHub Pages is live, the separate Netlify Production resource is unpublished, and production owner assignment remains pending.

## Production resource boundary
- Public marketing: `https://arkantsabit123.github.io/Ark-Coffee-Eatery/`.
- Transactional Production resource: `https://ark-coffee-eatery-order.netlify.app` (Free plan, currently unpublished).
- Production database/Auth/Storage: Supabase ref `mhpqguiybubdlcepczop` in Singapore (Free plan).
- Staging remains separate: Netlify `ark-coffee-eatery-staging` and Supabase ref `vdvipvwahlmjmdohnzre`.
- Never promote staging in place or reuse its database, Auth users, Storage objects, application password, CA bundle, status secret, or server key in Production.

## 2026-11-18 implementation update
- Approved address: Jl. Boulevard Palem Raya No.38, Lippo Karawaci, Tangerang.
- Approved hours: every day, 07:00–22:00.
- Approved WhatsApp: `6281295709620`.
- Approved Instagram: `arkantsabiit`.
- Approved privacy contact: `arkantsabit025@gmail.com`.
- Approved retention: 12 months.
- Reservation policy: book at least 1 day ahead; start 10:00–20:00, finish by 22:00; maximum 12 people, four per table. A pre-order of at least Rp 250,000 per reservation including tax is required, with full payment.
- Manual payment: bank transfer/e-wallet within 30 minutes; customer sends proof through WhatsApp. Admin review is due within 30 minutes of receiving proof. Customer cancellation and no-show after one hour without contact forfeit payment. Café-side inability to fulfill requires a full refund.
- The development simulator is loopback-only, uses temporary memory and synthetic data, has no authentication, and does not send WhatsApp messages or move money. Do not deploy it.
- The separate local order preview binds to `127.0.0.1:8788`, requires first-run local admin setup, and persists synthetic orders in `.local/orders.sqlite` plus fake proof uploads in `.local/payment-proofs`. Reservation availability, proof review, payment verification, acceptance, and kitchen statuses are demo actions only. Do not deploy it, enter real customer data, or upload real payment screenshots.
- Analytics remains inactive.
- Reservation storage remains inactive for static-only hosting.

## Ownership matrix
| Activity | Responsible | Backup | Frequency |
|---|---|---|---|
| Menu prices and availability | Café manager (TBD) | TBD | On change |
| Reservation, payment verification, and refund execution | Admin / manager / owner (accounts TBD) | TBD | Per request |
| Backend and alerts | Developer/operator (TBD) | TBD | Daily monitor |
| Analytics reporting | Marketing (TBD) | TBD | Weekly |
| Privacy/deletion requests | arkantsabit025@gmail.com (pending formal assignment) | TBD | On request |

## Daily operations
1. In production, review new reservation and payment requests through an authenticated, access-restricted system.
2. Verify transfers using the bank/e-wallet account and WhatsApp proof before confirming.
3. If the café cannot fulfill an already-paid order or reservation, arrange a full refund manually.
4. Do not use either local prototype for real customer information. Reservation simulator records are volatile; local order data and fake proof files persist under `.local/` until manually removed.
5. Update menu availability only through approved content workflow; re-run smoke test.

## Incident playbooks
**Local simulator fails:** reproduce with synthetic data -> inspect the relevant terminal output -> restart the API if needed (reservation demo records clear; SQLite orders persist) -> retest. **Production submissions fail:** confirm `/api/health`; stop transactional submissions, keep the public WhatsApp fallback available, inspect Netlify function and Supabase health without logging PII, then restore the last known-good Netlify deploy. **PII exposure:** restrict access immediately, rotate database/Auth/Storage/status credentials, assess scope, notify the responsible owner, and follow the approved privacy procedure.

## Free-plan backup and rollback procedure
1. Before each release, create an encrypted off-site logical database export with `supabase db dump`; never commit it or place it in the workspace.
2. Export private proof objects separately because database backups contain Storage metadata, not object contents.
3. Restore both database and proof objects into an isolated disposable project, then compare schema, row counts and synthetic status access before declaring backup evidence valid.
4. Netlify rollback republishes the last known-good deploy. Database migrations must be backward compatible; a deploy rollback does not reverse schema changes.
5. Free Supabase projects do not provide the paid daily-backup/PITR guarantee. If a verified manual export and restore drill cannot be maintained, Production is blocked despite a successful application deploy.

## Data governance
- Production reservation database sharing must be restricted to admin, manager, and owner accounts.
- Never place customer phone/name in GA4, URLs, console logs, public screenshots, or issue trackers.
- Retention period **approved:** 12 months for reservation inquiries. Production deletion workflow, access list, and formal owner assignment remain pending. Local order/proof data has no automated retention or deletion; remove the exact ignored `.local/orders.sqlite` and `.local/payment-proofs` contents when the local demo data is no longer needed. Reservation simulator memory clears on process restart.
- Public privacy policy: `src/pages/privacy.astro`.
- Public sitemap: `public/sitemap.xml`.
- Public social preview: `public/og-image.png`.
- Test rows must be labeled and excluded from business metrics.
- Backups and restore testing must be approved and documented; do not publicly share exported Sheet files.

## Change management
Issue -> change proposal -> owner approval for business facts -> branch/PR -> checks -> staging smoke -> release approval -> production smoke -> changelog. Emergency rollback returns to last known-good commit; record incident and follow-up action.

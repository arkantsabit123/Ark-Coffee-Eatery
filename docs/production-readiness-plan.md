# Production readiness plan

**Architecture:** ADR-013 · GitHub Pages marketing → Netlify transactional application → Supabase production · manual transfer only · free plans only.

| Requirement | Implementation files | Remaining release evidence | Status |
|---|---|---|---|
| ARK-F01–F04, F09 | `src/pages/index.astro`, `src/data/*`, public assets | Exact production SHA smoke | Implemented static |
| ARK-F05–F08 | `src/server/order-rules.mjs`, `/api/reservations`, transactional API/store, checkout UI | Hosted production failure/retry and no-false-success E2E | Implemented locally |
| ARK-F06–F07 | `src/server/staging-orders.mjs`, PostgreSQL migrations | Production database, exact-once hosted replay/concurrency evidence | Managed staging verified |
| ARK-F11–F18 | transactional API/store, status/admin pages, private Storage | Role E2E, reservation negative paths, cleanup and rollback | In progress |
| ARK-N01 | Astro UI and `src/styles/global.css` | axe, screen reader and 200% zoom evidence | Open |
| ARK-N02 | `BaseLayout.astro`, sitemap, robots, OG asset | Transactional noindex and production URL inspection | Partial |
| ARK-N03 | package scripts, production/staging builds and tests | CI artifact for exact release SHA and hosted modes | Partial |
| SEC-01 | Auth/MFA, private schema/Storage, route authorization, PostgreSQL rate limiting | Retention deletion and dependency/security audit | In progress |
| OPS-01 | deployment and operations runbooks | Backup/restore and rollback rehearsal | Open |

## Technical execution order

1. Role-aware schema and route authorization.
2. Separate production runtime/configuration and least-privilege production login.
3. Database-backed public abuse controls and fail-closed health behavior.
4. Transactional UI copy and GitHub Pages handoff to the Netlify application.
5. Negative, retry, concurrency, role, privacy and accessibility tests.
6. Retention/deletion, backup/restore, monitoring and rollback procedures.
7. Protected staging retest, cleanup, exact-SHA release candidate and owner sign-off.

## Owner inputs still required before release

- Named people and email addresses for each staff role; credentials and TOTP remain private.
- Receiving bank/e-wallet details entered directly into protected server configuration.
- Named refund approver, deletion owner and operational alert recipient.
- Confirmation of the Supabase organization and its quoted $0 project cost before Production is created. The Free Netlify site `ark-coffee-eatery-order` (ID `7c212e2b-7366-4e9e-8642-ffbb27aa43d6`) is created but unpublished.
- Explicit deployment and production smoke-test authorization.

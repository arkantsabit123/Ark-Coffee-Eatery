# Production staff roles

**Status:** Approved technical role model under ADR-013. Named Supabase Auth accounts and AAL2 MFA are mandatory. This document does not provision users or grant production access.

| Capability | Owner | Manager | Cashier | Operator |
|---|---:|---:|---:|---:|
| Read operational order queue | Yes | Yes | Yes | Yes |
| Review reservation availability | Yes | Yes | No | No |
| Download private payment proof | Yes | Yes | Yes | No |
| Verify or reject payment proof | Yes | Yes | Yes | No |
| Accept a paid order | Yes | Yes | No | No |
| Mark preparing / ready / completed | Yes | Yes | No | Yes |
| Edit or cancel eligible unpaid orders | Yes | Yes | No | No |
| Read audit evidence | Yes | Yes | No | No |
| Manage staff membership and roles | Yes | No | No | No |

## Rules

- One person, one account. Shared passwords or TOTP factors are prohibited.
- Start with one Owner, one or two Managers, at least two Cashiers across shifts, and Operators matching kitchen shifts.
- A Manager may also perform Cashier duties in a small team, but the audit event still records the named actor and role.
- Removing or deactivating membership must deny the next protected request even if an Auth session still exists.
- Role changes are owner-approved. Historic order events keep the actor role recorded at the time of the action.
- Proof access is attachment-only, private, non-cacheable, and unavailable to Operators.
- Payment verification and order acceptance are separate actions. Neither action moves money.

## Implementation map

- Database role and audit snapshot: `supabase/migrations/20261222062745_production_staff_roles.sql`
- Server permission contract: `src/server/staff-roles.mjs`
- Auth/MFA enforcement: `src/server/staging-auth.mjs`
- Per-route authorization: `src/server/staging-api.mjs`
- Admin control visibility: `src/scripts/admin-orders.ts`
- Regression coverage: `tests/staging-api.test.mjs`, `tests/staging-schema.sql`

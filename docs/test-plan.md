# Test Plan v2.0 — Ark Coffee & Eatery

## 2026-12-22 production-path local preflight
- Owner-approved target: GitHub Pages marketing site linking to a separate Netlify transactional application backed by a separate Supabase project; manual transfer only; no gateway or transaction-fee service.
- `npm.cmd run check`: pass, 63 files and zero diagnostics. `npm.cmd run build`: pass, five static pages. `npm.cmd run build:production:netlify`: pass, Netlify SSR function generated.
- `npm.cmd test`: 44 tests, 39 pass, zero fail, five skipped. Skips are the explicit production-artifact run plus mutually conditional Netlify/PostgreSQL scenarios. The production artifact was then rebuilt and invoked separately: 1/1 passed, including production copy and controlled 503 fallback with no credentials.
- New local coverage verifies canonical Netlify Production hostname pinning, staging-project and owner-login rejection, required TLS/manual-transfer configuration, private-token-only transfer instructions, manual-transfer-only requests, per-action staff roles, and durable-rate-limit API behavior.
- Dependency audit initially found one critical and one high transitive issue. Compatible updates and a pinned `tar` 8.1.12 override removed critical/high findings. Fourteen moderate Astro/Netlify toolchain findings remain; audit proposes breaking downgrades, so no forced fix was applied.
- NOT RUN: both new SQL migrations against disposable PostgreSQL; this workstation has no `psql` and no test database URL. No managed Supabase or Netlify production mutation, deployment, real account detail, message or payment occurred.

**Status:** UPDATED IMPLEMENTATION TEST PLAN. A loopback-only, in-memory reservation simulator and a loopback-only SQLite order/admin preview are available for synthetic local tests. Production payment, backend, staging, and deployed-browser scenarios remain unexecuted.

## 2026-11-28 local admin edit and cancellation verification
- `npm.cmd run check`: pass, no diagnostics. `npm.cmd run build`: pass, five static pages. `npm.cmd test`: pass, 28/28.
- API/store regression coverage checks authentication, stale edits, cancellation with the original private link, canonical pricing, reservation minimum and re-review, and protection for attached proof and verified payment.
- Isolated headless Chrome at 375 px passed: edit a synthetic legacy order missing proof, return it to payment, cancel it, find it under Cancelled, replace an item, and edit customer and order details. The customer saw the edited details and cancelled state on the original link; payment controls stayed hidden. Verified orders showed no edit or cancel action.
- The browser test used an in-memory SQLite database and separate loopback services. The existing local database and developer services were preserved.

## 2026-11-28 local reservation checkout verification
- Environment: uncommitted checkout/admin worktree based on `1e45da4`, Node 24.11.1, headless Chrome 158, 375 px customer viewport, and a separate desktop admin browser session. The loopback API used an isolated in-memory SQLite database and a temporary proof directory. External browser requests were blocked.
- Browser E2E passed: admin setup, reservation minimum, reopening the private customer link in a new tab, hiding order details without the token, and unlocking payment only after staff accepts the time slot.
- Browser E2E passed: synthetic PNG upload, admin-only proof download (HTTP 401 without admin session, HTTP 200 with matching bytes for admin), rejection and re-upload, and receipt visibility only after demo payment verification.
- Browser E2E passed: staff manually accepts the paid order, then marks preparing, ready, and completed. Customer status and receipt remain visible after reload.
- `npm.cmd run check`: pass, 0 errors/warnings/hints. `npm.cmd run build`: pass, five routes, including only “Not found” shells for the development-only admin and order-status routes. `npm.cmd test`: pass, 26/26, including 10 order API/store tests. Node emitted its SQLite experimental warning.
- This run covered the reservation transfer path. It did not re-run browser checkout for dine-in, takeaway, GoPay, or cash, or test production payments, notifications, or deployed browsers.

### 2026-11-28 browser retest

- PASS in headless Chrome: dine-in with cash at 375 px, takeaway with GoPay at 768 px, and reservation with BCA at 375 px. All three orders used distinct codes, separate customer and desktop staff sessions, and an isolated in-memory SQLite database.
- Cash showed the pending cash state and omitted the upload form. GoPay and BCA accepted a synthetic PNG, restricted download to staff, and allowed resubmission after rejection. Reservation again gated payment behind staff availability approval and hid details without the status token.
- Each order reached completed after separate staff confirmation, acceptance, preparation, and ready actions. Customer status and demo receipt remained visible after reload. Browser requests were restricted to loopback and no real transaction or message occurred.

## 2026-11-24 local order/admin verification
- The order API runs only on `127.0.0.1:8788`; Astro proxies `/api` during development. SQLite data persists in ignored `.local/orders.sqlite`.
- Local order status changes are demo-only. No money is processed or verified, no reservation availability is checked, and no WhatsApp/email is sent.
- Use synthetic data only. Production builds must omit cart, admin, and payment account details.
- `npm run check`: pass, 0 errors/warnings/hints.
- `npm run build`: pass, 4 static routes.
- `npm test`: pass, 23/23 tests; includes seven local order API/store tests.
- `git diff --check`: pass (Git emitted only existing LF-to-CRLF working-copy notices).
- Browser flow: verified dine-in, takeaway, and reservation checkout; per-item note, BCA/GoPay/cash UI, API-generated distinct order codes, admin setup/order list/payment status, and receipt polling in a second tab. All data was synthetic; no money or message was sent.
- Static build test scans generated JavaScript and route HTML; cart/admin controls and the supplied payment numbers are absent.

## 2026-11-18 implementation evidence
- `npm run check`: pass with 0 diagnostics.
- `npm run build`: pass with 3 static routes, including the privacy page.
- `npm run test`: pass with 14 tests (6 local API tests and 8 static acceptance tests).
- Browser: no horizontal overflow checked at 320, 375, 768, 1024, and 1440 px.
- Browser: all 22 page image elements load after scrolling.
- Live smoke: homepage, hero/menu/gallery images, robots, and 404 return HTTP 200.
- Privacy, sitemap, canonical, and social preview metadata are built for the GitHub Pages release.
- Reservation copy reflects full pre-order payment, manual WhatsApp proof, admin review, cancellation/no-show, and refund terms. No payment API is connected.
- Local API unit tests cover order minimum, H-1 date, booking hours, table-capacity holds, deadlines, refund states, and non-local origin rejection.
- Browser flow: submitted synthetic Rp 275.000 orders, simulated payment proof, exercised admin approval and rejection/refund completion. No WhatsApp message or payment was sent.
- Browser validation found and fixed an invalid HTML phone pattern; re-tested the reservation flow after the fix.
- Asset approval: owner confirmed the current JPG photo assets are theirs and approved their use on 2026-11-18.
- Python HTTP smoke script at `scripts/test_local_reservation.py`: user ran `py test_local_reservation.py` from `scripts` on 2026-11-18; health check, approval, rejection, and refund-completion flows passed. The API was already listening on port 8787; no second instance was started.
- Production-preview accessibility smoke: no horizontal overflow at 320/375/768/1024/1440 px; all 22 images loaded and had alt text; one H1 and header/nav/main/footer landmarks; skip-link moved focus to `main`; nav Enter/Escape and FAQ Enter worked; reduced-motion set scroll behavior to `auto`. This is not a full screen-reader/axe audit.
- Fixed anchor color inheritance that had overridden the skip-link color and made it low-contrast; WhatsApp CTA text now uses the dark ink token on green.
- Remaining P0 integrations require real staging or production evidence.

## Strategy
Unit: policy validation, canonical menu-price calculations, SQLite persistence, and status transitions. Local integration: browser -> loopback-only reservation simulator and Node/SQLite order API with local admin login. Production integration, idempotency, notification delivery, real payment behavior, and deployment remain unimplemented and untested. Manual: visual, screen reader, responsive, cross-browser, and owner content approval. Production: smoke tests using approved safe test data.

## Test environments
| Environment | Purpose | Test data | External effects |
|---|---|---|---|
| Local | unit/build, in-memory reservation simulator, SQLite order/admin demo | synthetic only | no real messages, payment, or external writes; local orders persist in `.local/orders.sqlite` |
| Staging | real end-to-end | synthetic labeled `source=test` | isolated test Sheet or controlled test rows |
| Production | smoke | approved synthetic contact | remove from reporting safely |

## Detailed scenarios
| ID | Area | Action | Expected |
|---|---|---|---|
| UT-01 | Name | Empty, 1, 2, 80, 81 chars | Reject invalid lengths |
| UT-02 | WhatsApp | Invalid, spaces, +62, 08 prefix | Normalize and validate consistently |
| UT-03 | Party size | 0, 1, 20, 21, decimal | Only integer 1–20 |
| UT-04 | Date/time | Yesterday, today, tomorrow, out-of-hours, timezone boundary | Approved slot rules in Asia/Jakarta |
| UT-05 | Notes | 0, 500, 501 chars, HTML, formula prefix | Bound length; sanitize for Sheet |
| IT-01 | Valid submission | Submit once | One row; request ID; correct fields |
| IT-02 | Duplicate | Repeat same idempotency key | One row only |
| IT-03 | Network | Drop request/timeout | No success; safe retry |
| IT-04 | Backend | Sheet unavailable | Failure communicated; no false success |
| IT-05 | Notification | Email fails after row stored | Write status truthful; alert queued/logged |
| IT-06 | Security | Spam burst, oversized body, malicious fields | Abuse protection; no leaked stack trace |
| E2E-01 | WhatsApp | Tap every CTA | Correct owner number + encoded text |
| E2E-02 | Mobile | 320,375,768,1024,1440 | No overflow, all interactions usable |
| E2E-03 | Keyboard | Tab, Shift+Tab, Escape, Enter | Visible focus and operable controls |
| E2E-04 | Motion | Reduced motion enabled | No forced decorative motion |
| E2E-05 | SEO | Inspect canonical, OG, JSON-LD | Correct approved facts only |
| E2E-06 | Analytics | Trigger CTAs and submit | Defined events without PII |
| E2E-07 | Form copy | Submit success | “Request received”, not “confirmed” |
| E2E-08 | Local simulator | Create synthetic reservations, simulate proof, approve one, reject another, and mark its refund complete | Synthetic-only state flow; no real payment or WhatsApp message |
| OPS-01 | Rollback | Revert deployed release | Known-good page/API functional |

## Online staging entry and exit checks

**Status:** The Supabase staging schema, active test staff membership, restricted database login, CA-verified application TLS connection, all six Netlify Deploy Preview variables, and the first private Netlify draft are configured. Anonymous denial, password login and the TOTP challenge reached the protected dashboard. Replace the setup key captured in test evidence before Storage API and complete hosted application E2E.

**Hosted deployment gate:** NO-GO on the current Vercel Hobby workspace. The owner confirmed the project prepares a real café ordering system. Keep hosted E2E pending until a business-eligible hosting destination is approved.

**Rp0 staging retest (2026-11-28):** PostgreSQL 18.1 exposed a concurrent replay collision on the unique status-token hash. The insert now handles conflicts on either unique hash and retrieves the existing order by checkout key. With the disposable loopback database configured, `npm.cmd test` passed 33/33. `node --test tests/staging-postgres.test.mjs` passed five consecutive runs, each with eight simultaneous replays, one persisted order, and matching order codes and status tokens. The new reservation integration test also verifies the minimum, availability gate, AAL2 authorization against the real local staff table, synthetic proof privacy and removal, and editing a cancelled reservation through the same customer link. Auth claims and file storage are test doubles. Type check and both builds passed; hosted E2E remains pending.

**Netlify compatibility (2026-11-28):** Node 24.11.1 and Astro's Netlify adapter 8.2.14 generated SSR artifacts with `npm.cmd run build:staging:netlify`. The full suite with loopback PostgreSQL and `ARK_TEST_NETLIFY_ARTIFACT=local` passed 36 tests; one Preview-only case was skipped in that run and passed separately after rebuilding with simulated `NETLIFY=true`, `CONTEXT=deploy-preview`, `SITE_NAME` and `DEPLOY_PRIME_URL`. The emitted function served the admin login, denied unauthenticated admin data access, and persisted one checkout across a replay using real local PostgreSQL. A simulated production config was rejected, and the emitted Preview function rejected non-preview and wrong-host requests. Static and Vercel staging builds and type checking passed. The real restricted database login later passed CA-verified TLS, but managed Netlify access, hosted Auth/MFA/Storage and actual quota behavior remain unverified.

**Netlify project setup (2026-11-28):** Netlify CLI 27.20.1 completed OAuth for the owner. `netlify api listAccountsForUser` reported team `arkan-tsabit` on Free. `netlify sites:create --name ark-coffee-eatery-staging --account-slug arkan-tsabit --disable-linking --json` returned project ID `9132aa18-9f0d-4dcd-834b-93d648023a85`. A follow-up `netlify sites:list --json` check confirmed no Git repository, no published deployment, and no custom domain. The response did not expose project visibility. Dashboard verification and hosted tests are pending.

**Netlify visibility (2026-11-28, owner-supplied screenshot):** The project settings show Production visibility and Deploy Preview visibility set to Private. This verifies configuration only. Anonymous blocking and the authorized admin/MFA path still require a deployed staging URL.

**Netlify Preview variables (2026-11-29):** The authorized Netlify API verified the expected Free staging project and all six required variable names in the Deploy Preview context: database URL, database CA, status-token secret, Supabase URL, publishable key, and server-only Storage key. The database URL, CA, status-token secret, and Supabase server key were metadata-verified as secrets without reading their values back. No hosted application request or deployment was made.

**Supabase database login (2026-11-29):** On project `vdvipvwahlmjmdohnzre`, `ark_staging_login` has `LOGIN`, `INHERIT`, no privileged role attributes, and membership in `ark_staging_app` with inheritance enabled and admin option disabled. The credential was rotated through an administrator connection, then the application role successfully signed in through the session pooler using the downloaded Supabase CA with `sslmode=verify-full`; the role membership check passed.

**Credential checkpoint completed (2026-11-29):** The owner entered credentials only through local private forms. The application password rotation and real CA-verified login succeeded, and all remaining Netlify Deploy Preview variables were stored in their intended context. The next gate is explicit authorization for a first Deploy Preview, followed by anonymous denial, direct function/admin denial, staff Auth/TOTP, private Storage, checkout, and persistence checks. Hosted application login and deployment remain pending.

**First private Netlify draft (2026-11-29):** Netlify CLI 27.20.1 deployed draft `6b0c1bd2a36000cbdc5c251a` at the protected `deploy-preview-1` alias using an explicit draft plus the Deploy Preview environment context. Anonymous requests to the root, `/admin/`, and the direct SSR function returned 401; the unpublished project domain returned 404. In the authenticated owner browser, `/admin/` rendered with the expected title and login form, did not show the unavailable-runtime banner, and `/api/admin/session` returned the expected unauthenticated 401 instead of 503. No password was submitted, no production deployment was published, and hosted login/TOTP, Storage, checkout and persistence remain unverified.

**TOTP replacement preflight (2026-11-29):** The admin API and browser UI now expose an AAL2-only replacement action. Unit coverage verifies that a verified factor can be unenrolled only from an MFA-complete staff session, the session is signed out after removal, protected orders return 401, and the next password login requires fresh MFA enrollment. Hosted factor replacement remains pending owner interaction because the new setup key and code must never enter test logs or chat.

**Hosted TOTP replacement and order E2E (2026-11-29):** Draft `6b0c1f4ff703672f7a6e8f95` served commit `c389396` with the replacement action. The owner replaced the exposed factor without sharing the new key or code; a read-only follow-up found exactly one verified TOTP factor created at 19:51 WIB. The owner then completed one synthetic dine-in BCA order for two canonical Cinnamon Rolls. Database evidence shows total Rp56,000, revision 7 and the ordered events `order_created`, `payment_proof_uploaded`, `payment_verified`, `order_accepted`, `order_preparing`, `order_ready`, `order_completed`. The private bucket contains one object linked to the single proof row, and all five staff transitions have a non-null staff actor. Cleanup requires separate approval; reservation availability and negative/retry scenarios remain open.

**Local Release Candidate validation (2026-11-29):** `npm.cmd ci` completed from the committed lock inputs. `npm.cmd run check` reported zero diagnostics; static, Vercel-staging, and Netlify-staging builds completed. With `ARK_TEST_POSTGRES_URL` pointing only to the disposable loopback database and a locally emitted Netlify artifact, `npm.cmd test` passed 36 tests with the mutually exclusive Preview-artifact case skipped. A separate simulated Deploy Preview build then passed the hostname-pinning case; its mutually exclusive local-artifact case was skipped. Every conditional test was therefore exercised across the two runs. `npm audit` reported zero critical/high findings after the compatible routing override and 10 moderate findings in the latest Netlify build-tool chain; the audit-proposed fix is an incompatible adapter downgrade. Supabase advisors reported no health findings, one warning that leaked-password protection is disabled, one informational unindexed staff-event foreign key, and one unused-index observation. No hosted setting, schema, or deployment was changed by this validation.

**Hosted schema evidence (2026-11-28, owner-supplied report):** Supabase project `vdvipvwahlmjmdohnzre` applied both migrations successfully with zero errors. The report confirms four private-schema tables with RLS enabled, the non-login `ark_staging_app` role, and a private `ark-payment-proofs` bucket. The SQL files `20261128193000_staging_orders.sql` and `20261128200000_staging_app_role.sql` map to hosted versions `20261128132253` and `20261128132258`, respectively. Do not reapply either file; reconcile the history before using CLI migration push. That original report did not verify the application database login; the later 2026-11-29 credential checkpoint did. Staff MFA, Storage API access, and a hosted application deployment remain unverified.

**Hosted staff access evidence (2026-11-28 through 2026-11-29):** One pre-existing Supabase Auth user has `active = true` in `ark_private.staff_members` on staging ref `vdvipvwahlmjmdohnzre`. The later private Netlify run denied anonymous requests, accepted the staff password and TOTP challenge, and displayed the protected dashboard; a database follow-up found one verified MFA factor. Because the original setup key appeared in shared test evidence, factor replacement is required before order E2E.

**Local PostgreSQL preflight (2026-11-28):** PostgreSQL 18.1 applied the migration and passed `psql -X -f tests/staging-schema.sql` with no SQL errors. The disposable database stood in for Supabase-managed Auth and Storage tables. Tests verified denied direct client access, the private bucket configuration, duplicate checkout key rejection, required reservation details, and payment state consistency. This run does not verify managed Supabase Auth, MFA, Storage API behavior, or a Vercel deployment.

**Local Astro staging implementation (2026-11-28):** Both migrations ran on a disposable PostgreSQL 18.1 database. With `ARK_TEST_POSTGRES_URL` set to that loopback database, `npm.cmd test` passed 32/32, including concurrent idempotent checkout, stale revision rejection, and order transitions under the restricted app role. `npm.cmd run check`, `npm.cmd run build`, `npm.cmd run build:staging`, and `git diff --check` passed. A one-off Chrome smoke run against `astro dev --config astro.staging.config.mjs` passed customer checkout/status, 401 before login, 403 before MFA, enrollment/verification, authorized order list, HTTP-only cookies, no-cache/no-index headers, and sign-out. The browser run used real local PostgreSQL and a mock Supabase Auth service. Proof attachment and download were exercised in API tests with a storage test double. Hosted Supabase and Vercel behavior remains unverified.

| Scope | Required staging evidence |
|---|---|
| ARK-F05–F08, ARK-F11 | Submit a valid synthetic order from the hosted browser and confirm exactly one persistent record, correct total, safe retry, and no false success on failure. |
| ARK-F12–F15 | Invite an authorized test staff member and verify MFA, session expiry, denial without staff access, and private proof handling. Reopen the customer status link in another session and verify details remain unavailable without its token. |
| ARK-F16–F18 | Run availability review, simulated proof review, acceptance and completion. Verify edit/cancel rules, stale revision rejection, and cancellation status on the original customer link. |
| ARK-N01, ARK-N03 | Run release checks on the exact staging revision and record browser accessibility, HTTPS, and deployment evidence. Verify isolated database, storage and credentials, and rehearse restore with synthetic data. |

Keep staging protected, record the test SHA and sanitized evidence, and gate production approval separately. Leave payment and outbound messages disabled.

## Evidence and exit
Record test ID, environment, SHA, device, tester, timestamp, expected/actual, screenshot/log link, defect. P0 scenarios must pass; P1 deviations require written acceptance. Retest all failures on exact release SHA. Local code checks and the E2E-08 demo flow passed on 2026-11-18; production, staging, payment, and persistent-storage scenarios remain untested.

# Changelog

## Unreleased

- Added the same-origin `/api/reservations` production contract backed by the canonical validated, idempotent PostgreSQL order store.
- Routed reservation checkout through the dedicated endpoint while retaining one source of truth for order and reservation lifecycle rules.
- Applied the production role and durable rate-limit migrations to managed staging, restored the private 3 MiB proof bucket through an idempotent migration, and recorded successful grant/RLS/rollback assertions.
- Created the separate unpublished Netlify Free Production resource `ark-coffee-eatery-order`; no Production deployment or secrets were added.
- Created isolated Supabase Free Production project `mhpqguiybubdlcepczop`, applied the reviewed Production schema without the staging role, and verified RLS, grants, private Storage and clean synthetic rollback.
- Configured only the non-secret Supabase URL and publishable key on the Netlify Production context; private runtime and business configuration remains intentionally unset.

## Unreleased — production transaction hardening
- Recorded the owner-approved GitHub Pages → Netlify transactional app → separate Supabase production topology with manual transfer only, free plans only, and no payment gateway or transaction-fee service.
- Added least-privilege Owner, Manager, Cashier and Operator permissions enforced on every staff order action, with role snapshots in audit events and role-aware dashboard controls.
- Added an isolated Netlify production build that rejects staging Supabase, owner database credentials, non-production hosts, incomplete transfer configuration and logins without the non-login production app role.
- Added private-token-only transfer instructions, a single manual-transfer method, database-backed public-route rate limiting, production privacy/copy, and a fail-closed WhatsApp response when the production runtime is unavailable.
- Added production configuration, role, rate-limit and artifact regression tests. No production project, credential, real account detail, deployment, customer message or payment was created.

## Unreleased — Netlify staging compatibility
- Completed the first hosted synthetic order lifecycle on the private draft: one dine-in BCA order stored canonical pricing, uploaded a proof to the private bucket, and advanced through verified, accepted, preparing, ready and completed with all staff events attributed. No real customer or payment data was used.
- Verified replacement of the previously exposed TOTP factor: Supabase contains one newly created verified factor, and the owner reached the protected dashboard with the replacement authenticator.
- Added an AAL2-protected **Replace authenticator** flow that unenrolls the current Supabase TOTP factor, signs the staff session out, and requires fresh enrollment. This provides recovery after a setup key is exposed without manipulating Supabase Auth tables directly.
- Deployed the first private Netlify staging draft on 2026-11-29 without Git integration or a Production publish. Corrected the manual CLI flow to combine `--draft`, the pinned `deploy-preview-1` alias, and the `deploy-preview` environment context; the admin page now reaches the Supabase-backed runtime instead of returning 503.
- Verified anonymous HTTP 401 responses for the draft root, admin route, and direct SSR function; the unpublished project domain remains 404. In the authenticated owner browser, `/admin/` rendered without the unavailable banner and `/api/admin/session` returned the expected pre-login 401.
- Allowed Netlify's generated immutable draft URL format in the hostname guard while continuing to reject the project Production hostname and non-target hosts.
- Prepared a local Release Candidate: clean-installed the lockfile, centralized remaining business facts, exercised every conditional PostgreSQL and Netlify artifact scenario across local and simulated Preview runs, and kept deployment disabled.
- Pinned `path-to-regexp` 6.3.0 through `overrides` to remove the audit's high-severity routing dependency finding. The latest Netlify adapter tree still reports 10 moderate build-tool findings with no compatible non-breaking audit fix; forced adapter downgrades were rejected.
- Added an opt-in Netlify SSR build restricted to generated Deploy Preview hostnames. Verified locally against PostgreSQL and a separately simulated Preview artifact. No Netlify deployment was created.
- Recorded owner approval to prepare private Netlify Free staging for one tester, subject to verifying account access and prerequisites.
- Created the empty staging project on the verified Free team. No artifact was uploaded; dashboard privacy was later confirmed.
- Recorded the dashboard screenshot confirming Private visibility for both Production and Deploy Previews. Hosted access tests remain pending.
- Configured the Supabase staging URL and generated status-token secret for Netlify Deploy Previews only. No deployment was made.
- Rotated the restricted Supabase staging login credential and verified the real application role through the session pooler with the trusted CA and full TLS hostname validation.
- Configured and metadata-verified all six Netlify Deploy Preview variables. Database credentials, the CA, status-token secret, and Supabase server key are stored as secrets; no deployment was made.
- Prepared a local Windows password form for the restricted Supabase staging login with certificate verification and a follow-up check of the application login.

## Unreleased — Rp0 local staging retest
- Fixed concurrent checkout replay when PostgreSQL reports a conflict on the status-token hash. Added PostgreSQL route coverage for reservation, proof privacy, MFA gating and cancelled order editing.
- Recorded the Rp0 hosting comparison and kept hosted staging gated on an approved compatible destination.

## Unreleased — Documentation cleanup
- Removed the three standalone v1 guide duplicates and pointed the verification checklist to the active v2 guides.

## Unreleased — Staging checkout and staff authentication
- Recorded the owner-supplied results of two successful Supabase staging migrations, the verified private schema and bucket, and the local-to-hosted migration version mapping.
- Recorded one active staging staff membership and the configured Vercel Preview protection. Hosted login, MFA and deployment checks remain open.
- Added the opt-in Astro/Vercel staging build and same-origin API for PostgreSQL checkout, private customer status and proof review, and staff order management.
- Added named-staff authorization, Supabase Auth login with TOTP verification, and a restricted database role. The GitHub Pages build remains static.
- Verified the local staging API, PostgreSQL transactions and browser login flow with synthetic data and a mock Auth provider. No hosted changes were made during implementation.

## Unreleased — Online staging preparation
- Recorded the owner's commercial staging scope and blocked deployment on the current Vercel Hobby workspace. Listed the six Preview variables in the staging deployment guide.
- Documented hosting, storage, staff access, and hosted staging acceptance checks in ADR-012 and the test plan.
- Recorded owner approval for private staging and added the initial Supabase migration. The schema smoke test passed on disposable PostgreSQL 18.1; provider connections and hosted execution are still pending.

## Unreleased — Payment backlog
- Deferred QRIS until internal and merchant/provider verification is complete. Evaluate GoPay Merchant first and direct BCA later; no payment integration was activated.

## Unreleased — Local admin order editing and cancellation
- Added staff-only editing and cancellation for unpaid demo orders, including legacy orders awaiting verification without proof. Cancelled orders remain editable from a dedicated view.
- Recalculate totals using canonical menu prices. Preserve the private customer link, keep cancelled orders cancelled, and send active edited reservations back to availability review.
- Block stale edits, mutations while proof is pending, and edits or cancellation after payment verification. Record the staff action in the existing order events.

## Unreleased — Local reservation checkout verification
- Verified the customer and staff browser flow for availability review, private transfer proof upload and resubmission, demo receipt, and order completion using synthetic data.
- Re-tested three browser checkout journeys through completion: dine-in with cash, takeaway with GoPay, and reservation with BCA.
- Re-ran type checking, the static build, and all 26 automated tests. No deployment or production integration was exercised.

## Unreleased — Local order API and admin dashboard
- Connected the development-only cart to a loopback Node API backed by SQLite; server validates canonical menu pricing and assigns unique order codes.
- Added local admin setup/login, order dashboard with periodic refresh, payment-method changes, customer payment notice, and staff-controlled demo paid status.
- Customer receipt is rendered from the saved API order only after the local admin changes its status to paid; no actual funds, messages, or reservation availability are verified.
- Updated privacy and architecture docs to explain that local order data persists in `.local/orders.sqlite` until removed. Use synthetic data only; no deployment.

## Unreleased — Browser cart and reservation preview
- Added a right-side cart drawer with 14 menu item add controls, quantities, per-item notes, subtotal, and localStorage persistence.
- Reorganized checkout into customer name and phone, fulfillment choice, and conditional reservation fields.
- Added dine-in, takeaway, and reservation flows with reservation name, date, time, party size, and Rp 250,000 minimum validation.
- Added BCA, GoPay, and cash options and a customer receipt preview containing order, customer, item, time, fulfillment, and payment details.
- Added an explicit demo payment-status step; no actual transfer is received and no WhatsApp/email is sent.
- Accepted international phone numbers with +country-code formatting.
- Gated cart and payment UI to local development so account details and simulated payment controls are omitted from static production builds.
- Kept cart contents browser-local. The current order preview stores submitted order details in a local SQLite database; it does not process any payment or confirm a real reservation.
- Added static acceptance coverage and updated privacy copy for the cart prototype.

## Unreleased — Customer package tracking
- Added Python progress checklists for Basic, Standard, and Full Production package scopes.
- Added a customer-facing package overview with indicative price ranges, current implementation status, and unresolved scope approvals.
- Marked Python bytecode cache output as ignored.

## Unreleased — Basic package accessibility checks
- Fixed anchor color inheritance that overrode intended link text colors; WhatsApp CTAs use dark ink on green for contrast.
- Made the main landmark focusable so the keyboard skip link moves focus to the page content.
- Verified production-preview responsive, image-alt, landmark, keyboard navigation, FAQ, and reduced-motion smoke checks; formal screen-reader/axe audit remains open.
- Owner approved the Basic package scope, source-code handover, zero included revisions, and use of their current JPG photo assets.
- Owner accepted the Basic package deliverable on 2026-11-18; source remains local and was not committed, pushed, or deployed.

## Unreleased — Offline reservation prototype
- Replaced the superseded 50% down-payment policy with the approved full-payment, Rp 250,000 minimum pre-order policy.
- Added a development-only reservation simulator and loopback in-memory API for payment proof, admin review, cancellation, capacity holds, and manual refund states.
- Kept the API, demo form, admin queue, and synthetic data out of the production static build.
- Updated privacy, reservation copy, test instructions, and operational documentation; no gateway, real payment, persistent database, or deployment is enabled.

## 2026-11-18 — GitHub Pages release
- Added privacy policy page, sitemap, robots sitemap reference, OG/Twitter metadata, and 1200x630 social preview image.
- Committed actual README screenshot PNGs and removed superseded SVG screenshot placeholders.
- Deployed the static Astro website to GitHub Pages.
- Production URL: https://arkantsabit123.github.io/Ark-Coffee-Eatery/
- GitHub Actions workflow run `44286318459` completed successfully.
- Live page and HTTPS response verified.
- Live reservation storage and analytics remain inactive.
- Final privacy, SEO, screenshot, and documentation commit: `71bde55`.

## Unreleased — 2026-11-18 documentation and release preview
- Configured GitHub Pages to use GitHub Actions as its deployment source.
- Workflow permissions for Pages deployment are set to read and write.
- Configured the Astro project base and canonical URL for GitHub Pages.
- Added a GitHub Actions deployment workflow for pushes to `main`.
- Added 7 SVG README screenshot placeholders and live preview documentation.
- Added initial reservation copy for H-1 requests and a 50% down payment; the policy was later superseded by the full-payment terms above.
- Updated all repository-facing project documentation to reflect the implemented Astro frontend and static-only WhatsApp release decision.
- Updated the Tangerang address, opening hours, concise About copy, 14-item menu, WhatsApp, Instagram, retention, and release documentation.
- Reworked the root README with preview asset tables, image descriptions, feature summaries, setup commands, status, and documentation links.
- Marked legacy duplicate docs as historical references and retained v2 files as the normative implementation source.
- No deployment or GitHub publishing was performed as part of this documentation update.

## Unreleased — Local website implementation
- Replaced placeholder business copy and menu placeholders with owner-approved address, opening hours, WhatsApp, Instagram, menu names, descriptions, and prices.
- Added 14-item menu cards, a functional WhatsApp reservation CTA, footer contacts, approved-hours/location copy, JSON-LD business data, and a mobile sticky WhatsApp button.
- Kept static-only reservations non-submit and removed live personal-data collection; analytics and backend storage remain inactive.
- Added 21 original local SVG concept assets for the hero, 14 menu positions, and 6 gallery positions. Integrated the assets into the responsive preview while retaining approval labels and removing the previous gallery CSS-only placeholders.
- Added a pinned Astro 7 / Tailwind 4 static frontend with 11 responsive page regions, accessible navigation, menu and gallery approval placeholders, FAQ, and a disabled reservation-form preview.
- Added canonical TypeScript content data, local development scripts, production build, static acceptance tests, and root setup/release documentation.
- Kept unverified business details, WhatsApp actions, reservation storage, analytics, and deployment disabled; updated ADR-005 and verification evidence.
- No production integrations, deployment, or GitHub push performed.

## 2.0.0 — 2026-11-17
- Preserved full source v1 documentation and added authoritative v2 amendments to six core files.
- Defined requirement IDs, release states, evidence-based QA, source precedence, fact-approval gates.
- Proposed same-origin serverless reservation API to replace unverified browser JSON-to-Apps-Script integration.
- Added security, privacy, idempotency, content authenticity, accessibility and rollback requirements.
- Added README, AGENTS, test plan, ADRs, operations runbook and analytics tracking plan.
- **No implementation or deployment tests performed.**

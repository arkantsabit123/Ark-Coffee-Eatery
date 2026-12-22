# Architecture Decision Records — Ark Coffee & Eatery v2.0

ADRs document tradeoffs; **proposed** does not mean approved.

## ADR-001 — Static site and reservation API boundary
- **Status:** GitHub Pages remains static; loopback-only reservation and order prototypes are available for local development.
- **Owner decision:** Do not activate production reservation storage or payment automation yet. The reservation API remains synthetic-only, unauthenticated, and in-memory. The separate local order API has an admin login and SQLite persistence but remains synthetic-only and is not deployable.
- **Context:** v1 browser JSON `fetch()` to Google Apps Script can fail due to CORS preflight; public endpoint also needs validation and abuse controls.
- **Decision:** Keep the deployed Astro output static. Local development may use the two loopback-only prototypes; production automation requires a selected host, approved persistent database, production authentication, privacy operations, and payment integration.
- **Consequences:** Local prototypes must use synthetic data, do not process or verify money, and must not be exposed publicly.
- **Alternative:** Tested browser-compatible Apps Script submission method, but requires proof of UX/error semantics and spam protection; no assumptions.

## ADR-002 — Single source of truth for business and menu data
- **Status:** IMPLEMENTED.
- **Decision:** `src/data/site.ts` and `src/data/menu.ts` contain approved implementation values; Content Guide owns copy standards; all components consume shared data.
- **Consequence:** Reduced drift, clear review responsibility.

## ADR-003 — Performance targets are measured release goals, not promises
- **Status:** ACCEPTED.
- **Decision:** Lighthouse 100/100/100/100 is stretch goal; report reproducible measurements and real-image budget. Accessibility and functionality remain hard gates.
- **Consequence:** Honest reporting without sacrificing visual quality.

## ADR-004 — Manual payment and reservation confirmation
- **Status:** APPROVED FOR THE PRODUCTION IMPLEMENTATION PATH on 2026-12-22; deployment remains gated by verification.
- **Owner decision:** Full order payment is required before admin review, with a Rp 250,000 minimum total per reservation including tax. Staff confirm only after manually verifying payment and availability.
- **Decision:** Customers pre-order from the menu, pay manually by bank transfer/e-wallet within 30 minutes, and send proof through WhatsApp. Admin review is due within 30 minutes after proof. If café-side fulfillment fails or review expires, the system marks a full refund due; staff must perform the actual refund manually.
- **Other approved terms:** Customer cancellation and no-show after a one-hour grace period without contact forfeit payment. Booking starts are 10:00–20:00, end by 22:00, and reservations are requested at least one day ahead.
- **Consequence:** No payment gateway or automatic refund is implied; the local prototype must show pending and refund-due states truthfully.

## ADR-007 — Offline reservation simulator
- **Status:** IMPLEMENTED FOR LOCAL TESTING ONLY.
- **Decision:** Expose a development-only UI and loopback API that stores synthetic bookings in memory. Restarting the API clears the data. The production static build excludes the UI; the API has no staff authentication and must not be deployed.
- **Consequence:** The flow can be reviewed without a merchant API, real money, persistent personal data, or deployment. Production requires a separate architecture and security approval.

## ADR-005 — Version pinning
- **Status:** ACCEPTED for the local implementation; no production hosting decision implied.
- **Context:** v1 specifies Astro 4.x, Tailwind 3.4 and Node 20; these may not be optimal or supported for a new implementation.
- **Decision:** Per the project request to select supported versions, use Astro `7.4.12`, Tailwind CSS `4.3.5`, and `@tailwindcss/vite` `4.3.5`, pinned in `package.json` and `package-lock.json`. Astro's published Node engine is `>=22.23.4`; local validation used Node `24.11.1` and npm `11.6.2`. Tailwind 4 is integrated through its Vite plugin. Use a system display-font stack until a licensed WOFF2 asset is approved.
- **Evidence:** Registry metadata and peer compatibility queried on 2026-11-18; Release Candidate validation on 2026-11-29 clean-installed the lockfile, passed Astro checks and all build/test scenarios, and pinned `path-to-regexp` 6.3.0 to clear a high-severity transitive routing advisory. The current latest Netlify adapter chain retains 10 moderate build-tool advisories; `npm audit` offers only an incompatible Astro adapter downgrade, so this remains a documented staging risk rather than a forced major-version change.
- **Consequence:** The project no longer follows the v1 Astro 4/Tailwind 3 examples. Production support and hosting remain separate release decisions.

## ADR-006 — Data protection and retention
- **Status:** PARTIAL.
- **Approved:** WhatsApp reservation inquiries have an owner-approved 12-month retention period.
- **Decision needed:** Deletion process, access list, abuse response, owner operations, and privacy notice implementation. Minimize collected data; do not send PII to analytics.

## ADR-008 — Local cart, payment, and receipt preview
- **Status:** IMPLEMENTED FOR LOCAL REVIEW ONLY; now backed by ADR-009.
- **Decision:** The dev-only cart submits order details to the loopback order API and receives a database-unique code plus a private customer status link. The status page supports local payment-method selection, proof upload, status tracking, and a demo receipt after staff verifies payment.
- **Production boundary:** The cart and account details are excluded from the static production build.
- **Consequence:** Local paid status is not evidence that funds arrived. No payment, WhatsApp, or email is sent.

## ADR-009 — Local order API, SQLite, and admin preview
- **Status:** ACCEPTED FOR LOCAL REVIEW ONLY; production architecture remains undecided.
- **Owner decision:** Start with a Node API and SQLite locally, then assess the preview before any production deployment.
- **Decision:** The dev-only Astro checkout proxies `/api` to a Node service bound to `127.0.0.1:8788`. The service persists orders in ignored `.local/orders.sqlite`, validates menu prices from canonical data, creates unique order codes, and offers first-run admin setup, login, and manual demo status changes. A bearer receipt token is returned once and stored hashed in SQLite. Admin cookies are HttpOnly/SameSite=Strict; credentials are scrypt-hashed.
- **Consequences:** Orders remain on the developer's computer across restarts until local data is removed. Use synthetic data only. This prototype is not a production security or payment system and sends no customer messages. Node's built-in `node:sqlite` is experimental in the validated runtime; reassess before production.

## ADR-010 — Local payment proof and staff order workflow
- **Status:** ACCEPTED FOR LOCAL PREVIEW ONLY; production storage, privacy, and payment workflow remain undecided.
- **Owner decision:** Preview transfer-proof upload through the site, staff reservation availability review before payment, and explicit staff acceptance followed by preparation/ready/completed statuses.
- **Decision:** A reservation starts at `awaiting_availability`; staff marks the requested slot available before customer payment is enabled. Other orders start at the payment step. BCA/GoPay proof uploads accept JPEG, PNG, or PDF up to 5 MB, are content-sniffed, stored with random filenames under ignored `.local/payment-proofs`, and can be downloaded only by a logged-in local admin. Files are delivered as attachments with `nosniff`; no public/static file path is created. The customer uses a bearer-token status link whose token is in the URL fragment and is stored hashed in SQLite. Staff can verify or reject proof; a rejected proof is removed and can be re-uploaded. Verified payment yields a receipt, but the order remains unaccepted until staff explicitly accepts it, then advances through preparing, ready, and completed.
- **Consequences:** The local demo uses synthetic data and fake proof files only. Orders and proof files persist until the ignored `.local` data is manually removed; no automatic retention or deletion policy is implemented. No real money is accepted, availability is not live, inventory is not tracked, and refunds/notifications are not executed. Production needs a selected host, private object storage, authorization, malware/file validation policy, retention/deletion approval, and owner-approved operational flows.

## ADR-011 — Edit and cancel unpaid local orders
- **Status:** Implemented for local demo use.
- **Decision:** Authenticated staff can edit or cancel unpaid orders with no attached proof. Resolve pending proof through the existing review flow first. Verified orders stay locked. Staff edits reuse checkout validation and canonical menu pricing; active reservations return to availability review. A cancelled order stays cancelled when edited and keeps its original private link.
- **Consequences:** Cancellation preserves the order and records the staff action. It does not process refunds, reopen the order, or remove order history. Stale staff requests are rejected using the order event revision.

## ADR-012 — Isolated online staging for orders and admin
- **Status:** Owner approved isolated private staging on 2026-11-28. The Supabase schema, restricted TLS-verified database login, private Netlify draft and all six Preview variables are present. Anonymous denial, password/TOTP access, replacement of the exposed factor, private proof Storage and one synthetic paid-order lifecycle passed on 2026-11-29. Reservation-specific, failure/retry, rollback and cleanup gates remain open.
- **Hosting gate:** The owner confirmed that staging is for a real café ordering system. The current Vercel workspace was reported as Hobby, which Vercel restricts to personal or noncommercial use. Do not deploy this staging build to that workspace. A business-eligible hosting destination and any associated spend require owner approval before hosted deployment.
- **Budget and alternatives (2026-11-28):** Keep the budget at Rp0 and continue local testing. No replacement host has been selected. [Netlify Free explicitly permits commercial use](https://www.netlify.com/platform/) and its [private project visibility](https://docs.netlify.com/deploy/protect-deploys/) fits a single team-owner tester. Its [Free plan has a hard credit limit](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/). Validate the Astro server adapter, runtime secret handling, PostgreSQL TLS and preview access before adoption. Cloudflare Workers remains a candidate for multiple named testers: [Access can protect preview URLs](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) and [Hyperdrive has a free allocation](https://developers.cloudflare.com/hyperdrive/platform/pricing/), but Workers runtime, Supabase connection and TLS, free limits, and service-specific usage eligibility need validation. Render Free has [cold starts and resource limitations](https://render.com/docs/free); Cloud Run requires a [billing account](https://docs.cloud.google.com/free/docs/free-cloud-features) and can incur usage charges. Keep both deprioritized for the Rp0 private staging requirement.
- **Netlify staging:** The owner approved setup on Netlify Free for one team-owner tester after the opt-in Astro adapter build passed locally with PostgreSQL and simulated Preview metadata. The CLI confirmed the `arkan-tsabit` Free team and created `ark-coffee-eatery-staging` (ID `9132aa18-9f0d-4dcd-834b-93d648023a85`). The owner supplied a dashboard screenshot showing both Production and Deploy Preview visibility set to Private. On 2026-11-29, the restricted application password was rotated, the real application login passed through the Supabase session pooler with the trusted CA and full TLS hostname validation, and all six required variables were verified in the Netlify Deploy Preview context without reading secret values back. Database credentials, CA, status-token secret, and Supabase server key are marked secret. The first manual draft was deployed with `--draft --alias deploy-preview-1 --context deploy-preview`; anonymous root, admin and direct-function requests returned 401, while the authenticated owner browser rendered the admin page and received the expected pre-login 401 from the session API. There is no Git integration, custom domain, or Production publish. Preserve the current GitHub Pages site.
- **Current staging choice:** Keep the public GitHub Pages site intact. Use the private Netlify Deploy Preview project with Astro server routes on the same origin as the staging checkout, plus the separate Supabase staging project for Postgres, staff authentication, and private proof storage. Keep separate credentials and data for any future production project. The earlier Vercel proposal remains blocked by the commercial-use gate above.
- **Access:** Invite named staff only; require MFA and enforce staff authorization in server routes. Use server-only credentials, deny public proof downloads, and keep admin and order data out of static output and logs.
- **MFA recovery:** The admin dashboard must support AAL2-protected TOTP replacement. Replacing a factor unenrolls it through Supabase Auth and immediately signs out the staff session; the next login must enroll and verify a fresh setup key. Never repair factors by editing `auth` tables. Any key shown in shared evidence is treated as compromised.
- **Storage:** Use versioned schema migrations and transactional order, status, and audit writes. Preserve canonical server-side pricing, idempotency, and private status links. Seed synthetic data only. Validate retention, backup and restore, and operational ownership separately before production approval.
- **Payments:** Staging uses synthetic proof files and simulated verification; no real QRIS, bank transfers, or customer notifications. QRIS remains deferred under TECH-03. The demo availability-before-payment sequence is for staging only; the production reservation policy requires owner approval.
- **Exit:** Run the online staging checks in `test-plan.md` on a protected deployment. Do not use the loopback APIs or copy the local demo database onto the hosted environment.
- **Implementation evidence:** The staging migrations define the private data schema, app role and proof bucket. The opt-in Astro config injects checkout, status and staff routes. The private Netlify draft verified protection, runtime initialization, password/TOTP and factor replacement. One synthetic order persisted canonical pricing, linked one private Storage object and recorded every paid-order transition with staff attribution. Reservation and recovery scenarios still need hosted verification.

## ADR-013 — Production topology, manual transfer, and staff authorization
- **Status:** INFRASTRUCTURE CREATED on 2026-12-22; not deployed or production verified.
- **Owner decisions:** Keep the public marketing site on GitHub Pages. Host the same-origin transactional UI and API on a separate Netlify application backed by a separate Supabase production project. Use manual bank/e-wallet transfer only; do not integrate a payment gateway or any service that charges a transaction fee. Keep services on free plans and fail closed to WhatsApp when an API or quota is unavailable.
- **Data boundary:** Production must use credentials, database data, Auth users, Storage objects, and a non-login application role separate from staging. GitHub Pages does not receive, store, or proxy order data. The transactional application must not expose database credentials, server keys, proof objects, or personal data in static assets or logs.
- **Staff model:** Named accounts with mandatory AAL2 MFA. `owner` manages governance and has all operational permissions; `manager` reviews availability, payments, edits/cancellations, acceptance and progress; `cashier` reviews private proof and payment only; `operator` reads the operational queue and advances accepted orders through preparation, ready and completion. No shared accounts.
- **Payment truth:** Uploading proof never means payment is verified. Cashier/Manager/Owner verification is a distinct audited action; Manager/Owner acceptance remains separate. Refunds are performed manually outside the application and may only be recorded after an authorized owner/manager confirms the real-world action.
- **Free-tier consequence:** No automatic upgrade or paid feature may be enabled. Health/quota failure disables transactional submission with truthful messaging while the GitHub Pages WhatsApp path remains available. Free-tier limits and lack of production SLA are accepted operational risks until the owner approves a paid alternative.
- **Release gates:** Separate production infrastructure, least-privilege database login, role enforcement, idempotency, negative/retry/concurrency tests, accessibility audit, retention/deletion procedure, backup/restore evidence, rollback rehearsal, exact-SHA CI, and explicit owner release approval. The current staging deployment must not be promoted in place.
- **Provisioning evidence:** Netlify Free site `ark-coffee-eatery-order` (ID `7c212e2b-7366-4e9e-8642-ffbb27aa43d6`) and Supabase Free project `ark-coffee-eatery-production` (ref `mhpqguiybubdlcepczop`, Singapore) are separate from staging. Production migrations created only the private application schema, `ark_production_app`, durable rate limits and private proof bucket; the staging role is absent. Managed assertions passed and all synthetic writes were rolled back. The Netlify site is still unpublished.

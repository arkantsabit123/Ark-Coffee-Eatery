<!-- ARK DOCUMENTATION V2.0 — AUTHORITATIVE RULES BELOW TAKE PRECEDENCE OVER LEGACY V1 EXAMPLES -->
> **Version 2.0 | Status: Specification and local implementation evidence; production NOT verified.**
> **Important:** The original v1 content is retained for detailed historical requirements. Any conflicting v1 commands, example code, numerical targets, business claims, or deployment statements are superseded by the **V2 normative amendments** at the end of this file, and by `docs/README.md`. Do not copy legacy Apps Script browser `fetch()` examples into production. `Production Ready` references in the retained historical sections do not describe the actual release state.
> **Source:** User-provided v1 file `verification-checklist.md`. New v2 requirements are proposed engineering improvements, not verified facts about the business.

# Verification Checklist v2.0.0 — Ark Coffee & Eatery

> **Purpose:** Acceptance-test the single-page Ark Coffee & Eatery website before and after launch. Derived from `Blueprint.md`, `Cheatsheet.md`, `Content Guide.md`, `Deployment Guide.md`, and `Design System.md` (all v1.0.0, 17 November 2026).
>
> **Status:** Local static flows are verified and private Netlify staging is active with anonymous denial and runtime initialization verified. Staff password/TOTP, hosted Storage, complete staging order flows, and all production requirements remain unverified.

## Verification record

| Field | Value |
|---|---|
| Project | Ark Coffee & Eatery |
| Release / commit | Uncommitted local reservation-prototype changes; no new release SHA |
| QA owner | Not assigned |
| Date | 2026-11-18 |
| Local preview URL | `http://localhost:4321/Ark-Coffee-Eatery/` (local only) |
| Production URL | https://arkantsabit123.github.io/Ark-Coffee-Eatery/ |
| Hosting | GitHub Pages via GitHub Actions |
| Browser / device | Integrated browser; 320, 375, 768, 1024, 1440 px |
| Final decision | **STATIC RELEASE LIVE — custom domain, full accessibility audit, and analytics remain pending** |

**Status key:** `[ ]` not tested / not passed; `[x]` passed. If a check fails or is blocked, leave it unchecked and register the result as **FAIL** or **BLOCKED** in the defect log. Mark an optional check **N/A** in the evidence log with a reason; do not mark it passed.

**Priorities:** **P0** = launch blocker; **P1** = should pass before launch; **P2** = optional / portfolio. Test on local production preview **and** deployed URL where relevant.

The legacy checkboxes below remain unchecked unless individually evidenced. The v2 evidence table records which local checks passed and which production checks are blocked.

## 1. Setup and environment — P0

- [x] Node.js 24.11.1 and npm 11.6.2 available; Astro requires Node.js >=22.23.4.
- [x] Astro 7.4.12, Tailwind CSS 4.3.5, and TypeScript 6.0.2 pinned; see ADR-005.
- [x] Application directories exist (`src/pages`, `src/layouts`, `src/components`, `src/scripts`, `src/styles`, `src/data`, `tests`).
- [x] `src/pages/index.astro` and `src/pages/404.astro` exist.
- [x] `astro.config.mjs` uses static output. A `site` URL is intentionally omitted pending domain approval.
- [x] No environment variables are required for the local preview. Do not add legacy browser `PUBLIC_APPS_SCRIPT_URL` configuration.
- [ ] Actual environment values are set in the selected host; no dummy production values remain.
- [x] `.env` is ignored by Git; no application credentials or reservation data are configured.
- [ ] Production WhatsApp number, café address, opening hours, domain, and owner email were verified with business owner.

**Evidence:** version output, repo tree, sanitized environment-variable names, configuration review.

## 2. Page structure and navigation — P0

Verify the page sequence against Blueprint §4:

- [ ] Navbar: logo, working section anchors, WhatsApp CTA.
- [ ] Hero: clear H1, supporting copy, photo, primary and secondary CTAs.
- [ ] Social proof: authentic, approved rating/customer count/testimonials; unverified claims hidden.
- [ ] Features: **4** distinct benefit cards.
- [ ] Signature menu: **4 categories and 14 items** (coffee 4, non-coffee 3, main course 4, pastry 3).
- [ ] How it works: three understandable steps.
- [ ] Gallery: **6** intentional photos.
- [ ] Location: correct address, opening-hours table, and working map embed.
- [ ] FAQ: questions and answers are visible and accordion toggles function.
- [ ] Reservation form: fields, submit button, and status/error region.
- [ ] Footer: real contact/Instagram/WhatsApp links and current copyright year.
- [ ] Mobile hamburger opens/closes; `aria-expanded` stays synchronized.
- [ ] Anchor links land at correct sections without sticky-navbar overlap.
- [ ] Sticky navbar and shadow/backdrop behavior work on scroll.
- [ ] Mobile sticky WhatsApp CTA remains visible without obscuring key content.
- [ ] Desktop back-to-top appears after ~600 px scroll and returns to page top.
- [ ] No broken links or dead-end controls; custom 404 page works.

**Evidence:** browser screenshots, click-through notes, console log.

## 3. Menu, content, and brand voice — P0

- [ ] All 14 items match the approved menu: names, category, description, price, and photo.
- [ ] Every price uses `Rp 28,000`-style notation (comma thousands separator, no decimals).
- [ ] Availability and prices have been confirmed by café owner; no made-up products or prices.
- [ ] Best-seller labels appear only on genuinely approved items; **limit requires reconciliation** (see Open Questions).
- [ ] Site language is English (`<html lang="en">`); Indonesian menu item names retain their proper names.
- [ ] Hero H1 is benefit-led, at most 10 words, and subheadline explains the actual offering.
- [ ] Primary CTA consistently says **“Order via WhatsApp”**; reservation CTA uses **“Reserve a table”** where appropriate.
- [ ] Warm, inviting, conversational voice; no hype/banned words and no salesy jargon.
- [ ] Sentence-case headings/labels and clear button/action labels.
- [ ] No `lorem ipsum`, `TBD`, `Coming soon`, demo personal data, or placeholder contact details on live site.
- [ ] FAQ claims, WiFi/power-outlet claims, business hours, and location details reflect reality.
- [ ] Ratings/testimonials have a real source and permission; otherwise remove them rather than inventing proof.
- [ ] Content images have appropriate descriptive alt text; decorative images use empty alt text.
- [ ] Meta description is **120–160 characters** and content is proofread.

**Evidence:** content audit against Content Guide §§3–11 and Blueprint Appendix C; owner signoff.

## 4. Design-system compliance — P1

- [ ] Background follows cream `#FDF8F3`; brand brown `#4A2C2A`; accent amber `#D97706`.
- [ ] WhatsApp CTA uses semantic green `#25D366`, with accessible hover/focus treatment.
- [ ] Typography uses system body stack and one display font (`display.woff2`, `font-display: swap`).
- [ ] Container is capped at **1200 px** with consistent Tailwind spacing and section rhythm.
- [ ] Cards/buttons/forms use system-approved borders, radii, shadows, and tokens; no unexplained one-off styles.
- [ ] Actual café and food photography feels warm, realistic, and visually consistent.
- [ ] Images are WebP where specified and do not crop critical subjects.
- [ ] No auto-rotating carousels or distracting motion.
- [ ] Hover, focus, disabled, loading, success, and error states look consistent.
- [ ] Mobile tap targets are at least **44 × 44 px** and default body text remains legible.

**Evidence:** visual comparison at mobile/tablet/desktop, computed styles, design-system review.

## 5. Reservation form and Google Apps Script — P0

### Client validation
- [ ] Name, WhatsApp, party size, date, and time have visible labels and required validation as specified.
- [ ] Invalid/blank inputs cannot submit; errors are specific and understandable.
- [ ] Reject invalid phone format, nonsensical party sizes, and past booking dates as appropriate to the implemented rules.
- [ ] Optional notes field works without being mandatory.
- [ ] Submit button exposes loading state and discourages duplicate requests.
- [ ] Network failure, timeout, non-OK response, and unexpected JSON show an actionable error with WhatsApp fallback.
- [ ] Success state only appears after confirmed backend success and sets realistic confirmation expectations.
- [ ] Status change is announced via accessible live region.

### End-to-end backend
- [ ] Google Sheet is named **Ark Coffee & Eatery — Reservations**, with tab exactly **`Reservations`**.
- [ ] Header order is exactly `timestamp, name, whatsapp, party_size, date, time, notes, source`.
- [ ] Apps Script Web App deployment runs with authorized owner account and expected access permissions.
- [ ] Published `PUBLIC_APPS_SCRIPT_URL` resolves to the active `/exec` deployment.
- [ ] Test POST reaches endpoint successfully in a browser-equivalent context; confirm redirects/CORS/preflight behavior, not just `curl` success.
- [ ] **One** valid submission produces exactly **one** correct row with timestamp and source.
- [ ] Owner receives one correctly addressed email with matching reservation fields.
- [ ] Test invalid/malformed requests and confirm backend handles them safely without corrupting Sheet.
- [ ] Verify no spreadsheet formula injection from form input and no sensitive error details displayed publicly.
- [ ] Spreadsheet access is **Restricted** to authorized people; access to reservation data is not public.
- [ ] Test entries are removed or clearly tagged without deleting real customer bookings.

**Evidence:** sanitized form screenshots, redacted sheet row, execution log, sanitized notification email, network request details.

## 6. WhatsApp conversion — P0

- [ ] Number uses country code format `62...` without `+`, spaces, or dashes.
- [ ] Every `wa.me` link points to the **verified real business number**.
- [ ] Message is properly URL-encoded and prefilled with relevant order/reservation intent.
- [ ] Header, hero, menu/CTA, footer, and floating WhatsApp entry points open the intended conversation.
- [ ] Links work on mobile with WhatsApp installed and have reasonable desktop/web fallback.
- [ ] No disabled, broken, duplicated, or misleading CTA links.
- [ ] GA4 WhatsApp click tracking (if configured) fires once per intentional click.

**Evidence:** sample resulting destination/message, screen recording, GA4 DebugView if available.

## 7. Responsive QA — P0

| Viewport | Must verify | Result | Evidence |
|---|---|---|---|
| 320 × 568 | No horizontal overflow or clipped controls | PENDING | — |
| 375 × 667 | Mobile navigation and sticky WhatsApp; readable text | PENDING | — |
| 414 × 896 | Larger-phone spacing, images, form | PENDING | — |
| 768 × 1024 | 2-column feature/menu grids where specified; tablet navigation | PENDING | — |
| 1024 × 768 | Desktop/tablet transition; 3-column menu | PENDING | — |
| 1440 × 900 | Max 1200 px container, 3-column menu, gallery layout | PENDING | — |

- [ ] Test tap, scroll, input, orientation, long strings, and browser zoom to 200%.
- [ ] No content hidden behind floating controls or cut off by sticky header.
- [ ] At all widths, images have correct aspect ratio and no layout shift.

## 8. Accessibility — P0

- [ ] Semantic landmarks (`header`, `nav`, `main`, `footer`) and exactly one H1.
- [ ] Skip-to-content link appears on keyboard focus and lands in main content.
- [ ] All interactive controls work by keyboard; focus order is logical and visible.
- [ ] Body text color contrast **≥ 4.5:1**; large text **≥ 3:1**; controls are discernible.
- [ ] Color is not the only way to communicate invalid/success/best-seller states.
- [ ] All fields have persistent labels; form errors refer to relevant inputs.
- [ ] Menu toggle and FAQ controls expose meaningful expanded/collapsed states.
- [ ] Images have meaningful `alt` or `alt=""` when decorative.
- [ ] Icon-only controls including sticky WhatsApp and back-to-top have meaningful accessible names.
- [ ] Form status is announced with a screen reader (NVDA or VoiceOver).
- [ ] `prefers-reduced-motion` disables/reduces scroll effects, reveal animation, and optional pulse.
- [ ] No flashing >3 times/second; no keyboard traps.

**Evidence:** keyboard walkthrough, axe/Lighthouse issues, screen-reader check, contrast measurements.

## 9. Performance — P0 (project target)

- [ ] Run Lighthouse mobile **and** desktop on the local production preview.
- [ ] Re-run Lighthouse mobile **and** desktop against the live URL.
- [ ] Lighthouse **Performance = 100** (target; record actual score).
- [ ] Lighthouse **Accessibility = 100** (target; record actual score).
- [ ] Lighthouse **Best Practices = 100** (target; record actual score).
- [ ] Lighthouse **SEO = 100** (target; record actual score).
- [ ] Total page transfer budget is **< 600 KB** (define test capture conditions and record measured transferred bytes).
- [ ] Time to Interactive target **< 1.5 s** where reported by chosen test tooling.
- [ ] No visible CLS; project target CLS = 0.
- [ ] Hero image appropriately prioritized; below-the-fold images lazy-loaded.
- [ ] Image width/height are explicit and images are appropriately compressed.
- [ ] Font preload and `font-display: swap` work; no unnecessary fonts.
- [ ] No significant unused JavaScript/CSS or console/runtime errors.

| Audit | Mobile score | Desktop score | Report path / URL |
|---|---|---|---|
| Local preview | PENDING | PENDING | — |
| Production | PENDING | PENDING | — |

**Note:** A score of 100 is a stated project target, not a verified outcome; lab results depend on conditions and can vary between runs. Record evidence and document deviations.

## 10. SEO and social sharing — P0

- [ ] Unique correct document title, description, canonical URL, and favicon.
- [ ] Correct production domain replaces sample/staging values.
- [ ] Open Graph title/description/photo present; image is **1200 × 630** (and within prescribed size budget).
- [ ] Twitter/X card metadata present as specified.
- [ ] Social share previews show the intended photo/copy on relevant platforms.
- [ ] `robots.txt` is accessible and does not inadvertently block the production page.
- [ ] `sitemap.xml` is accessible and includes correct canonical production URL.
- [ ] `LocalBusiness` structured data parses correctly and uses accurate name, location, hours, phone, and URL.
- [ ] No broken images, anchors, canonical references, or mixed-content HTTP assets.
- [ ] Analytics GA4 (if configured) records page views and desired conversion events; no duplicate firing.

**Evidence:** page source, sitemap/robots responses, Rich Results Test, social preview checks, GA4 DebugView.

## 11. Security and privacy — P0

- [ ] HTTPS and valid certificate present on live domain.
- [ ] No secrets embedded in `PUBLIC_*` environment variables, frontend JS, HTML, or repository.
- [ ] Reservation Sheet remains restricted despite public submission endpoint.
- [ ] Apps Script validates inputs server-side; avoid trusting browser-only validation.
- [ ] Abuse controls are considered for public anonymous POSTs (rate limit, spam protection, and log monitoring as applicable).
- [ ] User-supplied text is treated as data; spreadsheet formula injection mitigated.
- [ ] Personal reservation information never appears in analytics event payloads or client-facing debug logs.
- [ ] Form copy provides an appropriate privacy/use notice, and retention/access practices are agreed with owner.
- [ ] Errors do not disclose stack traces, personal information, or internal deployment details.
- [ ] Production has an owner-approved backup/recovery or export plan for reservation records.

## 12. Build and production deployment — P0

Run in project root:

```bash
node --version
npm --version
npm install
npm run check
npm run build
npm run preview
```

- [ ] Type/syntax check completes without errors.
- [ ] Build completes and `dist/index.html`, static assets, and required images exist.
- [ ] Production preview reproduces functional flows; testing was not limited to development server.
- [ ] Correct Git branch/commit deployed to **one selected host** (Vercel or Netlify).
- [ ] Host builds with the configured environment variables.
- [ ] Production home and 404 pages load over HTTPS without console errors.
- [ ] Custom domain and DNS resolve correctly if a custom domain is in scope.
- [ ] `astro.config.mjs` site URL and all metadata align with live domain.
- [ ] **Live** WhatsApp and form end-to-end tests pass again after deployment.
- [ ] Recovery path established: last-known-good deployment can be restored from host dashboard.
- [ ] Rollback drill or documented rollback instructions are available.

## 13. Evidence, documentation, and handoff — P1 / P2

- [ ] P1: README contains setup steps, actual production URL, environment-variable names, and owner contacts (without secrets).
- [ ] P1: Screenshots cover important desktop and mobile sections, menu, form, and live website.
- [ ] P1: Save a Lighthouse evidence screenshot as `screenshots/01-lighthouse.png`.
- [ ] P1: Test report lists actual audit scores, browser/device, date, deployment URL, and unresolved defects.
- [ ] P1: Owner confirms café contact, price list, hours, policies, and claim accuracy.
- [ ] P2: Capture documented portfolio screenshots and preview video per Deployment Guide §9.
- [ ] P2: Create operational handoff: how to update menu, change hours, inspect reservations, and redeploy Apps Script.

## 14. Open questions / source inconsistencies to resolve

These are **documentation conflicts or assumptions**, not confirmed application bugs:

1. **Best-seller badge count:** Deployment Guide §8.1 says **4 items** but also says **“2 per category”** across **4 categories** (which would imply 8). Content Guide §11 says **max 4 items**. **Proposed acceptance criterion:** no more than 4 in total, pending owner decision.
2. **Placeholder business information:** Several docs use `6281234567890`, `owner@arkcoffee.id`, and `arkcoffee.id` as setup examples. Confirm which values are actually production-approved before launch.
3. **Social proof:** 4.9/5 and 2,000+ customers appear in examples/specifications but must be substantiated before publishing (Content Guide prohibits fabricated proof).
4. **Submission transport:** Docs show `fetch` with `Content-Type: application/json` to Apps Script; cross-origin browser requests may behave differently from `curl`. Confirm browser-based delivery and response parsing, and revise transport if necessary.
5. **Page-size budget:** `< 600 KB` alongside 14 menu photos, 6 gallery photos, and hero media is ambitious. Measure total page weight under a documented loading scenario rather than assuming it is met.
6. **README and document naming:** Companion filenames vary between examples (`cheatsheets.md` vs `Cheatsheet.md`); standardize paths/links when integrating into the repository.

## 15. Defect / risk log

| ID | Priority | Test / issue | Expected vs. actual | Owner | Status | Evidence |
|---|---|---|---|---|---|---|
| QA-001 | — | _To be filled_ | _To be filled_ | — | OPEN | — |

**Issue statuses:** OPEN / IN PROGRESS / BLOCKED / FIXED / VERIFIED / ACCEPTED RISK.

## 16. Final launch gate

**Do not mark release approved until:**

- [ ] All P0 checks passed or exceptions explicitly approved by owner and documented.
- [ ] No unresolved critical security, privacy, reservation, payment/order-routing, or accessibility defects.
- [ ] Business owner approved real contact details, schedule, menu/prices, and public claims.
- [ ] All P1 exceptions documented with assigned owner and due date.
- [ ] Evidence and live URL are attached to QA report.
- [ ] Rollback owner and procedure confirmed.

| Decision | Value |
|---|---|
| P0 completed / total | 0 / _to count on execution_ |
| P1 completed / total | 0 / _to count on execution_ |
| P2 completed / total | 0 / _to count on execution_ |
| Critical defects open | _Not assessed_ |
| QA reviewer | _Pending_ |
| Business approval | _Pending_ |
| Launch status | **CONDITIONAL GO — STATIC-ONLY LOCAL RELEASE VERIFIED; LIVE DEPLOYMENT PENDING** |

---

### Active source documents

- [blueprint.md](blueprint.md) — project scope, page order, architecture, performance targets, Appendix B.
- [cheatsheet.md](cheatsheet.md) — environment settings, sample scripts, accessibility, image and build references.
- [content-guide.md](content-guide.md) — approved voice, menu/content constraints, writing checklist, truthfulness rules.
- [deployment-guide.md](deployment-guide.md) — backend, Sheet, hosting, post-deploy testing and rollback.
- [design-system.md](design-system.md) — colors, layout, responsive breakpoints, interaction and accessibility standards.

*Checklist created 17 November 2026. All checks intentionally remain open until demonstrated with evidence.*


---

## V2 verification protocol — authoritative release gate

**Test result codes:** `NOT_RUN`, `PASS`, `FAIL`, `BLOCKED`, `N/A` (N/A requires reason). The checkboxes above remain a human-readable inventory; actual results belong in the evidence table below.

| Test ID | Requirement | Procedure | Expected result | Priority | Status | Evidence |
|---|---|---|---|---|---|---|
| QA-001 | ARK-F01 | Inspect DOM and viewport widths at 320/375/768/1024/1440 | 11 regions, no overflow | P0 | PASS | Local browser metrics passed at five widths; live URL returned HTTP 200 and rendered the page. |
| QA-002 | ARK-F02 | Compare menu data to approved inventory | 4 categories / 14 approved items | P0 | PASS | Four categories and all 14 approved names, descriptions, and prices render in the static build. |
| QA-003 | ARK-F03 | Inspect image manifest, licenses and rendering | 6 gallery images, no broken links | P0 | PASS | Owner confirmed current JPG photo assets are theirs and approved their use on 2026-11-18; all 22 page image elements, including six gallery images, loaded in local production preview. |
| QA-004 | ARK-F04 | Click every WhatsApp CTA on mobile/desktop | Approved number, correct message | P0 | PASS | CTAs use `6281295709620` and context-specific encoded WhatsApp messages. |
| QA-005 | ARK-F05 | Submit valid, invalid, past-date, under-minimum, and over-capacity synthetic requests | API validation rejects invalid requests | P0 | PASS (local) | The canonical server validator covers H-1, hours, minimum order and capacity; `/api/reservations` forces reservation fulfillment and has a route regression test. Hosted Production remains open. |
| QA-006 | ARK-F06 | Submit request, inspect persistent reservation store | One durable record with request ID | P0 | PARTIAL | The managed staging PostgreSQL schema accepts a valid synthetic reservation and rolls it back cleanly. A separate Supabase Production project and hosted browser evidence remain open. |
| QA-007 | ARK-F07 | Double click / retry identical request | Duplicate is blocked or idempotently handled | P0 | PASS (managed staging) | Checkout-key uniqueness rejected a duplicate in managed staging; `/api/reservations` preserves the idempotency key and uses the canonical exact-once store. Hosted concurrency evidence remains QA-045. |
| QA-008 | ARK-F08 | Simulate network and backend errors | No false success, WhatsApp fallback | P0 | PASS | The development-only simulator labels its results as demo states; the static site retains the WhatsApp fallback and has no live submission endpoint. |
| QA-009 | ARK-F09 | Owner sign-off for address/hours/phone/menu | No placeholder facts | P0 | PASS | Address, hours, cutoff, WhatsApp, Instagram, menu, and privacy contact are recorded as owner-approved. |
| QA-010 | ARK-N01 | Keyboard, screen-reader, axe, zoom, reduced motion | No critical accessibility defects | P0 | NOT_RUN | Production-preview smoke passed: 1 H1 and header/nav/main/footer landmarks; 22 loaded images with alt; no overflow at 320/375/768/1024/1440; skip-link moved focus to main; nav Enter/Escape and FAQ Enter worked; reduced-motion uses `scroll-behavior: auto`. Full screen-reader, axe, and 200% zoom audit remain unrun. |
| QA-011 | ARK-N02 | Inspect canonical/OG/JSON-LD/sitemap | Only approved facts and URLs | P1 | PASS | GitHub Pages canonical, OG/Twitter metadata, 1200x630 social preview, JSON-LD, robots, and sitemap are live; homepage, privacy, sitemap, robots, and OG asset returned HTTP 200. |
| QA-012 | ARK-N03 | Run clean install, check/build/tests, dependency audit, and attach CI for release SHA when available | Checks/builds green; every conditional scenario exercised; no critical/high dependency finding | P0 | PASS (local RC) | 2026-11-29: clean install and Astro check passed; static, Vercel-staging, and both Netlify artifact modes built. Local/PostgreSQL run passed 36 active tests and Preview run passed its 3 active tests; their one skip each is the mutually exclusive artifact mode and both skipped scenarios passed in the opposite run. Audit: 0 critical/high, 10 moderate upstream Netlify toolchain findings. No deployment. |
| QA-013 | ARK-F10 | Inspect GA4 DebugView and payload | Events work, no names/phones | P1 | BLOCKED | Analytics is not approved or configured; no tracking requests are sent. |
| QA-014 | SEC-01 | Test spam, formula injection, size limit, rate limiting | Invalid/abusive payloads rejected | P0 | PARTIAL | Bounded JSON/proof validation and PostgreSQL rate limits are implemented; the managed staging migration and RLS/grant assertions passed. Hosted abuse and retry tests remain open. |
| QA-015 | OPS-01 | Disable backend and rehearse rollback | Recovery path and fallback verified | P0 | BLOCKED | No staging or production deployment exists. |
| QA-016 | ARK-F04 | Review reservation guidance against approved manual full-payment policy | Minimum order, hours, payment, cancellation, no-show, and refund terms are clear | P0 | PASS | Static build tests assert policy copy; no real WhatsApp message or payment was sent. |
| QA-017 | ARK-F05–F08 | Run local simulator workflow | Hold, proof, admin decision, and refund states behave as specified | P0 | PASS | Six API tests passed; browser exercised approval/rejection/refund. User-run Python HTTP smoke on 2026-11-18 also passed health, approval, rejection, and refund completion. All data was synthetic; no WhatsApp message or payment was sent. |
| QA-018 | SEC-01 | Try non-local origin and inspect deployment output | API is local-only and omitted from static build | P0 | PASS | Unit test rejects a non-local origin; production build is tested to omit the local prototype UI. |
| QA-019 | ARK-F11–F13 | Add cart items, edit per-item notes, choose dine-in/takeaway/reservation, complete fields, and submit synthetic checkouts | All cart paths reach API-backed payment details without real payment or reservation confirmation | P0 | PASS | Local browser exercised all three fulfillment types, per-item note, and the reservation minimum/date/time/party fields. |
| QA-020 | ARK-F11 | Select BCA, GoPay, and cash | Show method-specific instructions and a unique server-generated order code | P0 | PASS | Browser showed BCA/GoPay instructions and cash-pending state; separate orders received distinct SQLite-generated codes. |
| QA-021 | ARK-F12–F13 | Sign in to local admin, review order, change demo status, inspect customer receipt | Saved order is visible to admin; receipt appears only after status becomes paid and is clearly labeled demo | P0 | PASS | Two-tab browser flow verified transfer notice, admin status change, polling, and receipt content. No real payment or message occurred. |
| QA-022 | ARK-F11–F13 | Complete reservation checkout and inspect admin order and receipt | Receipt includes reservation name, date/time, and party size | P0 | PASS | Browser verified reservation details in checkout summary, admin order, and post-verification demo receipt. |
| QA-023 | SEC-01 | Inspect production route HTML and generated JavaScript for local checkout/admin and payment account details | Local cart/admin UI, scripts, and account numbers are absent from static build | P0 | PASS | `npm test` checks built route HTML and all generated `.js` assets for cart/admin controls, API paths, and both account numbers. |
| QA-024 | ARK-F11 | Reopen a file-backed SQLite store after creating an order | Order, admin hash, and receipt-token access persist | P0 | PASS | `node --test tests/local-order-api.test.mjs` includes a file-backed close/reopen persistence test. |
| QA-025 | ARK-F12 | Create first admin, log out/in, and access protected order list | Setup and login persist; protected routes require a valid session | P0 | PASS | API integration tests cover setup, logout, login, session, and order list; browser created the local admin and viewed saved orders. |
| QA-026 | ARK-F14–F15 | Upload a synthetic proof, reopen the status link, and try admin-gated proof download | Link requires its token; proof is private; rejected proof can be replaced | P0 | PASS | 2026-11-28 Chrome E2E, isolated sessions: status details hidden without token, proof download returned 401 for customer and 200 with expected bytes for admin, and re-upload succeeded after rejection. |
| QA-027 | ARK-F16–F17 | Staff verifies slot, reviews proof, accepts order, and marks progress | Payment unlocked by availability; receipt gated by verification; acceptance independent of payment | P0 | PASS | 2026-11-28 Chrome E2E: customer observed availability, payment, review, verified, accepted, preparing, ready, and completed in sequence; receipt and completion survived reload. Synthetic local data only. |
| QA-028 | ARK-F11–F17 | Retest dine-in/cash, takeaway/GoPay, and reservation/BCA from checkout through completion | All selected journeys show the correct payment step, distinct order codes, and a demo receipt after staff confirmation | P0 | PASS | 2026-11-28 Chrome E2E at 375 and 768 px with separate desktop staff session. All three completed; transfer proof stayed private, and all receipts survived reload. Synthetic local data only. |
| QA-029 | ARK-F18 | Edit and cancel synthetic unpaid orders; check stale requests, proof and verified payment locks | Only staff can mutate eligible orders; edited cancelled orders stay cancelled and retain their private links | P0 | PASS | 2026-11-28 Chrome at 375 px and API/store tests. Canonical prices, cancelled filtering, legacy missing-proof recovery, and original customer link verified. |
| QA-030 | ARK-F07, ARK-F11–F14 | Run staging schema smoke test against a disposable local PostgreSQL instance | Private schema, private bucket configuration, unique checkout keys and order consistency constraints are present | P0 | PASS | 2026-11-28 PostgreSQL 18.1 ran `tests/staging-schema.sql` successfully with stand-ins for Supabase-managed schemas. Hosted Auth, Storage and app routes remain untested. |
| QA-031 | ARK-F07, ARK-F11–F18, ARK-N03 | Exercise opt-in Astro checkout and API locally, including staff login and MFA gate | Correct persistent checkout, private proof routes and staff-only mutation | P0 | PASS (local) | 2026-11-28: PostgreSQL 18.1, Chrome checkout and staff session with mocked Supabase Auth, provider-double API tests, and static and server builds. Hosted application login, MFA, Storage API access and Preview protection remain unverified. |
| QA-032 | ARK-F11–F14 | Apply both SQL migrations and verify managed staging schema and proof bucket | Four RLS-enabled tables, non-login app role, and private bucket | P0 | PASS (owner-supplied schema evidence) | 2026-11-28: Supabase staging ref `vdvipvwahlmjmdohnzre`, hosted versions `20261128132253` and `20261128132258`. See the test plan for the local version mapping. |
| QA-033 | ARK-F12 | Verify that the designated staff test account exists in Auth and is allowed in staging | Existing Auth account, active staff membership and AAL2 dashboard access | P0 | PASS WITH ROTATION GATE | 2026-11-29: password and TOTP reached the dashboard, and Supabase shows one verified factor. Replace the factor whose setup key appeared in shared evidence before order E2E. |
| QA-034 | ARK-F07, ARK-F11–F18 | Retest concurrent checkout and protected reservation lifecycle on the local PostgreSQL-backed routes | One persisted order across replays; only AAL2 staff can decide availability, retrieve proof and change status; cancelled orders remain cancelled after edits | P0 | PASS (local) | 2026-11-28: 33/33 automated tests, with five repeated PostgreSQL integration runs after fixing a concurrent unique-token conflict. Auth claims and Storage simulated; hosted checks remain open. |
| QA-035 | ARK-F07, ARK-F11–F13, ARK-N03 | Build and invoke local Netlify SSR artifacts in loopback and simulated Preview contexts | Preview-only guard, persisted checkout and replay, and protected admin data | P0 | PASS (local compatibility) | 2026-11-28: local checkout against PostgreSQL, unauthenticated admin rejection, and wrong-host rejection in the simulated Preview artifact. Live Netlify access and hosted MFA remain open. |
| QA-036 | ARK-F07, ARK-F11–F15, ARK-N03 | Rotate the restricted staging database credential, verify the application login over trusted TLS, and configure Netlify Preview variables | Least-privilege login succeeds with CA and hostname validation; all six variables exist only in Deploy Preview; sensitive values are secret | P0 | PASS (configuration) | 2026-11-29: real session-pooler login and role-membership check passed with `verify-full`; Netlify metadata showed all six expected names and secret flags for database URL/CA, status secret, and server key. No deployment or hosted application request. |
| QA-037 | ARK-F12, ARK-N03 | Review managed Supabase security, performance, and health advisors before RC commit | No unreviewed critical advisor; remaining findings have explicit gates | P0 | PASS WITH OPEN GATES | 2026-11-29: health clear; leaked-password protection disabled (warning), staff-event foreign key unindexed (info), and one unused index (info). Enable/review Auth password protection before hosted staff testing; schema performance notes are non-blocking for the empty private staging dataset. |
| QA-038 | ARK-F07, ARK-F12, ARK-N03 | Deploy the first private Netlify draft and verify access protection plus runtime initialization | Anonymous root/admin/function denied; Production unpublished; authenticated admin page reaches hosted runtime without 503 | P0 | PASS WITH OPEN E2E | 2026-11-29: anonymous checks returned 401, project Production domain returned 404, runtime initialized, and the owner completed password/TOTP login. Factor rotation, Storage and order lifecycle remain open. |
| QA-039 | ARK-F12, ARK-N03 | Replace an exposed TOTP factor through the authenticated admin flow | AAL2 required; factor removed through Auth API; forced sign-out; fresh enrollment required | P0 | PASS | 2026-11-29: local coverage passed; the owner completed hosted replacement privately, and Supabase shows exactly one newly created verified factor. |
| QA-040 | ARK-F11–F15, ARK-N03 | Complete one synthetic hosted order with private proof and staff transitions | Canonical total persisted; one linked private object; ordered audit events; all staff actions attributed | P0 | PASS WITH CLEANUP PENDING | 2026-11-29: one Rp56,000 synthetic order reached completed at revision 7; all seven expected events, one proof row/object link and five attributed staff events verified. Reservation and failure/retry paths remain open. |
| QA-041 | ARK-F12, SEC-01 | Exercise Owner, Manager, Cashier and Operator permissions against every staff action | Server denies actions outside the named role; UI hides unavailable controls; audit stores actor role | P0 | PASS (local) | 2026-12-22: role/API regression test passed. Cashier could review payment but not availability/progress; Operator could progress orders but not proof/payment; Manager retained operational control. Managed PostgreSQL migration remains QA-043. |
| QA-042 | ARK-F05–F18, ARK-N03 | Build the isolated Netlify production artifact and invoke it without credentials | Production copy renders; staging/owner credentials are rejected; unavailable runtime fails closed to WhatsApp | P0 | PASS (local artifact) | 2026-12-22: production SSR build passed; artifact rendered private staff/status pages, contained no legacy account numbers, and `/api/health` returned controlled 503 + Retry-After when production configuration was absent. No deployment. |
| QA-043 | ARK-F06–F07, ARK-F11–F18, SEC-01 | Apply production role, rate-limit and private-bucket migrations to managed staging and run transactional assertions | Role grants/RLS, actor-role audit, exact-once checkout, private Storage configuration and rate limits pass | P0 | PASS (managed staging) | 2026-12-22: Supabase staging applied `production_staff_roles`, `production_rate_limits`, and `ensure_private_proof_bucket`. Read-only assertions confirmed non-login role, least-privilege grants, anonymous denial and RLS; a transaction verified reservation insert, duplicate-key rejection and rollback. Bucket is private, 3 MiB, JPEG/PNG/PDF only. Production login/E2E remains QA-045. |
| QA-044 | ARK-N03, SEC-01 | Audit the resolved production dependency tree | No critical/high finding; remaining exceptions documented | P0 | PASS WITH MODERATE GATE | 2026-12-22: compatible audit updates plus `tar` 8.1.12 override removed the critical/high findings. `npm audit --omit=dev` reports 14 moderate Netlify/Astro toolchain findings; suggested full fixes are breaking downgrades and were not forced. |
| QA-045 | ARK-F05–F18, OPS-01 | Run exact-SHA hosted production candidate through reservation, failure/retry, cleanup, restore and rollback | All P0 flows pass on separate production infrastructure | P0 | NOT_RUN | Separate Netlify and Supabase Production resources now exist, but the application is unpublished. Private runtime credentials, staff identities, transfer details, backup/restore evidence and hosted E2E remain open. |
| QA-046 | ARK-F06–F07, SEC-01 | Provision isolated Supabase Production and apply the reviewed application schema | Separate project; no staging role/data; private RLS tables and proof bucket; least-privilege Production role | P0 | PASS (infrastructure) | 2026-12-22: Free project `mhpqguiybubdlcepczop` became ACTIVE_HEALTHY in Singapore. Four migrations applied. Assertions confirmed no `ark_staging_app`, non-login `ark_production_app`, anonymous denial, RLS on all private tables, no order-delete grant and private 3 MiB proof bucket. Synthetic order/rate-limit writes rolled back cleanly; advisors reported no security/health findings and only expected unused-index info on the empty schema. |

### Requirement-to-file map

| Requirement | Implementation | Current evidence / limitation |
|---|---|---|
| ARK-F01 | `src/pages/index.astro`, `src/components/*Section.astro`, `tests/site.test.mjs` | 11 regions in order; local viewport checks pass. |
| ARK-F02 | `src/data/menu.ts`, `src/components/MenuSection.astro`, `public/images/menu/` | Four categories and all 14 approved names, descriptions, prices, and images. |
| ARK-F03 | `src/data/gallery.ts`, `src/components/GallerySection.astro`, `public/images/hero/`, `public/images/gallery/`, `scripts/generate-concept-images.mjs` | One hero and six gallery assets render locally; owner confirmed current JPG photo assets are hers and approved their use on 2026-11-18. |
| ARK-F04 | `src/data/site.ts`, `src/components/SiteHeader.astro`, `src/components/HeroSection.astro`, `src/components/StickyWhatsApp.astro` | Approved WhatsApp number `6281295709620` is used by all WhatsApp CTAs. |
| ARK-F05–F08 | `src/components/LocalReservationPrototype.astro`, `scripts/local-reservation-api.mjs`, `src/data/reservation.ts`, `tests/local-reservation-api.test.mjs` | Separate synthetic local API validates reservation policy and simulates proof/review/refund. Volatile, unauthenticated, and excluded from production; no payment gateway. |
| ARK-F09 | `src/data/site.ts`, `src/components/LocationSection.astro`, `src/components/SiteFooter.astro` | Approved Tangerang address, opening hours, cutoff, phone, Instagram, and privacy contact are implemented. |
| ARK-F10 | No analytics client by design; see `docs/analytics-tracking-plan.md` | Analytics requires owner and privacy approval. |
| ARK-F11 | `scripts/local-order-store.mjs`, `scripts/local-order-api.mjs`, `src/scripts/cart.ts`, `tests/local-order-api.test.mjs` | Local SQLite order creation, canonical menu prices, unique order codes, and receipt token authorization; not a production endpoint. |
| ARK-F12 | `src/pages/admin.astro`, `src/scripts/admin-orders.ts`, `scripts/local-order-api.mjs` | Development-only admin setup/login, protected order list, periodic refresh, and demo status action. |
| ARK-F13 | `src/scripts/cart.ts`, `src/components/CartDrawer.astro`, `tests/local-order-api.test.mjs` | Customer receives an API-backed demo receipt only after admin status transition to `paid`; no actual payment or delivery. |
| ARK-F18 | `src/pages/admin.astro`, `src/scripts/admin-orders.ts`, `src/scripts/order-status.ts`, `scripts/local-order-api.mjs`, `scripts/local-order-store.mjs` | Local staff editor, cancellation, and customer status supported. API/store regression tests in `tests/local-order-api.test.mjs`. |
| Staging ARK-F07, ARK-F11–F18 | `astro.staging.config.mjs`, `src/server/staging-*.mjs`, `supabase/migrations/` | Opt-in server build and local test coverage in `tests/staging-api.test.mjs` and `tests/staging-postgres.test.mjs`; hosted verification pending. |
| Production ARK-F05–F18 | `astro.production-netlify.config.mjs`, `src/server/production-*.mjs`, `src/server/staff-roles.mjs`, `supabase/migrations/20261222*.sql` | Separate fail-closed production artifact, role enforcement, manual-transfer configuration and durable rate-limit schema. Disposable PostgreSQL and hosted evidence remain open. |
| ARK-N01 | `src/styles/global.css`, `src/pages/index.astro`, `src/scripts/navigation.ts`, `src/components/FaqSection.astro`, `src/components/BackToTop.astro` | Local smoke checks cover responsive overflow, landmarks, H1, image alt, skip-link focus, mobile nav, FAQ keyboard interaction, reduced motion, and key text contrast. Full screen-reader/axe/200% zoom audit remains. |
| ARK-N02 | `src/layouts/BaseLayout.astro`, `public/sitemap.xml`, `public/robots.txt`, `public/og-image.png` | Canonical, indexing, social metadata, JSON-LD, sitemap, and robots are configured for GitHub Pages. |
| ARK-N03 | `package.json`, `package-lock.json`, `astro.config.mjs`, `tests/site.test.mjs` | Local type check, build, and static tests passed; no CI workflow/release SHA. |

**GO:** All P0 PASS, no unresolved critical/high defects, approved owner content, release SHA and reviewer recorded. **NO-GO:** Any P0 FAIL/BLOCKED/NOT_RUN. P1 exceptions require named approver, risk, and deadline. Never turn `NOT_RUN` into `PASS` without evidence.

### Execution evidence template
| Test ID | Environment | Commit SHA | Device/browser | Date/time | Tester | Result | Evidence URL/path | Defect ID |
|---|---|---|---|---|---|---|---|---|
| QA-001 | staging | TBD | TBD | TBD | TBD | NOT_RUN | TBD | — |

### Defect template
`DEF-ID | severity (critical/high/medium/low) | reproduction steps | expected | actual | owner | fix SHA | retest evidence | status`

**Current overall verdict:** `STATIC RELEASE LIVE / LOCAL RESERVATION + SQLITE ORDER PREVIEWS / PRODUCTION BACKEND NOT READY`. Production URL remains unchanged: https://arkantsabit123.github.io/Ark-Coffee-Eatery/. Local order API is loopback-only and demo-only; no real payments, notifications, or production hosting are active. Analytics remains inactive.

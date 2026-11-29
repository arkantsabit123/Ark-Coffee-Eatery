# Ark Coffee & Eatery — Documentation System v2.0

**Status:** PRIVATE_STAGING_ACTIVE; **not production verified**. The Astro frontend, approved facts, menu, gallery assets, WhatsApp links, local reservation simulator, and local SQLite order/admin prototype are implemented. A private Netlify draft serves the Supabase-backed staging admin runtime; staff password login and TOTP reached the dashboard, but the exposed test factor must be replaced before Storage and order-lifecycle acceptance. **Date:** 2026-11-29. **Audience:** developers, designers, content owners, and AI coding agents.

## Purpose and source
This documentation package upgrades the six user-supplied v1 Markdown files, preserving their full legacy details and adding **normative v2 amendments**. The amendments are engineering recommendations and must not be confused with validated facts or running code.

The standalone v1 copies of the deployment, design, and content guides are available in Git history. Use the active v2 guides in the read order below.

## Read order
1. `README.md` (this file)
2. `../AGENTS.md`
3. `architecture-decisions.md`
4. `blueprint.md` (v2 amendment and original requirements)
5. `design-system.md` and `content-guide.md`
6. `deployment-guide.md` and `cheatsheet.md`
7. `test-plan.md`, `verification-checklist.md`, `analytics-tracking-plan.md`, `operations-runbook.md`
8. `customer-package.md` for proposed customer-facing package scopes and their current status

## Precedence
1. Owner-approved business facts and security/privacy requirements
2. This README and accepted ADRs
3. Each file's **V2 normative amendments**
4. Retained V1 content (legacy examples are historical; never copy conflicting ones)
5. Implementation assumptions (must be documented and approved)

## Non-negotiable rules
- Preserve the 11 sections, 4 menu categories / 14 items, 6 gallery images and WhatsApp-first approach unless owner changes scope.
- **No fabricated reviews, rating, sales, customer counts, locations, business hours, or prices.**
- All owner details in v1 are unverified until approved. A real working phone, domain and map pin are launch blockers.
- Prefer browser -> same-origin serverless API -> validated backend -> Sheets. No direct JSON browser-to-Apps-Script assumption.
- Reservation requests require a pre-order of at least Rp 250,000 per reservation and full payment. Staff manually verify payment proof and availability; cancellations/no-shows follow the owner-approved forfeiture policy, while café-side failures receive a full refund.
- The production GitHub Pages site remains static and does not store orders or process payments. Development-only reservation and order APIs are bound to loopback; the reservation simulator uses memory, while the order demo stores SQLite data and private proof files under ignored `.local/`. Use synthetic orders and fake proof files only; neither API is production-ready.
- Record all deviations in `architecture-decisions.md`.
- Tests and evidence are required before using the label `PRODUCTION_VERIFIED`.

## Definition of Done
Requirement IDs traced to implementation, code check/build/test pass, real browser-to-Sheet submission verified, no critical a11y/security defects, content approved, rollback rehearsed, release sign-off recorded.

## Open approvals (blocking where relevant)
| ID | Approval required | Owner | Status |
|---|---|---|---|
| FACT-01 | Address, opening hours and booking cutoff | Business owner | APPROVED — Tangerang address; 07:00–22:00; cutoff 20:00 |
| FACT-02 | Website domain, Instagram, email, and privacy contact | Business owner | PARTIAL — GitHub Pages URL live; Instagram and email approved; custom domain optional |
| FACT-03 | Menu names/prices/ingredients and authentic image rights | Business owner | APPROVED — owner confirmed current JPG photo assets are theirs and approved their use on 2026-11-18; keep this record |
| FACT-04 | Testimonials, rating and customer-count proof | Business owner | OMITTED — no proof supplied |
| TECH-01 | Hosting and reservation handling | Technical owner | GitHub Pages remains static. A protected Netlify draft is active with TLS-verified Supabase staging credentials; production host, database, admin access, and payment API remain undecided/inactive |
| TECH-03 | QRIS for online orders | Business + technical owner | DEFERRED by owner on 2026-11-28 pending internal and merchant/provider verification. Evaluate GoPay Merchant first and direct BCA later. Confirm payout account, online API eligibility, fees, and settlement terms before integration. This is outside the current local demo scope. |
| TECH-02 | Astro/Tailwind/Node version and support review | Project request / technical owner | ACCEPTED for local implementation in ADR-005; revalidate before release |
| OPS-01 | Data retention, deletion, abuse monitoring and alert owner | Business + technical owner | PARTIAL — 12-month retention and privacy contact approved; formal deletion workflow and staff assignment remain pending |

## Deliverables
The repository includes the specifications and a deployed Astro/Tailwind static site. The reservation simulator is volatile and unauthenticated. The separate local order prototype has an admin login, persistent SQLite data, private local proof files, a customer status link, and manual demo order statuses, but is development-only; use synthetic data and fake proof files. Neither prototype has a real payment gateway, notification delivery, or production hosting. Production backend and payment work remain pending.

The customer package document and runnable Python checklists track the proposed Basic, Standard, and Full Production scopes. Package inclusions that have not been agreed are explicitly marked as proposals or requiring agreement.

# Graph Report - Ark-Coffee-Eatery  (2026-12-22)

## Corpus Check
- 79 files · ~85,276 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .example 2, .toml 2)

## Summary
- 484 nodes · 913 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `cb090185`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- createLocalOrderStore
- package.json
- site.ts
- admin-orders.ts
- staging-api.mjs
- cart.ts
- deploy
- local-order-api.mjs
- order-status.ts
- local-reservation-api.mjs
- test_local_reservation.py
- LocalReservationPrototype.astro
- package_tracker.py
- tsconfig.json

## God Nodes (most connected - your core abstractions)
1. `createLocalOrderStore()` - 31 edges
2. `LocalOrderError` - 28 edges
3. `scripts` - 14 edges
4. `site` - 14 edges
5. `createStagingApi()` - 13 edges
6. `ReservationError` - 12 edges
7. `validateOrderDetails()` - 12 edges
8. `createStagingOrderStore()` - 12 edges
9. `createLocalReservationService()` - 12 edges
10. `formatMenuPrice()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `createStore()` --calls--> `createLocalOrderStore()`  [EXTRACTED]
  tests/local-order-api.test.mjs → scripts/local-order-store.mjs
- `decodePaymentProof()` --calls--> `LocalOrderError`  [EXTRACTED]
  scripts/local-order-api.mjs → src/server/order-rules.mjs
- `readJsonBody()` --calls--> `LocalOrderError`  [EXTRACTED]
  scripts/local-order-api.mjs → src/server/order-rules.mjs
- `startServer()` --calls--> `createLocalOrderApiServer()`  [EXTRACTED]
  tests/local-order-api.test.mjs → scripts/local-order-api.mjs
- `createService()` --calls--> `createLocalReservationService()`  [EXTRACTED]
  tests/local-reservation-api.test.mjs → scripts/local-reservation-api.mjs

## Import Cycles
- None detected.

## Communities (15 total, 2 thin omitted)

### Community 0 - "createLocalOrderStore"
Cohesion: 0.11
Nodes (39): createLocalOrderStore(), advanceOrder(), appendEvent(), buildOrderCode(), changeUnpaidOrder(), createOrder(), getAdmin(), getCustomerStatus() (+31 more)

### Community 1 - "package.json"
Cohesion: 0.05
Nodes (43): dependencies, astro@7.4.12, @astrojs/netlify@8.2.14, @astrojs/vercel@11.0.22, @supabase/ssr@0.12.7, devDependencies, @astrojs/check@0.9.12, tailwindcss@4.3.5 (+35 more)

### Community 2 - "site.ts"
Cohesion: 0.10
Nodes (17): questions, cards, Props, steps, gallerySlots, formatMenuPrice(), menuCategories, menuConceptItems (+9 more)

### Community 3 - "admin-orders.ts"
Cohesion: 0.07
Nodes (47): actionPermissions, addEditItem(), AdminOrder, advanceSession(), currency(), dashboardSection, dateTimeLabel(), editDescription (+39 more)

### Community 4 - "staging-api.mjs"
Cohesion: 0.07
Nodes (47): pg@8.23.1, @supabase/supabase-js@2.119.2, pg, @supabase/supabase-js, onRequest, isNetlifyProductionOrigin(), netlifyProductionAllowsRequest(), netlifyProductionTarget() (+39 more)

### Community 5 - "cart.ts"
Cohesion: 0.06
Nodes (30): cart, CartEntry, cartTitle, catalog, continueButton, copyOrderStatusButton, countElements, dialog (+22 more)

### Community 6 - "deploy"
Cohesion: 0.07
Nodes (34): permissions, runs-on, steps, concurrency, cancel-in-progress, group, environment, needs (+26 more)

### Community 7 - "local-order-api.mjs"
Cohesion: 0.08
Nodes (24): escapeXml(), galleryAssets, menuAssets, plateShapes, root, svgFrame(), writeAsset(), allowedOrigins (+16 more)

### Community 8 - "order-status.ts"
Cohesion: 0.08
Nodes (29): appendDetail(), cashPaymentNote, contentElement, currency(), CustomerOrder, dateTimeLabel(), detailsElement, itemsElement (+21 more)

### Community 9 - "local-reservation-api.mjs"
Cohesion: 0.13
Nodes (27): activeStatuses, addDays(), allowedOrigins, cleanText(), createLocalApiServer(), createLocalReservationService(), cancelByCustomer(), completeManualRefund() (+19 more)

### Community 10 - "test_local_reservation.py"
Cohesion: 0.22
Nodes (8): check(), create_reservation(), get_reservation(), main(), record_payment_proof(), request_json(), run_test(), TestFailure

### Community 11 - "LocalReservationPrototype.astro"
Cohesion: 0.16
Nodes (15): button(), changeStatus(), dateInput, DemoReservation, form, formatPrice(), menuPrices, queue (+7 more)

### Community 13 - "tsconfig.json"
Cohesion: 0.40
Nodes (4): astro/tsconfigs/strict, exclude, extends, include

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 196 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `reservationPolicy` connect `site.ts` to `createLocalOrderStore`, `admin-orders.ts`, `cart.ts`, `local-reservation-api.mjs`, `LocalReservationPrototype.astro`?**
  _High betweenness centrality (0.137) - this node is a cross-community bridge._
- **Are the 15 inferred relationships involving `createLocalOrderStore()` (e.g. with `advanceOrder()` and `changeUnpaidOrder()`) actually correct?**
  _`createLocalOrderStore()` has 15 INFERRED edges - model-reasoned connections that need verification._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `createLocalOrderStore` be split into smaller, more focused modules?**
  _Cohesion score 0.1147086031452359 - nodes in this community are weakly interconnected._
- **Why does `@supabase/ssr` connect `package.json` to `staging-api.mjs`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.053877551020408164 - nodes in this community are weakly interconnected._
- **Why does `LocalOrderError` connect `createLocalOrderStore` to `staging-api.mjs`, `local-order-api.mjs`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
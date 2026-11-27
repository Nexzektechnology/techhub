# Business operating system — local implementation status, 19 November 2026

## Implemented

The existing Next.js/Supabase/Paystack application, authentication, flagship operations, company branding and deployment infrastructure are retained. No dependency or paid service was added.

- Core business workspace: customer/supplier records, product master, scoped stock availability, reasoned adjustments and immutable keyed transaction receipts.
- Tenant POS: registers/cashier sessions, cash change and split staff-confirmed tenders, protected prices, credit terms/limits and collections, held carts, immutable tax snapshots, inspected returns and drawer reconciliation. The mounted POS has an encrypted durable local queue with unchanged-key replay and conflict review, including lost committed responses.
- Finance: balanced immutable source journals and reversals, period locks, AR/AP, expenses/service bills/payments, exact cash/bank event reconciliation, online provider clearing, P&L/balance sheet/cash flow/trial balance and authorized CSV exports. Recorded reference/standard cost is distinct from supporting purchase evidence and actual-cost valuation.
- Affiliate custody: independent request approval/rejection, physical handover and recipient evidence, declarations separately verified by staff, actual remittance, separate earned/paid commission, inspected resellable/damaged returns, missing stock and interbranch destination receipts. Warehouse, custody and transit assets are separately accounted for; transfer receipt is not a customer return.
- Serial/IMEI inventory: permanent identities, immutable source history, bins and sales warranty, safe commissioning, receiving and scoped metadata corrections, private supporting cost history, exact source identities across online reservation/payment/expiry, POS sales/returns and custody. Independent deferred stock/reservation invariants protect all channels.
- Replenishment planning: read-only stock-policy and observed-sales review, scoped to inventory/report access for the same location. Confirmed branch inbound units remain separate. Thin history stays unknown; contradictory stock policies block a suggestion. Source/caveat details remain visible.
- Returned/received cost alignment: original cost reversals remain intact; an explicit noncash entry aligns incoming sellable stock to the current recorded reference. Replays and damaged goods are protected.
- New staff tiers: Growth30/5GB/₦15,000 per month; Business Plus100/10GB/₦40,000 with a 7-day trial; Scale300/75GB/₦100,000; Enterprise Plus1,000/250GB/₦250,000. Existing configured terms are preserved. Guided signup generates workspace addresses and displays useful correction instructions; other native forms receive field-specific messages.

## Validation boundaries

See ACCEPTANCE.md and the phase documents for the 28 minimum business flows and their current coverage. The complete local regression passed **435 tests in 87 files**. Full ESLint, Next route type generation/TypeScript, and a production webpack build using the designated SaaS environment passed. These checks are current through the selected-release summary and opened-unit product-context fixes.

All 16 business browser cases passed across isolated batches: business workspace, guided signup, custody, finance, identified inventory, replenishment planning, existing storefront/billing and encrypted POS replay. Desktop/mobile screenshots were inspected. A combined attempt exhausted local disk while recording/intercepting development bundles; the final smaller batches passed. These local fixture checks do not establish production concurrency or hosted-provider behavior.

## Remaining work

This is an implementation in progress. Batch/expiry, independently approved counts/quality workflows, actual-cost valuation, advanced seasonal/stockout forecasting, purchase orders/PO-linked receiving/goods invoices, general multi-product transfers/fulfilment, broader CRM/workforce, further provider adapters/notifications/workflows/AI and hosted performance/security/recovery acceptance remain incomplete. Offline cold start is not supported; new identity lookup requires connectivity, while selected cart identities survive queued cash sale replay. Flagship stock commissioning requires a separate explicit ownership/location reconciliation.

## Deployment gate

The broader Business OS upgrade remains local and uncommitted. The existing Supabase CLI login was verified read-only against the designated SaaS project on 19 November. Its 64-file installed history includes hosted identity/context adaptations and offline-commerce additions that differ from this worktree. The exact deployed copies were found in the separate hosting checkout. Preserve their checksums, resolve overlapping migration numbers and adapt the new routines to the hosted execution model before integrating the broader upgrade.

The four requested plan options were published separately as an **existing catalogue settings operation**, without changing schema or migration history. The prior catalogue was exported, checksummed and restored exactly in an isolated local database. The insert-only transaction locked and compared existing settings before adding the four plans, prices and ready modules; it wrote one management audit record. Readback and the anonymous signup API verified all four terms, with existing plans/prices/module assignments preserved and the installed migration count still 64. Private operational evidence is in `.data/team-plans-20261119/`. This limited catalogue restore is not full database/Storage recovery evidence and must not be used to satisfy the broader migration gate.

A signup-only release is being prepared from the verified live-compatible source on `codex/guided-signup-20261119` in `.data/bizhub-hosting-checkout`. It preserves deployed branding, offline registration and the installed migration set. Its own final checks and hosting release remain in progress.

No real payments/refunds, email or DNS changes were performed. A consistent database/Storage backup and successful isolated restore remain required before hosted schema migration, as specified in AUDIT-AND-PLAN.md and the existing migrator. Keep that gate intact. Never run the first-install bundle against an existing database. Once new operations are posted, use forward fixes and compensating entries instead of deleting evidence or restoring over later sales.

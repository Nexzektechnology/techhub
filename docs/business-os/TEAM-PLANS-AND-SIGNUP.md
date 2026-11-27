# Staff plans and guided signup — 19 November 2026

The requested new plans use the existing commercial subscription, invoice, staff-limit and file-quota system. Prices are configured product prices chosen for this request, not a claim about competitor pricing.

| Plan | Intended team size | Included staff maximum | Monthly NGN | Private file allowance |
|---|---|---:|---:|---:|
| Growth | 10–30 | 30 | ₦15,000 | 5 GB |
| Business Plus | 30–100 | 100 | ₦40,000 | 10 GB |
| Scale | 100–300 | 300 | ₦100,000 | 75 GB |
| Enterprise Plus | 300–1,000 | 1,000 | ₦250,000 | 250 GB |

Limits are inclusive; for example, 30 staff fit Growth. Administrator accounts and active or invited staff consume the existing seat allowance. Customers/vendors are excluded by the existing billing rules. Business Plus has a 7-day trial and 10 GB of private file storage. The other new plans have 14-day trials. The existing seven-day paid renewal grace policy applies to each plan. The old Starter and any existing owner-configured prices remain unchanged. These four plans are separately identified as `growth-30`, `business-100`, `scale-300` and `enterprise-1000`.

Migration 078 creates real published monthly price rows and quotas. It does not change existing subscriptions, invoices, paid references or any same-ID plan already customized by an administrator. Only modules already marked ready are included. The private file allowance uses the existing tenant-isolated storage paths and quota reservation system; it does not provision dedicated servers or increase the storage provider's physical capacity. The existing 5 MB individual upload limit remains. Storage is calculated in multiples of 1,024; the interface uses familiar GB/MB labels.

Signup automatically derives the workspace address from the business name, normalizes capitals/spaces/pasted punctuation, preserves word separators while typing, previews the resulting company path and lets the user edit it. Reserved platform names receive a business suffix when generated from the name. Inline errors focus the first field and give examples; an occupied address produces a suggestion based on the chosen address. Retrying a connection interruption retains the original registration key. No card or charge is collected by signup.

Other existing forms receive context-specific native validation wording: missing values name the field, numeric errors explain the actual limit and entered value, and address/email/IMEI/account-code errors provide relevant correction examples. Server-side authorization and validation remain mandatory.

The four plan options and published monthly prices are now present in the designated live catalogue. They were added through a narrowly scoped insert-only catalogue settings transaction after backing up and locally restoring the existing catalogue. Existing plan terms and all 64 installed migration records were preserved; anonymous signup reads verified all four new options. This did not deploy the broader Business OS schema or process any payment. Full database/Storage recovery requirements remain in force for that upgrade.

Guided signup is verified in the local Business OS source. A separate signup-only release is being checked against the deployed core source before hosting. Do not apply the installer to an existing database; keep the verified migration process and backup gate intact.

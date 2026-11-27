# Live affiliate credit release — 27 November 2026

Production: https://nexzekbizhub.vercel.app

Deployment: `dpl_76M9fN6y68hhJqUiC4yo2MD6oCXv`. Promoted after the existing production database accepted migrations 067–085 in one transaction. No development fixtures were inserted.

## Using affiliate credit

1. Sign in and open the company workspace, then Affiliates. For Eedged2u, open `/company/eedged2u/affiliates`.
2. Add the receiving partner in the partner register.
3. Request a stock handover and select **Wholesale credit** when the partner buys now and pays later. Choose the source warehouse, product, quantity, settlement amount and deadline.
4. Follow the required approval and physical-handover steps. Approval permissions and separation of duties still apply.
5. Open the release to see its **Outstanding** balance. Confirm remittance only when money has actually been received; partial payments reduce the balance.
6. For goods supplied on commission, choose **Commission consignment**. Stock in custody and amounts due are tracked separately; verify completed sales before recording the corresponding settlement.

The POS page at `/company/eedged2u/pos` also includes outstanding sales and collection controls. Existing records are preserved; historical informal handovers are not invented or marked paid by this release.

## Deployment evidence

- Full PostgreSQL archive backed up before migration; application/auth/storage restore matched 145 table counts. Managed extension objects were retained in the archive but excluded from local application restore execution. Storage contained no objects at backup time.
- All 19 new migrations rehearsed against the restored database before production application.
- Native PostgreSQL regression checks passed: 24 tests covering affiliate custody, serialized custody, POS credit and tenant-scope restoration.
- Final combined repository regression suite passed: 452 tests across 92 files, using Vitest thread workers. The final checkout also passed TypeScript with no emitted files.
- Vercel production build passed compilation and TypeScript checks.
- After promotion, existing owner sign-in and authorized affiliate snapshot API returned successfully; company affiliate and POS pages returned HTTP 200 with the expected register/outstanding content.
- Live verification was read-only. No test purchases, remittances or stock adjustments were made in production.

The repository also includes the CLI-only role selection needed when Supabase issues a temporary `cli_login_postgres` connection. It requires explicit opt-in, checks the login name, and preserves the migration backup/restore gate.

## Migration safety

Keep historical migrations unchanged. The deployed sequence includes hosted auth bridge 064 and offline sync 066 before business migrations 067–085. Private tenant implementations are callable only through scoped wrappers; wrappers restore caller scope on success and exception. Never remove these wrappers to work around managed PostgreSQL configuration permissions.

Backup archives, credentials and restore evidence are private operational artifacts, not repository files.

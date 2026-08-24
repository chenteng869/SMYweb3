# Repository Baseline Checklist

Updated: 2026-07-13

This checklist is the mandatory gate before new feature development.

## Phase 1 - Source Control Hygiene

- [x] Preserve all modified tracked business files.
- [x] Declare npm workspaces as the authoritative package-management model.
- [x] Ignore local SDKs, generated deployment copies, one-off repair scripts, scan output, temporary presentation workspaces, and local environment files.
- [ ] Review every remaining untracked top-level application/module and classify it as production source, maintained tooling, documentation, or reject.
- [ ] Stage the accepted baseline in coherent groups.
- [ ] Create a baseline commit only after all mandatory gates pass.

## Phase 2 - Deterministic Toolchain

- [x] Use the root `package-lock.json` for CI cache and installation.
- [x] Remove CI dependency on missing per-application lockfiles.
- [x] Correct the root `quality` script so it calls existing workspace commands.
- [x] Align Prisma CI validation with the schema's declared SQLite provider.
- [x] Prove a clean `npm ci --dry-run --ignore-scripts` resolution from the repository root.

## Phase 3 - Mandatory Green Gates

- [x] `npm exec --workspace=api prisma validate`
- [x] `npm run typecheck:api`
- [x] `npm run build:api`
- [ ] `npm run build:admin`
- [ ] `npm run build:h5`
- [ ] `npm run test:api:ci`
- [ ] `npm run lint:check`
- [ ] `npm audit --audit-level=moderate`
- [ ] Secret scan using the committed Gitleaks configuration.

## Phase 4 - Release Boundary

- [ ] Confirm `apps/admin-web-legacy` is excluded from production deployment.
- [ ] Confirm Docker builds use the same root dependency graph as CI.
- [ ] Verify staging deployment, readiness checks, backup, restore, rollback, and observability.
- [ ] Recalculate production-readiness score only after the above evidence exists.

## Stop Rule

No new business feature work starts while any Phase 1-3 item is red. A failed check must be fixed or recorded as an explicit external blocker; it must not be bypassed with mock data, `passWithNoTests`, or unconditional-success behavior.

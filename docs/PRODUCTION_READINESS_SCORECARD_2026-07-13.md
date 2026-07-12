# SMYweb3 Production Readiness Scorecard

Assessment date: 2026-07-13

Baseline commit: `d0fca2a`

## Executive Result

**Current production-readiness score: 43/100.**

The repository baseline is now version-controlled and the Git worktree was clean at the start of this assessment. This does not mean the product is production-ready. Development can continue safely from a recoverable baseline, but release approval is blocked by red tests, dependency vulnerabilities, incomplete real-provider execution paths, and missing live operational proof.

## Scoring

| Area                                  |  Weight |  Score | Evidence                                                                                                                                                                                                                                    |
| ------------------------------------- | ------: | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source control and repository hygiene |      10 |      9 | Baseline committed; signing key and generated APK excluded; deterministic workspace boundary documented.                                                                                                                                    |
| Reproducible install, build and CI    |      15 |      7 | Builds passed before the final dependency migration, but clean install was interrupted by registry reset and file locking; all gates must be rerun from the committed dependency graph.                                                     |
| Automated tests and regression safety |      15 |      4 | Targeted repaired tests passed 43/43; previous full run still reported 13 failed suites and test-process leaks.                                                                                                                             |
| Dependency and application security   |      15 |      5 | Critical vulnerabilities reduced to zero; production audit still reports 2 high and 2 moderate vulnerabilities. Full audit reports additional development-tool vulnerabilities.                                                             |
| Core business execution               |      20 |      7 | Payment routing, AML, session invalidation and overseas registration have meaningful implementation, but withdrawal, reconciliation provider data, live streaming, wallet balances and several acquisition paths remain mock or incomplete. |
| Data integrity and compliance         |      10 |      5 | Ledger and sanctions work exist; PEP/adverse-media coverage, production KYC providers, retention and recovery evidence remain incomplete.                                                                                                   |
| Deployment, operations and recovery   |      10 |      4 | Docker, monitoring and deployment files exist; no verified staging deployment, backup restore, rollback drill or capacity result is recorded.                                                                                               |
| Observability and incident response   |       5 |      2 | Health, metrics and logging modules exist; Sentry/mobile monitoring and alert delivery are not proven live.                                                                                                                                 |
| **Total**                             | **100** | **43** | **Not approved for production.**                                                                                                                                                                                                            |

## Mandatory Execution Order

### 1. Restore a deterministic dependency graph

- Align all NestJS packages on one supported major version.
- Upgrade `@typescript-eslint` packages beyond vulnerable ranges.
- Remove the remaining production vulnerabilities from `tar`, `file-type`, `@mapbox/node-pre-gyp` and affected Nest packages.
- Complete `npm ci` from an empty dependency tree using the official registry.
- Acceptance: `npm ci` exits 0 and both `npm audit --omit=dev --audit-level=moderate` and full `npm audit --audit-level=moderate` exit 0.

### 2. Restore all static gates

- Resolve remaining API lint warnings/errors rather than disabling whole rule families.
- Run Prisma validation and generation.
- Run API type-check and all active frontend type-checks.
- Acceptance: lint, type-check and `git diff --check` all exit 0.

### 3. Repair the full unit-test suite

- Update stale constructor mocks for Auth, Legal and Signature services.
- Reconcile Evidence and Signature tests with their current public contracts.
- Retain the corrected order, registration, DVSF, audit-log and token-response tests.
- Find and close leaked timers/connections reported by Jest.
- Acceptance: every unit-test suite passes, zero failed tests, and Jest exits without forced worker termination.

### 4. Rebuild every production application

- API production build.
- admin-web production build.
- H5 production build and Android sync/build after the Capacitor upgrade.
- Validate generated bundles and resolve excessive bundle-size warnings.
- Acceptance: all builds exit 0 from a clean install; no application depends on files outside the committed workspace.

### 5. Close money and identity P0 paths

- Replace pending-only withdrawal with an approved, idempotent payout engine and dual control.
- Connect reconciliation to actual provider settlement data; never synthesize provider totals.
- Implement USDT webhook authentication according to the selected webhook provider.
- Prove deposit/payout/refund idempotency, ledger balancing and failure recovery.
- Complete PEP and adverse-media provider integration or block production KYC approval when unavailable.
- Acceptance: signed webhook, provider sandbox and ledger E2E tests pass with immutable audit evidence.

### 6. Remove production mock fallbacks

- Disable silent mock fallback in live AI, n8n, acquisition, wallet, blockchain, evidence, SBT and OpenClaw execution paths.
- Replace random wallet balances and notification counts with database/provider data.
- Register and select real acquisition adapters only when credentials and health checks pass.
- Acceptance: production configuration fails closed when a required provider is unavailable; mock mode is explicit and development-only.

### 7. Complete media and live execution

- Verify the corrected exact-file video transcode path with concurrent uploads.
- Upload HLS playlists and all segments, then verify playback and cleanup.
- Integrate a real live provider for signed push URLs, start/stop callbacks, recording and viewer metrics.
- Connect monitoring and error reporting for web and mobile clients.
- Acceptance: real-provider staging smoke tests and callback replay tests pass.

### 8. Prove blockchain and asset controls

- Deploy contracts through reproducible scripts and record network/address/version artifacts.
- Move private keys to managed signing or KMS/HSM custody.
- Prove transaction confirmation, nonce management, replay protection and reconciliation.
- Keep automatic withdrawals disabled until custody and approval controls pass review.
- Acceptance: testnet deployment and controlled end-to-end asset lifecycle evidence are archived.

### 9. Prove staging operations

- Deploy the exact committed images to staging.
- Verify migrations, secrets, readiness/liveness, TLS, CORS, rate limits and webhook routing.
- Execute backup, restore and rollback drills.
- Run load, soak and failure-injection tests on payment, auth, upload and AI paths.
- Acceptance: signed staging report contains timestamps, image digests, test outputs, recovery times and unresolved risks.

### 10. Final release gate

- Re-run clean install, audit, lint, type-check, unit, integration, E2E and production builds in CI.
- Confirm no production TODO/mock path is reachable.
- Confirm the worktree is clean and release commit/tag matches deployed image digests.
- Acceptance: all gates green, zero critical/high dependency vulnerabilities, rollback proven and business owner signs off.

## Score Progression Rules

- 43 to 55: dependency graph, lint and full unit tests green.
- 55 to 70: builds and staging deployment green; money/KYC fail-closed controls complete.
- 70 to 85: real provider E2E paths and operational recovery proven.
- 85 to 95: load, security, custody and compliance evidence accepted.
- 95 to 100: final production rehearsal passes with no open P0/P1 risks.

The score is not increased for additional pages, schemas or CRUD endpoints unless their real execution path and production gate are verified.

# Repository Baseline Stabilization Design

Date: 2026-07-13

## Objective

Before further feature work, make the repository reproducible, reviewable, and safe to validate. Existing business changes must be preserved. Generated artifacts, one-off repair scripts, duplicate deployment copies, and package-manager drift must not participate in the production baseline.

## Decisions

1. npm workspaces are authoritative. The root `package-lock.json` is the CI installation source.
2. `apps/api`, `apps/admin-web`, and `apps/h5-app` are production applications. `apps/admin-web-legacy` remains source-controlled but is excluded from the release gate until formally retired.
3. SQLite is the currently declared Prisma provider. CI validates the declared schema instead of starting an unrelated MySQL service.
4. Temporary repair and scan scripts remain local-only and are ignored. They are not production source and must not be referenced by builds or CI.
5. A green baseline requires deterministic install, Prisma validation/generation, API build and unit tests, both active frontend builds, lint, dependency audit, and secret scanning.

## Safety Boundary

- Do not reset or discard modified tracked files.
- Do not silently delete untracked business modules or documentation.
- Only exclude files that are unambiguously generated, copied, cached, or one-off repair tooling.
- Any ambiguous artifact remains visible until reviewed.

## Verification

The baseline is complete only when `npm ci` from the repository root works and the same workspace commands run locally and in CI. Failures are recorded as blockers; they are not bypassed with `passWithNoTests`, mock fallbacks, or unconditional success responses.

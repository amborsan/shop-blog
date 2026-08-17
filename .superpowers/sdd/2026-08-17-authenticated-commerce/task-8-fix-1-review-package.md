# Task 8 Fix Round 1 Review Package

Review only the two previously reported Important findings and their regression coverage.

## Findings to re-review

1. Mobile guests could not see the `Create account` link because it used `hidden sm:inline-flex`.
2. `isAdminGroup` uppercased arbitrary group names, accepting non-canonical values such as `admin` and mixed-case variants; only exact `ADMIN` and `SHOP-MANAGER` values may pass.

## Changed files

- `frontend/src/features/auth/AccountControls.tsx`
- `frontend/src/features/auth/auth.navigation.ts`
- `frontend/src/features/auth/AccountControls.test.tsx`
- `frontend/src/app/router.test.tsx`

## Implementer evidence

See the `Fix Round 1` section in `task-8-report.md`. The focused suite reports 18 passing tests; the auth suite reports 26; the full frontend suite reports 62; lint and build report success.

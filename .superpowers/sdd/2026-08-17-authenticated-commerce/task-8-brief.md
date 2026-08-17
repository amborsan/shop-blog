### Task 8: Build authentication forms, account controls, and admin route guard

**Files:**
- Create: `frontend/src/features/auth/LoginPage.tsx`
- Create: `frontend/src/features/auth/RegisterPage.tsx`
- Create: `frontend/src/features/auth/AccountControls.tsx`
- Create: `frontend/src/features/auth/LoginPage.test.tsx`
- Create: `frontend/src/features/auth/RegisterPage.test.tsx`
- Modify: `frontend/src/routes/_public/login.tsx`
- Modify: `frontend/src/routes/_public/register.tsx`
- Modify: `frontend/src/routes/_admin/route.tsx`
- Modify: `frontend/src/components/layout/PublicLayout.tsx`
- Modify: `frontend/src/components/layout/AdminLayout.tsx`
- Modify: `frontend/src/app/navigation.ts`

**Interfaces:**
- Consumes: auth query/mutations from Task 7.
- Produces: validated login/register pages, session-aware header, logout, and protected `/admin` layout.

- [ ] **Step 1: Write failing form behavior tests**

Test that invalid registration prevents HTTP submission and displays field messages; valid login calls the mutation with `{ login, password }`; a 401 response displays the generic API message; successful login invalidates `authKeys.session` and navigates to the validated `redirect` search value or `/`.

- [ ] **Step 2: Verify focused tests fail**

Run: `npm test -- --run src/features/auth/LoginPage.test.tsx src/features/auth/RegisterPage.test.tsx`

Expected: FAIL because page components do not exist.

- [ ] **Step 3: Implement forms with Zod and accessible controls**

Registration fields are first name, last name, username, email, password, and password confirmation; confirmation is frontend-only and must match. Login fields are login and password. Use DaisyUI `fieldset`, `input`, `label`, `alert`, and pending `button` states. Never persist passwords in browser storage or query cache.

- [ ] **Step 4: Make the public layout session-aware**

Guests see Sign in and Create account. Authenticated users see their first name, Orders, and Sign out. Render Admin only for `ADMIN` or `SHOP-MANAGER`. Preserve the Cart destination for all users.

- [ ] **Step 5: Guard the admin route before rendering its layout**

Use `beforeLoad` with router context `queryClient.ensureQueryData(sessionQueryOptions())`. Redirect anonymous users:

```ts
throw redirect({ to: "/login", search: { redirect: location.href } });
```

For authenticated users outside the allowed groups, render a forbidden component. Update root route/router context types to provide `queryClient` and pass it from `RouterProvider` creation.

- [ ] **Step 6: Run auth UI tests and full frontend checks**

Run:

```bash
npm test -- --run src/features/auth
npm run lint
npm run build
```

Expected: tests, lint, and build PASS.

---

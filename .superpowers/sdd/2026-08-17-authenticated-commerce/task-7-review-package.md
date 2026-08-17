# Task 7 review package

Git diff unavailable. Review complete current contents of all Task 7 files.

## Changed files

- `/home/amb/Desktop/node/shop-blog/frontend/src/lib/api/http.ts` (modified)
- `/home/amb/Desktop/node/shop-blog/frontend/src/lib/api/http.test.ts` (new)
- `/home/amb/Desktop/node/shop-blog/frontend/src/features/auth/auth.schemas.ts` (new)
- `/home/amb/Desktop/node/shop-blog/frontend/src/features/auth/auth.schemas.test.ts` (new)
- `/home/amb/Desktop/node/shop-blog/frontend/src/features/auth/auth.api.ts` (new)
- `/home/amb/Desktop/node/shop-blog/frontend/src/features/auth/auth.queries.ts` (new)
- `/home/amb/Desktop/node/shop-blog/frontend/src/app/AppProviders.tsx` (modified)
- `/home/amb/Desktop/node/shop-blog/frontend/src/app/AppProviders.test.tsx` (new)

## Prior interfaces

- Axios previously had the API base URL and timeout but no `withCredentials` or CSRF state.
- AppProviders previously wrapped children only in QueryClientProvider.
- Backend session responses use the exact safe user/session contract documented in the brief.

## Evidence

- Brief: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-7-brief.md`
- Report: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-7-report.md`

Review Task 7 only. Inspect focused unchanged code only for named transport/query integration risks.

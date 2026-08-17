# Task 4 review package

Git diff unavailable. Review complete current contents of all Task 4 files.

## Changed files

- `/home/amb/Desktop/node/shop-blog/backend/src/features/auth/auth.schemas.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/features/auth/auth.repository.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/features/auth/auth.service.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/features/auth/auth.routes.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/test/auth.service.test.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/test/auth.routes.test.js` (new)
- `/home/amb/Desktop/node/shop-blog/backend/src/routes/api/index.js` (modified)

## Prior interfaces

- Task 3 provides MySQL sessions, API-wide CSRF, `ensureCsrfToken`, safe `findActiveById`, normalized errors, and Express 5 async error propagation.
- Before Task 4, `index.js` mounted only practice routes and had no router factory.
- Task 5 has not yet implemented guest ownership or merging, so the application wiring is required to expose explicit temporary no-ops while auth route tests inject observable fakes.

## Evidence

- Brief: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-4-brief.md`
- Report: `/home/amb/Desktop/node/shop-blog/.superpowers/sdd/2026-08-17-authenticated-commerce/task-4-report.md`

Review Task 4 only. Inspect focused unchanged code only for a named contract/security risk.

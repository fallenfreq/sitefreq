---
paths:
    - api/src/schemas/**
    - api/src/routes/**
    - api/src/domain/*.ts
    - api/src/db.ts
    - api/src/email/**
    - api/src/lib/**
    - api/src/auth/index.ts
    - api/src/auth/sessions.ts
    - api/src/config/trpc.ts
    - api/src/server/**
    - api/migrations/**
    - api/src/node/seed.ts
    - api/drizzle.config.ts
    - test-site/server/**
    - test-site/migrations/**
    - test-site/drizzle.config.ts
    - test-site/wrangler.toml
---

Code that reads or writes D1 follows `docs/database.md`, "How we use it". A migration follows
`docs/database.md`, "Migrations", "Applying a migration on live".

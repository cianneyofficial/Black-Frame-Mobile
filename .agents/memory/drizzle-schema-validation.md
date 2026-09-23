---
name: Drizzle schema validation
description: Validation commands for this workspace's PostgreSQL Drizzle schema and migration artifacts.
---

For this workspace, `drizzle-kit check` can misinterpret the PostgreSQL configuration as an AWS Data API configuration and fail before checking migrations. Use an idempotent `drizzle-kit generate` run plus `drizzle-kit push` on the development database, then inspect the resulting schema with read-only SQL.

**Why:** The configured `drizzle.config.ts` works correctly for generation and development pushes, while the check subcommand has a tool-specific configuration parsing failure.

**How to apply:** Treat `generate` reporting “No schema changes, nothing to migrate” and a successful development `push` as the migration consistency checks; never point these commands at production.
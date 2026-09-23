---
name: Drizzle schema validation
description: Validation commands for this workspace's PostgreSQL Drizzle schema and migration artifacts.
---

For this workspace, `drizzle-kit check` can misinterpret the PostgreSQL configuration as an AWS Data API configuration and fail before checking migrations. When PostgreSQL already contains the accepted schema but has no Drizzle journal, compare it read-only with the local migration, then baseline the journal by recording that migration's exact hash and timestamp; never replay the baseline SQL.

**Why:** The configured `drizzle.config.ts` works for generation, but an existing schema without `drizzle.__drizzle_migrations` would make a normal migrate attempt replay DDL and collide with existing types and tables.

**How to apply:** First verify columns, enums, indexes, constraints, and row counts with SELECT queries. Then create only the Drizzle journal and insert the matching baseline hash/timestamp after explicit authorization. Future migrations can then be tracked normally.
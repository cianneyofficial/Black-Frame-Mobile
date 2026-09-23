/**
 * Shared PostgreSQL access point for future repositories.
 *
 * This module only exposes the existing Drizzle client and pool. It does not
 * run queries, migrations, or schema changes during import.
 */
export { db, pool } from "@workspace/db";
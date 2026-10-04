---
name: Exact API decimals and dates
description: Contract rules for PostgreSQL numeric fields and date-only phone fields in the BLACK FRAME MOBILE API.
---

Expose phone prices and exchange rates as decimal strings with explicit precision instead of converting PostgreSQL `numeric` values to JavaScript numbers. Validate these strings against the database precision and scale.

**Why:** Numeric-to-number conversion can silently round values. The phone API also uses date-only fields, which must not become timestamp strings during response serialization.

**How to apply:** Keep API request and response schemas aligned with Drizzle's string-mode numeric columns. Zod response schemas may coerce date strings to `Date`; validate the response payload but serialize the original date-only strings.
import { createInsertSchema } from "drizzle-zod";
import {
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const exchangeRatesTable = pgTable(
  "exchange_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    currencyFrom: text("currency_from").notNull(),
    currencyTo: text("currency_to").notNull(),
    rate: numeric("rate", {
      precision: 14,
      scale: 6,
      // Keep the exact PostgreSQL NUMERIC representation at the repository
      // boundary instead of approximating it as a JavaScript number.
      mode: "string",
    }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    currencyPairUniqueIndex: uniqueIndex(
      "exchange_rates_currency_pair_unique",
    ).on(table.currencyFrom, table.currencyTo),
  }),
);

export const insertExchangeRateSchema = createInsertSchema(
  exchangeRatesTable,
).omit({
  id: true,
  updatedAt: true,
});

export type InsertExchangeRate = z.infer<typeof insertExchangeRateSchema>;
export type ExchangeRate = typeof exchangeRatesTable.$inferSelect;

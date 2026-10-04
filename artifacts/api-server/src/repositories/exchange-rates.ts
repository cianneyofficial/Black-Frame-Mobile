import { desc } from "drizzle-orm";
import { db as defaultDb } from "../lib/db";
import {
  exchangeRatesTable,
  type ExchangeRate,
  type InsertExchangeRate,
} from "@workspace/db/schema";

type Database = typeof defaultDb;

export interface ExchangeRatesRepository {
  getCurrentExchangeRate(): Promise<ExchangeRate | undefined>;
  upsertCurrentExchangeRate(
    input: InsertExchangeRate,
  ): Promise<ExchangeRate>;
}

export function createExchangeRatesRepository(
  database: Database = defaultDb,
): ExchangeRatesRepository {
  return {
    async getCurrentExchangeRate() {
      const rows = await database
        .select()
        .from(exchangeRatesTable)
        .orderBy(desc(exchangeRatesTable.updatedAt))
        .limit(1);

      return rows[0];
    },

    async upsertCurrentExchangeRate(input) {
      const rows = await database
        .insert(exchangeRatesTable)
        .values(input)
        .onConflictDoUpdate({
          target: [
            exchangeRatesTable.currencyFrom,
            exchangeRatesTable.currencyTo,
          ],
          set: {
            rate: input.rate,
            updatedAt: new Date(),
          },
        })
        .returning();

      return rows[0];
    },
  };
}

export const exchangeRatesRepository = createExchangeRatesRepository();
export const { getCurrentExchangeRate, upsertCurrentExchangeRate } =
  exchangeRatesRepository;
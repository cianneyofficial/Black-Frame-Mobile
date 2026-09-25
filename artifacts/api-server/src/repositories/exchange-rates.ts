import { desc } from "drizzle-orm";
import { db as defaultDb } from "../lib/db";
import { exchangeRatesTable, type ExchangeRate } from "@workspace/db/schema";

type Database = typeof defaultDb;

export interface ExchangeRatesRepository {
  getCurrentExchangeRate(): Promise<ExchangeRate | undefined>;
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
  };
}

export const exchangeRatesRepository = createExchangeRatesRepository();
export const { getCurrentExchangeRate } = exchangeRatesRepository;
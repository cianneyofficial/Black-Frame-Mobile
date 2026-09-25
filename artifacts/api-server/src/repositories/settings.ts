import { eq } from "drizzle-orm";
import { db as defaultDb } from "../lib/db";
import { settingsTable, type Setting } from "@workspace/db/schema";

type Database = typeof defaultDb;

export interface SettingsRepository {
  getSetting(key: Setting["key"]): Promise<Setting | undefined>;
  getAllSettings(): Promise<Setting[]>;
}

export function createSettingsRepository(
  database: Database = defaultDb,
): SettingsRepository {
  return {
    async getSetting(key) {
      const rows = await database
        .select()
        .from(settingsTable)
        .where(eq(settingsTable.key, key))
        .limit(1);

      return rows[0];
    },

    async getAllSettings() {
      return database.select().from(settingsTable);
    },
  };
}

export const settingsRepository = createSettingsRepository();
export const { getSetting, getAllSettings } = settingsRepository;